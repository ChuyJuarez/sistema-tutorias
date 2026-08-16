import type { TopesHoras } from '@sistema-tutorias/shared';

import { prisma } from '../../lib/prisma';

const CLAVE_TOPE_HORAS = 'topeHorasPorTipo';
const VACIO: TopesHoras = { deportivo: null, academico: null, cultural: null };

/** Lee los topes de horas por tipo de evento (null = sin tope). */
export async function getTopesHoras(): Promise<TopesHoras> {
  const row = await prisma.configuracion.findUnique({ where: { clave: CLAVE_TOPE_HORAS } });
  if (!row) {
    return { ...VACIO };
  }
  try {
    return { ...VACIO, ...(JSON.parse(row.valorJson) as Partial<TopesHoras>) };
  } catch {
    return { ...VACIO };
  }
}

/** Guarda los topes de horas por tipo de evento. */
export async function setTopesHoras(topes: TopesHoras): Promise<TopesHoras> {
  await prisma.configuracion.upsert({
    where: { clave: CLAVE_TOPE_HORAS },
    update: { valorJson: JSON.stringify(topes) },
    create: { clave: CLAVE_TOPE_HORAS, valorJson: JSON.stringify(topes) },
  });
  return topes;
}
