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
1. Al iniciar sesión accedes al **Panel Operativo** (`Dashboard`), donde visualizas 4 tarjetas KPI del día: **Ventas del día (Bs. / USD)**, **Comprobantes emitidos**, **Tasa BCV Vigente** (con etiqueta de origen **`BCV API`** o **`Manual`** y aviso en ámbar si está desactualizada respecto a hoy en Venezuela) y **Alertas de inventario**.
2. *(Solo `ADMIN`)* En la tarjeta **Tasa BCV e Historial Reciente** dispones de dos opciones:
   - **Sincronizar BCV (API):** Consulta automáticamente la tasa oficial desde el servicio externo configurado (`ve.dolarapi.com`). El sistema además sincroniza automáticamente al arrancar y a las `09:00` y `13:00` (hora Venezuela). Si el equipo está sin internet, el sistema conserva sin errores la última tasa guardada localmente.
   - **Actualización Manual (`BCV_MANUAL`):** Ingresa la **Nueva tasa (Bs. por 1 USD)** y presiona **Guardar Tasa Manual**.
3. Todos los artículos configurados como **`BCV`** recalculan su precio en bolívares inmediatamente; los artículos **`Fijo Bs`** conservan intacto su precio en bolívares y las ventas pasadas mantienen congelada su tasa histórica.
4. En el panel derecho (**Alertas de Stock Mínimo y Agotados**) puedes revisar de inmediato los artículos marcados en ámbar (**Bajo Stock**) o rojo (**Agotado**).

![Panel Operativo con Tasa BCV y Alertas](./capturas/02-dashboard-bcv-alertas.png)

---

### 3.2 Gestión de Catálogo, Categorías, Imágenes Locales y Precios Híbridos (`Catálogo y Precios`)
1. Entra a **Catálogo y Precios** en el menú lateral. En la parte superior encontrarás **2 pestañas**: **`Productos`** y **`Categorías`** *(edición y gestión de categorías disponible para `ADMIN`)*.
2. En la pestaña **`Productos`**:
   - Usa el buscador por SKU/nombre, el **selector buscable de Categoría**, el filtro por **Tipo de Precio** (`Todos` / `Solo BCV` / `Solo Fijo Bs`), el filtro de **Stock** (`Todos` / `Disponible` / `Bajo Stock` / `Agotado`) y el **conmutador de vista (`Tarjetas` / `Lista`)**.
   - Haz clic en cualquier **miniatura de producto** para abrir la **vista ampliada (lightbox)** con foto en grande, nombre y SKU.
   - En vista **Lista**, haz clic en cualquier cabecera de columna para **ordenar ascendente o descendente**.
3. *(Solo `ADMIN`)* Para crear o editar un artículo, haz clic en **`+ Nuevo Producto`** (o **`Editar`** en cualquier artículo) para abrir el **modal estructurado en 2 columnas**:
   - **Columna izquierda (Imagen local 100% offline):** pulsa **Seleccionar imagen** o **Cambiar foto** para cargar una fotografía `JPG`, `PNG` o `WEBP` (máx. `2 MB`) con vista previa inmediata, o **Quitar foto** para eliminarla.
   - **Columna derecha:** completa **1. Identificación** (SKU, Categoría con buscador instantáneo, Nombre), **2. Regla de Precio** (**Indexado a Tasa BCV** o **Precio Fijo en Bolívares**, con **vista previa en tiempo real** en `Bs.` y `$ USD`) y **3. Inventario y Descripción**.
   - Presiona **Crear Producto** o **Guardar Cambios**.
4. *(Solo `ADMIN`)* En la pestaña **`Categorías`** puedes crear nuevas categorías (**`+ Nueva Categoría`**), **renombrarlas (`Editar`)**, ver el conteo de productos asociados y **Activar / Desactivar** categorías mediante modal.

---

### 3.3 Inventario, Alertas y Kardex (`Inventario y Kardex` — solo `ADMIN`)
1. Accede a **Inventario y Kardex** y selecciona la pestaña deseada:
   - **Alertas de Reposición:** Tabla ordenable con todos los artículos agotados o en bajo stock y acceso directo **Cargar Entrada**.
   - **Registrar Entrada / Ajuste:** Selecciona el producto usando el **buscador desplegable por SKU/nombre** (que muestra stock actual), elige **ENTRADA** o **AJUSTE** (sin dejar stock por debajo de `0`), escribe el **Motivo obligatorio** y pulsa **Guardar Movimiento en Kardex**.
   - **Kardex de Movimientos:** Filtra la auditoría completa (`Entrada`, `Venta POS`, `Ajuste`, `Anulación`) usando el selector buscable de producto, tipo y rango de fechas, con ordenamiento por columnas y cabeceras fijas.

---

### 3.4 Cobro en Mostrador con Pagos Simples o Mixtos (`Punto de Venta`)
1. Abre **Punto de Venta** (`POS`). Puedes alternar entre vista **Tarjetas** y vista **Lista**, filtrar mediante el **buscador desplegable de categoría** en la barra superior o presionar **`F4`** para enfocar el buscador por SKU/nombre. Haz clic en cualquier miniatura para previsualizar la foto ampliada del producto.
2. Haz clic en **`+`** en cada artículo para añadirlo al **Carrito de Compra** (panel derecho compacto con foto miniatura, precio c/u, controles `-` / `+` y total en **Bs.** / **$ USD**).
3. Pulsa **Procesar Pago (F2)** (o la tecla **`F2`**) para abrir el modal **PROCESAR PAGO**.
4. Opcionalmente edita el nombre del **Cliente** (por defecto `Consumidor Final`) y su **Cédula / RIF**.
5. En **MÉTODOS DE PAGO** (cada nuevo pago aparece siempre arriba en la lista):
   - Selecciona el método (`Efectivo Bs`, `Pago Móvil`, `Punto de Venta`, `Divisa USD`, `Zelle`, `Transferencia Bs`), ingresa el monto (o usa **Completar saldo**), revisa el equivalente calculado en la otra moneda y escribe la referencia si aplica.
   - Pulsa el botón de **check (`✓`)** (o `Enter`) para aceptar y compactar ese pago en una fila confirmada (puedes editarlo con el ícono de lápiz o eliminarlo con la papelera).
   - Si el cliente combina varios métodos (`VES` + `USD`), pulsa **`+ Agregar pago`** y repite el paso hasta que el **Restante** llegue a `Bs. 0,00` (el sistema calculará automáticamente el **Cambio / Vuelto** si existe excedente).
6. Haz clic en **CONFIRMAR VENTA** para registrar la transacción atómica y abrir el comprobante imprimible.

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
   - **Cierre Diario / Rango:** Selecciona fechas (o pulsa **Hoy**) para consultar **Total Ventas Netas (Bs. / USD)**, **Tickets Completados** (excluyendo anuladas), **Total Recibido**, **Total Vueltos**, la tabla ordenable **Desglose por Método de Pago** y la tabla **Ventas del Período** con botón **`Ver / Imprimir`** en cada fila para abrir y reimprimir cualquier comprobante en un modal sin salir del reporte. Haz clic en **Imprimir Reporte** para guardar el cierre completo en PDF.
   - *(Solo `ADMIN`)* **Valoración de Inventario y Reposición:** Muestra el total de SKUs/unidades activas, valoración a precio de venta (Bs. y USD), costo referencial USD y la tabla ordenable de **Productos por Reponer**.

![Reporte de Cierre Diario por Método de Pago](./capturas/05-reportes-cierre.png)

---

### 3.8 Gestión de Usuarios (`Usuarios` — solo `ADMIN`)
1. Entra a **Usuarios** en el menú lateral.
2. Haz clic en **`+ Nuevo Usuario`** (esquina superior derecha) para abrir el modal de registro de cuentas **`CAJERO`** o **`ADMIN`**.
3. En la tabla ordenable puedes pulsar **`Editar`** en cualquier fila para actualizar nombre, usuario, rol o contraseña opcional, o pulsar **`Activar` / `Desactivar`** para controlar el acceso inmediato (el sistema impide desactivar o degradar tu propia cuenta de administrador).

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
   - Mostrar `.agent/skills/validador-pos-mysql/SKILL.md` y el reporte en verde [`docs/AUDITORIA_SKILL_HITO5.md`](./AUDITORIA_SKILL_HITO5.md) (`0 CRITICAL`, `0 MAJOR`, `42/42` tests en verde, `0 CDNs`).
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
