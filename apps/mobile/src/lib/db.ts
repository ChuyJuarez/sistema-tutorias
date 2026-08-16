import * as SQLite from 'expo-sqlite';

import type { PendienteLocal } from './sync';

export interface EventoLocal {
  id: string;
  nombre: string;
  tipo: string;
  fechaInicio: string;
  fechaFin: string;
  horasOtorgadas: number;
  activo: number;
  carreraId: string | null;
}

export interface AlumnoLocal {
  id: string;
  qrUuid: string;
  matricula: string;
  nombre: string;
  apellidos: string;
}

export interface AsistenciaLocal {
  id: number;
  eventoId: string;
  qrUuid: string;
  syncUuid: string;
  fechaHoraLocal: string;
  estado: 'pendiente' | 'sincronizado' | 'error';
  motivo: string | null;
  intentos: number;
  creadoEn: string;
}

let db: SQLite.SQLiteDatabase | null = null;

export async function initDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) {
    return db;
  }
  const database = await SQLite.openDatabaseAsync('asistencia.db');
  await database.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS eventos (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      tipo TEXT NOT NULL,
      fechaInicio TEXT NOT NULL,
      fechaFin TEXT NOT NULL,
      horasOtorgadas REAL NOT NULL,
      activo INTEGER NOT NULL DEFAULT 1,
      carreraId TEXT
    );

    CREATE TABLE IF NOT EXISTS alumnos (
      id TEXT PRIMARY KEY,
      qrUuid TEXT NOT NULL,
      matricula TEXT,
      nombre TEXT NOT NULL,
      apellidos TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_alumnos_qr ON alumnos(qrUuid);

    CREATE TABLE IF NOT EXISTS asistencias_pendientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eventoId TEXT NOT NULL,
      qrUuid TEXT NOT NULL,
      syncUuid TEXT NOT NULL,
      fechaHoraLocal TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      motivo TEXT,
      intentos INTEGER NOT NULL DEFAULT 0,
      creadoEn TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_asist_estado ON asistencias_pendientes(estado);
    CREATE INDEX IF NOT EXISTS idx_asist_evento ON asistencias_pendientes(eventoId);
  `);
  db = database;
  return database;
}

async function base(): Promise<SQLite.SQLiteDatabase> {
  return initDb();
}

// ---------- Eventos ----------

export async function reemplazarEventos(eventos: EventoLocal[]): Promise<void> {
  const database = await base();
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM eventos');
    for (const e of eventos) {
      await database.runAsync(
        `INSERT INTO eventos (id, nombre, tipo, fechaInicio, fechaFin, horasOtorgadas, activo, carreraId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          e.id,
          e.nombre,
          e.tipo,
          e.fechaInicio,
          e.fechaFin,
          e.horasOtorgadas,
          e.activo,
          e.carreraId,
        ],
      );
    }
  });
}

export async function listarEventos(): Promise<EventoLocal[]> {
  const database = await base();
  const rows = await database.getAllAsync<EventoLocal>(
    'SELECT * FROM eventos ORDER BY fechaInicio DESC',
  );
  return rows;
}

export async function obtenerEvento(id: string): Promise<EventoLocal | null> {
  const database = await base();
  return (
    (await database.getFirstAsync<EventoLocal>('SELECT * FROM eventos WHERE id = ?', [id])) ?? null
  );
}

// ---------- Alumnos (caché para resolver el nombre del QR) ----------

export async function reemplazarAlumnos(alumnos: AlumnoLocal[]): Promise<void> {
  const database = await base();
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM alumnos');
    for (const a of alumnos) {
      await database.runAsync(
        'INSERT INTO alumnos (id, qrUuid, matricula, nombre, apellidos) VALUES (?, ?, ?, ?, ?)',
        [a.id, a.qrUuid, a.matricula, a.nombre, a.apellidos],
      );
    }
  });
}

export async function buscarAlumnoPorQr(qrUuid: string): Promise<AlumnoLocal | null> {
  const database = await base();
  return (
    (await database.getFirstAsync<AlumnoLocal>('SELECT * FROM alumnos WHERE qrUuid = ?', [
      qrUuid,
    ])) ?? null
  );
}

// ---------- Asistencias pendientes ----------

export async function insertarAsistencia(p: {
  eventoId: string;
  qrUuid: string;
  syncUuid: string;
  fechaHoraLocal: string;
}): Promise<number> {
  const database = await base();
  const res = await database.runAsync(
    `INSERT INTO asistencias_pendientes (eventoId, qrUuid, syncUuid, fechaHoraLocal, estado, creadoEn)
     VALUES (?, ?, ?, ?, 'pendiente', ?)`,
    [p.eventoId, p.qrUuid, p.syncUuid, p.fechaHoraLocal, new Date().toISOString()],
  );
  return res.lastInsertRowId;
}

export async function listarAsistencias(): Promise<AsistenciaLocal[]> {
  const database = await base();
  const rows = await database.getAllAsync<AsistenciaLocal>(
    'SELECT * FROM asistencias_pendientes ORDER BY id DESC',
  );
  return rows;
}

export async function obtenerPendientes(): Promise<PendienteLocal[]> {
  const database = await base();
  return database.getAllAsync<PendienteLocal>(
    "SELECT id, eventoId, qrUuid, syncUuid, fechaHoraLocal FROM asistencias_pendientes WHERE estado = 'pendiente'",
  );
}

export async function marcarSincronizado(id: number): Promise<void> {
  const database = await base();
  await database.runAsync(
    "UPDATE asistencias_pendientes SET estado = 'sincronizado', motivo = NULL WHERE id = ?",
    [id],
  );
}

export async function marcarError(id: number, motivo: string): Promise<void> {
  const database = await base();
  await database.runAsync(
    "UPDATE asistencias_pendientes SET estado = 'error', motivo = ?, intentos = intentos + 1 WHERE id = ?",
    [motivo, id],
  );
}

export async function contarPendientes(): Promise<number> {
  const database = await base();
  const row = await database.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM asistencias_pendientes WHERE estado = 'pendiente'",
  );
  return row?.n ?? 0;
}

export type { PendienteLocal };
