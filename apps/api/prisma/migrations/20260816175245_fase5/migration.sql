-- CreateTable
CREATE TABLE "eventos" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "carreraId" TEXT,
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaFin" TIMESTAMP(3) NOT NULL,
    "horasOtorgadas" DOUBLE PRECISION NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoPorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asistencias_evento" (
    "id" TEXT NOT NULL,
    "eventoId" TEXT NOT NULL,
    "alumnoId" TEXT NOT NULL,
    "fechaHoraLocal" TIMESTAMP(3) NOT NULL,
    "fechaHoraServidor" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registradoPorUserId" TEXT NOT NULL,
    "origen" TEXT NOT NULL DEFAULT 'online',
    "syncUuid" TEXT NOT NULL,

    CONSTRAINT "asistencias_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuraciones" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "valorJson" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuraciones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_tipo_idx" ON "eventos"("tipo");

-- CreateIndex
CREATE INDEX "asistencias_evento_eventoId_idx" ON "asistencias_evento"("eventoId");

-- CreateIndex
CREATE INDEX "asistencias_evento_alumnoId_idx" ON "asistencias_evento"("alumnoId");

-- CreateIndex
CREATE UNIQUE INDEX "asistencias_evento_eventoId_alumnoId_syncUuid_key" ON "asistencias_evento"("eventoId", "alumnoId", "syncUuid");

-- CreateIndex
CREATE UNIQUE INDEX "configuraciones_clave_key" ON "configuraciones"("clave");

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_carreraId_fkey" FOREIGN KEY ("carreraId") REFERENCES "carreras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_creadoPorUserId_fkey" FOREIGN KEY ("creadoPorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias_evento" ADD CONSTRAINT "asistencias_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias_evento" ADD CONSTRAINT "asistencias_evento_alumnoId_fkey" FOREIGN KEY ("alumnoId") REFERENCES "alumnos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias_evento" ADD CONSTRAINT "asistencias_evento_registradoPorUserId_fkey" FOREIGN KEY ("registradoPorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
