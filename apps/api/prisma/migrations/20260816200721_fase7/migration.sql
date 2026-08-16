-- CreateTable
CREATE TABLE "encuestas" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "schemaJson" TEXT NOT NULL,
    "alcance" TEXT NOT NULL DEFAULT 'facultad',
    "carreraId" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaFin" TIMESTAMP(3) NOT NULL,
    "creadaPorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "encuestas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "respuestas_encuesta" (
    "id" TEXT NOT NULL,
    "encuestaId" TEXT NOT NULL,
    "alumnoId" TEXT NOT NULL,
    "respuestasJson" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "respuestas_encuesta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "encuestas_alcance_idx" ON "encuestas"("alcance");

-- CreateIndex
CREATE INDEX "encuestas_activa_idx" ON "encuestas"("activa");

-- CreateIndex
CREATE INDEX "respuestas_encuesta_alumnoId_idx" ON "respuestas_encuesta"("alumnoId");

-- CreateIndex
CREATE UNIQUE INDEX "respuestas_encuesta_encuestaId_alumnoId_key" ON "respuestas_encuesta"("encuestaId", "alumnoId");

-- AddForeignKey
ALTER TABLE "encuestas" ADD CONSTRAINT "encuestas_carreraId_fkey" FOREIGN KEY ("carreraId") REFERENCES "carreras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encuestas" ADD CONSTRAINT "encuestas_creadaPorUserId_fkey" FOREIGN KEY ("creadaPorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respuestas_encuesta" ADD CONSTRAINT "respuestas_encuesta_encuestaId_fkey" FOREIGN KEY ("encuestaId") REFERENCES "encuestas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respuestas_encuesta" ADD CONSTRAINT "respuestas_encuesta_alumnoId_fkey" FOREIGN KEY ("alumnoId") REFERENCES "alumnos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
