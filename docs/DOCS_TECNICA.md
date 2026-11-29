# Documentación Técnica — PuntoLocal VE

> **Programa:** Ingeniería de Software Agentiva — UNETI (Educación Continua)
> **Autor:** Josseth Arroyo · **Facilitador:** Dr. Carlos Berbeci
> **Versión:** 1.0 (Hitos 1–6 completados; pendiente únicamente URL pública HTTPS tras despliegue remoto)

---

## 1. Visión Arquitectónica y Operación Dual

**PuntoLocal VE** implementa una arquitectura **Cliente-Servidor desacoplada vía API REST** (`/api/v1/*`) diseñada para operar sobre un único código fuente en dos modos controlados por la variable de entorno `APP_MODE`:

```text
[ MODO LOCAL OFFLINE (APP_MODE=local) — PC del Comercio sin Internet ]
Navegador Chrome/Edge (http://localhost:3000)
   ├── SPA React + Tailwind CSS + @fontsource/inter + @fontsource/jetbrains-mono locales (frontend/dist, 0 CDNs)
   ├── Imágenes locales de productos (/uploads/products/* servidas por Express)
   └── API REST (/api/v1/*) ──► Express + TypeScript (backend/dist) ──► MySQL/MariaDB Local (127.0.0.1:3306)

[ MODO DEMO WEB (APP_MODE=demo) — Contenedor HTTPS en la Nube ]
Navegador Usuario (https://<URL_DEMO_PUBLICA>)
   └── Contenedor Docker Multi-Stage (Google Cloud Run / equivalente)
          ├── SPA compilado (frontend/dist) + /uploads servidos por Express en el mismo origen
          └── API REST (/api/v1/*) ──► MySQL Gestionado en Nube (TLS/SSL: DB_SSL=true)
```

### Arquitectura Modular
- **Backend (`backend/src/`):** `config/` (Zod `.env` con 28 variables + pool `mysql2/promise`) → `middlewares/` (`auth`, `rbac`, `validate`, `upload` con `multer`, `errorHandler`, `notFound`) → `routes/` → `controllers/` → `services/` (incluyendo `exchangeRateSync.service.ts` con sincronización `ve.dolarapi.com` y scheduler `09:00`/`13:00` `America/Caracas` tolerante a modo offline) → `repositories/` (100% SQL parametrizado `?` + transacciones `InnoDB` `SELECT ... FOR UPDATE`) → `utils/` (`pricing`, `saleCalculations`, `logger`, `response`).
- **Frontend (`frontend/src/`):** `types/` → `services/` (`httpClient` con Bearer JWT, `FormData`, `resolveAssetUrl` y fallback dual `/api/v1`) → `context/` (`AuthContext` + `useAuth`) → `components/` (`AppLayout` en viewport unificado `lg:h-screen lg:overflow-hidden` con desbloqueo `@media print`, `ProtectedRoute`, `ProcessPaymentModal`, `SaleReceiptPrint`, `ProductThumbnail`, `ImagePreviewModal`, `SearchableSelect`, `useTableSort`/`SortableHeader`, `ProductFormModal`, `CategoryFormModal`, `UserFormModal`, badges/banners) → `pages/` (8 vistas reales sin mocks y sin modales anidados). Tipografía local empaquetada con `@fontsource/inter` y `@fontsource/jetbrains-mono` + alineación `tabular-nums`.

---

## 2. Requisitos e Instalación Local en Windows (100% Offline)

### Prerrequisitos
- **Node.js 20 LTS** o superior (probado en Windows con Node `v21.6.1` y npm `10.8.2`).
- **MySQL 8.0+** (MySQL Installer / MySQL Workbench) o **MariaDB 10.4+/10.6+** (XAMPP / Laragon) ejecutándose localmente.
- Navegador moderno (Google Chrome o Microsoft Edge).

### Instalación Paso a Paso (PowerShell / CMD)
1. **Clonar el repositorio e ingresar a la carpeta:**
   ```powershell
   git clone <URL_DEL_REPOSITORIO>
   cd puntolocal-ve-uneti
   ```
2. **Configurar variables de entorno:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Editar `.env` (nunca subir a Git):
   - Definir `APP_MODE=local`, `PORT=3000`, `DB_HOST=127.0.0.1`, `DB_PORT=3306` (o el puerto configurado en XAMPP/MySQL Workbench), `DB_USER=root` y `DB_PASSWORD` (en `APP_MODE=local` puede dejarse vacío `""` si XAMPP no usa contraseña; en `APP_MODE=demo` es obligatorio).
   - Asignar un `JWT_SECRET` aleatorio de mínimo 32 caracteres y las credenciales iniciales `SEED_ADMIN_*` / `SEED_CAJERO_*`.
   - Personalizar los datos del comprobante: `STORE_NAME`, `STORE_RIF`, `STORE_ADDRESS`, `STORE_PHONE`.
3. **Instalar dependencias de backend y frontend:**
   ```powershell
   npm run install:all
   ```
4. **Ejecutar migraciones y datos semilla (idempotentes):**
   ```powershell
   npm run db:migrate
   npm run db:seed
   ```
   *(El migrador crea automáticamente la base de datos `puntolocal_ve` en `utf8mb4_unicode_ci` si aún no existe, aplica las 9 tablas + 5 índices y el seed inserta 2 usuarios, tasa BCV vigente, 6 métodos de pago, 4 categorías y 12 artículos de papelería.)*
5. **Compilar Frontend (Tailwind CSS + Inter locales) y Backend:**
   ```powershell
   npm run build
   ```
6. **Iniciar en modo local offline:**
   - Hacer doble clic en [`iniciar-local.bat`](../iniciar-local.bat) o ejecutar `npm start`.
   - Abrir **`http://localhost:3000`** en el navegador. A partir de este momento el equipo puede desconectarse por completo de internet (0 peticiones a CDNs externos).

---

## 3. Modelo de Datos Relacional (MySQL `InnoDB`)

El esquema versionado en [`database/migrations/001_initial_schema.sql`](../database/migrations/001_initial_schema.sql), [`002_indexes.sql`](../database/migrations/002_indexes.sql), [`003_add_product_image.sql`](../database/migrations/003_add_product_image.sql) y [`004_exchange_rate_sync_and_updates.sql`](../database/migrations/004_exchange_rate_sync_and_updates.sql) consta de **9 tablas operativas** (`utf8mb4_unicode_ci`, claves foráneas `ON UPDATE RESTRICT ON DELETE RESTRICT` y restricciones `CHECK`) más la tabla de control `schema_migrations`:

1. `users`: credenciales `bcryptjs`, rol (`ADMIN` | `CAJERO`) y soft-disable (`activo`).
2. `exchange_rates`: historial auditable de tasa BCV (`DECIMAL(12,4)`) con bandera `vigente`, `user_id BIGINT UNSIGNED NULL` (para distinguir registros automáticos del sistema), `fuente` estandarizada (`BCV_API` | `BCV_MANUAL`) y `fecha_referencia DATE NULL` en zona horaria Venezuela (`America/Caracas`, migración `004`).
3. `categories`: categorías activas del catálogo.
4. `products`: artículos con `sku` único, `imagen_url` (`VARCHAR(255) NULL`, ruta relativa local `/uploads/products/<archivo>` añadida en migración idempotente `003_add_product_image.sql`), `tipo_precio` (`BCV` | `FIJO_BS`), `precio_usd`, `precio_fijo_bs`, `costo_usd`, `stock_actual >= 0`, `stock_minimo >= 0`.
5. `payment_methods`: 6 métodos estándar (`EFECTIVO_BS`, `PAGO_MOVIL`, `PUNTO_VENTA`, `DIVISA_USD`, `ZELLE`, `TRANSFERENCIA_BS`).
6. `sales`: cabecera con `numero_comprobante` único (`NV-YYYY-000001`), `tasa_bcv_aplicada` congelada, totales Bs/USD, `vuelto_bs`, `estado` (`COMPLETADA` | `ANULADA`) y trazabilidad de anulación.
7. `sale_items`: snapshot inmutable de nombre, regla de precio y precios unitarios/subtotales al instante de venta.
8. `sale_payments`: pagos simples o combinados (`VES` | `USD`) con `monto_original`, `monto_equivalente_bs` y `referencia`.
9. `inventory_movements`: kardex completo (`ENTRADA`, `SALIDA_VENTA`, `AJUSTE`, `ANULACION_VENTA`) con `stock_anterior` y `stock_nuevo`.

### Índices de Rendimiento (5/5 verificados)
- `idx_products_nombre_activo` en `products(nombre, activo)`
- `idx_products_stock_alerta` en `products(activo, stock_actual, stock_minimo)`
- `idx_sales_fecha_estado` en `sales(created_at, estado)`
- `idx_exchange_rates_vigente` en `exchange_rates(vigente, created_at)`
- `idx_kardex_product_fecha` en `inventory_movements(product_id, created_at)`

*(Especificación completa columna por columna en [`docs/planificacion/04_MODELO_DATOS.md`](./planificacion/04_MODELO_DATOS.md).)*

---

## 4. Referencia Verificada de la API REST (`/api/v1`)

Todas las respuestas siguen el sobre JSON estándar `{ "ok": true, "message": "...", "data": ... }` o `{ "ok": false, "error": { "code": "...", "message": "...", "details": [] } }`.

### 4.1 Tabla de Endpoints (31 Rutas Implementadas)

| Módulo | Método | Endpoint | Roles | Notas de implementación |
| :--- | :--- | :--- | :--- | :--- |
| Salud | `GET` | `/api/v1/health` | Pública | Retorna `app_mode` y estado MySQL (`200` / `503`). |
| Auth | `POST` | `/api/v1/auth/login` | Pública | Verifica `bcryptjs` y `activo = 1`; emite JWT Bearer. |
| Auth | `GET` | `/api/v1/auth/me` | `ADMIN`, `CAJERO` | Revalida usuario activo en MySQL en cada solicitud. |
| Usuarios | `GET` | `/api/v1/users` | `ADMIN` | Lista usuarios sin exponer `password_hash`. |
| Usuarios | `POST` | `/api/v1/users` | `ADMIN` | Crea `ADMIN` o `CAJERO` (`409` si username duplicado). |
| Usuarios | `PUT` | `/api/v1/users/:id` | `ADMIN` | Edita `nombre`, `username`, `rol` y opcionalmente `password`; bloquea auto-degradación de rol (`400`) y duplicados (`409`). |
| Usuarios | `PATCH` | `/api/v1/users/:id/status` | `ADMIN` | Activa/desactiva; bloquea auto-desactivación (`400`). |
| Tasa BCV | `GET` | `/api/v1/exchange-rates/current` | `ADMIN`, `CAJERO` | Retorna la tasa con `vigente = 1`, `origen_tipo` (`API_EXTERNA` \| `MANUAL`), `fecha_referencia`, `fecha_hoy_ve` y `esta_desactualizada`. |
| Tasa BCV | `GET` | `/api/v1/exchange-rates` | `ADMIN`, `CAJERO` | Historial ordenado descendente (`?limit=50`) con origen y fecha de referencia. |
| Tasa BCV | `POST` | `/api/v1/exchange-rates` | `ADMIN` | Transacción atómica manual (`BCV_MANUAL`): desmarca tasa anterior e inserta nueva con `fecha_referencia` de hoy VE. |
| Tasa BCV | `POST` | `/api/v1/exchange-rates/sync` | `ADMIN` | Sincroniza contra `BCV_API_URL` (`https://ve.dolarapi.com/v1/dolares/oficial`) con timeout `BCV_SYNC_TIMEOUT_MS`; tolera corte offline conservando la última tasa local. Complementado con scheduler automático `09:00` y `13:00` (`America/Caracas`). |
| Categorías | `GET` | `/api/v1/categories` | `ADMIN`, `CAJERO` | Lista categorías con `total_productos`; acepta `?include_inactive=true`. |
| Categorías | `POST` | `/api/v1/categories` | `ADMIN` | Crea categoría (`409` si nombre duplicado). |
| Categorías | `PUT` | `/api/v1/categories/:id` | `ADMIN` | Renombra categoría verificando unicidad (`409`). |
| Categorías | `PATCH` | `/api/v1/categories/:id/status` | `ADMIN` | Activa o desactiva categoría (`activo`). |
| Pagos | `GET` | `/api/v1/payment-methods` | `ADMIN`, `CAJERO` | Lista los 6 métodos de pago activos. |
| Productos | `GET` | `/api/v1/products` | `ADMIN`, `CAJERO` | Filtros `search`, `category_id`, `tipo_precio`, `include_inactive`; incluye `imagen_url`, `precio_bs`, `precio_usd_referencia` y `nivel_alerta`. |
| Productos | `GET` | `/api/v1/products/alerts` | `ADMIN`, `CAJERO` | Productos activos con `stock_actual <= stock_minimo` (`AGOTADO` / `BAJO_STOCK`). |
| Productos | `POST` | `/api/v1/products` | `ADMIN` | Crea `BCV` o `FIJO_BS`; si `stock_actual > 0`, registra `ENTRADA` inicial en kardex dentro de la misma transacción. |
| Productos | `PUT` | `/api/v1/products/:id` | `ADMIN` | Edita metadatos, regla de precio y `stock_minimo` sin alterar `stock_actual`. |
| Productos | `PATCH` | `/api/v1/products/:id/status` | `ADMIN` | Soft delete / reactivación (`activo`). |
| Productos | `POST` | `/api/v1/products/:id/image` | `ADMIN` | Sube o reemplaza imagen local (`multipart/form-data`, campo `image`) vía `multer` con validación estricta de MIME + *magic bytes* (`JPG/PNG/WEBP`, máx. `2 MB`), almacenamiento en `backend/uploads/products/`, limpieza automática del archivo anterior y servicio estático en `/uploads`. |
| Productos | `DELETE` | `/api/v1/products/:id/image` | `ADMIN` | Elimina la imagen local del disco y limpia `products.imagen_url = NULL`. |
| Inventario | `POST` | `/api/v1/inventory/movements` | `ADMIN` | Registra `ENTRADA` o `AJUSTE` con `SELECT ... FOR UPDATE`; bloquea `stock_nuevo < 0` (`400`). |
| Inventario | `GET` | `/api/v1/inventory/movements` | `ADMIN` | Kardex filtrable por `product_id`, `tipo`, `fecha_inicio`, `fecha_fin`. |
| Ventas POS | `POST` | `/api/v1/sales` | `ADMIN`, `CAJERO` | Transacción ACID con `FOR UPDATE`, consolidación de ítems, pagos mixtos `VES`+`USD`, correlativo `NV-YYYY-000001`, kardex y bloque `comercio` desde `.env`. |
| Ventas POS | `GET` | `/api/v1/sales` | `ADMIN`, `CAJERO` | `CAJERO` se filtra automáticamente a sus propias ventas (`user_id = req.user.id`). |
| Ventas POS | `GET` | `/api/v1/sales/:id` | `ADMIN`, `CAJERO` | Detalle completo + bloque `comercio`; `403` si `CAJERO` consulta venta ajena. |
| Ventas POS | `POST` | `/api/v1/sales/:id/cancel` | `ADMIN` | Anulación atómica con motivo obligatorio, reintegro de stock + `ANULACION_VENTA` (`409` en doble anulación). |
| Reportes | `GET` | `/api/v1/reports/daily-summary` | `ADMIN`, `CAJERO` | Cierre por fecha/rango sumando solo ventas `COMPLETADA`, agrupando por método de pago e incluyendo arreglo `ventas` del período para inspección/reimpresión (scoped a `user_id` para `CAJERO`). |
| Reportes | `GET` | `/api/v1/reports/inventory` | `ADMIN` | Valoración total del inventario en Bs/USD y listado de productos por reponer. |

### 4.2 Ejemplos Reales de Contratos JSON

#### 1. `POST /api/v1/auth/login`
```json
// Request
{
  "username": "admin",
  "password": "<TU_CLAVE_ADMIN>"
}

// Response 200 OK
{
  "ok": true,
  "message": "Inicio de sesión exitoso",
  "data": {
    "token": "<JWT_BEARER>",
    "user": {
      "id": 1,
      "nombre": "Administrador General",
      "username": "admin",
      "rol": "ADMIN",
      "activo": true
    }
  }
}
```

#### 2. `POST /api/v1/products` (Producto `BCV` o `FIJO_BS`)
```json
// Request (Producto BCV con stock inicial -> genera ENTRADA en kardex)
{
  "sku": "PAP-RESMA-OFICIO",
  "nombre": "Resma de Papel Bond Oficio 500 Hojas",
  "category_id": 3,
  "tipo_precio": "BCV",
  "precio_usd": 7.50,
  "costo_usd": 5.20,
  "stock_actual": 15,
  "stock_minimo": 5
}

// Response 201 Created (ejemplo con tasa BCV = 50.0000)
{
  "ok": true,
  "message": "Producto creado correctamente",
  "data": {
    "id": 13,
    "sku": "PAP-RESMA-OFICIO",
    "tipo_precio": "BCV",
    "precio_usd": 7.5,
    "precio_fijo_bs": null,
    "precio_bs": 375,
    "precio_usd_referencia": 7.5,
    "tasa_bcv_aplicada": 50,
    "stock_actual": 15,
    "stock_minimo": 5,
    "nivel_alerta": "NORMAL"
  }
}
```

#### 3. `POST /api/v1/sales` (Venta atómica con pago mixto `VES` + `USD`)
```json
// Request
{
  "cliente_nombre": "María Pérez",
  "cliente_documento": "V-18500123",
  "items": [
    { "product_id": 1, "cantidad": 1 },
    { "product_id": 7, "cantidad": 2 }
  ],
  "pagos": [
    { "payment_method_id": 2, "moneda": "VES", "monto_original": 200.00, "referencia": "884512" },
    { "payment_method_id": 4, "moneda": "USD", "monto_original": 4.00, "referencia": null }
  ]
}

// Response 201 Created (resumen)
{
  "ok": true,
  "message": "Venta registrada correctamente",
  "data": {
    "id": 1,
    "numero_comprobante": "NV-2026-000001",
    "tasa_bcv_aplicada": 50,
    "total_bs": 365,
    "total_usd": 7.3,
    "vuelto_bs": 35,
    "estado": "COMPLETADA",
    "items": [ "..." ],
    "pagos": [ "..." ],
    "comercio": {
      "nombre": "Papelería PuntoLocal C.A.",
      "rif": "J-00000000-0",
      "direccion": "Av. Principal, Local 4, Caracas",
      "telefono": "0414-0000000"
    }
  }
}
```

#### 4. `GET /api/v1/reports/daily-summary?fecha=2026-11-28`
```json
{
  "ok": true,
  "message": "Cierre diario generado correctamente",
  "data": {
    "fecha_inicio": "2026-11-28",
    "fecha_fin": "2026-11-28",
    "user_id": null,
    "cantidad_ventas": 1,
    "cantidad_anuladas": 0,
    "total_bs": 365,
    "total_usd": 7.3,
    "total_recibido_bs": 400,
    "total_vuelto_bs": 35,
    "por_metodo_pago": [
      {
        "payment_method_id": 2,
        "codigo": "PAGO_MOVIL",
        "nombre": "Pago Móvil",
        "moneda": "VES",
        "cantidad_pagos": 1,
        "total_original": 200,
        "total_equivalente_bs": 200
      },
      {
        "payment_method_id": 4,
        "codigo": "DIVISA_USD",
        "nombre": "Divisa USD",
        "moneda": "USD",
        "cantidad_pagos": 1,
        "total_original": 4,
        "total_equivalente_bs": 200
      }
    ]
  }
}
```

---

## 5. Catálogo de Skills Configurados en Google Antigravity

| Skill | Ubicación | Propósito | Invocación en Antigravity |
| :--- | :--- | :--- | :--- |
| `validador-pos-mysql` | `.agent/skills/validador-pos-mysql/SKILL.md` | Audita cero CDNs (offline), secretos, SQL parametrizado, pruebas de reglas BCV/pagos mixtos y builds de frontend/backend. | `/validador-pos-mysql` o solicitando *"Audita el proyecto antes del despliegue"* |

### Evidencia de Ejecución del Skill
- **Última auditoría final (pre-GitHub / pre-deploy):** 29/11/2026 — Invocación `/validador-pos-mysql` en Google Antigravity sobre el estado completo tras Mejora Integral Parte 1 y Parte 2 (`004_exchange_rate_sync_and_updates.sql`, CRUD completo usuarios/categorías, sincronización automática BCV `ve.dolarapi.com`, `SearchableSelect`, `useTableSort`, `ImagePreviewModal`, viewport unificado y reimpresión desde Reportes).
- **Reporte completo archivado:** [`docs/AUDITORIA_SKILL_HITO5.md`](./AUDITORIA_SKILL_HITO5.md).
- **Resultado consolidado:** **APROBADO (`0 CRITICAL`, `0 MAJOR`, `0 MINOR`)**
  - **Seguridad y Secretos:** `.env` excluido en `.gitignore` y verificado con `git ls-files .env` vacío (`backend/uploads/products/*` excluido con `.gitkeep`), `28/28` variables sincronizadas 1:1 con `.env.example`, `0` secretos hardcodeados y `100%` consultas parametrizadas (`?`) en los 8 repositorios MySQL.
  - **Offline-First (0 CDNs):** `43` archivos auditados en `frontend/index.html`, `frontend/src/` y `frontend/dist/` con `0` referencias a CDNs externos (`tailwindcss`, `@fontsource/inter`, `@fontsource/jetbrains-mono` y `lucide-react` locales) y `0` placeholders `null`.
  - **Pruebas y Compilación Dual:** `12/12` suites (`42/42` tests `vitest` + `supertest`, incluyendo `exchangeRateSync.test.ts` y `users-categories-crud.test.ts`) en verde sobre `puntolocal_ve_test` (BD operativa `puntolocal_ve` intacta), `npm run lint` y `npm run build` sin errores en `backend/` y `frontend/`.

---

## 6. Guía de Despliegue en Nube (`APP_MODE=demo` — HTTPS)

- **URL Pública Desplegada:** *(Pendiente de despliegue remoto — insertar aquí tras ejecutar Cloud Run / Render / Railway)*
- **Artefacto de empaquetado:** [`Dockerfile`](../Dockerfile) multi-stage + [`.dockerignore`](../.dockerignore) (sirve `frontend/dist` y `/api/v1/*` desde el mismo origen HTTPS en el puerto `PORT=8080`).

### 6.1 Base de Datos MySQL Gestionada en la Nube
1. Crear una instancia MySQL 8.0+ en **Aiven**, **Google Cloud SQL** o **Railway**.
2. Obtener `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`, y habilitar TLS (`DB_SSL=true`).
3. Ejecutar una sola vez las migraciones y seeds apuntando temporalmente a la BD remota desde tu terminal local:
   ```powershell
   npm --prefix backend run db:migrate
   npm --prefix backend run db:seed
   ```

### 6.2 Despliegue del Contenedor (Google Cloud Run)
1. Autenticarse y seleccionar proyecto en Google Cloud CLI:
   ```powershell
   gcloud auth login
   gcloud config set project <TU_PROYECTO_GCP>
   ```
2. Construir y desplegar desde el `Dockerfile` raíz (requiere autorización explícita antes de ejecutar):
   ```powershell
   gcloud run deploy puntolocal-ve-demo `
     --source . `
     --region us-central1 `
     --allow-unauthenticated `
     --set-env-vars "APP_MODE=demo,NODE_ENV=production,DB_SSL=true,JWT_EXPIRES_IN=12h,BCRYPT_ROUNDS=10,STORE_NAME=Papelería PuntoLocal Demo C.A.,STORE_RIF=J-00000000-0,STORE_ADDRESS=Caracas Venezuela,STORE_PHONE=0414-0000000"
   ```
3. Configurar los secretos sensibles (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `CORS_ORIGIN`) mediante **Google Secret Manager** o variables seguras en la consola de Cloud Run (nunca en el repositorio Git).
4. Verificar despliegue saludable:
   ```powershell
   Invoke-RestMethod https://<URL_DEMO_PUBLICA>/api/v1/health
   ```
   Debe retornar `{ "ok": true, "data": { "status": "ok", "app_mode": "demo", "database": "connected" } }`.
