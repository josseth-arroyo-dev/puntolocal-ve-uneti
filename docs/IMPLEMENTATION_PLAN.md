# Plan de Implementación — PuntoLocal VE

> **Estado:** `PENDIENTE DE GENERACIÓN Y APROBACIÓN EN GOOGLE ANTIGRAVITY (FASE 3.1)`
> **Fuente de verdad:** `PROJECT_SPEC.md` y `docs/planificacion/01..05.md`

## Instrucciones de Control Agéntico
Antes de escribir código fuente en `backend/`, `frontend/` o `database/`, Google Antigravity debe completar este documento con el desglose atómico de archivos, comandos de verificación y estrategia de pruebas por hito, deteniéndose para **aprobación humana obligatoria**.

---

## Hito 1 — Estructura Base y Esquema MySQL
- **Estado:** Pendiente
- **Archivos a crear:** *(Por detallar por Antigravity)*
- **Verificación:** Ejecución limpia de migraciones SQL y seeds en MySQL local + `GET /api/v1/health`.

## Hito 2 — Backend: Seguridad (JWT/RBAC), Tasa BCV, Productos y Alertas
- **Estado:** Pendiente
- **Archivos a crear:** *(Por detallar por Antigravity)*
- **Verificación:** Pruebas unitarias de cálculo `BCV` vs. `FIJO_BS` y validación de permisos `403` para `CAJERO`.

## Hito 3 — Backend: Ventas POS Atómicas, Pagos Mixtos, Anulación y Reportes
- **Estado:** Pendiente
- **Archivos a crear:** *(Por detallar por Antigravity)*
- **Verificación:** Pruebas de integración en MySQL (transacción atómica, bloqueo por stock insuficiente, reversión por anulación y cuadre de cierre diario).

## Hito 4 — Frontend React + Vite + Tailwind CSS Local (Offline-First)
- **Estado:** Pendiente
- **Archivos a crear:** *(Por detallar por Antigravity)*
- **Verificación:** Build local (`npm run build`), verificación de 0 CDNs externos y prueba manual de todos los flujos sin internet.

## Hito 5 — Verificación del Skill en Google Antigravity
- **Estado:** Pendiente
- **Skill objetivo:** `.agent/skills/validador-pos-mysql/SKILL.md`
- **Verificación:** Ejecución real del Skill en Antigravity y archivo del reporte de auditoría.

## Hito 6 — Despliegue Web Público y Cierre Documental
- **Estado:** Pendiente
- **Verificación:** URL pública HTTPS activa, pruebas E2E básicas, actualización de `DOCS_TECNICA.md`, `MANUAL_USUARIO.md` y `README.md`.

---

## Registro de Aprobación Humana
- **Revisado por:** *(Nombre del estudiante)*
- **Fecha de aprobación:** *(DD/MM/AAAA)*
- **Observaciones previas a codificar:** *(Registrar ajustes antes de autorizar ejecución)*