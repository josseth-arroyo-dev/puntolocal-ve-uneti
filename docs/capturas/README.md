# Capturas de Pantalla — PuntoLocal VE

Guarda en esta carpeta (`docs/capturas/`) las **6 capturas reales** con los nombres exactos listados abajo para que queden enlazadas automáticamente desde [`docs/MANUAL_USUARIO.md`](../MANUAL_USUARIO.md):

| Archivo | Pantalla / Evidencia requerida | Qué debe visualizarse |
| :--- | :--- | :--- |
| `01-login.png` | Pantalla de Inicio de Sesión (`/login`) | Formulario de acceso con badge de modo (`Operación Local 100% Offline` o `Entorno Demo Web`). |
| `02-dashboard-bcv-alertas.png` | Panel Operativo (`/`) como `ADMIN` | KPIs del día, barra superior con tasa BCV vigente, panel de actualización inline de Tasa BCV y tabla de alertas (`Agotado` / `Bajo Stock`). |
| `03-pos-pago-mixto.png` | Punto de Venta (`/pos`) | Artículos en el carrito mostrando `Bs.` y `$ USD` con etiquetas `BCV` / `Fijo Bs`, y constructor de **pago mixto** (ej. Pago Móvil `VES` + Divisa `USD`) con cálculo en vivo de abonado/vuelto. |
| `04-comprobante-imprimible.png` | Comprobante Interno (`SaleReceiptPrint`) | Datos del comercio leídos desde `.env`, correlativo `NV-YYYY-000001`, tasa BCV congelada, desglose de ítems/pagos y vista lista para imprimir o guardar PDF. |
| `05-reportes-cierre.png` | Reportes Operativos (`/reports`) | Cierre diario por fecha con totales en `Bs.` / `$ USD` y tabla de desglose por método de pago (solo ventas `COMPLETADA`). |
| `06-skill-antigravity.png` | Evidencia del Skill en Google Antigravity | Invocación de `/validador-pos-mysql` con la tabla Markdown de auditoría en verde (`0 CRITICAL`, `0 MAJOR`). |
