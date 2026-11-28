---
name: validador-pos-mysql
description: Audita PuntoLocal VE antes del build o despliegue verificando modo offline sin CDNs, seguridad de credenciales, integridad MySQL, reglas de negocio BCV/pagos mixtos y compilación del backend y frontend.
category: Quality & Deployment
---

# Skill: Validador Pre-Despliegue y Reglas POS MySQL

## Objetivo
Garantizar que tanto el Backend (Node.js/Express/MySQL) como el Frontend (React/Vite/Tailwind CSS local) cumplan con los estándares de seguridad, operación 100% offline y exactitud financiera antes de cada commit importante o despliegue.

## Procedimiento Obligatorio

### 1. Auditoría de Seguridad y Secretos
- Confirmar que `.env` esté listado en `.gitignore` y no exista rastreado en Git (`git ls-files .env`).
- Verificar que todas las variables usadas en `backend/` y `frontend/` estén documentadas en `.env.example` sin valores reales.
- Escanear `backend/src/` y `frontend/src/` para asegurar ausencia de contraseñas, `JWT_SECRET` o credenciales MySQL hardcodeadas.
- Verificar que todas las consultas en `backend/src/repositories/` usen parámetros preparados (`?`) de `mysql2/promise` y ninguna concatenación directa de variables en strings SQL.

### 2. Auditoría Offline-First (Cero CDNs Externos)
- Inspeccionar `frontend/index.html`, `frontend/src/` y `frontend/dist/` (si existe) buscando enlaces externos (`http://` o `https://`) hacia CDNs (Google Fonts, Tailwind CDN, unpkg, jsDelivr, cdnjs).
- Confirmar que Tailwind CSS, fuentes e íconos estén instalados como dependencias npm locales y empaquetados en el build.
- Reportar como **CRITICAL** cualquier referencia externa bloqueante que impida operar en una PC local sin internet.

### 3. Validación de Reglas de Negocio y Transacciones MySQL
- Verificar en `backend/src/services/` la existencia y cobertura de pruebas para:
  - Cálculo `BCV`: `ROUND(precio_usd * tasa_bcv_vigente, 2)`.
  - Inmutabilidad de precios `FIJO_BS` ante cambios de tasa BCV.
  - Congelamiento de `tasa_bcv_aplicada` en ventas históricas.
  - Cuadre de pagos múltiples/mixtos (`VES` + `USD`).
  - Transacción atómica con bloqueo `FOR UPDATE` en `POST /api/v1/sales` y reversión de stock en `POST /api/v1/sales/:id/cancel`.
- Ejecutar `npm test` en `backend/` y confirmar 100% de pruebas en verde.

### 4. Validación de Calidad y Compilación Dual
- Ejecutar `npm run lint` y `npm run build` en `backend/`.
- Ejecutar `npm run lint` y `npm run build` en `frontend/`.
- Verificar que los archivos de migración y seed existan en `database/migrations/` y `database/seeds/`.

### 5. Reporte Final
Entregar una tabla Markdown con las columnas: `Categoría`, `Verificación`, `Severidad (CRITICAL|MAJOR|MINOR|INFO)`, `Estado (APROBADO|REQUIERE CORRECCIÓN)` y `Acción Recomendada`.

## Restricciones
- Prohibido ejecutar comandos destructivos sobre MySQL (`DROP DATABASE`, `DROP TABLE`, `TRUNCATE`).
- Prohibido exponer valores reales de `.env` en consola o en el reporte.
- Solicitar confirmación explícita del usuario antes de disparar comandos de despliegue a producción.