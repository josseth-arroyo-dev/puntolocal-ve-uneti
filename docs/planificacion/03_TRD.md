# 03 — TRD (Requisitos Técnicos y Arquitectura): PuntoLocal VE

## 1. Arquitectura del Sistema (Doble Modo: Local Offline + Demo Web)
El sistema adopta una arquitectura **Cliente-Servidor desacoplada vía API REST** diseñada para funcionar en dos entornos con el mismo código fuente:

```text
[ MODO 1: INSTALACIÓN LOCAL EN PC DEL NEGOCIO (100% SIN INTERNET) ]
Navegador Chrome (http://localhost:3000)
   ├── Frontend compilado (React + Tailwind CSS local en frontend/dist, 0 CDNs)
   └── API REST (/api/v1/*) ──► Backend Node.js + Express ──► MySQL Local (127.0.0.1:3306)

[ MODO 2: DEMO WEB PÚBLICA (CERTIFICACIÓN Y PORTAFOLIO) ]
Navegador Usuario (HTTPS público)
   ├── Frontend compilado (Firebase Hosting o servido por Cloud Run)
   └── API REST (/api/v1/*) ──► Backend Node.js (Cloud Run) ──► MySQL en Nube (Cloud SQL / Aiven)
```

### Arquitectura Modular del Backend
```text
backend/src/
├── config/          # Variables de entorno, pool MySQL y constantes
├── middlewares/     # Auth JWT, control de roles (RBAC), validación Zod y manejo global de errores
├── routes/          # Definición limpia de endpoints REST (/api/v1/*)
├── controllers/     # Adaptación HTTP (req/res) y formato estándar JSON
├── services/        # Lógica de negocio pura (precios BCV/Fijo, pagos mixtos, transacciones ACID)
├── repositories/    # Consultas SQL parametrizadas con mysql2/promise
└── utils/           # Redondeo financiero seguro, generación de correlativos y logger JSON
```

## 2. Stack Tecnológico
| Capa | Tecnología | Justificación |
|---|---|---|
| **Backend** | Node.js 20 LTS + Express + TypeScript | Liviano para PC local de comercio, compatible con el ecosistema del curso y fácilmente desplegable en Cloud Run. |
| **Base de Datos** | **MySQL 8.0+** (compatible con MariaDB 10.6+) | Motor relacional solicitado; garantiza transacciones ACID (`InnoDB`) y bloqueo de filas (`FOR UPDATE`) para proteger el inventario. |
| **Acceso a Datos** | `mysql2/promise` + migraciones/seeds SQL versionados (`database/`) | Control directo de transacciones, cero descargas en tiempo de ejecución y fácil instalación local (MySQL Installer / XAMPP / Laragon). |
| **Frontend** | React 18 + Vite + TypeScript + **Tailwind CSS (instalación local npm)** | UI responsiva, rápida y limpia; Vite compila CSS y JS en archivos estáticos locales sin requerir conexión a internet. |
| **Íconos y Fuentes** | `lucide-react` + tipografía empaquetada localmente (`@fontsource/inter` o sistema) | **Cero enlaces a CDNs externos**, garantizando operación offline real. |
| **Impresión / PDF** | Vista de comprobante con estilos `@media print` de Tailwind CSS + `window.print()` | Permite imprimir en impresora térmica/carta o guardar PDF desde el navegador sin internet ni servicios de terceros. |
| **Seguridad y Validación** | `zod`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors` | Validación estricta de entradas, hashing seguro y cabeceras HTTP defensivas. |
| **Pruebas** | `vitest` + `supertest` | Cobertura automatizada de fórmulas multimoneda, transacciones de venta y RBAC. |

## 3. Contratos de API REST (Prefijo `/api/v1`)

### Envoltorio JSON Estándar
- **Éxito:**
```json
{
  "ok": true,
  "message": "Operación completada",
  "data": {}
}
```
- **Error:**
```json
{
  "ok": false,
  "error": {
    "code": "STOCK_INSUFICIENTE",
    "message": "No hay suficiente inventario para el producto solicitado",
    "details": []
  }
}
```

### Tabla de Endpoints
| Método | Endpoint | Descripción | Auth / Roles | Códigos HTTP |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Estado de API, `APP_MODE` y ping a MySQL | Pública | `200`, `503` |
| `POST` | `/api/v1/auth/login` | Autenticación y emisión de JWT | Pública | `200`, `400`, `401` |
| `GET` | `/api/v1/auth/me` | Datos del usuario autenticado | `ADMIN`, `CAJERO` | `200`, `401` |
| `GET` | `/api/v1/users` | Listar usuarios del negocio | `ADMIN` | `200`, `403` |
| `POST` | `/api/v1/users` | Crear usuario (`ADMIN` o `CAJERO`) | `ADMIN` | `201`, `400`, `409` |
| `PUT` | `/api/v1/users/:id` | Editar nombre, username, rol y contraseña opcional | `ADMIN` | `200`, `400`, `404`, `409` |
| `PATCH` | `/api/v1/users/:id/status` | Activar o desactivar usuario | `ADMIN` | `200`, `404` |
| `GET` | `/api/v1/exchange-rates/current` | Obtener tasa BCV vigente con origen y estado `esta_desactualizada` | `ADMIN`, `CAJERO` | `200`, `404` |
| `GET` | `/api/v1/exchange-rates` | Historial de tasas BCV enriquecido (`origen_tipo`, `fecha_referencia`) | `ADMIN`, `CAJERO` | `200` |
| `POST` | `/api/v1/exchange-rates` | Registrar nueva tasa BCV manual vigente | `ADMIN` | `201`, `400` |
| `POST` | `/api/v1/exchange-rates/sync` | Sincronizar tasa BCV contra API externa (tolerante a modo offline) | `ADMIN` | `200` |
| `GET` | `/api/v1/categories` | Listar categorías (`?includeInactive=true`) con `total_productos` | `ADMIN`, `CAJERO` | `200` |
| `POST` | `/api/v1/categories` | Crear categoría | `ADMIN` | `201`, `409` |
| `PUT` | `/api/v1/categories/:id` | Editar nombre de categoría | `ADMIN` | `200`, `400`, `404`, `409` |
| `PATCH` | `/api/v1/categories/:id/status` | Activar o desactivar categoría (soft delete) | `ADMIN` | `200`, `404` |
| `GET` | `/api/v1/payment-methods` | Listar métodos de pago activos | `ADMIN`, `CAJERO` | `200` |
| `GET` | `/api/v1/products` | Listar/buscar productos con precios Bs y USD calculados | `ADMIN`, `CAJERO` | `200` |
| `GET` | `/api/v1/products/alerts` | Listar productos con `stock_actual <= stock_minimo` | `ADMIN`, `CAJERO` | `200` |
| `POST` | `/api/v1/products` | Crear producto (`BCV` o `FIJO_BS`) | `ADMIN` | `201`, `400`, `409` |
| `PUT` | `/api/v1/products/:id` | Editar producto, precio o stock mínimo | `ADMIN` | `200`, `400`, `404` |
| `PATCH` | `/api/v1/products/:id/status` | Desactivar/reactivar producto | `ADMIN` | `200`, `404` |
| `POST` | `/api/v1/products/:id/image` | Subir o reemplazar imagen local del producto (`multipart/form-data`, `JPG/PNG/WEBP`, máx. 2 MB; servida en `/uploads/products/`) | `ADMIN` | `200`, `400`, `404` |
| `DELETE` | `/api/v1/products/:id/image` | Eliminar imagen local asociada al producto | `ADMIN` | `200`, `404` |
| `POST` | `/api/v1/inventory/movements` | Registrar entrada o ajuste de inventario | `ADMIN` | `201`, `400` |
| `GET` | `/api/v1/inventory/movements` | Consultar kardex con filtros | `ADMIN` | `200` |
| `POST` | `/api/v1/sales` | Registrar venta atómica con pagos simples o mixtos | `ADMIN`, `CAJERO` | `201`, `400`, `409` |
| `GET` | `/api/v1/sales` | Historial de ventas filtrable por fechas, estado y cajero | `ADMIN`, `CAJERO` | `200` |
| `GET` | `/api/v1/sales/:id` | Detalle completo de venta para vista/impresión | `ADMIN`, `CAJERO` | `200`, `404` |
| `POST` | `/api/v1/sales/:id/cancel` | Anular venta y reintegrar stock atómicamente | `ADMIN` | `200`, `400`, `404`, `409` |
| `GET` | `/api/v1/reports/daily-summary` | Cierre diario en Bs/USD desglosado por método de pago | `ADMIN`, `CAJERO` | `200` |
| `GET` | `/api/v1/reports/inventory` | Reporte de inventario actual y artículos por reponer | `ADMIN` | `200` |

### Ejemplo de Payload: `POST /api/v1/sales`
```json
{
  "cliente_nombre": "Consumidor Final",
  "cliente_documento": "V-00000000",
  "items": [
    { "product_id": 1, "cantidad": 2 },
    { "product_id": 5, "cantidad": 1 }
  ],
  "pagos": [
    { "payment_method_id": 2, "moneda": "VES", "monto_original": 150.00, "referencia": "884512" },
    { "payment_method_id": 4, "moneda": "USD", "monto_original": 2.00, "referencia": null }
  ]
}
```

## 4. Seguridad, UX y Requisitos No Funcionales (NFRs)
- **Seguridad:**
  - Contraseñas cifradas con `bcryptjs` (salt rounds `>= 10`).
  - Tokens JWT firmados con secreto de entorno (`JWT_SECRET`) y expiración configurable (`12h`).
  - Consultas 100% parametrizadas con `mysql2/promise`.
  - Transacciones `InnoDB` con bloqueo pesimista (`SELECT ... FOR UPDATE`) al descontar o reintegrar stock.
  - Logs de error estructurados en JSON del lado del servidor sin exponer stack traces ni detalles internos de MySQL al cliente.
- **Lineamientos de UI/UX (Tailwind CSS):**
  - Diseño responsivo (escritorio de mostrador y móvil) compilado en CSS local.
  - Preferir vistas y formularios inline o paneles laterales limpios en lugar de modales anidados con doble barra de desplazamiento.
  - Mostrar siempre los precios de forma clara en **Bs.** y **$ USD**, con indicador visual del tipo de precio (`BCV` o `Fijo Bs`).
- **Operación Local Offline:**
  - En `APP_MODE=local`, Express sirve `frontend/dist` desde el mismo puerto (`http://localhost:3000`), evitando configurar servidores web adicionales en la PC del comercio.
  - Prohibido cargar Tailwind CSS, Google Fonts o scripts desde CDNs externos.