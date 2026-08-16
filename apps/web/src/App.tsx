import { useEffect, useRef, useState } from 'react';

import { Navigate, Route, Routes } from 'react-router-dom';

import { PERMISOS } from '@sistema-tutorias/shared';

import { RequireAuth } from './components/RequireAuth';
import { RequirePermission } from './components/RequirePermission';
import { RoleLayout, type NavItem } from './layouts';
import { restoreSession } from './lib/auth-restore';
import { dashboardPath } from './lib/dashboard';
import { useAuthStore } from './store/auth';
import ChangePasswordPage from './pages/ChangePasswordPage';
import { NotFoundPage } from './pages/errors';
import LoginPage from './pages/LoginPage';
import MiCuentaPage from './pages/MiCuentaPage';
import CarrerasPage from './pages/CarrerasPage';
import UsuariosPage from './pages/UsuariosPage';
import AlumnosPage from './pages/AlumnosPage';
import ImportacionPage from './pages/ImportacionPage';
import PeriodosPage from './pages/PeriodosPage';
import TutorSesionesPage from './pages/TutorSesionesPage';
import CoordinadorSesionesPage from './pages/CoordinadorSesionesPage';
import AlumnoSesionesPage from './pages/AlumnoSesionesPage';
import EventosPage from './pages/EventosPage';
import AsistenciaPage from './pages/AsistenciaPage';
import AlumnoQrPage from './pages/AlumnoQrPage';
import AlumnoHorasPage from './pages/AlumnoHorasPage';
import EncuestasPage from './pages/EncuestasPage';
import EncuestasAlumnoPage from './pages/EncuestasAlumnoPage';
import DashboardGlobalPage from './pages/DashboardGlobalPage';
import DashboardTutorPage from './pages/DashboardTutorPage';
import DashboardAlumnoPage from './pages/DashboardAlumnoPage';

const NAV_ADMIN: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/carreras', label: 'Carreras' },
  { to: '/admin/usuarios', label: 'Usuarios' },
  { to: '/admin/periodos', label: 'Periodos académicos' },
  { to: '/admin/alumnos', label: 'Alumnos' },
  { to: '/admin/importar', label: 'Importar / Exportar' },
  { to: '/admin/eventos', label: 'Eventos' },
  { to: '/admin/encuestas', label: 'Encuestas' },
  { to: '/admin/sesiones', label: 'Seguimiento de tutorías' },
  { to: '/admin/mi-cuenta', label: 'Mi cuenta' },
];

const NAV_CG: NavItem[] = [
  { to: '/coordinador-general/dashboard', label: 'Dashboard' },
  { to: '/coordinador-general/carreras', label: 'Carreras' },
  { to: '/coordinador-general/usuarios', label: 'Usuarios' },
  { to: '/coordinador-general/periodos', label: 'Periodos académicos' },
  { to: '/coordinador-general/alumnos', label: 'Alumnos' },
  { to: '/coordinador-general/importar', label: 'Importar / Exportar' },
  { to: '/coordinador-general/eventos', label: 'Eventos' },
  { to: '/coordinador-general/encuestas', label: 'Encuestas' },
  { to: '/coordinador-general/sesiones', label: 'Seguimiento de tutorías' },
  { to: '/coordinador-general/mi-cuenta', label: 'Mi cuenta' },
];

const NAV_CC: NavItem[] = [
  { to: '/coordinador-carrera/dashboard', label: 'Dashboard' },
  { to: '/coordinador-carrera/usuarios', label: 'Usuarios' },
  { to: '/coordinador-carrera/alumnos', label: 'Alumnos' },
  { to: '/coordinador-carrera/importar', label: 'Importar / Exportar' },
  { to: '/coordinador-carrera/eventos', label: 'Eventos' },
  { to: '/coordinador-carrera/encuestas', label: 'Encuestas' },
  { to: '/coordinador-carrera/sesiones', label: 'Seguimiento de tutorías' },
  { to: '/coordinador-carrera/mi-cuenta', label: 'Mi cuenta' },
];

const NAV_TUTOR: NavItem[] = [
  { to: '/tutor/dashboard', label: 'Dashboard' },
  { to: '/tutor/sesiones', label: 'Mis sesiones' },
  { to: '/tutor/mi-cuenta', label: 'Mi cuenta' },
];

const NAV_ALUMNO: NavItem[] = [
  { to: '/alumno/dashboard', label: 'Dashboard' },
  { to: '/alumno/sesiones', label: 'Mis sesiones' },
  { to: '/alumno/qr', label: 'Mi QR' },
  { to: '/alumno/horas', label: 'Horas extracurriculares' },
  { to: '/alumno/encuestas', label: 'Encuestas' },
  { to: '/alumno/mi-cuenta', label: 'Mi cuenta' },
];

function RootRedirect() {
  const user = useAuthStore((s) => s.user);
  return <Navigate to={user ? dashboardPath(user) : '/login'} replace />;
}

export default function App() {
  const [restoring, setRestoring] = useState(true);
  const restoredRef = useRef(false);

  useEffect(() => {
    if (restoredRef.current) {
      return;
    }
    restoredRef.current = true;
    restoreSession().finally(() => setRestoring(false));
  }, []);

  if (restoring) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        <p>Cargando…</p>
      </main>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RootRedirect />} />
      <Route
        path="/mi-cuenta"
        element={
          <RequireAuth>
            <MiCuentaPage />
          </RequireAuth>
        }
      />
      <Route
        path="/cambiar-password"
        element={
          <RequireAuth>
            <ChangePasswordPage />
          </RequireAuth>
        }
      />

      <Route
        path="/admin"
        element={
          <RequireAuth>
            <RequirePermission permiso={PERMISOS.usuarios.crear}>
              <RoleLayout nav={NAV_ADMIN} />
            </RequirePermission>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardGlobalPage />} />
        <Route path="carreras" element={<CarrerasPage />} />
        <Route path="usuarios" element={<UsuariosPage />} />
        <Route path="periodos" element={<PeriodosPage />} />
        <Route path="alumnos" element={<AlumnosPage />} />
        <Route path="importar" element={<ImportacionPage />} />
        <Route path="eventos" element={<EventosPage />} />
        <Route path="encuestas" element={<EncuestasPage />} />
        <Route path="sesiones" element={<CoordinadorSesionesPage />} />
        <Route path="mi-cuenta" element={<MiCuentaPage />} />
      </Route>

      <Route
        path="/coordinador-general"
        element={
          <RequireAuth>
            <RequirePermission permiso={PERMISOS.periodos.gestionar}>
              <RoleLayout nav={NAV_CG} />
            </RequirePermission>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardGlobalPage />} />
        <Route path="carreras" element={<CarrerasPage />} />
        <Route path="usuarios" element={<UsuariosPage />} />
        <Route path="periodos" element={<PeriodosPage />} />
        <Route path="alumnos" element={<AlumnosPage />} />
        <Route path="importar" element={<ImportacionPage />} />
        <Route path="eventos" element={<EventosPage />} />
        <Route path="encuestas" element={<EncuestasPage />} />
        <Route path="sesiones" element={<CoordinadorSesionesPage />} />
        <Route path="mi-cuenta" element={<MiCuentaPage />} />
      </Route>

      <Route
        path="/coordinador-carrera"
        element={
          <RequireAuth>
            <RequirePermission permiso={PERMISOS.alumnos.editar}>
              <RoleLayout nav={NAV_CC} />
            </RequirePermission>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardGlobalPage />} />
        <Route path="usuarios" element={<UsuariosPage />} />
        <Route path="alumnos" element={<AlumnosPage />} />
        <Route path="importar" element={<ImportacionPage />} />
        <Route path="eventos" element={<EventosPage />} />
        <Route path="encuestas" element={<EncuestasPage />} />
        <Route path="sesiones" element={<CoordinadorSesionesPage />} />
        <Route path="mi-cuenta" element={<MiCuentaPage />} />
      </Route>

      <Route
        path="/tutor"
        element={
          <RequireAuth>
            <RequirePermission permiso={PERMISOS.tutoria.registrar}>
              <RoleLayout nav={NAV_TUTOR} />
            </RequirePermission>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardTutorPage />} />
        <Route path="sesiones" element={<TutorSesionesPage />} />
        <Route path="mi-cuenta" element={<MiCuentaPage />} />
      </Route>
      <Route
        path="/alumno"
        element={
          <RequireAuth>
            <RequirePermission permiso={PERMISOS.encuestas.responder}>
              <RoleLayout nav={NAV_ALUMNO} />
            </RequirePermission>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardAlumnoPage />} />
        <Route path="sesiones" element={<AlumnoSesionesPage />} />
        <Route path="qr" element={<AlumnoQrPage />} />
        <Route path="horas" element={<AlumnoHorasPage />} />
        <Route path="encuestas" element={<EncuestasAlumnoPage />} />
        <Route path="mi-cuenta" element={<MiCuentaPage />} />
      </Route>
      <Route
        path="/asistencia"
        element={
          <RequireAuth>
            <RequirePermission permiso={PERMISOS.eventos.tomarAsistencia}>
              <AsistenciaPage />
            </RequirePermission>
          </RequireAuth>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
