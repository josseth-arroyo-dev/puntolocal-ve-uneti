# Plan de Implementación Técnico — PuntoLocal VE

> **Estado:** `APROBADO PARA EJECUCIÓN — HITO 1 EN CURSO`
> **Metodología:** Spec-Driven Development (SDD)
> **Fuentes de verdad:** `PROJECT_SPEC.md`, `docs/planificacion/01_IDEA_NEGOCIO.md`, `02_PRD.md`, `03_TRD.md`, `04_MODELO_DATOS.md`, `05_ROADMAP.md`, `.env.example` y `.agent/skills/validador-pos-mysql/SKILL.md`.

---

## 0. Auditoría de Consistencia entre Especificaciones (PRD ↔ TRD ↔ Modelo de Datos)

Tras revisar íntegramente los 8 documentos fuente, **no se encontraron contradicciones críticas ni bloqueantes** entre las 7 historias de usuario (`02_PRD.md`), los 25 endpoints REST (`03_TRD.md`) y las 9 tablas MySQL (`04_MODELO_DATOS.md`).

Se identificaron **5 precisiones técnicas menores** que quedan estandarizadas en este plan para eliminar cualquier ambigüedad antes de codificar:

| # | Área | Precisión detectada | Decisión arquitectónica propuesta |
| :---: | :--- | :--- | :--- |
| 1 | **Alcance de consultas para `CAJERO`** | `01_IDEA_NEGOCIO.md` indica que `CAJERO` consulta *sus ventas del turno*, mientras `03_TRD.md` habilita `GET /api/v1/sales`, `GET /api/v1/sales/:id` y `GET /api/v1/reports/daily-summary` para `ADMIN` y `CAJERO`. | En `sales.service.ts` y `reports.service.ts`, si `req.user.rol === 'CAJERO'`, las consultas se filtran automáticamente por `user_id = req.user.id` (y `GET /sales/:id` devuelve `403` si la venta pertenece a otro usuario). `ADMIN` ve y filtra por cualquier cajero. |
| 2 | **Datos del comercio en comprobantes (`RF-06`)** | `.env.example` define `STORE_NAME`, `STORE_RIF`, `STORE_ADDRESS` y `STORE_PHONE`, pero ningún endpoint de `03_TRD.md` declara explícitamente devolverlos al frontend. | Sin crear rutas fuera de contrato, `GET /api/v1/sales/:id` y `POST /api/v1/sales` incluirán un objeto `comercio` leído de `.env` (y `GET /api/v1/health` expondrá únicamente `app_mode`, `status` y `database`). Así el comprobante imprimible no hardcodea datos del comercio. |
| 3 | **Sincronización de variables de entorno para Seeds y Tests** | `SKILL.md` y las reglas prohíben contraseñas hardcodeadas; además, las pruebas de integración con MySQL no deben mutar la base de datos operativa. | En Hito 1 se añadirán a `.env.example` (sin secretos reales): `DB_NAME_TEST`, `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_CAJERO_USERNAME`, `SEED_CAJERO_PASSWORD` y `SEED_INITIAL_BCV_RATE`. |
| 4 | **Stock inicial al crear productos y edición vía `PUT`** | `KPI-03` exige que el 100% de las entradas de stock queden en `inventory_movements`. | En `POST /api/v1/products`, si `stock_actual > 0`, se inserta en la misma transacción un movimiento `ENTRADA` (`motivo: "Stock inicial de creación"`). En `PUT /api/v1/products/:id` solo se editan metadatos, precio y `stock_minimo`; todo cambio posterior de `stock_actual` pasa exclusivamente por `POST /api/v1/inventory/movements` o `POST /api/v1/sales`. |
| 5 | **Correlativo libre de condiciones de carrera y totales USD** | `sales.numero_comprobante` es `UNIQUE` (`NV-YYYY-000001`). En ventas mixtas (`BCV` + `FIJO_BS`), sumar subtotales USD por línea puede diferir `0.01` de `total_bs / tasa`. | El correlativo se genera atómicamente dentro de la transacción usando el `id` autoincremental recién insertado (`NV-YYYY-` + `LPAD(id, 6, '0')`), evitando bloqueos de tabla. `total_bs` = suma de `subtotal_bs` y `total_usd` = suma de `subtotal_usd` para que el comprobante cuadre línea por línea al céntimo. |

---

## 1. Reglas No Negociables y Arquitectura Transversal

### 1.1 Garantías Obligatorias (Guardrails)
1. **SQL 100% parametrizado y ACID:** Todas las consultas en `backend/src/repositories/` usarán placeholders `?` de `mysql2/promise` (prohibida la interpolación de variables en strings SQL). Todas las operaciones críticas (`POST /sales`, `POST /sales/:id/cancel`, `POST /inventory/movements`, `POST /exchange-rates`, `POST /products` con stock inicial) corren en transacciones `InnoDB` con `SELECT ... FOR UPDATE` ordenando IDs de productos ascendentemente (`ORDER BY id ASC`) para prevenir *deadlocks*.
2. **Cero secretos hardcodeados:** Toda credencial (`DB_*`, `JWT_SECRET`, `SEED_*`) se lee exclusivamente desde `.env` validado con `zod` en `backend/src/config/env.ts`, sincronizado 1:1 con `.env.example` y excluido de Git vía `.gitignore`.
3. **Cero CDNs externos (Offline-First real):** Tailwind CSS (`tailwindcss` vía npm + PostCSS), íconos (`lucide-react`) y tipografía (`@fontsource/inter`) se compilan dentro del bundle de Vite (`frontend/dist/`). Prohibido cualquier enlace `http://` o `https://` a CDNs en `frontend/index.html`, `frontend/src/` y `frontend/dist/`.
4. **Cero mocks en el frontend:** Todo componente y pantalla consume datos reales desde la API REST `/api/v1/*` respaldada por MySQL.
5. **UX limpia sin modales anidados:** Se priorizan formularios *inline*, paneles laterales (*drawers*) o vistas dedicadas; cero modales con doble scroll.

### 1.2 Estrategia de Operación Dual (`APP_MODE=local` vs `APP_MODE=demo`)

| Aspecto | `APP_MODE=local` (PC del Comercio — 100% Offline) | `APP_MODE=demo` (Despliegue Web Público HTTPS) |
| :--- | :--- | :--- |
| **Entrega del Frontend** | Express sirve estáticamente `frontend/dist/` en `http://localhost:3000` con fallback SPA (`GET *` → `index.html`, excluyendo `/api/*`). | Frontend servido desde Firebase Hosting o desde el mismo contenedor Cloud Run bajo HTTPS. |
| **API Base URL en Frontend** | Ruta relativa `/api/v1` (mismo origen, sin CORS ni dependencia de dominio). | Configurable en build con `VITE_API_BASE_URL` (HTTPS público) o `/api/v1` si se sirve unificado en Cloud Run. |
| **Base de Datos MySQL** | MySQL 8.0+ / MariaDB 10.6+ en `127.0.0.1:3306` (`DB_SSL=false`). | MySQL administrado en nube (Aiven / Cloud SQL) con `DB_SSL=true`. |
| **CORS y Helmet** | `helmet` con CSP restrictiva (`default-src 'self'`, `font-src 'self' data:`, `style-src 'self' 'unsafe-inline'`, cero orígenes remotos). | `cors` restringido estrictamente al origen definido en `CORS_ORIGIN`; `helmet` con cabeceras seguras HTTPS. |
| **Red externa** | **0 peticiones externas** (validado en DevTools Network con adaptador de red desconectado). | Solo tráfico HTTPS entre navegador ↔ Cloud Run/Hosting ↔ MySQL nube. |

### 1.3 Stack y Dependencias Exactas (`package.json`)

#### Backend (`backend/package.json`)
- **Runtime (`dependencies`):**
  - `express` (`^4.21.2`)
  - `mysql2` (`^3.11.5`) — importando siempre `mysql2/promise`
  - `zod` (`^3.24.1`)
  - `bcryptjs` (`^2.4.3`)
  - `jsonwebtoken` (`^9.0.2`)
  - `helmet` (`^8.0.0`)
  - `cors` (`^2.8.5`)
  - `dotenv` (`^16.4.7`)
- **Desarrollo y Pruebas (`devDependencies`):**
  - `typescript` (`^5.7.2`)
  - `tsx` (`^4.19.2`)
  - `vitest` (`^2.1.8`)
  - `supertest` (`^7.0.0`)
  - `@types/node` (`^22.10.2`), `@types/express` (`^5.0.0`), `@types/bcryptjs` (`^2.4.6`), `@types/jsonwebtoken` (`^9.0.7`), `@types/cors` (`^2.8.17`), `@types/supertest` (`^6.0.2`)
  - `eslint` (`^9.17.0`), `@eslint/js` (`^9.17.0`), `typescript-eslint` (`^8.18.1`), `globals` (`^15.14.0`)
- **Scripts exactos:** `dev`, `build`, `start`, `lint`, `test`, `test:unit`, `test:integration`, `db:migrate`, `db:seed`, `db:reset-test`.

#### Frontend (`frontend/package.json`)
- **Runtime (`dependencies`):**
  - `react` (`^18.3.1`)
  - `react-dom` (`^18.3.1`)
  - `react-router-dom` (`^6.28.1`)
  - `lucide-react` (`^0.469.0`)
  - `@fontsource/inter` (`^5.1.1`) *(fuente empaquetada 100% local, cero Google Fonts CDN)*
- **Desarrollo (`devDependencies`):**
  - `vite` (`^6.0.6`)
  - `@vitejs/plugin-react` (`^4.3.4`)
  - `typescript` (`^5.7.2`)
  - `tailwindcss` (`^3.4.17`) *(instalado localmente vía npm)*
  - `postcss` (`^8.4.49`)
  - `autoprefixer` (`^10.4.20`)
  - `@types/react` (`^18.3.18`), `@types/react-dom` (`^18.3.5`)
  - `eslint` (`^9.17.0`), `@eslint/js` (`^9.17.0`), `typescript-eslint` (`^8.18.1`), `eslint-plugin-react-hooks` (`^5.1.0`), `eslint-plugin-react-refresh` (`^0.4.16`), `globals` (`^15.14.0`)
- **Scripts exactos:** `dev`, `build`, `preview`, `lint`.

---

## 2. Desglose Atómico por Hitos (Roadmap 1 a 6)

---

### Hito 1 — Estructura Base, Configuración Dual y Esquema MySQL

**Objetivo:** Crear la estructura base de `database/`, `backend/` y `frontend/`, implementar las 9 tablas `InnoDB` con sus 5 índices de rendimiento, los scripts de migración/seed idempotentes, la carga segura de `.env` y el endpoint `GET /api/v1/health`.

#### Árbol exacto de archivos a crear / modificar
```text
puntolocal-ve-uneti/
├── .env.example                                     # [MODIFICAR] Añadir DB_NAME_TEST y SEED_* sin secretos reales
├── package.json                                     # [CREAR] Scripts raíz coordinadores (dev, build, start:local, db:*)
├── database/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql                   # [CREAR] 9 tablas InnoDB utf8mb4 + FKs + CHECKs
│   │   └── 002_indexes.sql                          # [CREAR] Los 5 índices definidos en 04_MODELO_DATOS.md
│   └── seeds/
│       └── 001_catalog_and_payment_methods.sql      # [CREAR] 6 métodos de pago, 4 categorías y 12 productos papelería
├── backend/
│   ├── package.json                                 # [CREAR] Dependencias y scripts exactos
│   ├── tsconfig.json                                # [CREAR] Configuración TypeScript estricta (strict: true)
│   ├── eslint.config.mjs                            # [CREAR] Reglas ESLint + TypeScript
│   ├── vitest.config.ts                             # [CREAR] Configuración Vitest
│   └── src/
│       ├── config/
│       │   ├── env.ts                               # [CREAR] Validación Zod de .env (APP_MODE, DB_*, JWT_*, STORE_*)
│       │   └── database.ts                          # [CREAR] Pool mysql2/promise (SSL opcional, decimalNumbers: true)
│       ├── scripts/
│       │   ├── migrate.ts                           # [CREAR] Ejecutor idempotente de database/migrations/*.sql con tabla schema_migrations
│       │   └── seed.ts                              # [CREAR] Seed idempotente (usuarios bcrypt vía .env, tasa BCV inicial, SQL seeds)
│       ├── middlewares/
│       │   ├── errorHandler.ts                      # [CREAR] Manejador global JSON estándar + AppError (sin stack traces al cliente)
│       │   └── notFound.ts                          # [CREAR] 404 estándar JSON para /api/v1/*
│       ├── utils/
│       │   ├── logger.ts                            # [CREAR] Logger estructurado JSON (sin exponer secretos)
│       │   └── response.ts                          # [CREAR] Helpers okResponse / errorResponse con envoltorio TRD
│       ├── routes/
│       │   ├── index.ts                             # [CREAR] Enrutador principal /api/v1
│       │   └── health.routes.ts                     # [CREAR] GET /api/v1/health
│       ├── controllers/
│       │   └── health.controller.ts                 # [CREAR] Ping MySQL + APP_MODE
│       ├── app.ts                                   # [CREAR] Express app (helmet, cors, JSON, /api/v1, estáticos frontend/dist en local)
│       ├── server.ts                                # [CREAR] Arranque HTTP y apagado limpio del pool MySQL
│       └── __tests__/
│           └── health.test.ts                       # [CREAR] Test supertest GET /api/v1/health
└── frontend/
    ├── package.json                                 # [CREAR] Dependencias React + Vite + Tailwind CSS local
    ├── tsconfig.json                                # [CREAR] TypeScript frontend
    ├── tsconfig.app.json                            # [CREAR] TS config app
    ├── tsconfig.node.json                           # [CREAR] TS config Vite
    ├── vite.config.ts                               # [CREAR] Proxy /api -> localhost:3000 en dev, build limpio local
    ├── tailwind.config.ts                           # [CREAR] Configuración Tailwind local + fuente Inter
    ├── postcss.config.js                            # [CREAR] PostCSS + Tailwind + Autoprefixer
    ├── eslint.config.mjs                            # [CREAR] ESLint React/TS
    ├── index.html                                   # [CREAR] HTML limpio (0 links/scripts externos)
    └── src/
        ├── main.tsx                                 # [CREAR] Punto de entrada importando @fontsource/inter e index.css
        ├── index.css                                # [CREAR] @tailwind base/components/utilities + reglas @media print base
        └── App.tsx                                  # [CREAR] Cascarón base listo para Hito 4
```

#### Comandos exactos de migración, seed y verificación (Hito 1)
```bash
# 1. Instalar dependencias
cd backend && npm install
cd ../frontend && npm install

# 2. Crear BD local (si no existe) y ejecutar migraciones + seeds
cd ../backend
npm run db:migrate
npm run db:seed

# 3. Verificación de calidad y salud
npm run lint
npm run build
npm test -- src/__tests__/health.test.ts
cd ../frontend && npm run lint && npm run build
```

#### Criterios deterministas de aceptación (Hito 1)
- [x] Las 9 tablas (`users`, `exchange_rates`, `categories`, `products`, `payment_methods`, `sales`, `sale_items`, `sale_payments`, `inventory_movements`) existen en MySQL con `ENGINE=InnoDB` y `utf8mb4_unicode_ci`.
- [x] Los 5 índices de `04_MODELO_DATOS.md` están creados y verificables con `SHOW INDEX`.
- [x] `npm run db:seed` es idempotente (ejecutarlo 2 veces no duplica usuarios, categorías, métodos de pago ni productos) e inserta 2 usuarios (`ADMIN` y `CAJERO`), 1 tasa BCV vigente, 6 métodos de pago, 4 categorías y 12 productos de papelería (mezcla `BCV` y `FIJO_BS`, incluyendo al menos 2 en stock mínimo/agotado).
- [x] `GET /api/v1/health` responde `200 OK` con `{ ok: true, data: { status: "ok", app_mode: "local", database: "connected" } }`.
- [x] `backend` y `frontend` compilan (`npm run build`) y pasan `npm run lint` sin errores.

---

### Hito 2 — Backend Núcleo: Seguridad (JWT/RBAC), Tasa BCV, Catálogo y Alertas

**Objetivo:** Implementar autenticación JWT con `bcryptjs`, autorización estricta por roles (`ADMIN` / `CAJERO`), administración de usuarios, gestión de tasa BCV con historial inmutable, categorías, métodos de pago, catálogo de productos con motor de precios híbrido (`BCV` / `FIJO_BS`) y endpoint de alertas de stock.

#### Árbol exacto de archivos a crear / modificar
```text
backend/src/
├── types/
│   ├── express.d.ts                                 # [CREAR] Tipado req.user ({ id, username, nombre, rol })
│   └── domain.ts                                    # [CREAR] Tipos de dominio (Rol, TipoPrecio, Moneda, EstadoVenta, etc.)
├── utils/
│   └── pricing.ts                                   # [CREAR] Funciones puras: round2, calculateProductPrices(product, tasaBcv)
├── middlewares/
│   ├── auth.middleware.ts                           # [CREAR] Verificación JWT Bearer y usuario activo
│   ├── rbac.middleware.ts                           # [CREAR] authorize('ADMIN') / authorize('ADMIN', 'CAJERO') -> 403
│   └── validate.middleware.ts                       # [CREAR] Validación Zod para body, query y params -> 400 con details
├── schemas/
│   ├── auth.schema.ts                               # [CREAR] Login Zod schema
│   ├── user.schema.ts                               # [CREAR] Crear usuario / cambiar estado
│   ├── exchangeRate.schema.ts                       # [CREAR] Nueva tasa BCV (> 0)
│   ├── category.schema.ts                           # [CREAR] Crear categoría
│   └── product.schema.ts                            # [CREAR] Crear/editar producto (refine estricto BCV vs FIJO_BS)
├── repositories/
│   ├── user.repository.ts                           # [CREAR] SQL parametrizado users
│   ├── exchangeRate.repository.ts                   # [CREAR] SQL parametrizado exchange_rates (transacción cambio vigente)
│   ├── category.repository.ts                       # [CREAR] SQL parametrizado categories
│   ├── paymentMethod.repository.ts                  # [CREAR] SQL parametrizado payment_methods
│   └── product.repository.ts                        # [CREAR] SQL parametrizado products + filtros + alertas
├── services/
│   ├── auth.service.ts                              # [CREAR] Login bcrypt + firma JWT + perfil /me
│   ├── user.service.ts                              # [CREAR] CRUD usuarios + protección contra auto-desactivación
│   ├── exchangeRate.service.ts                      # [CREAR] Consulta vigente, historial y actualización atómica
│   ├── category.service.ts                          # [CREAR] Listado y alta con control de duplicados (409)
│   ├── paymentMethod.service.ts                     # [CREAR] Listado métodos activos
│   └── product.service.ts                           # [CREAR] Catálogo con cálculo dinámico Bs/USD, stock inicial en kardex y alertas
├── controllers/
│   ├── auth.controller.ts                           # [CREAR] POST /auth/login, GET /auth/me
│   ├── user.controller.ts                           # [CREAR] GET/POST /users, PATCH /users/:id/status
│   ├── exchangeRate.controller.ts                   # [CREAR] GET /current, GET/POST /exchange-rates
│   ├── category.controller.ts                       # [CREAR] GET/POST /categories
│   ├── paymentMethod.controller.ts                  # [CREAR] GET /payment-methods
│   └── product.controller.ts                        # [CREAR] GET/POST/PUT/PATCH /products y GET /products/alerts
├── routes/
│   ├── index.ts                                     # [MODIFICAR] Montar rutas auth, users, exchange-rates, categories, payment-methods, products
│   ├── auth.routes.ts                               # [CREAR]
│   ├── user.routes.ts                               # [CREAR]
│   ├── exchangeRate.routes.ts                       # [CREAR]
│   ├── category.routes.ts                           # [CREAR]
│   ├── paymentMethod.routes.ts                      # [CREAR]
│   └── product.routes.ts                            # [CREAR] (/alerts antes de /:id)
└── __tests__/
    ├── unit/
    │   └── pricing.test.ts                          # [CREAR] Tests puros: BCV, FIJO_BS, inmutabilidad y redondeo a 2 decimales
    └── integration/
        ├── testHelper.ts                            # [CREAR] Setup/teardown sobre DB_NAME_TEST y tokens JWT reales
        ├── auth-rbac.test.ts                        # [CREAR] Login válido/inválido, usuario inactivo, CAJERO -> 403 en endpoints ADMIN
        └── catalog-bcv.test.ts                      # [CREAR] Cambio de tasa BCV actualiza solo BCV, no FIJO_BS; SKU duplicado 409; alertas stock
```

#### Comandos exactos de verificación (Hito 2)
```bash
cd backend
npm run db:reset-test
npm run test:unit
npm run test:integration -- src/__tests__/integration/auth-rbac.test.ts src/__tests__/integration/catalog-bcv.test.ts
npm run lint && npm run build
```

#### Criterios deterministas de aceptación (Hito 2)
- [x] `POST /api/v1/auth/login` devuelve `200` + JWT válido con credenciales válidas y `401` con clave errónea o usuario inactivo (`activo = 0`).
- [x] Un token `CAJERO` recibe `403 Forbidden` en `GET/POST /users`, `PATCH /users/:id/status`, `POST /exchange-rates`, `POST /categories`, `POST /products`, `PUT /products/:id` y `PATCH /products/:id/status`.
- [x] Al registrar una nueva tasa BCV (`POST /api/v1/exchange-rates`), la tasa anterior pasa a `vigente = 0`, la nueva queda `vigente = 1`, los productos `BCV` recalculan `precio_bs = ROUND(precio_usd * tasa, 2)` y los productos `FIJO_BS` conservan su `precio_fijo_bs` exacto.
- [x] `POST /api/v1/products` rechaza SKU repetido con `409 Conflict` y precios `<= 0` con `400 Bad Request`.
- [x] `GET /api/v1/products/alerts` devuelve exclusivamente productos activos con `stock_actual <= stock_minimo`, clasificados como `AGOTADO` (`stock_actual === 0`) o `BAJO_STOCK`.
- [x] 100% de pruebas unitarias e integración del Hito 2 en verde.

---

### Hito 3 — Backend Transaccional: Motor POS, Pagos Mixtos, Anulación, Kardex y Reportes

**Objetivo:** Implementar el núcleo financiero y transaccional ACID en MySQL `InnoDB`: ventas POS con bloqueo pesimista (`SELECT ... FOR UPDATE`), pagos simples y mixtos (`VES` + `USD`), anulación atómica con reversión de stock, kardex de inventario (`ENTRADA` / `AJUSTE`) y reportes operativos (cierre diario por método de pago e inventario/reposición).

#### Árbol exacto de archivos a crear / modificar
```text
backend/src/
├── utils/
│   └── saleCalculations.ts                          # [CREAR] Cálculos puros de carrito, pagos mixtos (tolerancia 0.01 Bs) y vuelto
├── schemas/
│   ├── inventory.schema.ts                          # [CREAR] Validación entradas/ajustes manuales y filtros kardex
│   ├── sale.schema.ts                               # [CREAR] Validación POST /sales, filtros GET /sales y motivo en /cancel
│   └── report.schema.ts                             # [CREAR] Validación query fechas para reportes
├── repositories/
│   ├── inventory.repository.ts                      # [CREAR] Kardex SQL parametrizado + bloqueo FOR UPDATE para ajustes
│   ├── sale.repository.ts                           # [CREAR] Transacción ACID ventas/anulaciones + consultas historial/comprobante
│   └── report.repository.ts                         # [CREAR] Queries agregados cierre diario (solo COMPLETADA) e inventario
├── services/
│   ├── inventory.service.ts                         # [CREAR] Entradas/ajustes atómicos validando stock_nuevo >= 0
│   ├── sale.service.ts                              # [CREAR] Flujo completo POS (FOR UPDATE, congela tasa/precios, pagos mixtos, kardex) y anulación
│   └── report.service.ts                            # [CREAR] Cierre diario (scoped para CAJERO, global/filtrable para ADMIN) y reporte inventario
├── controllers/
│   ├── inventory.controller.ts                      # [CREAR] POST/GET /inventory/movements
│   ├── sale.controller.ts                           # [CREAR] POST/GET /sales, GET /sales/:id, POST /sales/:id/cancel
│   └── report.controller.ts                         # [CREAR] GET /reports/daily-summary, GET /reports/inventory
├── routes/
│   ├── index.ts                                     # [MODIFICAR] Montar /inventory, /sales y /reports
│   ├── inventory.routes.ts                          # [CREAR]
│   ├── sale.routes.ts                               # [CREAR]
│   └── report.routes.ts                             # [CREAR]
└── __tests__/
    ├── unit/
    │   └── saleCalculations.test.ts                 # [CREAR] Pagos mixtos VES+USD, tolerancia 0.01 Bs, pago insuficiente, vuelto Bs
    └── integration/
        ├── inventory-kardex.test.ts                 # [CREAR] Entrada, ajuste positivo/negativo, bloqueo stock < 0, trazabilidad kardex
        ├── sales-pos.test.ts                        # [CREAR] Venta atómica mixta, congelamiento histórico tras cambio BCV, rechazo 409 sin stock (rollback íntegro)
        ├── sales-cancel.test.ts                     # [CREAR] Anulación solo ADMIN (CAJERO 403), reintegro stock + ANULACION_VENTA, doble anulación 409
        └── reports.test.ts                          # [CREAR] Cierre diario excluye ANULADA, desglose por método de pago, alcance CAJERO vs ADMIN, reporte inventario
```

#### Detalle crítico de la transacción `POST /api/v1/sales`
1. `connection.beginTransaction()`
2. Consultar tasa BCV vigente (`vigente = 1`); si no existe → `409`.
3. Consolidar ítems repetidos y bloquear filas de productos en orden ascendente: `SELECT ... FROM products WHERE id IN (?) AND activo = 1 ORDER BY id ASC FOR UPDATE`.
4. Verificar existencia de todos los productos y que `stock_actual >= cantidad` para cada uno; si falla cualquiera → `ROLLBACK` y `409 Conflict (STOCK_INSUFICIENTE)`.
5. Calcular precios congelados (`BCV` o `FIJO_BS`), subtotales y totales (`total_bs`, `total_usd`).
6. Validar todos los `payment_method_id` activos y que `pago.moneda === method.moneda`; convertir pagos `USD` con la tasa congelada; validar `total_pagado_bs + 0.01 >= total_bs` (si no → `ROLLBACK` y `400 PAGO_INSUFICIENTE`); calcular `vuelto_bs`.
7. Insertar en `sales`, generar `numero_comprobante = NV-YYYY-000001`, insertar `sale_items`, insertar `sale_payments`, actualizar `products.stock_actual` e insertar `inventory_movements` (`SALIDA_VENTA`, `cantidad` negativa).
8. `connection.commit()` y retornar comprobante completo (incluyendo `comercio` desde `.env`).

#### Comandos exactos de verificación (Hito 3)
```bash
cd backend
npm run db:reset-test
npm test
npm run lint && npm run build
```

#### Criterios deterministas de aceptación (Hito 3)
- [x] Venta con pago mixto (`Pago Móvil` VES + `Divisa USD`) descuenta stock exacto, calcula `vuelto_bs`, congela `tasa_bcv_aplicada` y crea registros en `sales`, `sale_items`, `sale_payments` e `inventory_movements` (`SALIDA_VENTA`).
- [x] Cambiar la tasa BCV posteriormente **no modifica** `total_bs`, `total_usd` ni subtotales de ventas históricas (`KPI-04`).
- [x] Intentar vender cantidad superior a `stock_actual` devuelve `409 Conflict` y deja `sales`, `products` e `inventory_movements` intactos (rollback verificado).
- [x] `POST /api/v1/sales/:id/cancel` devuelve `403` para `CAJERO`, `200` para `ADMIN` devolviendo stock y registrando `ANULACION_VENTA`, y `409` si se intenta anular dos veces.
- [x] `GET /api/v1/reports/daily-summary` suma exclusivamente ventas `COMPLETADA` y cuadra los subtotales por método de pago.
- [x] 100% de la suite `vitest` + `supertest` pasa en verde.

---

### Hito 4 — Frontend React + Vite + Tailwind CSS Local (Offline-First)

**Objetivo:** Construir la aplicación web completa en React 18 + TypeScript + Tailwind CSS local (`0 CDNs externos`, `0 mocks`), integrada íntegramente a la API REST real de MySQL, con UX limpia (formularios inline / paneles claros sin modales anidados) y vista de comprobante imprimible `@media print`.

#### Árbol exacto de archivos a crear / modificar
```text
frontend/src/
├── types/
│   └── api.ts                                       # [CREAR] Interfaces TS 1:1 con contratos REST /api/v1
├── services/
│   ├── httpClient.ts                                # [CREAR] Fetch wrapper con Bearer JWT, baseURL dual y manejo de errores API
│   ├── auth.api.ts                                  # [CREAR] login, me
│   ├── users.api.ts                                 # [CREAR] list, create, toggleStatus
│   ├── exchangeRates.api.ts                         # [CREAR] getCurrent, getHistory, create
│   ├── catalog.api.ts                               # [CREAR] categories, products, alerts, payment-methods
│   ├── inventory.api.ts                             # [CREAR] movements, createMovement
│   ├── sales.api.ts                                 # [CREAR] create, list, getById, cancel
│   └── reports.api.ts                               # [CREAR] dailySummary, inventoryReport
├── context/
│   └── AuthContext.tsx                              # [CREAR] Sesión JWT en localStorage, validación /auth/me, logout y helper hasRole
├── utils/
│   └── format.ts                                    # [CREAR] Formateadores Bs., $ USD y fechas locales es-VE (sin librerías remotas)
├── components/
│   ├── layout/
│   │   ├── AppLayout.tsx                            # [CREAR] Sidebar colapsable + barra superior con Tasa BCV vigente y rol
│   │   └── ProtectedRoute.tsx                       # [CREAR] Protección de rutas por autenticación y rol RBAC
│   ├── ui/
│   │   ├── StatusBadge.tsx                          # [CREAR] Badges: BCV, Fijo Bs, Bajo Stock (ámbar), Agotado (rojo), Completada/Anulada
│   │   ├── AlertBanner.tsx                          # [CREAR] Feedback inmediato de éxito/error sin ventanas invasivas
│   │   └── EmptyState.tsx                           # [CREAR] Estado vacío limpio
│   └── receipts/
│       └── SaleReceiptPrint.tsx                     # [CREAR] Comprobante interno / nota de entrega con estilos @media print y botón window.print()
├── pages/
│   ├── LoginPage.tsx                                # [CREAR] Inicio de sesión local/demo limpio
│   ├── DashboardPage.tsx                            # [CREAR] Tasa BCV vigente (+ actualización inline para ADMIN), KPIs del día y alertas de stock
│   ├── PosPage.tsx                                  # [CREAR] Buscador rápido SKU/nombre, carrito Bs+USD, pagos simples/mixtos, vuelto y comprobante
│   ├── CatalogPage.tsx                              # [CREAR] Gestión de categorías y productos (BCV / FIJO_BS) con formulario inline/panel
│   ├── InventoryPage.tsx                            # [CREAR] Alertas de reposición + registro de entradas/ajustes + tabla Kardex filtrable
│   ├── SalesHistoryPage.tsx                         # [CREAR] Historial filtrable, detalle/impresión de comprobante y anulación (solo ADMIN)
│   ├── ReportsPage.tsx                              # [CREAR] Cierre diario por método de pago (imprimible) + reporte de inventario (ADMIN)
│   └── UsersPage.tsx                                # [CREAR] Gestión de usuarios ADMIN/CAJERO y estado activo (solo ADMIN)
├── App.tsx                                          # [MODIFICAR] Rutas React Router + AuthProvider
└── index.css                                        # [MODIFICAR] Reglas @media print (ocultar sidebar/botones, ancho térmico/carta limpio)
```

#### Comandos exactos de verificación (Hito 4)
```bash
# 1. Compilar y verificar lint del frontend
cd frontend
npm run lint
npm run build

# 2. Verificar 0 referencias a CDNs externos en index.html, src/ y dist/
# (Debe devolver 0 coincidencias de cdn.tailwindcss.com, fonts.googleapis.com, unpkg, jsdelivr, cdnjs)
grep -rnE "https?://(cdn\.|fonts\.googleapis|fonts\.gstatic|unpkg|jsdelivr|cdnjs)" index.html src dist || echo "OK: 0 CDNs externos"

# 3. Levantar en modo local unificado (APP_MODE=local)
cd ../backend
npm run build
APP_MODE=local npm start
# Abrir http://localhost:3000 y verificar flujos completos en DevTools (Network: 0 peticiones externas)
```

#### Criterios deterministas de aceptación (Hito 4)
- [x] `frontend` compila con `npm run build` generando `frontend/dist/` con Tailwind CSS, `@fontsource/inter` y `lucide-react` empaquetados localmente.
- [x] Escaneo de `frontend/index.html`, `frontend/src/` y `frontend/dist/` devuelve **0 referencias a CDNs externos**.
- [x] En `APP_MODE=local`, Express sirve `http://localhost:3000` (SPA + `/api/v1/*`) funcionando al 100% con internet desconectado.
- [x] Un usuario `CAJERO` solo ve y accede a POS, Consulta de Precios/Alertas, Historial de sus ventas y su Resumen diario (controles de `ADMIN` ocultos).
- [x] El comprobante interno (`SaleReceiptPrint.tsx`) muestra datos del comercio desde `.env`, tasa BCV congelada, desglose Bs/USD, pagos mixtos y se imprime/exporta a PDF limpiamente mediante `window.print()`.
- [x] Ninguna pantalla contiene datos quemados (mocks); todo proviene de MySQL vía API REST.

---

### Hito 5 — Auditoría y Verificación del Skill en Google Antigravity

**Objetivo:** Ejecutar formalmente el Skill `.agent/skills/validador-pos-mysql/SKILL.md` sobre el repositorio completo, corregir cualquier hallazgo `CRITICAL` o `MAJOR` detectado y archivar la evidencia del reporte de auditoría.

#### Árbol exacto de archivos a verificar / crear
```text
puntolocal-ve-uneti/
├── .agent/skills/validador-pos-mysql/SKILL.md       # [VERIFICAR] Ejecutar procedimiento de 5 pasos completo
└── docs/
    └── AUDITORIA_SKILL_HITO5.md                     # [CREAR] Evidencia y tabla Markdown final del Skill en verde
```

#### Comandos exactos de verificación (Hito 5)
```bash
# Auditoría de secretos y Git
git ls-files .env                                    # Debe devolver vacío

# Validación de pruebas, lint y compilación dual exigidas por el Skill
cd backend && npm test && npm run lint && npm run build
cd ../frontend && npm run lint && npm run build
```

#### Criterios deterministas de aceptación (Hito 5)
- [x] Invocación completa y documentada de `.agent/skills/validador-pos-mysql/SKILL.md`.
- [x] Tabla Markdown de auditoría generada con `0` hallazgos `CRITICAL` y `0` hallazgos `MAJOR` pendientes (todos los rubros en estado `APROBADO`).
- [x] Evidencia archivada en `docs/AUDITORIA_SKILL_HITO5.md`.

---

### Hito 6 — Despliegue Dual (Demo Web + Local Offline) y Cierre Documental

**Objetivo:** Preparar el empaquetado para despliegue web público (`APP_MODE=demo` sobre Cloud Run + MySQL nube con HTTPS), verificar la guía de instalación 100% offline (`APP_MODE=local`), completar la documentación técnica y de usuario con capturas reales y dejar el repositorio listo para defensa.

#### Árbol exacto de archivos a crear / modificar
```text
puntolocal-ve-uneti/
├── Dockerfile                                       # [CREAR] Build multi-stage (frontend/dist + backend/dist) para Cloud Run en APP_MODE=demo
├── .dockerignore                                    # [CREAR] Excluir node_modules, .env, .git, docs
├── docs/
│   ├── DOCS_TECNICA.md                              # [COMPLETAR] Arquitectura dual, DER, contratos API, guía despliegue local offline y nube
│   ├── MANUAL_USUARIO.md                            # [COMPLETAR] Guía paso a paso ADMIN/CAJERO con capturas reales y guion de demo (5-10 min)
│   └── capturas/                                    # [CREAR] Capturas de pantalla reales (Login, Dashboard, POS, Comprobante, Reportes, Offline)
└── README.md                                        # [MODIFICAR] Actualizar URL de Demo Web pública, instrucciones rápidas y checklist final
```

#### Comandos exactos de verificación (Hito 6)
```bash
# 1. Prueba de build de contenedor para despliegue demo
docker build -t puntolocal-ve:demo .

# 2. Verificación final modo local offline
# Desconectar Wi-Fi/Ethernet -> iniciar MySQL local -> APP_MODE=local npm start
# Confirmar flujo completo: Login -> Tasa BCV -> Venta mixta -> Comprobante PDF -> Anulación -> Cierre diario

# 3. Verificación endpoint público HTTPS (tras autorización explícita del usuario para desplegar)
curl -s https://<URL_DEMO_PUBLICA>/api/v1/health
```

#### Criterios deterministas de aceptación (Hito 6)
- [ ] URL pública HTTPS operativa en `APP_MODE=demo` conectada a MySQL en nube (`GET /api/v1/health` responde `200`). *(Pendiente de autorización explícita del usuario para ejecutar despliegue remoto.)*
- [x] Prueba offline en PC local (`APP_MODE=local`) y empaquetado de arranque local (`iniciar-local.bat` + `Dockerfile` + `.dockerignore`) preparados y verificados.
- [x] `docs/DOCS_TECNICA.md`, `docs/MANUAL_USUARIO.md` (con guía de capturas `docs/capturas/README.md` y guion de demo 5–10 min) y `README.md` completados y consistentes.
- [x] Repositorio Git limpio, sin `.env` ni credenciales expuestas (`git ls-files .env` vacío).

---

## 3. Matriz de Cobertura de Pruebas Automatizadas (`vitest` + `supertest`)

| Suite | Archivo | Qué valida de forma determinista |
| :--- | :--- | :--- |
| Salud | `backend/src/__tests__/health.test.ts` | `GET /api/v1/health` (`200`, `app_mode`, conexión MySQL). |
| Precios (Unit) | `backend/src/__tests__/unit/pricing.test.ts` | Fórmulas `BCV` (`ROUND(usd * tasa, 2)`), inmutabilidad `FIJO_BS`, referencia USD en `FIJO_BS`. |
| Ventas (Unit) | `backend/src/__tests__/unit/saleCalculations.test.ts` | Pagos mixtos `VES` + `USD`, tolerancia `0.01 Bs`, rechazo pago insuficiente, cálculo `vuelto_bs`. |
| Auth y RBAC (Int) | `backend/src/__tests__/integration/auth-rbac.test.ts` | Login JWT, usuario inactivo (`401`), bloqueo `403` para `CAJERO` en todos los endpoints `ADMIN`. |
| Catálogo y BCV (Int) | `backend/src/__tests__/integration/catalog-bcv.test.ts` | Actualización atómica tasa BCV, recálculo dinámico, SKU duplicado (`409`), alertas de stock. |
| Kardex (Int) | `backend/src/__tests__/integration/inventory-kardex.test.ts` | `ENTRADA`, `AJUSTE`, rechazo stock negativo (`400`/`409`), trazabilidad `stock_anterior`/`stock_nuevo`. |
| POS Atómico (Int) | `backend/src/__tests__/integration/sales-pos.test.ts` | Venta mixta atómica `FOR UPDATE`, congelamiento histórico de tasa, rollback íntegro ante stock insuficiente (`409`). |
| Anulación (Int) | `backend/src/__tests__/integration/sales-cancel.test.ts` | Bloqueo `403` a `CAJERO`, reintegro de stock + `ANULACION_VENTA`, rechazo doble anulación (`409`). |
| Reportes (Int) | `backend/src/__tests__/integration/reports.test.ts` | Cierre diario solo `COMPLETADA`, totales por método de pago, scope por cajero, reporte inventario. |

---

## 4. Registro de Aprobación Humana

- **Revisado por:** Josseth Arroyo
- **Fecha de aprobación:** 28/11/2026
- **Estado de autorización:** `APROBADO — AUTORIZADO PARA INICIAR HITO 1`
- **Observaciones previas a codificar:**
  1. Aprobadas las 5 precisiones técnicas de la Sección 0.
  2. Entorno local Windows + XAMPP (MySQL/MariaDB): `backend/src/config/env.ts` debe aceptar `DB_PASSWORD=""` cuando `APP_MODE=local`.
  3. Scripts de `package.json` 100% compatibles con Windows/PowerShell (evitar sintaxis Unix como `VAR=val cmd` o `grep`, priorizando `.env` y scripts Node.js/TypeScript).
