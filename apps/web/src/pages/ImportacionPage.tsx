import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type { FilaImportacionCreada, FilaImportacionError } from '@sistema-tutorias/shared';

import {
  apiDescargarPlantilla,
  apiDescargarResultado,
  apiExportarAlumnos,
  apiImportarAlumnos,
  apiListCarreras,
} from '../lib/api';
import { Alerta, btnPrimario, btnSecundario, inputCls } from '../components/ui';

export default function ImportacionPage() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creados, setCreados] = useState<FilaImportacionCreada[]>([]);
  const [errores, setErrores] = useState<FilaImportacionError[]>([]);
  const [resultadoId, setResultadoId] = useState<string | null>(null);
  const [filtrosExport, setFiltrosExport] = useState({ carrera: '', semestre: '', estado: '' });
  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });

  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const importar = async () => {
    if (!archivo) return;
    setCargando(true);
    setError(null);
    try {
      const res = await apiImportarAlumnos(archivo);
      setCreados(res.resumen.creados);
      setErrores(res.resumen.errores);
      setResultadoId(res.resultadoId);
    } catch (e) {
      onError(e);
    } finally {
      setCargando(false);
    }
  };

  const exportar = async () => {
    try {
      await apiExportarAlumnos({
        carrera: filtrosExport.carrera || undefined,
        semestre: filtrosExport.semestre ? Number(filtrosExport.semestre) : undefined,
        estado: filtrosExport.estado || undefined,
      });
    } catch (e) {
      onError(e);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Importar / exportar alumnos</h1>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-semibold">Importación masiva</h2>
          <p className="mt-1 text-sm text-slate-400">
            Sube un archivo .xlsx o .csv con las columnas de la plantilla.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={btnSecundario}
              onClick={() => apiDescargarPlantilla().catch(onError)}
            >
              Descargar plantilla
            </button>
          </div>
          <div className="mt-4">
            <input
              type="file"
              accept=".xlsx,.csv"
              className="block w-full text-sm text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-sm file:text-white"
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            />
          </div>
          <button
            type="button"
            className={`${btnPrimario} mt-4`}
            disabled={!archivo || cargando}
            onClick={importar}
          >
            {cargando ? 'Procesando…' : 'Importar'}
          </button>

          {(creados.length > 0 || errores.length > 0) && (
            <div className="mt-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-emerald-300">
                  Creados correctamente ({creados.length})
                </h3>
                <table className="mt-2 w-full text-xs">
                  <thead className="text-left text-slate-400">
                    <tr>
                      <th className="py-1">Fila</th>
                      <th className="py-1">Matrícula</th>
                      <th className="py-1">Correo</th>
                      <th className="py-1">Contraseña temporal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {creados.map((c) => (
                      <tr key={c.fila}>
                        <td className="py-1">{c.fila}</td>
                        <td className="py-1">{c.matricula}</td>
                        <td className="py-1">{c.correo}</td>
                        <td className="py-1 font-mono">{c.contrasenaTemporal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {resultadoId && (
                  <button
                    type="button"
                    className={`${btnSecundario} mt-2`}
                    onClick={() => apiDescargarResultado(resultadoId).catch(onError)}
                  >
                    Descargar .xlsx con contraseñas
                  </button>
                )}
              </div>
              {errores.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-red-300">
                    Filas con error ({errores.length})
                  </h3>
                  <table className="mt-2 w-full text-xs">
                    <thead className="text-left text-slate-400">
                      <tr>
                        <th className="py-1">Fila</th>
                        <th className="py-1">Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {errores.map((e) => (
                        <tr key={e.fila}>
                          <td className="py-1">{e.fila}</td>
                          <td className="py-1 text-red-200">{e.motivo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-semibold">Exportación para reporte</h2>
          <p className="mt-1 text-sm text-slate-400">
            Descarga el listado de alumnos (sin contraseñas) como .xlsx.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <select
              className={inputCls}
              value={filtrosExport.carrera}
              onChange={(e) => setFiltrosExport({ ...filtrosExport, carrera: e.target.value })}
            >
              <option value="">Todas las carreras</option>
              {carreras?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <select
              className={inputCls}
              value={filtrosExport.semestre}
              onChange={(e) => setFiltrosExport({ ...filtrosExport, semestre: e.target.value })}
            >
              <option value="">Todos los semestres</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className={inputCls}
              value={filtrosExport.estado}
              onChange={(e) => setFiltrosExport({ ...filtrosExport, estado: e.target.value })}
            >
              <option value="">Todos los estados</option>
              <option value="activo">activo</option>
              <option value="baja">baja</option>
              <option value="egresado">egresado</option>
            </select>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Para filtros por carrera consulta el listado de alumnos de esta pantalla.
          </p>
          <button type="button" className={`${btnPrimario} mt-4`} onClick={exportar}>
            Exportar .xlsx
          </button>
        </section>
      </div>
    </div>
  );
}
