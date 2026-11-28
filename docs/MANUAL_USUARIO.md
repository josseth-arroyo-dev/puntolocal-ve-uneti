# Manual de Usuario — PuntoLocal VE

## 1. Introducción y Acceso
**PuntoLocal VE** es un sistema de Punto de Venta (POS), inventario y reportes diseñado para pequeños comercios en Venezuela (caso de uso: papelería y artículos de oficina). Permite trabajar **localmente en la PC del negocio sin internet** y también probar su funcionamiento mediante la **demo web**.

- **Acceso Local (PC del negocio):** `http://localhost:3000`
- **Acceso Demo Web (Evaluación):** *(Insertar URL pública HTTPS en Hito 6)*
- **Navegador recomendado:** Google Chrome o Microsoft Edge actualizado.

### Inicio de Sesión
1. Ingresa a la dirección local o a la URL de la demo.
2. Escribe tu **Usuario** y **Contraseña** asignados.
3. Haz clic en **Iniciar Sesión**.

*(Espacio reservado para captura: Pantalla de Inicio de Sesión)*

## 2. Descripción de Roles
| Rol | Qué puede hacer | Qué NO puede hacer |
| :--- | :--- | :--- |
| **Administrador (`ADMIN`)** | Actualizar tasa BCV, crear/editar productos y precios, cargar entradas de inventario, ver alertas, registrar y anular ventas, gestionar usuarios y ver todos los reportes. | — |
| **Cajero (`CAJERO`)** | Consultar productos y precios del día (Bs y USD), registrar ventas con uno o varios métodos de pago, imprimir comprobantes y consultar sus ventas del día. | Cambiar tasa BCV, editar precios/productos, registrar ajustes de inventario, crear usuarios o anular ventas. |

## 3. Guía Paso a Paso de Flujos Principales

### 3.1 Actualizar la Tasa BCV del Día (`ADMIN`)
1. En el menú lateral o encabezado superior, haz clic en **Tasa BCV**.
2. Introduce el valor oficial del día (ejemplo: `45.8500`) y presiona **Actualizar Tasa**.
3. Todos los productos configurados en modo **BCV** actualizarán inmediatamente su precio en bolívares; los productos en modo **Fijo Bs** mantendrán su monto original.

*(Espacio reservado para captura: Actualización de Tasa BCV e historial)*

### 3.2 Registrar o Editar un Producto (`ADMIN`)
1. Ve a **Productos** y haz clic en **Nuevo Producto**.
2. Completa SKU, nombre, categoría, stock inicial y stock mínimo de alerta.
3. Elige el **Tipo de Precio**:
   - **Indexado BCV:** Ingresa el precio en `$ USD`; el sistema calculará el precio en `Bs.` automáticamente.
   - **Precio Fijo Bs:** Ingresa el precio fijo en bolívares.
4. Guarda los cambios.

*(Espacio reservado para captura: Formulario de creación de producto)*

### 3.3 Revisar Alertas y Cargar Entradas de Inventario (`ADMIN`)
1. En el **Dashboard** o en **Alertas de Inventario**, revisa los artículos marcados en **Bajo Stock** o **Agotado**.
2. Para reponer existencias, entra a **Inventario → Nuevo Movimiento**, selecciona el producto, elige tipo **ENTRADA**, indica la cantidad y el motivo (ej. *"Compra de cuadernos"*), y confirma.

*(Espacio reservado para captura: Panel de alertas y kardex)*

### 3.4 Registrar una Venta con Múltiples Métodos de Pago (`CAJERO` / `ADMIN`)
1. Abre el módulo **Punto de Venta (POS)**.
2. Busca los artículos por nombre o código SKU y agrégalos al carrito.
3. Verifica el total en **Bs.** y su equivalente en **$ USD**.
4. En la sección **Pagos**, agrega uno o más métodos (ejemplo: `Bs. 150.00` por Pago Móvil con referencia + `$2.00` en Divisa USD).
5. Cuando el monto cubra el total, haz clic en **Confirmar Venta**.
6. Se mostrará el **Comprobante de Venta** con botón para **Imprimir / Guardar PDF**.

*(Espacio reservado para captura: Pantalla POS con pago mixto y comprobante imprimible)*

### 3.5 Consultar Reportes y Cierre Diario (`ADMIN`)
1. Accede a **Reportes → Cierre Diario**.
2. Selecciona la fecha deseada para ver el total vendido en Bs y USD, la cantidad de ventas completadas y el desglose exacto por cada método de pago.

*(Espacio reservado para captura: Reporte de cierre diario)*

## 4. Solución de Problemas y Preguntas Frecuentes (FAQ)
- **¿Por qué un producto no cambió de precio al actualizar la tasa BCV?**  
  Verifica si el artículo está configurado como `FIJO_BS`. Solo los productos marcados como `BCV` ajustan su monto en bolívares automáticamente.
- **El sistema no me permite completar una venta indicando "Stock insuficiente":**  
  Significa que la cantidad solicitada supera las unidades disponibles en inventario. El `ADMIN` debe verificar existencias o registrar una entrada en Kardex.
- **¿Puedo usar PuntoLocal VE si se cae el internet en la papelería?**  
  Sí. En instalación local (`localhost:3000`) toda la aplicación y la base de datos MySQL corren en tu propia computadora sin necesidad de conexión a internet.
- **¿Cambiar la tasa BCV hoy modifica las ventas de ayer?**  
  No. Cada venta guarda congelada la tasa BCV exacta con la que fue cobrada.

## 5. Créditos y Soporte
- **Proyecto:** PuntoLocal VE — Proyecto Final de Ingeniería de Software Agentiva
- **Autor:** *(Tu nombre completo)*
- **Institución:** Universidad Nacional Experimental de las Telecomunicaciones e Informática (UNETI) — Educación Continua (Aval: 1 Crédito Académico)
- **Facilitador:** Dr. Carlos Berbeci