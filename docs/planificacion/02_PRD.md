# 02 — PRD (Requisitos de Producto): PuntoLocal VE

## 1. Objetivos Medibles del Producto (KPIs)
| ID | Indicador (KPI) | Meta verificable |
|---|---|---|
| KPI-01 | Operación local sin internet | 100% de los flujos del MVP operativos en `APP_MODE=local` con red desconectada (0 peticiones externas bloqueantes). |
| KPI-02 | Agilidad en mostrador | Registrar una venta de 3 productos de papelería con pago mixto en menos de 45 segundos. |
| KPI-03 | Integridad de existencias | 0 ventas completadas con stock negativo; 100% de salidas, entradas y anulaciones registradas en kardex. |
| KPI-04 | Exactitud histórica multimoneda | 0 variaciones en totales de ventas pasadas al actualizar la tasa BCV en días posteriores. |
| KPI-05 | Seguridad por rol (RBAC) | 100% de los endpoints exclusivos de `ADMIN` bloquean solicitudes de `CAJERO` con código HTTP `403`. |

## 2. Historias de Usuario y Criterios de Aceptación (Given / When / Then)

### HU-01: Autenticación local y control de acceso por roles
**Como** usuario del comercio (`ADMIN` o `CAJERO`), **quiero** iniciar sesión con mi usuario y contraseña, **para** operar únicamente las funciones permitidas para mi rol.
- **CA-01.1:** *Given* un usuario activo con credenciales válidas en MySQL, *When* envía `POST /api/v1/auth/login`, *Then* recibe un token JWT válido junto a su perfil y rol, y accede al sistema.
- **CA-01.2:** *Given* un usuario autenticado con rol `CAJERO`, *When* intenta modificar la tasa BCV, crear productos, gestionar usuarios o anular una venta, *Then* el backend responde `403 Forbidden` y la interfaz no muestra dichos controles.

### HU-02: Gestión de Tasa BCV del día
**Como** `ADMIN`, **quiero** actualizar manualmente la tasa BCV del día sin depender de internet, **para** mantener al día los precios en bolívares de los artículos indexados a divisas.
- **CA-02.1:** *Given* el `ADMIN` registra una tasa válida mayor a `0` (ej. `45.5000`), *When* confirma el cambio, *Then* la tasa anterior deja de estar vigente, la nueva se guarda en el historial y todos los productos con `tipo_precio = 'BCV'` recalculan automáticamente su precio en Bs.
- **CA-02.2:** *Given* un producto configurado como `FIJO_BS` (ej. `Bs. 50.00`), *When* cambia la tasa BCV, *Then* su precio en Bs permanece sin cambios.

### HU-03: Gestión de catálogo y precios híbridos
**Como** `ADMIN`, **quiero** administrar categorías y productos de papelería configurando precio `BCV` o `FIJO_BS` y stock mínimo, **para** mantener un catálogo ordenado y actualizado.
- **CA-03.1:** *Given* un producto `BCV` con `precio_usd = 2.00` y tasa vigente `45.5000`, *When* se lista en catálogo o POS, *Then* se muestra `$2.00` y `Bs. 91.00`.
- **CA-03.2:** *Given* un intento de registrar un `sku` ya existente o un precio `<= 0`, *When* se envía la petición, *Then* el sistema rechaza la operación con `409 Conflict` o `400 Bad Request` y muestra el error en pantalla.

### HU-04: Alertas de inventario y movimientos de kardex
**Como** `ADMIN`, **quiero** visualizar alertas de productos en stock mínimo o agotados y registrar entradas/ajustes, **para** reponer mercancía a tiempo y auditar cambios de stock.
- **CA-04.1:** *Given* un producto activo con `stock_actual <= stock_minimo`, *When* el usuario abre el Dashboard o la vista de Alertas, *Then* aparece clasificado como **Bajo Stock** (ámbar) o **Agotado** (rojo si `stock_actual = 0`).
- **CA-04.2:** *Given* el `ADMIN` registra una entrada de `30` unidades con motivo "Reposición proveedor", *When* guarda, *Then* `stock_actual` aumenta en `30` y se registra una fila en `inventory_movements` con `stock_anterior` y `stock_nuevo`.

### HU-05: Venta en mostrador (POS) con pagos múltiples y comprobante
**Como** `CAJERO`, **quiero** buscar productos rápido, armar un carrito y cobrar con uno o varios métodos de pago, **para** agilizar la atención y entregar un comprobante claro.
- **CA-05.1:** *Given* un carrito con stock disponible y pagos combinados (ej. `Bs. 100.00` en Pago Móvil + `$2.00` en Divisa USD) cuya suma equivalente en Bs cubre el total, *When* el cajero confirma la venta, *Then* se crea la venta en una transacción atómica congelando la tasa BCV vigente, se descuenta el stock, se registra el kardex y se habilita la vista de comprobante imprimible.
- **CA-05.2:** *Given* un producto con `stock_actual = 2`, *When* se intenta facturar `3` unidades, *Then* el backend rechaza la operación (`409 Conflict`) sin alterar tablas ni existencias.

### HU-06: Anulación de venta con reversión de inventario
**Como** `ADMIN`, **quiero** anular una venta equivocada registrando el motivo, **para** corregir el cierre del día y devolver los artículos al inventario.
- **CA-06.1:** *Given* una venta en estado `COMPLETADA`, *When* el `ADMIN` la anula con un motivo válido, *Then* su estado cambia a `ANULADA`, se devuelve la cantidad vendida al `stock_actual` de cada producto y se registra el movimiento `ANULACION_VENTA` en el kardex de forma atómica.

### HU-07: Consultas y reportes operativos
**Como** `ADMIN`, **quiero** consultar el historial de ventas, el cierre diario por método de pago y el estado del inventario, **para** cuadrar la caja y tomar decisiones de compra.
- **CA-07.1:** *Given* una fecha o rango seleccionado en Reportes, *When* se consulta el cierre diario, *Then* el sistema muestra únicamente ventas `COMPLETADA` con total en Bs, total equivalente en USD, número de tickets y subtotales agrupados por método de pago.

## 3. Flujos de Usuario (User Journeys)
1. **Apertura de jornada (`ADMIN`):** Inicio de sesión → Confirmar/actualizar tasa BCV del día → Revisar alertas de bajo stock → Cargar entradas de mercancía si aplica.
2. **Cobro en mostrador (`CAJERO`):** Abrir POS → Buscar artículos por SKU o nombre → Añadir al carrito y validar total en Bs y USD → Cargar 1 o más métodos de pago (con referencia opcional en Pago Móvil/Zelle/Transferencia) → Confirmar venta → Imprimir o guardar PDF del comprobante.
3. **Cierre diario (`ADMIN`):** Acceder a Reportes → Consultar cierre del día por método de pago → Verificar historial y anulaciones → Imprimir resumen si se requiere.

## 4. Reglas de Negocio Inviolables
- **RN-01 (Congelamiento histórico):** Toda venta guarda `tasa_bcv_aplicada`, `precio_unitario_bs` y `precio_unitario_usd` del instante de emisión.
- **RN-02 (Fórmulas de cálculo):**
  - Producto `BCV`: `precio_bs = ROUND(precio_usd * tasa_bcv_vigente, 2)`.
  - Producto `FIJO_BS`: `precio_bs = precio_fijo_bs` y `precio_usd_ref = ROUND(precio_fijo_bs / tasa_bcv_vigente, 2)`.
- **RN-03 (Validación de pagos):** Para cada pago, `monto_equivalente_bs = monto_original` si `moneda = 'VES'`, o `ROUND(monto_original * tasa_bcv_vigente, 2)` si `moneda = 'USD'`. La suma total de pagos en Bs debe ser `>= total_bs` (tolerancia de redondeo `0.01 Bs`). El vuelto en Bs se calcula como `MAX(0, total_pagado_bs - total_bs)`.
- **RN-04 (Atomicidad ACID):** Venta + ítems + pagos + actualización de stock + kardex corren dentro de una única transacción MySQL `InnoDB`. Ante cualquier fallo se aplica `ROLLBACK`.
- **RN-05 (Integridad histórica):** Las ventas no se borran físicamente (solo cambian a `ANULADA`). Los productos con movimientos o ventas se desactivan (`activo = 0`).