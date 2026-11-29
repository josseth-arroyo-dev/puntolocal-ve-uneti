# ==============================================================================
# PuntoLocal VE — Dockerfile Multi-Stage (APP_MODE=demo | Cloud Run / Contenedor)
# Compila Frontend (React + Tailwind CSS local) y Backend (Express + TypeScript)
# y sirve ambos desde un único origen HTTPS sin dependencias de CDNs externos.
# ==============================================================================

# Etapa 1: Build del Frontend (React + Vite + Tailwind CSS + Inter locales)
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# Etapa 2: Build del Backend (Express + TypeScript)
FROM node:20-alpine AS backend-builder
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build && npm prune --omit=dev

# Etapa 3: Imagen final liviana de producción
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV APP_MODE=demo
ENV PORT=8080

COPY --from=backend-builder /app/backend/package*.json ./backend/
COPY --from=backend-builder /app/backend/node_modules ./backend/node_modules
COPY --from=backend-builder /app/backend/dist ./backend/dist
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist
COPY database ./database

RUN mkdir -p /app/backend/uploads/products && chown -R node:node /app
USER node

EXPOSE 8080

CMD ["node", "backend/dist/server.js"]
