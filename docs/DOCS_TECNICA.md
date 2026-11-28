# Documentación Técnica — PuntoLocal VE

> **Programa:** Ingeniería de Software Agentiva — UNETI (Educación Continua)
> **Estado:** Plantilla sincronizada con especificaciones (actualizar URL pública y resultados finales en Hito 6).

## 1. Visión Arquitectónica y Flujo de Datos
**PuntoLocal VE** implementa una arquitectura Cliente-Servidor vía API REST con soporte dual:
- **Modo Local PC (`APP_MODE=local`):** Express sirve el build estático de React + Tailwind CSS (`frontend/dist`) y procesa `/api/v1/*` conectado a una instancia local de **MySQL 8.0+**, operando 100% sin internet.
- **Modo Demo Web (`APP_MODE=demo`):** Frontend desplegado en HTTPS y Backend conectado a MySQL gestionado en la nube.

```text
[React + Tailwind CSS Local] ──(JSON / JWT)──► [Express API REST] ──(mysql2 ACID)──► [MySQL 8.0+]
```

## 2. Requisitos e Instalación Local (PC del Comercio — Sin Internet)

### Prerrequisitos
- Node.js 20 LTS o superior
- MySQL 8.0+ (o MariaDB 10.6+) en ejecución local
- Navegador moderno (Google Chrome / Edge)

### Pasos de instalación
1. Clonar el repositorio:
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd puntolocal-ve-uneti
   ```
2. Configurar variables de entorno:
   ```bash
   cp .env.example .env
   ```
   Editar `.env` con las credenciales locales de MySQL (`DB_HOST=127.0.0.1`, `DB_NAME=puntolocal_ve`, etc.) y establecer `APP_MODE=local`.
3. Crear base de datos y ejecutar migraciones + semillas:
   ```bash
   # Actualizar con el comando exacto implementado en Hito 1
   cd backend
   npm install
   npm run db:migrate
   npm run db:seed
   ```
4. Compilar Frontend (con Tailwind CSS empaquetado localmente):
   ```bash
   cd ../frontend
   npm install
   npm run build
   ```
5. Iniciar servidor unificado en modo local:
   ```bash
   cd ../backend
   npm run build
   npm start
   ```
6. Abrir `http://localhost:3000` en Google Chrome (a partir de este punto la PC puede desconectarse de internet).

## 3. Modelo de Datos (MySQL)
El esquema relacional consta de **9 tablas `InnoDB`**:
`users`, `exchange_rates`, `categories`, `products`, `payment_methods`, `sales`, `sale_items`, `sale_payments` e `inventory_movements`.

El diagrama ER completo, tipos de datos e índices se encuentran en `docs/planificacion/04_MODELO_DATOS.md`.

## 4. Referencia de API REST
Todos los endpoints viven bajo `/api/v1` y retornan el sobre JSON estándar (`ok`, `data` / `error`).
- **Autenticación:** `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- **Tasa BCV:** `GET /api/v1/exchange-rates/current`, `GET/POST /api/v1/exchange-rates`
- **Catálogo e Inventario:** `GET/POST /api/v1/categories`, `GET/POST/PUT /api/v1/products`, `GET /api/v1/products/alerts`, `GET/POST /api/v1/inventory/movements`
- **Ventas POS:** `POST/GET /api/v1/sales`, `GET /api/v1/sales/:id`, `POST /api/v1/sales/:id/cancel`
- **Reportes:** `GET /api/v1/reports/daily-summary`, `GET /api/v1/reports/inventory`

*(En el Hito 6 anexar ejemplos exactos de request/response verificados contra el backend implementado).*

## 5. Catálogo de Skills Configurados en Google Antigravity
| Skill | Ubicación | Propósito | Invocación en Antigravity |
| :--- | :--- | :--- | :--- |
| `validador-pos-mysql` | `.agent/skills/validador-pos-mysql/SKILL.md` | Audita cero CDNs (offline), secretos, SQL parametrizado, pruebas de reglas BCV/pagos mixtos y builds de frontend/backend. | `/validador-pos-mysql` o solicitando *"Audita el proyecto antes del despliegue"* |

### Evidencia de Ejecución del Skill
- **Fecha de auditoría (Hito 5):** 28/11/2026 — Invocación `/validador-pos-mysql` en Google Antigravity.
- **Reporte completo archivado:** [`docs/AUDITORIA_SKILL_HITO5.md`](./AUDITORIA_SKILL_HITO5.md).
- **Resultado consolidado:** **APROBADO (`0 CRITICAL`, `0 MAJOR`, `0 MINOR`)**
  - **Seguridad y Secretos:** `.env` excluido en `.gitignore`, `25/25` variables sincronizadas 1:1 con `.env.example`, `0` secretos hardcodeados y `100%` consultas parametrizadas (`?`) en los 8 repositorios MySQL.
  - **Offline-First (0 CDNs):** `34` archivos auditados en `frontend/index.html`, `frontend/src/` y `frontend/dist/` con `0` referencias a CDNs externos (`tailwindcss`, `@fontsource/inter` y `lucide-react` locales).
  - **Pruebas y Compilación Dual:** `9/9` suites (`30/30` tests `vitest` + `supertest`) en verde sobre `puntolocal_ve_test` (BD operativa `puntolocal_ve` intacta), `npm run lint` y `npm run build` sin errores en `backend/` y `frontend/`.

## 6. Guía de Despliegue (Demo Web Pública)
- **URL Pública Desplegada:** *(Completar en Hito 6)*
- **Plataforma:** *(Ej. Google Cloud Run + Firebase Hosting + MySQL Cloud)*
- **Variables requeridas en producción:** `APP_MODE=demo`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `CORS_ORIGIN`.
- **Pasos de publicación:** *(Documentar comandos exactos de build y deploy en Hito 6).*