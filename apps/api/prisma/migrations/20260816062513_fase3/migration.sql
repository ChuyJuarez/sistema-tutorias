-- CreateTable
CREATE TABLE "sesiones_tutoria" (
    "id" TEXT NOT NULL,
    "alumnoId" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "modalidad" TEXT NOT NULL DEFAULT 'presencial',
    "motivo" TEXT NOT NULL,
    "notas" TEXT NOT NULL,
    "planSeguimiento" TEXT NOT NULL,
    "proximaCitaFecha" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesiones_tutoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sesiones_tutoria_alumnoId_idx" ON "sesiones_tutoria"("alumnoId");

-- CreateIndex
CREATE INDEX "sesiones_tutoria_tutorId_idx" ON "sesiones_tutoria"("tutorId");

-- CreateIndex
CREATE INDEX "sesiones_tutoria_fecha_idx" ON "sesiones_tutoria"("fecha");

-- AddForeignKey
ALTER TABLE "sesiones_tutoria" ADD CONSTRAINT "sesiones_tutoria_alumnoId_fkey" FOREIGN KEY ("alumnoId") REFERENCES "alumnos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_tutoria" ADD CONSTRAINT "sesiones_tutoria_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
