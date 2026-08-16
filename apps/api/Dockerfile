FROM node:20-alpine AS base
RUN corepack enable
RUN apk add --no-cache openssl
WORKDIR /app

COPY . .

RUN pnpm install --frozen-lockfile

ENV DATABASE_URL="postgresql://tutoria:tutoria@localhost:5432/tutorias"
RUN pnpm --filter api prisma:generate
RUN pnpm --filter api build

ENV NODE_ENV=production
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/index.js"]
