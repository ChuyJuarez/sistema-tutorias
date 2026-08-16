import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';

export interface FilaTabular {
  [columna: string]: string;
}

export const COLUMNAS_IMPORTACION = [
  'nombre',
  'apellidos',
  'correo',
  'matricula',
  'semestreInicial',
  'carrera',
];

/** Genera un buffer .xlsx con la plantilla de importación de alumnos. */
export async function crearLibroPlantilla(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Alumnos');
  sheet.columns = COLUMNAS_IMPORTACION.map((c) => ({ header: c, key: c, width: 22 }));
  sheet.addRow({
    nombre: 'Juan',
    apellidos: 'Pérez',
    correo: 'juan.perez@test.com',
    matricula: '2026-001',
    semestreInicial: 1,
    carrera: 'Ingeniería en Sistemas',
  });
  sheet.getRow(1).font = { bold: true };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Convierte un archivo .xlsx o .csv a filas clave/valor. */
export async function parsearArchivoAlumnos(
  buffer: Buffer,
  filename: string,
): Promise<FilaTabular[]> {
  if (filename.toLowerCase().endsWith('.csv')) {
    const text = buffer.toString('utf8');
    const records = parse(text, { columns: true, skip_empty_lines: true, trim: true }) as Array<
      Record<string, string>
    >;
    return records.map((r) => r as FilaTabular);
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return [];
  }
  const rows: FilaTabular[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      return; // encabezado
    }
    const values = row.values as Array<unknown>;
    const fila: FilaTabular = {};
    COLUMNAS_IMPORTACION.forEach((col, i) => {
      const value = values[i + 1];
      if (value !== undefined && value !== null) {
        fila[col] = String(value).trim();
      }
    });
    if (Object.keys(fila).length > 0) {
      rows.push(fila);
    }
  });
  return rows;
}

/** Genera un buffer .xlsx con el resultado de la importación (correo + contraseña temporal). */
export async function crearLibroResultadoImportacion(
  creados: Array<{ matricula: string; correo: string; contrasenaTemporal: string }>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Resultado');
  sheet.columns = [
    { header: 'matricula', key: 'matricula', width: 18 },
    { header: 'correo', key: 'correo', width: 30 },
    { header: 'contrasena_temporal', key: 'contrasenaTemporal', width: 26 },
  ];
  sheet.getRow(1).font = { bold: true };
  creados.forEach((c) => sheet.addRow(c));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Genera un buffer .xlsx con el listado de alumnos (para reporte, sin contraseñas). */
export async function crearLibroExportacionAlumnos(
  filas: Array<Record<string, string | number>>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Alumnos');
  if (filas.length > 0) {
    sheet.columns = Object.keys(filas[0]!).map((k) => ({ header: k, key: k, width: 24 }));
  }
  sheet.getRow(1).font = { bold: true };
  filas.forEach((f) => sheet.addRow(f));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
