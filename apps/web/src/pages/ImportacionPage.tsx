import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type {
  FilaCalificacionError,
  FilaCalificacionImportada,
  FilaImportacionCreada,
  FilaImportacionError,
} from '@sistema-tutorias/shared';

import {
  apiDescargarPlantilla,
  apiDescargarPlantillaCalificaciones,
  apiDescargarResultado,
  apiExportarAlumnos,
  apiExportarCalificaciones,
  apiImportarAlumnos,
  apiImportarCalificaciones,
  apiListCarreras,
  apiListMaterias,
  apiListPeriodos,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, inputCls } from '../components/ui';

export default function ImportacionPage() {
  const user = useAuthStore((s) => s.user);
  const esCC = Boolean(user?.carreraCoordinada);
  const carreraCC = user?.carreraCoordinada?.id ?? '';

  const [seccion, setSeccion] = useState<'alumnos' | 'calificaciones'>('alumnos');

  // ----- Alumnos -----
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creados, setCreados] = useState<FilaImportacionCreada[]>([]);
  const [errores, setErrores] = useState<FilaImportacionError[]>([]);
  const [resultadoId, setResultadoId] = useState<string | null>(null);
  const [filtrosExport, setFiltrosExport] = useState({ carrera: '', semestre: '', estado: '' });

  // ----- Calificaciones -----
  const [archivoCal, setArchivoCal] = useState<File | null>(null);
  const [cargandoCal, setCargandoCal] = useState(false);
  const [filasCal, setFilasCal] = useState<FilaCalificacionImportada[]>([]);
  const [erroresCal, setErroresCal] = useState<FilaCalificacionError[]>([]);
  const [resumenCal, setResumenCal] = useState<{ creadas: number; actualizadas: number } | null>(
    null,
  );
  const [filtrosCal, setFiltrosCal] = useState({
    carrera: '',
    materia: '',
    periodoAcademico: '',
    matricula: '',
  });

  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });
  const { data: periodos } = useQuery({ queryKey: ['periodos'], queryFn: apiListPeriodos });
  const { data: materias } = useQuery({
    queryKey: ['materias', filtrosCal.carrera || carreraCC],
    queryFn: () => apiListMaterias(filtrosCal.carrera || carreraCC),
    enabled: seccion === 'calificaciones' && Boolean(filtrosCal.carrera || carreraCC),
  });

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
        carrera: esCC ? carreraCC : filtrosExport.carrera || undefined,
        semestre: filtrosExport.semestre ? Number(filtrosExport.semestre) : undefined,
        estado: filtrosExport.estado || undefined,
      });
    } catch (e) {
      onError(e);
    }
  };

  const importarCal = async () => {
    if (!archivoCal) return;
    setCargandoCal(true);
    setError(null);
    try {
      const res = await apiImportarCalificaciones(archivoCal);
      setFilasCal(res.filas);
      setErroresCal(res.errores);
      setResumenCal({ creadas: res.creadas, actualizadas: res.actualizadas });
    } catch (e) {
      onError(e);
    } finally {
      setCargandoCal(false);
    }
  };

  const exportarCal = async () => {
    try {
      await apiExportarCalificaciones({
        carrera: esCC ? carreraCC : filtrosCal.carrera || undefined,
        materia: filtrosCal.materia || undefined,
        periodoAcademico: filtrosCal.periodoAcademico || undefined,
        matricula: filtrosCal.matricula || undefined,
      });
    } catch (e) {
      onError(e);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Importar / exportar</h1>

      <div className="mt-4 flex gap-2 border-b border-line">
        {(['alumnos', 'calificaciones'] as const).map((s) => (
          <button
            key={s}
            className={`rounded-t px-4 py-2 text-sm ${
              seccion === s
                ? 'bg-elevated text-fg'
                : 'text-subtle hover:bg-elevated hover:text-fg'
            }`}
            onClick={() => setSeccion(s)}
          >
            {s === 'alumnos' ? 'Alumnos' : 'Calificaciones'}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      {seccion === 'alumnos' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-lg border border-line bg-surface p-6">
            <h2 className="text-lg font-semibold">Importación masiva de alumnos</h2>
            <p className="mt-1 text-sm text-subtle">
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
                className="block w-full text-sm text-fg file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:text-on-primary"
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
                  <h3 className="text-sm font-semibold text-success">
                    Creados correctamente ({creados.length})
                  </h3>
                  <table className="mt-2 w-full text-xs">
                    <thead className="text-left text-subtle">
                      <tr>
                        <th className="py-1">Fila</th>
                        <th className="py-1">Matrícula</th>
                        <th className="py-1">Correo</th>
                        <th className="py-1">Contraseña temporal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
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
                    <h3 className="text-sm font-semibold text-danger">
                      Filas con error ({errores.length})
                    </h3>
                    <table className="mt-2 w-full text-xs">
                      <thead className="text-left text-subtle">
                        <tr>
                          <th className="py-1">Fila</th>
                          <th className="py-1">Motivo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {errores.map((e) => (
                          <tr key={e.fila}>
                            <td className="py-1">{e.fila}</td>
                            <td className="py-1 text-danger">{e.motivo}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-6">
            <h2 className="text-lg font-semibold">Exportación de alumnos</h2>
            <p className="mt-1 text-sm text-subtle">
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
            <button type="button" className={`${btnPrimario} mt-4`} onClick={exportar}>
              Exportar .xlsx
            </button>
          </section>
        </div>
      )}

      {seccion === 'calificaciones' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-lg border border-line bg-surface p-6">
            <h2 className="text-lg font-semibold">Importación masiva de calificaciones</h2>
            <p className="mt-1 text-sm text-subtle">
              Sube un archivo .xlsx o .csv con las columnas: matricula, carrera, materia,
              periodoAcademico, valor. La matrícula identifica al alumno en cada fila.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnSecundario}
                onClick={() => apiDescargarPlantillaCalificaciones().catch(onError)}
              >
                Descargar plantilla
              </button>
            </div>
            <div className="mt-4">
              <input
                type="file"
                accept=".xlsx,.csv"
                className="block w-full text-sm text-fg file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:text-on-primary"
                onChange={(e) => setArchivoCal(e.target.files?.[0] ?? null)}
              />
            </div>
            <button
              type="button"
              className={`${btnPrimario} mt-4`}
              disabled={!archivoCal || cargandoCal}
              onClick={importarCal}
            >
              {cargandoCal ? 'Procesando…' : 'Importar'}
            </button>

            {resumenCal && (
              <div className="mt-6 space-y-4">
                <div className="flex gap-4 text-sm">
                  <span className="text-success">Creadas: {resumenCal.creadas}</span>
                  <span className="text-info">Actualizadas: {resumenCal.actualizadas}</span>
                  <span className="text-danger">Errores: {erroresCal.length}</span>
                </div>
                {filasCal.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-success">
                      Filas procesadas ({filasCal.length})
                    </h3>
                    <table className="mt-2 w-full text-xs">
                      <thead className="text-left text-subtle">
                        <tr>
                          <th className="py-1">Fila</th>
                          <th className="py-1">Matrícula</th>
                          <th className="py-1">Materia</th>
                          <th className="py-1">Periodo</th>
                          <th className="py-1">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {filasCal.map((c) => (
                          <tr key={c.fila}>
                            <td className="py-1">{c.fila}</td>
                            <td className="py-1">{c.matricula}</td>
                            <td className="py-1">{c.materia}</td>
                            <td className="py-1">{c.periodo}</td>
                            <td className="py-1 font-semibold">{c.valor}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {erroresCal.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-danger">
                      Filas con error ({erroresCal.length})
                    </h3>
                    <table className="mt-2 w-full text-xs">
                      <thead className="text-left text-subtle">
                        <tr>
                          <th className="py-1">Fila</th>
                          <th className="py-1">Matrícula</th>
                          <th className="py-1">Motivo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {erroresCal.map((e) => (
                          <tr key={e.fila}>
                            <td className="py-1">{e.fila}</td>
                            <td className="py-1">{e.matricula}</td>
                            <td className="py-1 text-danger">{e.motivo}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-6">
            <h2 className="text-lg font-semibold">Exportación de calificaciones</h2>
            <p className="mt-1 text-sm text-subtle">
              Descarga las calificaciones como .xlsx. El alcance se respeta según tu rol (un
              Coordinador de Carrera solo exporta su propia carrera).
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {!esCC && (
                <select
                  className={inputCls}
                  value={filtrosCal.carrera}
                  onChange={(e) =>
                    setFiltrosCal({ ...filtrosCal, carrera: e.target.value, materia: '' })
                  }
                >
                  <option value="">Todas las carreras</option>
                  {carreras?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              )}
              <select
                className={inputCls}
                value={filtrosCal.materia}
                onChange={(e) => setFiltrosCal({ ...filtrosCal, materia: e.target.value })}
              >
                <option value="">Todas las materias</option>
                {materias?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
              <select
                className={inputCls}
                value={filtrosCal.periodoAcademico}
                onChange={(e) => setFiltrosCal({ ...filtrosCal, periodoAcademico: e.target.value })}
              >
                <option value="">Todos los periodos</option>
                {periodos?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
              <input
                className={inputCls}
                placeholder="Matrícula (parcial)"
                value={filtrosCal.matricula}
                onChange={(e) => setFiltrosCal({ ...filtrosCal, matricula: e.target.value })}
              />
            </div>
            <button type="button" className={`${btnPrimario} mt-4`} onClick={exportarCal}>
              Exportar .xlsx
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
