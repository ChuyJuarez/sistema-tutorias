import { Prisma, PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export const userAuthInclude = {
  roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
} satisfies Prisma.UserInclude;

export type UserWithAuth = Prisma.UserGetPayload<{ include: typeof userAuthInclude }>;
