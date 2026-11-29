# 04 — Modelo de Datos Relacional (MySQL 8.0+ / InnoDB)

- **Motor:** MySQL 8.0+ (compatible con MariaDB 10.6+)
- **Storage Engine:** `InnoDB` (soporte completo de transacciones ACID y claves foráneas)
- **Charset / Collation:** `utf8mb4` / `utf8mb4_unicode_ci`

## 1. Diagrama Entidad-Relación (DER)
```text
users (1) ──────────< (N) exchange_rates
users (1) ──────────< (N) sales
users (1) ──────────< (N) inventory_movements

categories (1) ─────< (N) products
products (1) ───────< (N) sale_items
products (1) ───────< (N) inventory_movements

sales (1) ──────────< (N) sale_items
sales (1) ──────────< (N) sale_payments
payment_methods (1) ─< (N) sale_payments
```

## 2. Especificación de Tablas

### 1. `users`
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador único |
| `nombre` | `VARCHAR(120)` | `NOT NULL` | Nombre completo |
| `username` | `VARCHAR(60)` | `NOT NULL, UNIQUE` | Nombre de usuario |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash bcrypt |
| `rol` | `ENUM('ADMIN','CAJERO')` | `NOT NULL, DEFAULT 'CAJERO'` | Rol RBAC |
| `activo` | `TINYINT(1)` | `NOT NULL, DEFAULT 1` | Estado del usuario |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha de alta |
| `updated_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Última edición |

### 2. `exchange_rates` (Historial de Tasa BCV)
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `tasa_bs_por_usd` | `DECIMAL(12,4)` | `NOT NULL, CHECK (tasa_bs_por_usd > 0)` | Tasa oficial en Bs por 1 USD |
| `fuente` | `VARCHAR(60)` | `NOT NULL, DEFAULT 'BCV_MANUAL'` | Origen estandarizado: `'BCV_API'` o `'BCV_MANUAL'` |
| `fecha_referencia` | `DATE` | `NULL` | Fecha YYYY-MM-DD de vigencia en hora Venezuela (`America/Caracas`) |
| `vigente` | `TINYINT(1)` | `NOT NULL, DEFAULT 1` | `1` solo para la tasa activa actual |
| `user_id` | `BIGINT UNSIGNED` | `NULL, FK -> users(id)` | Administrador que registró la tasa (`NULL` si sincronización automática del sistema) |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha/hora de actualización |

### 3. `categories`
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `nombre` | `VARCHAR(80)` | `NOT NULL, UNIQUE` | Ej. Cuadernos, Escritura, Oficina, Escolar |
| `activo` | `TINYINT(1)` | `NOT NULL, DEFAULT 1` | Estado lógico |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha de creación |

### 4. `products`
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `sku` | `VARCHAR(50)` | `NOT NULL, UNIQUE` | Código interno o código de barras |
| `nombre` | `VARCHAR(160)` | `NOT NULL` | Nombre del artículo |
| `descripcion` | `VARCHAR(255)` | `NULL` | Detalle adicional opcional |
| `imagen_url` | `VARCHAR(255)` | `NULL` | Ruta relativa local (`/uploads/products/<archivo>`) |
| `category_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> categories(id)` | Categoría del producto |
| `tipo_precio` | `ENUM('BCV','FIJO_BS')` | `NOT NULL, DEFAULT 'BCV'` | Regla de precio aplicable |
| `precio_usd` | `DECIMAL(12,2)` | `NULL` | Requerido si `tipo_precio = 'BCV'` |
| `precio_fijo_bs` | `DECIMAL(12,2)` | `NULL` | Requerido si `tipo_precio = 'FIJO_BS'` |
| `costo_usd` | `DECIMAL(12,2)` | `NOT NULL, DEFAULT 0.00` | Costo unitario referencial |
| `stock_actual` | `INT` | `NOT NULL, DEFAULT 0, CHECK (stock_actual >= 0)` | Existencia actual |
| `stock_minimo` | `INT` | `NOT NULL, DEFAULT 5, CHECK (stock_minimo >= 0)` | Umbral de alerta |
| `activo` | `TINYINT(1)` | `NOT NULL, DEFAULT 1` | Soft delete |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Creación |
| `updated_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Modificación |

### 5. `payment_methods`
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `codigo` | `VARCHAR(40)` | `NOT NULL, UNIQUE` | `EFECTIVO_BS`, `PAGO_MOVIL`, `PUNTO_VENTA`, `DIVISA_USD`, `ZELLE`, `TRANSFERENCIA_BS` |
| `nombre` | `VARCHAR(80)` | `NOT NULL` | Etiqueta en POS |
| `moneda` | `ENUM('VES','USD')` | `NOT NULL` | Moneda del método |
| `requiere_referencia` | `TINYINT(1)` | `NOT NULL, DEFAULT 0` | Indica si se sugiere número de referencia |
| `activo` | `TINYINT(1)` | `NOT NULL, DEFAULT 1` | Estado |

### 6. `sales` (Cabecera de Venta / Comprobante)
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `numero_comprobante` | `VARCHAR(30)` | `NOT NULL, UNIQUE` | Correlativo Ej. `NV-2026-000001` |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> users(id)` | Usuario que emitió la venta |
| `cliente_nombre` | `VARCHAR(120)` | `NOT NULL, DEFAULT 'Consumidor Final'` | Nombre del cliente |
| `cliente_documento` | `VARCHAR(30)` | `NULL` | Cédula o RIF opcional |
| `tasa_bcv_aplicada` | `DECIMAL(12,4)` | `NOT NULL` | Tasa BCV congelada del instante |
| `total_bs` | `DECIMAL(14,2)` | `NOT NULL` | Total venta en bolívares |
| `total_usd` | `DECIMAL(14,2)` | `NOT NULL` | Total equivalente en USD |
| `vuelto_bs` | `DECIMAL(14,2)` | `NOT NULL, DEFAULT 0.00` | Vuelto entregado en Bs |
| `estado` | `ENUM('COMPLETADA','ANULADA')` | `NOT NULL, DEFAULT 'COMPLETADA'` | Estado de la venta |
| `motivo_anulacion` | `VARCHAR(255)` | `NULL` | Motivo obligatorio al anular |
| `anulada_por` | `BIGINT UNSIGNED` | `NULL, FK -> users(id)` | Admin que anuló |
| `anulada_at` | `TIMESTAMP` | `NULL` | Fecha/hora de anulación |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha/hora de emisión |

### 7. `sale_items`
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `sale_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> sales(id)` | Venta padre |
| `product_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> products(id)` | Producto vendido |
| `producto_nombre_snapshot` | `VARCHAR(160)` | `NOT NULL` | Nombre congelado al vender |
| `tipo_precio_snapshot` | `ENUM('BCV','FIJO_BS')` | `NOT NULL` | Regla de precio congelada |
| `cantidad` | `INT` | `NOT NULL, CHECK (cantidad > 0)` | Unidades vendidas |
| `precio_unitario_bs` | `DECIMAL(12,2)` | `NOT NULL` | Precio unitario en Bs al vender |
| `precio_unitario_usd` | `DECIMAL(12,2)` | `NOT NULL` | Precio unitario en USD al vender |
| `subtotal_bs` | `DECIMAL(14,2)` | `NOT NULL` | `cantidad * precio_unitario_bs` |
| `subtotal_usd` | `DECIMAL(14,2)` | `NOT NULL` | `cantidad * precio_unitario_usd` |

### 8. `sale_payments`
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `sale_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> sales(id)` | Venta padre |
| `payment_method_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> payment_methods(id)` | Método utilizado |
| `moneda` | `ENUM('VES','USD')` | `NOT NULL` | Moneda recibida |
| `monto_original` | `DECIMAL(14,2)` | `NOT NULL, CHECK (monto_original > 0)` | Monto en moneda original |
| `monto_equivalente_bs` | `DECIMAL(14,2)` | `NOT NULL` | Monto convertido a Bs con tasa de la venta |
| `referencia` | `VARCHAR(80)` | `NULL` | Número de referencia opcional |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha de registro |

### 9. `inventory_movements` (Kardex)
| Columna | Tipo MySQL | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Identificador |
| `product_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> products(id)` | Producto afectado |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> users(id)` | Usuario responsable |
| `tipo` | `ENUM('ENTRADA','SALIDA_VENTA','AJUSTE','ANULACION_VENTA')` | `NOT NULL` | Tipo de movimiento |
| `cantidad` | `INT` | `NOT NULL` | Positivo en entradas/anulaciones, negativo en ventas |
| `stock_anterior` | `INT` | `NOT NULL` | Stock antes del movimiento |
| `stock_nuevo` | `INT` | `NOT NULL` | Stock resultante |
| `referencia_id` | `BIGINT UNSIGNED` | `NULL` | `sale_id` asociado si aplica |
| `motivo` | `VARCHAR(255)` | `NOT NULL` | Descripción o motivo |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Fecha/hora del movimiento |

## 3. Índices de Rendimiento
- `idx_products_nombre_activo` en `products(nombre, activo)`
- `idx_products_stock_alerta` en `products(activo, stock_actual, stock_minimo)`
- `idx_sales_fecha_estado` en `sales(created_at, estado)`
- `idx_exchange_rates_vigente` en `exchange_rates(vigente, created_at)`
- `idx_kardex_product_fecha` en `inventory_movements(product_id, created_at)`

## 4. Datos Semilla (Seeds Iniciales — Caso Papelería)
- **Usuarios iniciales:** 1 `ADMIN` y 1 `CAJERO` (contraseñas generadas vía bcrypt en script seed).
- **Tasa BCV inicial:** 1 registro vigente editable desde la aplicación.
- **Métodos de pago:** Efectivo Bs, Pago Móvil, Punto de Venta, Divisa USD, Zelle y Transferencia Bs.
- **Categorías:** Cuadernos y Libretas, Escritura, Artículos de Oficina, Escolar y Manualidades.
- **Productos de ejemplo (10–15 ítems):** Mezcla de artículos `BCV` (ej. Resma de papel carta, Cuaderno empastado, Caja de colores) y `FIJO_BS` (ej. Fotocopia B/N, Carpeta manila) con al menos 2 artículos en stock mínimo para demostrar alertas inmediatas.