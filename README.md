<div align="center">

# SYNTX CRM

**Gestión comercial y entrega de proyectos de software en un solo lugar.**

![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6e9f18?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

---

## Descripción

SYNTX CRM es una aplicación web interna que unifica el ciclo completo de un proyecto de software: desde la primera consulta de un cliente hasta la entrega. Combina un pipeline de ventas y otro de desarrollo, mensajería por email, agenda, tareas, cotizaciones en PDF y analíticas, con control de acceso por roles y actualización en tiempo real.

## Funcionalidades

- **Pipelines:** tableros kanban de ventas y de desarrollo, con validaciones al cambiar de etapa e historial de tiempos por etapa.
- **Clientes:** empresas y contactos con ficha completa, actividad y documentos asociados.
- **Inbox:** conversaciones por contacto, redacción de emails con plantillas y variables, vista previa del mail y reintento de envíos fallidos.
- **Agenda y tareas:** reuniones (manuales o de Cal.com), tareas por prioridad y vencimiento, notas y registro de llamadas.
- **Plantillas y automatizaciones:** respuestas reutilizables y emails o tareas automáticos al cambiar de etapa.
- **Cotizaciones:** presupuestos con cálculo automático de totales, exportación a PDF y adjuntos en almacenamiento privado.
- **Analíticas:** dashboard de KPIs, gráficos y panel de SLA por etapa.
- **Plataforma:** tema oscuro y claro, búsqueda global, notificaciones, tiempo real y roles `admin`, `agent` y `viewer`.

## Tecnologías

| Capa | Herramientas |
| --- | --- |
| **Interfaz** | React 19, TypeScript 5.8, React Router 7, Tailwind CSS 4, Motion, Lucide |
| **Datos y estado** | TanStack Query 5, Supabase JS 2 |
| **Visualización y documentos** | Recharts, @hello-pangea/dnd (kanban), jsPDF, JSZip |
| **Backend** | Supabase: PostgreSQL con Row Level Security, Auth, Realtime, Storage y Edge Functions (Deno) |
| **Emails** | Resend |
| **Calidad** | Vitest, Testing Library, ESLint, Prettier, GitHub Actions |
| **Build** | Vite 6 |

## Arquitectura

```text
┌──────────────┐    consultas / mutaciones    ┌─────────────────────────┐
│  React SPA   │ ───────────────────────────▶ │  Supabase               │
│  (Vite)      │ ◀─────── realtime ────────── │  Postgres + RLS + Auth  │
└──────┬───────┘                              │  Storage (documentos)   │
       │ invoca                               └─────────────────────────┘
       ▼
┌──────────────────────┐   API    ┌──────────┐
│  Edge Function       │ ───────▶ │  Resend  │
│  send-email          │          └──────────┘
└──────────────────────┘
```

La seguridad vive en la base de datos: cada tabla tiene políticas RLS por rol y triggers de auditoría. El frontend nunca arma el HTML de los emails; lo hace la Edge Function, que valida la sesión y el rol antes de enviar.

## Primeros pasos

### Requisitos

- Node.js 20 o superior
- Un proyecto de [Supabase](https://supabase.com)
- [Supabase CLI](https://supabase.com/docs/guides/cli) para desplegar la Edge Function
- Una cuenta de [Resend](https://resend.com) con dominio verificado, solo si vas a enviar emails (ver [Envío de emails](#envío-de-emails))

### Instalación

```bash
git clone https://github.com/HugoFucksmann/CRM-SYNTX.git
cd CRM-SYNTX

bun install            # o: npm install

cp .env.example .env   # en Windows: copy .env.example .env
```

Completá `.env` con los datos de tu proyecto:

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Sí | URL del proyecto Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Sí | Clave pública `anon` del proyecto. |
| `VITE_DEFAULT_CALCOM_LINK` | No | Enlace de agenda para las plantillas. |
| `VITE_DEFAULT_MEETING_LINK` | No | Sala de videollamada por defecto. |
| `VITE_DEFAULT_DRIVE_LINK` | No | Carpeta compartida por defecto. |

### Base de datos

1. Abrí el **SQL Editor** de Supabase y ejecutá [`supabase/schema.sql`](supabase/schema.sql). Es idempotente: se puede repetir sin perder datos.
2. Registrá el primer usuario en Supabase Auth. Recibe el rol `admin`; los siguientes quedan como `agent`.
3. En bases existentes, aplicá además las migraciones de [`supabase/migrations`](supabase/migrations) en orden.

Para explorar la app con datos de ejemplo, el repositorio incluye [`supabase/seed_mock.sql`](supabase/seed_mock.sql) y su script de limpieza (solo para desarrollo o staging).

### Ejecución

```bash
npm run dev      # http://localhost:3000
```

> El resto de la aplicación funciona con lo anterior. Para **enviar emails** hace falta además configurar Resend y la Edge Function: ver la siguiente sección.

## Envío de emails

El CRM no envía correos desde el navegador: lo hace la Edge Function [`send-email`](supabase/functions/send-email), que usa **Resend** como proveedor. Sin esta configuración la app sigue funcionando, pero cada email queda registrado como "No enviado" en el Inbox.

### Qué se necesita

| Requisito | Para qué |
| --- | --- |
| Cuenta de [Resend](https://resend.com) | Proveedor que entrega los correos. |
| **Dominio verificado** en Resend (registros DNS SPF y DKIM) | Enviar desde una dirección propia a cualquier destinatario. Sin dominio verificado, Resend solo permite enviar a la dirección de tu propia cuenta. |
| **API key** de Resend | Autoriza a la función a enviar. |
| [Supabase CLI](https://supabase.com/docs/guides/cli) con sesión iniciada y el proyecto enlazado | Cargar los secretos y desplegar la función. |
| Edge Function `send-email` desplegada | Valida la sesión, arma el HTML y llama a Resend. |
| Usuario con rol `admin` o `agent` | Los usuarios `viewer` no pueden enviar. |

### Configuración

```bash
supabase login
supabase link --project-ref <PROJECT_REF>

# Credenciales de Resend y remitente (debe pertenecer al dominio verificado)
supabase secrets set \
  RESEND_API_KEY=<tu-api-key> \
  RESEND_FROM_EMAIL="SYNTX CRM <crm@tu-dominio.com>"

supabase functions deploy send-email
supabase secrets list      # verificar que ambos secretos estén cargados
```

`SUPABASE_URL` y `SUPABASE_ANON_KEY` los inyecta Supabase automáticamente; no hay que configurarlos.

Las claves de Resend viven solo en los secretos de Supabase: nunca van en `.env` ni en el código del frontend.

### Cómo funciona

1. El usuario envía un mensaje desde el Inbox, o una automatización lo dispara al cambiar de etapa.
2. La Edge Function valida la sesión y el rol, escapa el contenido y arma el HTML con la marca de SYNTX.
3. Resend entrega el correo. El resultado queda en la conversación: enviado, o "No enviado" con opción de reintentar.

> Si cambiás el diseño HTML de la función ([`handler.ts`](supabase/functions/send-email/handler.ts)), actualizá también la vista previa en [`src/lib/emailPreview.ts`](src/lib/emailPreview.ts) para que siga siendo fiel.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo. |
| `npm run build` | Build de producción en `dist/`. |
| `npm run preview` | Sirve el build localmente. |
| `npm run lint` | Chequeo de tipos y ESLint. |
| `npm run test` | Suite de tests con Vitest. |
| `npm run format:check` | Verifica el formato con Prettier. |

## Estructura

```text
src/
├── components/   Interfaz organizada por módulo
├── pages/        Una página por ruta
├── hooks/        Datos y lógica de negocio (TanStack Query)
├── services/     Acceso a Supabase por entidad
├── context/      Autenticación, tema y notificaciones
├── lib/          Utilidades: PDF, automatizaciones, storage
├── constants/    Pipelines, etapas y configuración
└── types/        Tipos del dominio

supabase/
├── schema.sql    Esquema completo de la base de datos
├── migrations/   Migraciones incrementales
├── functions/    Edge Function send-email
└── tests/        Tests SQL de RLS, triggers y RPCs

docs/             Documentación de diseño
```

## Roles y permisos

| Rol | Alcance |
| --- | --- |
| `admin` | Acceso total, gestión de roles y mantenimiento de datos. |
| `agent` | Crea y edita datos, envía emails. |
| `viewer` | Solo lectura. |

## Calidad

- **Tests de aplicación:** Vitest y Testing Library cubren hooks, servicios, componentes y utilidades.
- **Tests de base de datos:** [`supabase/tests`](supabase/tests) verifica RLS por rol, triggers y RPCs; se ejecuta con `psql` en un entorno local o de staging.
- **Integración continua:** GitHub Actions ejecuta lint, tests y build en cada push y pull request a `main` o `master`.

## Documentación

- [Guía de diseño](docs/DISENO.md): tema, paleta y tipografía.
- [Tests de base de datos](supabase/tests/README.md): cómo ejecutar los tests SQL.

## Licencia

Distribuido bajo la licencia [MIT](LICENSE). Libre para usar, copiar, modificar y distribuir.
