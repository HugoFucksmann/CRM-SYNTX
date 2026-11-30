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

SYNTX CRM es una aplicación web interna que unifica el ciclo completo de un proyecto de software: desde la primera consulta de un cliente hasta la entrega. Combina un pipeline de ventas y otro de desarrollo, mensajería por email (envío y recepción), agenda, tareas, cotizaciones en PDF y analíticas, con control de acceso por roles y actualización en tiempo real.

## Funcionalidades

- **Pipelines:** tableros kanban de ventas y de desarrollo, con validaciones al cambiar de etapa e historial de tiempos por etapa.
- **Clientes:** empresas y contactos con ficha completa, actividad y documentos asociados.
- **Inbox:** conversaciones por contacto con los emails que enviás y los que te responden, redacción con plantillas y variables, vista previa y reintento de envíos fallidos.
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
| **Emails** | Resend (envío y recepción) |
| **Calidad** | Vitest, Testing Library, ESLint, Prettier, GitHub Actions |
| **Build** | Vite 6 |

## Arquitectura

```text
                       consultas / mutaciones
┌──────────────┐ ────────────────────────────▶ ┌─────────────────────────┐
│  React SPA   │                               │  Supabase               │
│  (Vite)      │ ◀──────── realtime ────────── │  Postgres + RLS + Auth  │
└──────┬───────┘                               │  Storage (documentos)   │
       │ invoca                                └────────────▲────────────┘
       ▼                                                    │ inserta en
┌──────────────────┐    API     ┌──────────┐  webhook  ┌────┴─────────────┐
│  send-email      │ ─────────▶ │  Resend  │ ────────▶ │  receive-email   │
│  (Edge Function) │  (envío)   │          │ (entrada) │  (Edge Function) │
└──────────────────┘            └──────────┘           └──────────────────┘
```

- **Seguridad en la base de datos:** cada tabla tiene políticas RLS por rol y triggers de auditoría.
- **Envío:** el frontend no arma el HTML de los emails. Lo hace `send-email`, que valida la sesión y el rol antes de enviar.
- **Recepción:** Resend avisa con un webhook a `receive-email`, que verifica la firma, descarga el correo y lo guarda como mensaje entrante. Ese insert llega al Inbox por Realtime.

## Primeros pasos

### Requisitos

- [Bun](https://bun.sh) como gestor de paquetes y para ejecutar los scripts
- Node.js 20 o superior (lo usan Vite y Vitest)
- Un proyecto de [Supabase](https://supabase.com)
- [Supabase CLI](https://supabase.com/docs/guides/cli), solo si vas a desplegar las Edge Functions
- Una cuenta de [Resend](https://resend.com) con dominio verificado, solo si vas a usar emails (ver [Emails](#emails))

### Instalación

```bash
git clone https://github.com/HugoFucksmann/CRM-SYNTX.git
cd CRM-SYNTX

bun install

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

> Las claves de Resend **no** van en `.env`: viven solo en los secretos de Supabase (ver [Emails](#emails)).

### Base de datos

1. Abrí el **SQL Editor** de Supabase y ejecutá [`supabase/schema.sql`](supabase/schema.sql). Es idempotente: se puede repetir sin perder datos.
2. Registrá el primer usuario en Supabase Auth. Recibe el rol `admin`; los siguientes quedan como `agent`.
3. En bases existentes, aplicá además las migraciones de [`supabase/migrations`](supabase/migrations) en orden.

Para explorar la app con datos de ejemplo, el repositorio incluye [`supabase/seed_mock.sql`](supabase/seed_mock.sql) y su script de limpieza (solo para desarrollo o staging).

### Ejecución

```bash
bun run dev      # http://localhost:3000
```

El resto de la aplicación funciona con lo anterior. Para **enviar y recibir emails** hace falta además configurar Resend y las Edge Functions.

## Emails

El navegador nunca habla con Resend. El envío y la recepción pasan por dos Edge Functions, y la app sigue funcionando sin ellas: los envíos quedan como "No enviado" en el Inbox y no entran respuestas.

| Función | Dirección | Disparador |
| --- | --- | --- |
| [`send-email`](supabase/functions/send-email) | Saliente | El usuario envía desde el Inbox, o una automatización al cambiar de etapa. |
| [`receive-email`](supabase/functions/receive-email) | Entrante | Webhook `email.received` de Resend. |

### Configuración inicial (común)

1. **Resend:** creá una cuenta y verificá tu dominio (registros DNS SPF y DKIM). Sin dominio verificado, Resend solo deja enviar a la dirección de tu propia cuenta.
2. **Resend:** generá una **API key**.
3. **Supabase CLI:** iniciá sesión y enlazá el proyecto.

```bash
supabase login
supabase link --project-ref <PROJECT_REF>
```

### Secretos

Se cargan con `supabase secrets set` y nunca van en `.env` ni en el frontend. `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta Supabase automáticamente.

| Secreto | Usado por | Obligatorio | Descripción |
| --- | --- | --- | --- |
| `RESEND_API_KEY` | ambas | Sí | API key de Resend. |
| `RESEND_FROM_EMAIL` | `send-email` | Sí | Remitente, por ejemplo `"SYNTX CRM <crm@tu-dominio.com>"`. Debe pertenecer al dominio verificado. |
| `RESEND_WEBHOOK_SECRET` | `receive-email` | Sí | Secreto de firma (`whsec_...`) que muestra el webhook en Resend. |
| `ALLOWED_ORIGINS` | `send-email` | No | Orígenes CORS permitidos, separados por comas. Sin definir, la función responde `*`. Conviene restringirlo antes del deploy final. |

### Envío

```bash
supabase secrets set RESEND_API_KEY=<tu-api-key> RESEND_FROM_EMAIL="SYNTX CRM <crm@tu-dominio.com>"
supabase functions deploy send-email
```

1. El usuario (rol `admin` o `agent`; `viewer` no puede enviar) envía un mensaje desde el Inbox.
2. La función valida la sesión y el rol, escapa el contenido y arma el HTML con la marca de SYNTX.
3. Resend entrega el correo. El resultado queda en la conversación: enviado, o "No enviado" con opción de reintentar.

> Si cambiás el diseño HTML de la función ([`handler.ts`](supabase/functions/send-email/handler.ts)), actualizá también la vista previa en [`src/lib/emailPreview.ts`](src/lib/emailPreview.ts) para que siga siendo fiel.

### Recepción

1. **Aplicá la migración** del índice anti-duplicados: `supabase db push`, o ejecutá [`202611300001_mensajes_resend_dedupe.sql`](supabase/migrations/202611300001_mensajes_resend_dedupe.sql) en el SQL Editor.
2. **Desplegá la función sin verificación de JWT.** Resend no envía un token de Supabase; la seguridad es la firma del webhook.

   ```bash
   supabase functions deploy receive-email --no-verify-jwt
   ```

3. **Creá el webhook en Resend** (*Webhooks → Add webhook*) con la URL `https://<PROJECT_REF>.supabase.co/functions/v1/receive-email` y el evento `email.received`.
4. **Cargá el secreto de firma** que Resend muestra en el detalle del webhook:

   ```bash
   supabase secrets set RESEND_WEBHOOK_SECRET=<whsec_...>
   ```

5. **Elegí dónde recibir:** en *Emails → Receiving* usá la dirección `<id>.resend.app` que Resend asigna, o agregá el registro MX de Resend en tu dominio.

Cómo funciona:

1. Un cliente escribe a tu dirección. Resend llama al webhook con los metadatos del correo.
2. `receive-email` verifica la firma, descarga el cuerpo con la API de Resend y busca al contacto por el email del remitente.
3. Guarda el mensaje como entrante en `mensajes`. Si el remitente no es un contacto, se guarda igual, sin contacto, para no perder correos.
4. Los reintentos de Resend no duplican mensajes.

Para verificar la instalación, comprobá que los secretos estén cargados con `supabase secrets list` y mirá los registros de la función en el panel de Supabase.

## Scripts

| Comando | Descripción |
| --- | --- |
| `bun run dev` | Servidor de desarrollo. |
| `bun run build` | Build de producción en `dist/`. |
| `bun run preview` | Sirve el build localmente. |
| `bun run lint` | Chequeo de tipos y ESLint. |
| `bun run test` | Suite de tests con Vitest. |
| `bun run format:check` | Verifica el formato con Prettier. |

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
├── functions/    Edge Functions: send-email y receive-email
└── tests/        Tests SQL de RLS, triggers y RPCs
```

## Roles y permisos

| Rol | Alcance |
| --- | --- |
| `admin` | Acceso total, gestión de roles y mantenimiento de datos. |
| `agent` | Crea y edita datos, envía emails. |
| `viewer` | Solo lectura. |

## Calidad

- **Tests de aplicación:** Vitest y Testing Library cubren hooks, servicios, componentes, utilidades y los handlers de las Edge Functions.
- **Tests de base de datos:** [`supabase/tests`](supabase/tests/README.md) verifica RLS por rol, triggers y RPCs; se ejecuta con `psql` en un entorno local o de staging.
- **Integración continua:** GitHub Actions ejecuta lint, tests y build en cada push y pull request a `main` o `master`.

## Licencia

Distribuido bajo la licencia [MIT](LICENSE). Libre para usar, copiar, modificar y distribuir.
