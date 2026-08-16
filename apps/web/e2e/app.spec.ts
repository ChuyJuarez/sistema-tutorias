import { expect, request, test, type Page } from '@playwright/test';

const API = 'http://localhost:3000';
const PASSWORD = 'Test1234!';

async function apiLogin(email: string) {
  const ctx = await request.newContext();
  const res = await ctx.post(`${API}/auth/login`, { data: { email, password: PASSWORD } });
  const body = (await res.json()) as { accessToken: string };
  await ctx.dispose();
  return body.accessToken;
}

async function apiGet<T>(path: string, token: string): Promise<T> {
  const ctx = await request.newContext();
  const res = await ctx.get(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const body = (await res.json()) as T;
  await ctx.dispose();
  return body;
}

async function apiPost<T>(path: string, token: string, data: unknown): Promise<T> {
  const ctx = await request.newContext();
  const res = await ctx.post(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    data,
  });
  const body = (await res.json()) as T;
  await ctx.dispose();
  return body;
}

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.waitForURL(/\/(dashboard|asistencia)$/, { timeout: 15000 });
}

test.describe('Login por rol', () => {
  const casos: Array<[string, string]> = [
    ['admin@test.com', '/admin/dashboard'],
    ['coord-isi@test.com', '/coordinador-carrera/dashboard'],
    ['tutor-1@test.com', '/tutor/dashboard'],
    ['alumno-1@test.com', '/alumno/dashboard'],
    ['tomador@test.com', '/asistencia'],
  ];
  for (const [email, url] of casos) {
    test(`${email} llega a ${url}`, async ({ page }) => {
      await login(page, email);
      await expect(page).toHaveURL(new RegExp(`${url.replace(/\//g, '\\/')}$`));
    });
  }
});

test.describe('RBAC (bloqueo fuera de alcance)', () => {
  test('un tutor no puede acceder a la zona de administración', async ({ page }) => {
    await login(page, 'tutor-1@test.com');
    await page.goto('/admin/carreras');
    await expect(page.getByText('Acceso denegado')).toBeVisible();
  });

  test('un coordinador de carrera no puede acceder a /coordinador-general', async ({ page }) => {
    await login(page, 'coord-isi@test.com');
    await page.goto('/coordinador-general');
    await expect(page.getByText('Acceso denegado')).toBeVisible();
  });
});

test.describe('Flujo completo', () => {
  test('Admin crea una carrera', async ({ page }) => {
    await login(page, 'admin@test.com');
    await page.goto('/admin/carreras');
    await page.getByRole('button', { name: 'Nueva carrera' }).click();
    const nombre = `Carrera E2E ${Date.now()}`;
    await page.getByLabel('Nombre').fill(nombre);
    await page.getByLabel('Facultad').fill('Facultad E2E');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText(nombre)).toBeVisible();
  });

  test('Admin crea un tutor', async ({ page }) => {
    await login(page, 'admin@test.com');
    await page.goto('/admin/usuarios');
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    const email = `e2e-tutor-${Date.now()}@test.com`;
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Nombre').fill('E2E');
    await page.getByLabel('Apellidos').fill('Tutor');
    await page.getByLabel('Tutor', { exact: true }).check();
    await page
      .getByLabel('Carrera (tutor, alumno o coordinador de carrera)')
      .selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Contraseña temporal (se muestra una sola vez)')).toBeVisible();
    await page.getByRole('button', { name: /Copiada/ }).click();
    await expect(page.getByText(email)).toBeVisible();
  });

  test('Tutor registra una sesión de tutoría', async ({ page }) => {
    await login(page, 'tutor-1@test.com');
    await page.goto('/tutor/sesiones');
    await page.getByText('Alumno Uno', { exact: false }).first().click();
    await page.getByRole('button', { name: 'Registrar sesión' }).click();
    const motivo = `Seguimiento E2E ${Date.now()}`;
    await page.getByLabel('Motivo').fill(motivo);
    await page.getByLabel('Notas').fill('Notas E2E');
    await page.getByLabel('Plan de seguimiento').fill('Plan E2E');
    await page.getByRole('button', { name: 'Guardar sesión' }).click();
    await expect(page.getByText(motivo)).toBeVisible();
  });

  test('Tomador registra asistencia con QR manual', async ({ page }) => {
    const token = await apiLogin('admin@test.com');
    const alumnos = await apiGet<{ items: Array<{ qrUuid: string }> }>(
      '/alumnos?q=alumno-1@test.com',
      token,
    );
    const qrUuid = alumnos.items[0]!.qrUuid;
    // Evento nuevo para evitar "ya existe".
    const evento = await apiPost<{ id: string }>('/eventos', token, {
      nombre: `Evento E2E ${Date.now()}`,
      tipo: 'cultural',
      carreraId: null,
      fechaInicio: '2026-01-01T00:00:00.000Z',
      fechaFin: '2030-12-31T00:00:00.000Z',
      horasOtorgadas: 1,
    });

    await login(page, 'tomador@test.com');
    await page.goto('/asistencia');
    await page.getByLabel('Evento').selectOption(evento.id);
    await page.getByLabel('QR del alumno (UUID)').fill(qrUuid);
    await page.getByRole('button', { name: 'Registrar asistencia' }).click();
    await expect(page.getByText('Asistencia registrada correctamente.')).toBeVisible();
  });

  test('Alumno responde una encuesta pendiente', async ({ page }) => {
    const token = await apiLogin('admin@test.com');
    const encuesta = await apiPost<{ id: string; titulo: string }>('/encuestas', token, {
      titulo: `Encuesta E2E ${Date.now()}`,
      descripcion: 'Encuesta E2E',
      schema: [
        {
          id: 'q1',
          tipo: 'opcion_multiple',
          titulo: '¿Opción?',
          opciones: ['A', 'B'],
          requerida: true,
        },
        { id: 'q2', tipo: 'texto', titulo: 'Comentario', requerida: false },
      ],
      alcance: 'facultad',
      carreraId: null,
      fechaInicio: '2026-01-01T00:00:00.000Z',
      fechaFin: '2030-12-31T00:00:00.000Z',
    });

    await login(page, 'alumno-1@test.com');
    await page.goto('/alumno/encuestas');
    await page
      .getByRole('heading', { name: encuesta.titulo })
      .locator('xpath=ancestor::div[contains(@class, "rounded-lg")][1]')
      .getByRole('button', { name: 'Responder' })
      .click();
    await page.getByLabel('A', { exact: true }).check();
    await page.getByLabel('Comentario').fill('Respuesta E2E');
    await page.getByRole('button', { name: 'Enviar respuestas' }).click();
    await expect(page.getByText(encuesta.titulo)).toHaveCount(0);
  });
});
