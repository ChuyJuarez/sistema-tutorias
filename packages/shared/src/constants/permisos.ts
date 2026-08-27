export interface DefinicionPermiso {
  recurso: string;
  accion: string;
  descripcion: string;
}

export const PERMISOS = {
  auth: {
    cambiarPasswordPropia: 'auth.cambiar_password_propia',
  },
  usuarios: {
    crear: 'usuarios.crear',
    editar: 'usuarios.editar',
    eliminar: 'usuarios.eliminar',
    ver: 'usuarios.ver',
    restablecerPassword: 'usuarios.restablecer_password',
  },
  carreras: {
    crear: 'carreras.crear',
    editar: 'carreras.editar',
    eliminar: 'carreras.eliminar',
    ver: 'carreras.ver',
  },
  roles: {
    gestionar: 'roles.gestionar',
  },
  tutores: {
    gestionar: 'tutores.gestionar',
  },
  alumnos: {
    editar: 'alumnos.editar',
    ver: 'alumnos.ver',
    importar: 'alumnos.importar',
    exportar: 'alumnos.exportar',
  },
  periodos: {
    gestionar: 'periodos.gestionar',
  },
  tutoria: {
    registrar: 'tutoria.registrar',
    ver: 'tutoria.ver',
  },
  historial: {
    ver: 'historial.ver',
    verPsicologico: 'historial.ver_psicologico',
    registrar: 'historial.registrar',
    auditar: 'historial.auditar',
  },
  eventos: {
    gestionar: 'eventos.gestionar',
    tomarAsistencia: 'eventos.tomar_asistencia',
  },
  encuestas: {
    gestionar: 'encuestas.gestionar',
    responder: 'encuestas.responder',
    verAgregados: 'encuestas.ver_agregados',
  },
  materias: {
    gestionar: 'materias.gestionar',
  },
  calificaciones: {
    ver: 'calificaciones.ver',
    editar: 'calificaciones.editar',
  },
  reportes: {
    ver: 'reportes.ver',
  },
} as const;

type Recurso = keyof typeof PERMISOS;
type Accion<R extends Recurso> = keyof (typeof PERMISOS)[R];

/** Unión de todos los nombres de permiso existentes (ej. 'carreras.crear'). */
export type NombrePermiso = { [R in Recurso]: (typeof PERMISOS)[R][Accion<R>] }[Recurso];

/** Catálogo completo usado por el seed de la API. */
export const CATALOGO_PERMISOS: DefinicionPermiso[] = [
  {
    recurso: 'auth',
    accion: 'cambiar_password_propia',
    descripcion: 'Cambiar su propia contraseña',
  },
  { recurso: 'usuarios', accion: 'crear', descripcion: 'Crear usuarios' },
  { recurso: 'usuarios', accion: 'editar', descripcion: 'Editar usuarios' },
  { recurso: 'usuarios', accion: 'eliminar', descripcion: 'Eliminar o desactivar usuarios' },
  { recurso: 'usuarios', accion: 'ver', descripcion: 'Consultar usuarios' },
  {
    recurso: 'usuarios',
    accion: 'restablecer_password',
    descripcion: 'Restablecer contraseña de otros usuarios',
  },
  { recurso: 'carreras', accion: 'crear', descripcion: 'Crear carreras' },
  { recurso: 'carreras', accion: 'editar', descripcion: 'Editar carreras' },
  { recurso: 'carreras', accion: 'eliminar', descripcion: 'Eliminar carreras' },
  { recurso: 'carreras', accion: 'ver', descripcion: 'Consultar carreras' },
  { recurso: 'roles', accion: 'gestionar', descripcion: 'Gestionar roles y permisos' },
  { recurso: 'tutores', accion: 'gestionar', descripcion: 'Asignar tutores a carreras' },
  { recurso: 'alumnos', accion: 'editar', descripcion: 'Editar datos de alumnos' },
  { recurso: 'alumnos', accion: 'ver', descripcion: 'Consultar alumnos' },
  { recurso: 'alumnos', accion: 'importar', descripcion: 'Importar alumnos de forma masiva' },
  { recurso: 'alumnos', accion: 'exportar', descripcion: 'Exportar listas de alumnos' },
  {
    recurso: 'periodos',
    accion: 'gestionar',
    descripcion: 'Gestionar periodos académicos y avance de semestre',
  },
  { recurso: 'tutoria', accion: 'registrar', descripcion: 'Registrar sesiones de tutoría' },
  { recurso: 'tutoria', accion: 'ver', descripcion: 'Consultar sesiones de tutoría' },
  { recurso: 'historial', accion: 'ver', descripcion: 'Consultar historial académico' },
  {
    recurso: 'historial',
    accion: 'ver_psicologico',
    descripcion: 'Consultar historial psicológico (confidencial)',
  },
  { recurso: 'historial', accion: 'registrar', descripcion: 'Registrar entradas de historial' },
  {
    recurso: 'historial',
    accion: 'auditar',
    descripcion: 'Consultar el log de accesos al historial (auditoría)',
  },
  { recurso: 'eventos', accion: 'gestionar', descripcion: 'Gestionar eventos' },
  {
    recurso: 'eventos',
    accion: 'tomar_asistencia',
    descripcion: 'Tomar asistencia a eventos por QR',
  },
  { recurso: 'encuestas', accion: 'gestionar', descripcion: 'Gestionar encuestas' },
  { recurso: 'encuestas', accion: 'responder', descripcion: 'Responder encuestas' },
  { recurso: 'encuestas', accion: 'ver_agregados', descripcion: 'Ver agregados de encuestas' },
  { recurso: 'materias', accion: 'gestionar', descripcion: 'Gestionar materias de las carreras' },
  {
    recurso: 'calificaciones',
    accion: 'ver',
    descripcion: 'Consultar calificaciones de alumnos',
  },
  {
    recurso: 'calificaciones',
    accion: 'editar',
    descripcion: 'Registrar y editar calificaciones de alumnos',
  },
  { recurso: 'reportes', accion: 'ver', descripcion: 'Ver reportes y dashboards' },
];

/** Permisos asignados a cada rol (clave: nombre de rol, valor: permisos). */
export const PERMISOS_POR_ROL: Record<string, string[]> = {
  admin: CATALOGO_PERMISOS.map((p) => `${p.recurso}.${p.accion}`),
  coordinador_general: [
    PERMISOS.auth.cambiarPasswordPropia,
    PERMISOS.usuarios.crear,
    PERMISOS.usuarios.editar,
    PERMISOS.usuarios.eliminar,
    PERMISOS.usuarios.ver,
    PERMISOS.usuarios.restablecerPassword,
    PERMISOS.carreras.crear,
    PERMISOS.carreras.editar,
    PERMISOS.carreras.eliminar,
    PERMISOS.carreras.ver,
    PERMISOS.tutores.gestionar,
    PERMISOS.alumnos.editar,
    PERMISOS.alumnos.ver,
    PERMISOS.alumnos.importar,
    PERMISOS.alumnos.exportar,
    PERMISOS.periodos.gestionar,
    PERMISOS.tutoria.ver,
    PERMISOS.historial.ver,
    PERMISOS.historial.verPsicologico,
    PERMISOS.historial.registrar,
    PERMISOS.historial.auditar,
    PERMISOS.eventos.gestionar,
    PERMISOS.eventos.tomarAsistencia,
    PERMISOS.encuestas.gestionar,
    PERMISOS.encuestas.verAgregados,
    PERMISOS.materias.gestionar,
    PERMISOS.calificaciones.ver,
    PERMISOS.calificaciones.editar,
    PERMISOS.reportes.ver,
  ],
  coordinador_carrera: [
    PERMISOS.auth.cambiarPasswordPropia,
    PERMISOS.usuarios.crear,
    PERMISOS.usuarios.editar,
    PERMISOS.usuarios.ver,
    PERMISOS.usuarios.restablecerPassword,
    PERMISOS.carreras.ver,
    PERMISOS.tutores.gestionar,
    PERMISOS.alumnos.editar,
    PERMISOS.alumnos.ver,
    PERMISOS.alumnos.importar,
    PERMISOS.alumnos.exportar,
    PERMISOS.tutoria.ver,
    PERMISOS.historial.ver,
    PERMISOS.historial.verPsicologico,
    PERMISOS.historial.registrar,
    PERMISOS.eventos.gestionar,
    PERMISOS.encuestas.responder,
    PERMISOS.encuestas.verAgregados,
    PERMISOS.materias.gestionar,
    PERMISOS.calificaciones.ver,
    PERMISOS.calificaciones.editar,
    PERMISOS.reportes.ver,
  ],
  tutor: [
    PERMISOS.auth.cambiarPasswordPropia,
    PERMISOS.alumnos.ver,
    PERMISOS.tutoria.registrar,
    PERMISOS.tutoria.ver,
    PERMISOS.historial.ver,
    PERMISOS.historial.verPsicologico,
    PERMISOS.historial.registrar,
    PERMISOS.calificaciones.ver,
    PERMISOS.calificaciones.editar,
  ],
  alumno: [
    PERMISOS.auth.cambiarPasswordPropia,
    PERMISOS.encuestas.responder,
    PERMISOS.calificaciones.ver,
  ],
  tomador_asistencia: [PERMISOS.auth.cambiarPasswordPropia, PERMISOS.eventos.tomarAsistencia],
};

export const ROLES_BASE = [
  { nombre: 'admin', descripcion: 'Administrador del sistema' },
  { nombre: 'coordinador_general', descripcion: 'Coordinador General de Tutorías' },
  { nombre: 'coordinador_carrera', descripcion: 'Coordinador de Carrera' },
  { nombre: 'tutor', descripcion: 'Tutor' },
  { nombre: 'alumno', descripcion: 'Alumno' },
  { nombre: 'tomador_asistencia', descripcion: 'Tomador de Asistencia (eventos)' },
];
