# PuntoLocal VE — POS, Inventario y Reportes Multimoneda (BCV)

Aplicación Full Stack de Punto de Venta (POS), control de inventario y reportes diseñada para pequeños comercios en Venezuela (caso de uso piloto: **papelería**), desarrollada bajo el paradigma **Spec-Driven Development** con **AppPlan AI** y **Google Antigravity** para el programa **Ingeniería de Software Agentiva — UNETI**.

## Propuesta de Valor
- **Operación Local PC 100% sin internet:** Corre localmente con su propia base de datos **MySQL** y activos de interfaz (**React + Tailwind CSS**) compilados localmente sin dependencias de CDNs externos.
- **Modo Demo Web:** El mismo código base puede desplegarse en la nube para pruebas y demostraciones públicas.
- **Precios Híbridos (BCV / Fijo Bs):** Recalcula automáticamente artículos indexados a la tasa BCV del día y mantiene inalterables los artículos con precio fijo en bolívares.
- **Pagos Múltiples y Alertas de Stock:** Cobros simples o mixtos (Bs y USD) con congelamiento histórico de tasa, transacciones ACID en MySQL y alertas tempranas de reposición.

## Enlaces del Proyecto
- **Demo Web Pública:** *(Por publicar en Hito 6)*
- **Especificación Maestra:** [`PROJECT_SPEC.md`](./PROJECT_SPEC.md)
- **Documentación Técnica:** [`docs/DOCS_TECNICA.md`](./docs/DOCS_TECNICA.md)
- **Manual de Usuario:** [`docs/MANUAL_USUARIO.md`](./docs/MANUAL_USUARIO.md)

## Stack Tecnológico
- **Frontend:** React 18, Vite, TypeScript, **Tailwind CSS (compilado local)**, `lucide-react`
- **Backend:** Node.js 20 LTS, Express, TypeScript, `mysql2/promise`, `zod`, `bcryptjs`, `jsonwebtoken`
- **Base de Datos:** MySQL 8.0+ (`InnoDB`, `utf8mb4`)
- **Pruebas:** Vitest + Supertest
- **Automatización Agéntica:** Google Antigravity + Skill personalizado `validador-pos-mysql`

## Estructura del Repositorio
```text
puntolocal-ve-uneti/
├── .agent/
│   └── skills/
│       └── validador-pos-mysql/
│           └── SKILL.md
├── docs/
│   ├── planificacion/
│   │   ├── 01_IDEA_NEGOCIO.md
│   │   ├── 02_PRD.md
│   │   ├── 03_TRD.md
│   │   ├── 04_MODELO_DATOS.md
│   │   └── 05_ROADMAP.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── DOCS_TECNICA.md
│   └── MANUAL_USUARIO.md
├── backend/                  # Se generará en Fase 3
├── frontend/                 # Se generará en Fase 3
├── database/                 # Migraciones y seeds MySQL (Fase 3)
├── PROJECT_SPEC.md
├── .env.example
├── .gitignore
└── README.md
```

## Estado Actual del Proyecto
- [x] **Fase 1:** Planificación (`01_IDEA_NEGOCIO.md` a `05_ROADMAP.md`)
- [x] **Fase 2:** Artefacto Maestro (`PROJECT_SPEC.md`)
- [x] **Fase 4 (Diseño):** Skill `.agent/skills/validador-pos-mysql/SKILL.md`
- [ ] **Fase 3:** Generación de `IMPLEMENTATION_PLAN.md`, Backend, Frontend, Pruebas y Despliegue en Google Antigravity
- [ ] **Fase 5:** Cierre de documentación final con capturas y Demo en vivo

## Aval Académico
- **Institución:** Universidad Nacional Experimental de las Telecomunicaciones e Informática (UNETI) — Educación Continua
- **Programa:** Ingeniería de Software Agentiva (1 Crédito Académico)
- **Facilitador:** Dr. Carlos Berbeci