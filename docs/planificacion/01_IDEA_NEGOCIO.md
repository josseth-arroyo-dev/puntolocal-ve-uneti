# 01 — Idea de Negocio: PuntoLocal VE

> Sistema ligero de Punto de Venta (POS), Inventario, Comprobantes y Reportes con gestión multimoneda (BCV) para pequeños comercios en Venezuela.

## 1. Definición de la Problemática Real
Los pequeños comercios minoristas en Venezuela —como papelerías, librerías, quincallas y tiendas de útiles escolares y de oficina— enfrentan diariamente tres problemas críticos:
1. **Alto costo del software administrativo tradicional:** Soluciones comerciales consolidadas en el país (como Valery, Saint o Profit) implican costos de licenciamiento, soporte técnico y renovaciones que resultan elevados para negocios pequeños o familiares.
2. **Descontrol operativo y dependencia de internet:** Al no poder costear un sistema formal, muchos comercios recurren a cuadernos o hojas de cálculo aisladas, generando descuadres de caja, ventas sin existencia real y quiebres de inventario por falta de alertas. Al mismo tiempo, la inestabilidad de internet impide depender de herramientas exclusivamente en la nube para cobrar en mostrador.
3. **Fricción por economía bimonetaria (USD / VES):** Los comerciantes deben actualizar precios a diario según la tasa oficial del Banco Central de Venezuela (BCV), mientras otros artículos conservan precio fijo en bolívares. Además, deben conciliar pagos múltiples o combinados (Efectivo Bs, Pago Móvil, Punto de Venta, Divisas USD, Zelle) en una misma compra sin perder trazabilidad.

## 2. Propuesta de Valor
**PuntoLocal VE** es una aplicación Full Stack de Punto de Venta e Inventario con **arquitectura dual** sobre un mismo código base:
- **Modo Local PC (Operación real 100% sin internet):** Se instala directamente en la computadora del comercio con su propia base de datos **MySQL** y todos los recursos de interfaz empaquetados localmente (cero dependencias de internet o CDNs), garantizando privacidad total de los datos y continuidad operativa.
- **Modo Demo Web (Evaluación y portafolio):** Se despliega en la nube conectado a una base de datos MySQL remota para realizar pruebas en línea y demostraciones públicas desde cualquier navegador.

### Diferenciadores clave
1. **Motor de precios híbrido (BCV vs. Precio Fijo):** Cada producto puede configurarse con precio base en USD (calculado automáticamente en Bs según la tasa BCV vigente) o con precio fijo en Bs inalterable ante cambios de tasa.
2. **Cobro ágil con múltiples métodos de pago:** Permite registrar uno o varios métodos de pago (Bs y USD) dentro de una misma venta, congelando la tasa BCV aplicada para mantener intactos los reportes históricos.
3. **Control preventivo de inventario:** Descuento atómico de existencias al confirmar cada venta, registro de movimientos (kardex) y alertas visuales inmediatas de bajo stock o agotado.

## 3. Público Objetivo y Roles del Sistema
- **Caso de uso piloto:** Pequeñas papelerías y tiendas de artículos escolares y de oficina en Venezuela (1 a 5 trabajadores, catálogo rotativo de 100 a 3.000 artículos).

| Rol | Perfil | Permisos principales en el MVP |
|---|---|---|
| **ADMIN** | Propietario o encargado del negocio | Gestión de usuarios, categorías, productos, modo de precio (`BCV` o `FIJO_BS`), actualización de tasa BCV del día, entradas/ajustes de inventario, anulación de ventas y acceso completo a reportes. |
| **CAJERO** | Vendedor de mostrador | Consulta rápida de catálogo y precios del día (USD y Bs), registro de ventas, selección de métodos de pago simples o mixtos, impresión/PDF de comprobante y consulta de sus ventas del turno. |

## 4. Alcance del MVP (Producto Mínimo Viable)

### Funcionalidades INCLUIDAS en el MVP
1. **Autenticación local y RBAC:** Login seguro con contraseñas cifradas (`bcrypt`), tokens JWT y permisos diferenciados para `ADMIN` y `CAJERO`.
2. **Gestión de Tasa BCV:** Registro manual (100% offline) de la tasa BCV vigente del día con historial auditable de cambios.
3. **Catálogo e Inventario de Productos:**
   - CRUD de categorías y productos (SKU único, nombre, categoría, costo referencial, stock actual, stock mínimo).
   - Configuración de precio por artículo: indexado a **tasa BCV** (precio en USD → conversión automática a Bs) o **precio fijo en Bs**.
   - Registro de entradas y ajustes manuales de inventario con trazabilidad en kardex.
4. **Alertas de Inventario:** Indicadores visuales en Dashboard y listado dedicado de productos con stock en nivel mínimo o agotados.
5. **Módulo de Ventas (POS) y Comprobante:**
   - Búsqueda rápida por SKU o nombre y carrito con vista simultánea en Bs y USD.
   - Soporte para **múltiples métodos de pago** (`Efectivo Bs`, `Pago Móvil`, `Punto de Venta`, `Divisa USD`, `Zelle`, `Transferencia Bs`), en pago único o combinado (mixto) con referencia opcional.
   - Descuento atómico de stock (bloqueando ventas si no hay existencias suficientes).
   - Comprobante interno / nota de entrega imprimible y exportable a PDF desde el navegador sin internet.
6. **Anulación Controlada de Ventas:** Permitida solo para `ADMIN`, con motivo obligatorio y reintegro automático de unidades al inventario.
7. **Consultas y Reportes Operativos:** Historial de ventas filtrable, cierre diario por método de pago (totales en Bs y equivalente en USD) y reporte de inventario actual y productos por reponer.

### Funcionalidades EXPLÍCITAMENTE EXCLUIDAS del MVP
- Facturación fiscal homologada por el SENIAT o integración física con impresoras fiscales propietarias.
- Contabilidad tributaria completa (libros legales de compra/venta, retenciones IVA/ISLR e IGTF fiscal complejo).
- Sincronización automática bidireccional multi-sucursal entre instalaciones locales y nube.
- Ventas a crédito (cuentas por cobrar / fiado) y módulo completo de cuentas por pagar a proveedores.