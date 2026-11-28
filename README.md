# PuntoLocal VE — POS, Inventario y Reportes Multimoneda (BCV)

Aplicación Full Stack de Punto de Venta (POS), control de inventario, comprobantes imprimibles y reportes diseñada para pequeños comercios en Venezuela (caso de uso piloto: **papelería**), desarrollada bajo la metodología **Spec-Driven Development** con **Google Antigravity** para el programa **Ingeniería de Software Agentiva — UNETI**.

## Propuesta de Valor
- **Operación Local PC 100% sin internet (`APP_MODE=local`):** Corre localmente con su propia base de datos **MySQL/MariaDB** y todos los recursos visuales (**React + Tailwind CSS + `@fontsource/inter` + `lucide-react`**) empaquetados localmente con **0 CDNs externos**.
- **Modo Demo Web (`APP_MODE=demo`):** Empaquetada con `Dockerfile` multi-stage lista para despliegue HTTPS en Google Cloud Run (o plataforma equivalente) conectada a MySQL en la nube.
- **Precios Híbridos (`BCV` / `FIJO_BS`):** Recalcula automáticamente los artículos indexados a la tasa BCV vigente y mantiene inalterables los artículos con precio fijo en bolívares.
- **Pagos Múltiples y Transacciones ACID (`InnoDB`):** Cobros simples o mixtos (`VES` + `USD`) con bloqueo `SELECT ... FOR UPDATE`, congelamiento histórico de tasa, reversión atómica por anulación, kardex completo y alertas tempranas de reposición.

## Enlaces del Proyecto
- **Demo Web Pública (HTTPS):** `<!-- INSERTAR_URL_PUBLICA_HTTPS_TRAS_DESPLIEGUE -->` *(Pendiente de autorización de despliegue remoto)*
- **Especificación Maestra:** [`PROJECT_SPEC.md`](./PROJECT_SPEC.md)
- **Plan de Implementación por Hitos:** [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md)
- **Documentación Técnica:** [`docs/DOCS_TECNICA.md`](./docs/DOCS_TECNICA.md)
- **Manual de Usuario y Guion de Demo:** [`docs/MANUAL_USUARIO.md`](./docs/MANUAL_USUARIO.md)
- **Auditoría del Skill (`/validador-pos-mysql`):** [`docs/AUDITORIA_SKILL_HITO5.md`](./docs/AUDITORIA_SKILL_HITO5.md)

## Stack Tecnológico
- **Frontend:** React 18, Vite 6, TypeScript, **Tailwind CSS v3 (instalación local npm)**, `@fontsource/inter`, `lucide-react`, `react-router-dom`
- **Backend:** Node.js 20 LTS, Express, TypeScript, `mysql2/promise`, `zod`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`
- **Base de Datos:** MySQL 8.0+ / MariaDB 10.4+ (`InnoDB`, `utf8mb4_unicode_ci`) — 9 tablas + 5 índices
- **Pruebas:** Vitest + Supertest (**9/9 suites, 30/30 pruebas en verde**)
- **Automatización Agéntica:** Google Antigravity + Skill personalizado `.agent/skills/validador-pos-mysql/SKILL.md`

## Arranque Rápido en Local (Windows — 100% Offline)

```powershell
# 1. Crear archivo .env desde la plantilla y configurar credenciales MySQL locales
Copy-Item .env.example .env

# 2. Instalar dependencias (backend + frontend)
npm run install:all

# 3. Ejecutar migraciones y datos semilla idempotentes (papelería)
npm run db:migrate
npm run db:seed

# 4. Compilar frontend local (0 CDNs) y backend
npm run build

# 5. Iniciar en modo 100% local offline (http://localhost:3000)
.\iniciar-local.bat
```

## Pruebas y Calidad

```powershell
# Preparar BD aislada de pruebas (puntolocal_ve_test) sin tocar puntolocal_ve
npm --prefix backend run db:reset-test

# Ejecutar suite completa (unitarias + integración MySQL)
npm test

# Verificar lint y build en backend y frontend
npm run lint
npm run build
```

## Empaquetado para Demo Web (`APP_MODE=demo`)
El repositorio incluye [`Dockerfile`](./Dockerfile) multi-stage y [`.dockerignore`](./.dockerignore) listos para construir y desplegar en Google Cloud Run (sirviendo `frontend/dist` y `/api/v1/*` bajo el mismo origen HTTPS). Consulta la guía paso a paso en la Sección 6 de [`docs/DOCS_TECNICA.md`](./docs/DOCS_TECNICA.md).

## Estructura del Repositorio
```text
puntolocal-ve-uneti/
├── .agent/skills/validador-pos-mysql/SKILL.md
├── backend/                   # API REST Express + TypeScript + MySQL2 + Vitest
├── frontend/                  # SPA React + Vite + Tailwind CSS local (0 CDNs)
├── database/
│   ├── migrations/            # 001_initial_schema.sql, 002_indexes.sql
│   └── seeds/                 # 001_catalog_and_payment_methods.sql
├── docs/
│   ├── planificacion/         # 01_IDEA_NEGOCIO.md .. 05_ROADMAP.md
│   ├── capturas/              # Guía y capturas estandarizadas (01..06)
│   ├── IMPLEMENTATION_PLAN.md
│   ├── AUDITORIA_SKILL_HITO5.md
│   ├── DOCS_TECNICA.md
│   └── MANUAL_USUARIO.md
├── Dockerfile
├── .dockerignore
├── iniciar-local.bat
├── PROJECT_SPEC.md
├── .env.example
├── .gitignore
└── README.md
```

## Estado del Proyecto
- [x] **Fase 1 y 2:** Planificación (`01..05.md`) y Especificación Maestra (`PROJECT_SPEC.md`)
- [x] **Hito 1:** Plan aprobado en Antigravity, estructura base, migraciones y seeds MySQL idempotentes
- [x] **Hito 2:** Backend Núcleo (Auth JWT/RBAC, Usuarios, Tasa BCV, Catálogo `BCV`/`FIJO_BS`, Alertas)
- [x] **Hito 3:** Motor POS ACID (`FOR UPDATE`), Pagos Mixtos, Anulación, Kardex y Reportes (`30/30` tests)
- [x] **Hito 4:** Frontend React + Tailwind CSS Local Offline-First (`0 CDNs`, `0 mocks`, comprobante `@media print`)
- [x] **Hito 5:** Ejecución y evidencia del Skill `/validador-pos-mysql` (`0 CRITICAL`, `0 MAJOR`)
- [x] **Hito 6 (Empaquetado y Docs):** `Dockerfile`, `iniciar-local.bat`, `DOCS_TECNICA.md`, `MANUAL_USUARIO.md`, `docs/capturas/` y `README.md`
- [ ] **Hito 6 (Despliegue Remoto):** Publicación HTTPS en nube y actualización de URL pública (pendiente de ejecución autorizada)

## Aval Académico
- **Autor:** Josseth Arroyo
- **Institución:** Universidad Nacional Experimental de las Telecomunicaciones e Informática (UNETI) — Educación Continua
- **Programa:** Ingeniería de Software Agentiva (1 Crédito Académico)
- **Facilitador:** Dr. Carlos Berbeci
