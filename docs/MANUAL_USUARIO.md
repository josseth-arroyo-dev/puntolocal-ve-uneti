# Manual de Usuario — PuntoLocal VE

## 1. Introducción y Acceso
**PuntoLocal VE** es un sistema de Punto de Venta (POS), inventario, comprobantes internos y reportes diseñado para pequeños comercios en Venezuela (caso de uso piloto: **papelería y artículos de oficina**). Opera **100% offline en la PC local del negocio** y también cuenta con modo **Demo Web**.

- **Acceso Local Offline (PC del comercio):** Ejecuta [`iniciar-local.bat`](../iniciar-local.bat) (con tu servicio MySQL local activo) y abre **`http://localhost:3000`**.
- **Acceso Demo Web (Evaluación pública):** *(Insertar URL pública HTTPS tras el despliegue remoto)*.
- **Navegador recomendado:** Google Chrome o Microsoft Edge actualizado.

### Inicio de Sesión (`/login`)
1. Abre la dirección local (`http://localhost:3000`) o la URL de la demo web.
2. Verifica en el encabezado el badge de entorno (**`Operación Local 100% Offline`** o **`Entorno Demo Web`**).
3. Completa los campos **Usuario** y **Contraseña** asignados y haz clic en **Iniciar sesión**.

![Pantalla de Inicio de Sesión](./capturas/01-login.png)

---

## 2. Descripción de Roles y Menú Lateral

La barra superior muestra siempre la **Tasa BCV vigente**, el modo de operación (`Modo Local Offline` / `Demo Web`) y el usuario autenticado. El menú lateral se adapta automáticamente según el rol:

| Rol | Módulos visibles en el menú | Restricciones de seguridad (RBAC) |
| :--- | :--- | :--- |
| **Administrador (`ADMIN`)** | `Dashboard`, `Punto de Venta`, `Catálogo y Precios`, `Inventario y Kardex`, `Historial de Ventas`, `Reportes y Cierre`, `Usuarios`. | Ninguna (excepto que el sistema impide auto-desactivar su propia cuenta). |
| **Cajero (`CAJERO`)** | `Dashboard` (mi turno), `Punto de Venta`, `Catálogo y Precios` (solo consulta), `Historial de Ventas` (sus ventas), `Reportes y Cierre` (su cierre diario). | No ve ni puede acceder a cambio de tasa BCV, creación/edición de productos, `Inventario y Kardex`, `Usuarios`, reporte de inventario ni anulación de ventas (bloqueo `403` en API). |

---

## 3. Guía Paso a Paso de Flujos Principales

### 3.1 Panel Operativo y Actualización de Tasa BCV (`Dashboard`)
1. Al iniciar sesión accedes al **Panel Operativo** (`Dashboard`), donde visualizas 4 tarjetas KPI del día: **Ventas del día (Bs. / USD)**, **Comprobantes emitidos**, **Tasa BCV Vigente** y **Alertas de inventario**.
2. *(Solo `ADMIN`)* En la tarjeta **Tasa BCV e Historial Reciente**, ingresa la **Nueva tasa (Bs. por 1 USD)** (ejemplo: `46.5000`), confirma la **Fuente** (`BCV_MANUAL`) y presiona **Actualizar tasa BCV**.
3. Todos los artículos configurados como **`BCV`** recalculan su precio en bolívares inmediatamente; los artículos **`Fijo Bs`** conservan intacto su precio en bolívares y las ventas pasadas mantienen congelada su tasa histórica.
4. En el panel derecho (**Alertas de Stock Mínimo y Agotados**) puedes revisar de inmediato los artículos marcados en ámbar (**Bajo Stock**) o rojo (**Agotado**).

![Panel Operativo con Tasa BCV y Alertas](./capturas/02-dashboard-bcv-alertas.png)

---

### 3.2 Gestión de Catálogo y Precios Híbridos (`Catálogo y Precios`)
1. Entra a **Catálogo y Precios** en el menú lateral.
2. Usa el buscador por SKU/nombre y los filtros por categoría o tipo de precio (**Solo BCV** / **Solo Fijo Bs**).
3. *(Solo `ADMIN`)* Para añadir una categoría, escríbela en **Nueva categoría...** y pulsa **Crear**.
4. *(Solo `ADMIN`)* Para crear un artículo, haz clic en **Nuevo Producto** (se despliega el formulario inline superior sin ventanas emergentes):
   - Completa **SKU**, **Nombre**, **Categoría**, **Costo Referencial ($ USD)**, **Stock Inicial** (si es mayor a `0`, genera automáticamente una `ENTRADA` en el Kardex) y **Stock Mínimo**.
   - En **Regla de Precio**, elige **Indexado a Tasa BCV (USD → Bs.)** o **Precio Fijo en Bolívares (Bs.)**.
   - Presiona **Crear Producto**.
5. *(Solo `ADMIN`)* Usa **Editar** para actualizar precios o stock mínimo, o **Desactivar / Activar** para controlar la disponibilidad sin borrar el historial.

---

### 3.3 Inventario, Alertas y Kardex (`Inventario y Kardex` — solo `ADMIN`)
1. Accede a **Inventario y Kardex** y selecciona la pestaña deseada:
   - **Alertas de Reposición:** Muestra todos los artículos agotados o en bajo stock con acceso directo **Cargar Entrada**.
   - **Registrar Entrada / Ajuste:** Selecciona el producto, elige **ENTRADA** (cantidad positiva) o **AJUSTE** (positivo o negativo sin dejar stock por debajo de `0`), escribe el **Motivo obligatorio** y pulsa **Guardar Movimiento en Kardex**.
   - **Kardex de Movimientos:** Filtra la auditoría completa (`Entrada`, `Venta POS`, `Ajuste`, `Anulación`) por producto, tipo y rango de fechas, viendo `Stock Ant. → Nuevo` y el usuario responsable.

---

### 3.4 Cobro en Mostrador con Pagos Simples o Mixtos (`Punto de Venta`)
1. Abre **Punto de Venta** (`POS`).
2. Busca los artículos por SKU o nombre (o filtra por categoría) y haz clic en cada tarjeta para añadirlos al **Carrito de Compra**. Cada artículo muestra su precio en **Bs.**, **$ USD**, etiqueta **`BCV` / `Fijo Bs`** y stock disponible.
3. Ajusta cantidades con `+` / `-` (el sistema bloquea superar el stock disponible) y verifica el **Total en Bolívares** y **Total Referencial USD**.
4. Opcionalmente ingresa el nombre y **Cédula / RIF** del cliente (por defecto `Consumidor Final`).
5. En **Métodos de Pago (Simple o Mixto)**:
   - Selecciona el método (`Efectivo Bs`, `Pago Móvil`, `Punto de Venta`, `Divisa USD`, `Zelle`, `Transferencia Bs`), ingresa el monto y la referencia si aplica.
   - Haz clic en **+ Agregar pago** para combinar varios métodos en `VES` y `USD` en la misma compra (puedes usar **Completar saldo** para calcular el monto exacto restante).
   - Verifica el **Total abonado (Bs.)** y el **Vuelto en Bs.** en tiempo real.
6. Presiona **Confirmar Venta y Emitir Comprobante**.

![Punto de Venta con Carrito y Pago Mixto](./capturas/03-pos-pago-mixto.png)

### 3.5 Emisión e Impresión del Comprobante Interno
Al confirmar la venta se muestra el **Comprobante Interno / Nota de Entrega** con los datos del comercio, correlativo (`NV-YYYY-000001`), tasa BCV congelada, ítems, pagos mixtos y vuelto:
- Haz clic en **Imprimir / Guardar PDF** para imprimir en impresora local o guardar en PDF desde el navegador sin internet (`@media print` oculta automáticamente la barra lateral y los botones).
- Pulsa **Nueva venta en mostrador** para continuar atendiendo.

![Comprobante Interno Imprimible](./capturas/04-comprobante-imprimible.png)

---

### 3.6 Historial de Ventas y Anulación Controlada (`Historial de Ventas`)
1. Ingresa a **Historial de Ventas** y filtra por número de comprobante/cliente, estado (`Completadas` / `Anuladas`) o rango de fechas.
2. Haz clic en **Ver / Imprimir** en cualquier venta autorizada para reabrir su comprobante.
3. *(Solo `ADMIN`)* En ventas con estado **Completada**, haz clic en **Anular**, escribe el **motivo obligatorio** (mínimo 5 caracteres) en el panel inline rojo y pulsa **Confirmar Anulación**. El sistema devuelve el stock atómicamente y registra `ANULACION_VENTA` en el Kardex.

---

### 3.7 Reportes y Cierre Diario (`Reportes y Cierre`)
1. Entra a **Reportes y Cierre**:
   - **Cierre Diario / Rango:** Selecciona fechas (o pulsa **Hoy**) para consultar **Total Ventas Netas (Bs. / USD)**, **Tickets Completados** (excluyendo anuladas), **Total Recibido**, **Total Vueltos** y la tabla **Desglose por Método de Pago**. Haz clic en **Imprimir Reporte** si deseas guardarlo en PDF.
   - *(Solo `ADMIN`)* **Valoración de Inventario y Reposición:** Muestra el total de SKUs/unidades activas, valoración a precio de venta (Bs. y USD), costo referencial USD y la tabla de **Productos por Reponer**.

![Reporte de Cierre Diario por Método de Pago](./capturas/05-reportes-cierre.png)

---

### 3.8 Gestión de Usuarios (`Usuarios` — solo `ADMIN`)
1. Entra a **Usuarios** en el menú lateral.
2. Usa el formulario inline **Registrar Nuevo Usuario** para crear cuentas con rol **`CAJERO`** o **`ADMIN`**.
3. En la tabla inferior puedes **Activar** o **Desactivar** cuentas (un usuario inactivo pierde inmediatamente el acceso al sistema).

---

## 4. Solución de Problemas y Preguntas Frecuentes (FAQ)
- **¿Por qué un producto no cambió de precio al actualizar la tasa BCV?**  
  Verifica su etiqueta en `Catálogo y Precios`. Solo los artículos **`BCV`** se ajustan automáticamente; los artículos **`Fijo Bs`** conservan su precio exacto en bolívares.
- **El POS rechaza una venta por "Stock insuficiente":**  
  La operación es atómica (`SELECT ... FOR UPDATE`) para evitar inventario negativo. El `ADMIN` debe verificar existencias o cargar una `ENTRADA` en `Inventario y Kardex`.
- **¿Puedo trabajar si se corta el internet en el comercio?**  
  Sí. En instalación local (`iniciar-local.bat` → `http://localhost:3000`), el backend Express, el frontend Tailwind/React y MySQL corren 100% en tu PC sin peticiones externas.
- **¿Cambiar la tasa BCV hoy modifica las ventas de ayer?**  
  No. Cada venta congela `tasa_bcv_aplicada` y los precios unitarios del instante de emisión.

---

## 5. Guion de Demo Final (5–10 Minutos — Rúbrica UNETI)

1. **Minuto 0:00 – 1:30 | Problema y Metodología Spec-Driven:**
   - Mostrar [`PROJECT_SPEC.md`](../PROJECT_SPEC.md), `docs/planificacion/01..05.md` y [`docs/IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) aprobado por hitos. Explicar la problemática de papelerías venezolanas (licencias costosas, fallas de internet y precios híbridos BCV/Fijo Bs).
2. **Minuto 1:30 – 3:00 | Auditoría con Skill en Google Antigravity:**
   - Mostrar `.agent/skills/validador-pos-mysql/SKILL.md` y el reporte en verde [`docs/AUDITORIA_SKILL_HITO5.md`](./AUDITORIA_SKILL_HITO5.md) (`0 CRITICAL`, `0 MAJOR`, `30/30` tests en verde, `0 CDNs`).
   - ![Evidencia de Ejecución del Skill validador-pos-mysql](./capturas/06-skill-antigravity.png)
3. **Minuto 3:00 – 6:30 | Recorrido en Vivo (App Desplegada / Demo):**
   - Iniciar sesión como `ADMIN` → revisar alertas de bajo stock/agotado en `Dashboard` → actualizar la **Tasa BCV** en vivo y demostrar en `Catálogo y Precios` cómo cambia un artículo `BCV` mientras un artículo `Fijo Bs` permanece idéntico.
   - Ir a `Punto de Venta`, armar carrito mixto, cobrar con **Pago Móvil (`VES`) + Divisa (`USD`)**, emitir e imprimir el comprobante interno (`window.print()`).
   - Mostrar `Reportes y Cierre` (cuadre por método de pago) y demostrar `Anulación` devolviendo stock al `Kardex`.
   - Cerrar sesión, entrar como `CAJERO` y demostrar el RBAC (menú restringido y acceso solo a sus ventas del turno).
4. **Minuto 6:30 – 8:30 | Demostración de Operación Local 100% Offline:**
   - Desconectar Wi-Fi/red en la PC local, abrir `http://localhost:3000` (levantado con `iniciar-local.bat`), abrir DevTools → pestaña *Network* comprobando `0` peticiones a CDNs externos y registrar una venta offline contra MySQL local.
5. **Minuto 8:30 – 9:30 | Cierre y Repositorio GitHub:**
   - Mostrar repositorio limpio en GitHub (`git ls-files .env` vacío, `DOCS_TECNICA.md`, `MANUAL_USUARIO.md` y pruebas automatizadas).

---

## 6. Créditos y Aval Académico
- **Proyecto:** PuntoLocal VE — Proyecto Final de Ingeniería de Software Agentiva
- **Autor:** Josseth Arroyo
- **Institución:** Universidad Nacional Experimental de las Telecomunicaciones e Informática (UNETI) — Educación Continua (Aval: 1 Crédito Académico)
- **Facilitador:** Dr. Carlos Berbeci
