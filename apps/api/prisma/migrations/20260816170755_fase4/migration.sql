-- CreateTable
CREATE TABLE "historial_alumno" (
    "id" TEXT NOT NULL,
    "alumnoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "registradoPorUserId" TEXT NOT NULL,
    "nivelConfidencialidad" TEXT NOT NULL DEFAULT 'normal',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historial_alumno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historial_acceso_log" (
    "id" TEXT NOT NULL,
    "historialId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accion" TEXT NOT NULL,

    CONSTRAINT "historial_acceso_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "historial_alumno_alumnoId_idx" ON "historial_alumno"("alumnoId");

-- CreateIndex
CREATE INDEX "historial_alumno_tipo_idx" ON "historial_alumno"("tipo");

-- CreateIndex
CREATE INDEX "historial_acceso_log_historialId_idx" ON "historial_acceso_log"("historialId");

-- AddForeignKey
ALTER TABLE "historial_alumno" ADD CONSTRAINT "historial_alumno_alumnoId_fkey" FOREIGN KEY ("alumnoId") REFERENCES "alumnos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_alumno" ADD CONSTRAINT "historial_alumno_registradoPorUserId_fkey" FOREIGN KEY ("registradoPorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_acceso_log" ADD CONSTRAINT "historial_acceso_log_historialId_fkey" FOREIGN KEY ("historialId") REFERENCES "historial_alumno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_acceso_log" ADD CONSTRAINT "historial_acceso_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
