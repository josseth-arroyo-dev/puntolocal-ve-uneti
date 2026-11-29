# PuntoLocal VE — Especificación Maestra Agéntica

## 1. Contexto y Visión del Producto (Resumen PRD)
- **Problema:** Los pequeños comercios en Venezuela (ej. papelerías) enfrentan altos costos de licenciamiento en sistemas administrativos tradicionales (como Valery), fallas de conectividad que impiden depender de software solo-nube y errores constantes al gestionar precios con tasa BCV, precios fijos en Bs y pagos combinados.
- **Objetivo del MVP:** Construir una aplicación Full Stack de Punto de Venta (POS), inventario, comprobantes internos y reportes con **MySQL**, capaz de funcionar **100% offline en instalación local PC** y desplegarse también en la nube como **demo web pública**.
- **Roles de Usuario:** `ADMIN` (gestión integral, tasa BCV, catálogo, inventario, anulaciones y reportes) y `CAJERO` (consulta de precios, ventas POS, pagos múltiples, emisión de comprobante y consulta de ventas del turno).

## 2. Arquitectura y Stack Tecnológico (Resumen TRD)
- **Arquitectura:** Cliente-Servidor REST modular (`routes -> controllers -> services -> repositories`). En `APP_MODE=local`, Express sirve `frontend/dist` directamente en `http://localhost:3000` sin internet.
- **Frontend:** React 18 + Vite + TypeScript + **Tailwind CSS (instalación local vía npm, compilado en build; cero CDNs externos)** + `lucide-react` + fuentes locales.
- **Backend:** Node.js 20 LTS + Express + TypeScript + `mysql2/promise` + `zod` + `bcryptjs` + `jsonwebtoken` + `helmet`.
- **Base de Datos:** MySQL 8.0+ (`InnoDB`, `utf8mb4`), migraciones SQL en `database/migrations/` y seeds en `database/seeds/`.
- **Pruebas:** `vitest` + `supertest`.
- **Despliegue:** Local PC offline (MySQL local + Node.js) y Demo Web pública HTTPS (Google Cloud Run / Firebase Hosting + MySQL en nube).

## 3. Modelo de Datos (MySQL — 9 Tablas)
- `users`: id, nombre, username (UNIQUE), password_hash, rol (`ADMIN`|`CAJERO`), activo, timestamps.
- `exchange_rates`: id, tasa_bs_por_usd (`DECIMAL(12,4)`), fuente (`BCV_API`|`BCV_MANUAL`), fecha_referencia (`DATE NULL`), vigente, user_id (`BIGINT UNSIGNED NULL`, FK -> users), created_at.
- `categories`: id, nombre (UNIQUE), activo, created_at.
- `products`: id, sku (UNIQUE), nombre, descripcion, imagen_url (NULL, ruta local `/uploads/products/...`), category_id (FK), tipo_precio (`BCV`|`FIJO_BS`), precio_usd, precio_fijo_bs, costo_usd, stock_actual, stock_minimo, activo, timestamps.
- `payment_methods`: id, codigo (UNIQUE), nombre, moneda (`VES`|`USD`), requiere_referencia, activo.
- `sales`: id, numero_comprobante (UNIQUE), user_id (FK), cliente_nombre, cliente_documento, tasa_bcv_aplicada, total_bs, total_usd, vuelto_bs, estado (`COMPLETADA`|`ANULADA`), motivo_anulacion, anulada_por (FK), anulada_at, created_at.
- `sale_items`: id, sale_id (FK), product_id (FK), producto_nombre_snapshot, tipo_precio_snapshot, cantidad, precio_unitario_bs, precio_unitario_usd, subtotal_bs, subtotal_usd.
- `sale_payments`: id, sale_id (FK), payment_method_id (FK), moneda (`VES`|`USD`), monto_original, monto_equivalente_bs, referencia, created_at.
- `inventory_movements`: id, product_id (FK), user_id (FK), tipo (`ENTRADA`|`SALIDA_VENTA`|`AJUSTE`|`ANULACION_VENTA`), cantidad, stock_anterior, stock_nuevo, referencia_id, motivo, created_at.

*(Especificación detallada e índices en `docs/planificacion/04_MODELO_DATOS.md`.)*

## 4. Contratos de API REST
| Método | Endpoint | Descripción | Auth / Roles |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/health` | Estado de API, `APP_MODE` y ping MySQL | Pública |
| POST | `/api/v1/auth/login` | Inicio de sesión y emisión de JWT | Pública |
| GET | `/api/v1/auth/me` | Perfil y rol del usuario autenticado | Bearer (`ADMIN`, `CAJERO`) |
| GET/POST/PUT/PATCH | `/api/v1/users` | Gestión, edición y estados de usuarios | Bearer (`ADMIN`) |
| GET | `/api/v1/exchange-rates/current` | Tasa BCV vigente actual con estado de vigencia VE | Bearer (`ADMIN`, `CAJERO`) |
| GET/POST | `/api/v1/exchange-rates` | Historial y registro manual de tasa BCV | GET: ambos / POST: `ADMIN` |
| POST | `/api/v1/exchange-rates/sync` | Sincronización inmediata contra API BCV externa (tolerante offline) | Bearer (`ADMIN`) |
| GET/POST/PUT/PATCH | `/api/v1/categories` | Listado (con `total_productos`), alta, edición y estado de categorías | GET: ambos / Escritura: `ADMIN` |
| GET | `/api/v1/payment-methods` | Métodos de pago activos | Bearer (`ADMIN`, `CAJERO`) |
| GET/POST/PUT/PATCH | `/api/v1/products` | Gestión de catálogo con precio `BCV`/`FIJO_BS` | GET: ambos / Escritura: `ADMIN` |
| POST/DELETE | `/api/v1/products/:id/image` | Carga/reemplazo o eliminación de imagen local (`multer`, máx. 2 MB) | Bearer (`ADMIN`) |
| GET | `/api/v1/products/alerts` | Productos con `stock_actual <= stock_minimo` | Bearer (`ADMIN`, `CAJERO`) |
| GET/POST | `/api/v1/inventory/movements` | Entradas/ajustes y consulta de kardex | Bearer (`ADMIN`) |
| POST/GET | `/api/v1/sales` y `/:id` | Venta atómica con pagos mixtos y comprobante | Bearer (`ADMIN`, `CAJERO`) |
| POST | `/api/v1/sales/:id/cancel` | Anulación de venta y reintegro de stock | Bearer (`ADMIN`) |
| GET | `/api/v1/reports/daily-summary` | Cierre diario Bs/USD por método de pago | Bearer (`ADMIN`, `CAJERO`) |
| GET | `/api/v1/reports/inventory` | Reporte de inventario y reposición | Bearer (`ADMIN`) |

## 5. Requerimientos Funcionales Clave (Criterios de Aceptación)
1. **RF-01 (Offline real):** En `APP_MODE=local`, la app opera 100% sin internet; Tailwind CSS, fuentes e íconos van empaquetados localmente sin CDNs externos.
2. **RF-02 (Motor de precios híbrido):** Productos `BCV` calculan `precio_bs = ROUND(precio_usd * tasa_bcv_vigente, 2)`; productos `FIJO_BS` mantienen su monto en bolívares ante cambios de tasa.
3. **RF-03 (Venta atómica y pagos mixtos):** `POST /api/v1/sales` bloquea productos con `FOR UPDATE`, valida existencias, congela `tasa_bcv_aplicada`, valida suma de pagos en `VES`/`USD`, descuenta stock y registra kardex en una sola transacción MySQL.
4. **RF-04 (Alertas de inventario):** Todo producto activo con `stock_actual <= stock_minimo` aparece destacado en Dashboard y vista de Alertas.
5. **RF-05 (Anulación trazable):** Solo `ADMIN` puede anular ventas `COMPLETADA`, devolviendo stock y registrando movimiento `ANULACION_VENTA` en kardex.
6. **RF-06 (Comprobante imprimible):** Comprobante interno con estilos `@media print` listo para impresión local o PDF sin internet.

## 6. Reglas y Restricciones para los Agentes (Guardrails)
- **Spec-First obligatorio:** Antes de escribir código en cada hito, generar y validar `docs/IMPLEMENTATION_PLAN.md` con aprobación humana.
- **Tailwind CSS local estricto:** Usar Tailwind CSS instalado vía npm y compilado por Vite. Prohibido agregar `<script src="https://cdn.tailwindcss.com">` o cualquier otro CDN en `frontend/index.html`.
- **Cero secretos en el repositorio:** Nunca hardcodear credenciales MySQL ni `JWT_SECRET`; leer todo desde `.env` y mantener `.env.example` sincronizado.
- **SQL parametrizado obligatorio:** Usar siempre placeholders (`?`) en `mysql2/promise`; prohibida la concatenación de variables en sentencias SQL.
- **UX limpia:** Evitar modales anidados con doble scroll; priorizar formularios inline o paneles claros y feedback visual inmediato.
- **Sin mocks en producción:** Todo el frontend debe consumir datos reales de MySQL mediante la API REST.
- **Pruebas automatizadas:** Incluir tests para cálculos BCV/Fijo, pagos mixtos, bloqueo por stock insuficiente y permisos RBAC.

## 7. Roadmap de Ejecución
- **Hito 1:** Completar `docs/IMPLEMENTATION_PLAN.md`, estructura base y esquema MySQL (`database/migrations/` + `database/seeds/`).
- **Hito 2:** Backend base (Auth JWT/RBAC, usuarios, tasa BCV, categorías, productos y alertas).
- **Hito 3:** Backend transaccional (POS pagos mixtos, anulaciones, kardex y reportes) + suite de pruebas.
- **Hito 4:** Frontend React + Tailwind CSS local completo e integrado + vista de impresión.
- **Hito 5:** Pruebas y verificación del Skill `.agent/skills/validador-pos-mysql/SKILL.md` en Google Antigravity.
- **Hito 6:** Despliegue web público (demo), verificación offline local, `DOCS_TECNICA.md` y `MANUAL_USUARIO.md`.