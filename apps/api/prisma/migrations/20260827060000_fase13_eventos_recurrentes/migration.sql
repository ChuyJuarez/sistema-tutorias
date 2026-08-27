-- AddColumn "fecha" (día natural, solo fecha) a asistencias_evento.
-- Se agrega primero como nullable para poder rellenar los registros existentes
-- a partir de fechaHoraLocal (que Prisma guarda como TIMESTAMP sin zona horaria,
-- en UTC). El backfill usa el día UTC para que coincida con el cálculo del servidor
-- (startOfDay UTC de fechaHoraLocal) y no cambie la semántica de datos previos.
ALTER TABLE "asistencias_evento" ADD COLUMN "fecha" DATE;

UPDATE "asistencias_evento"
SET "fecha" = ("fechaHoraLocal" AT TIME ZONE 'UTC')::date;

ALTER TABLE "asistencias_evento" ALTER COLUMN "fecha" SET NOT NULL;

-- AlterTable eventos: recurrencia
ALTER TABLE "eventos"
ADD COLUMN "diasSemana" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "esRecurrente" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex: una sola asistencia contable por alumno/evento/día natural.
-- No afecta la idempotencia por syncUuid (índice único existente se mantiene).
CREATE UNIQUE INDEX "asistencias_evento_eventoId_alumnoId_fecha_key"
  ON "asistencias_evento"("eventoId", "alumnoId", "fecha");
