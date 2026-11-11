# syntax=docker/dockerfile:1
# Contexto de build: la raíz del repositorio, donde está el package-lock.json del monorepo.

FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/prisma.config.ts backend/
COPY backend/prisma backend/prisma
COPY frontend/package.json frontend/
RUN npm ci --workspace backend
COPY backend backend
RUN npm run build --workspace backend

FROM node:26-alpine AS production-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace backend --omit=dev --ignore-scripts

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY --from=production-deps /app/node_modules /app/node_modules
COPY --from=build /app/backend/dist ./dist
COPY backend/openapi.yaml ./
RUN mkdir logs && chown node:node logs
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/index.js"]
