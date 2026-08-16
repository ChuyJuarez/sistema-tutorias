-- AlterTable
ALTER TABLE "alumnos" ADD COLUMN     "estado" TEXT NOT NULL DEFAULT 'activo';

-- AlterTable
ALTER TABLE "carreras" ADD COLUMN     "activa" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "periodos_academicos" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaFin" TIMESTAMP(3) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'planeado',
    "avanceSemestreEjecutado" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periodos_academicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ejecutadoPor" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "periodos_academicos_nombre_key" ON "periodos_academicos"("nombre");

-- CreateIndex
CREATE INDEX "password_reset_log_userId_idx" ON "password_reset_log"("userId");

-- CreateIndex
CREATE INDEX "alumnos_carreraId_idx" ON "alumnos"("carreraId");

-- CreateIndex
CREATE INDEX "alumnos_estado_idx" ON "alumnos"("estado");

-- AddForeignKey
ALTER TABLE "password_reset_log" ADD CONSTRAINT "password_reset_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_log" ADD CONSTRAINT "password_reset_log_ejecutadoPor_fkey" FOREIGN KEY ("ejecutadoPor") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
