# SYNTX CRM

CRM operativo para gestión comercial y delivery de proyectos de software, construido con **React 19 + TypeScript + Tailwind CSS v4 + TanStack Query + Supabase**.

---

## Requisitos previos

- Node.js 20+
- Cuenta y proyecto en [Supabase](https://supabase.com)
- Cuenta en [Resend](https://resend.com) con dominio verificado (para envío real de emails desde la Edge Function `send-email`)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (para desplegar Edge Functions)

---

## 1. Configuración de variables de entorno

Copia `.env.example` a `.env` y completa las credenciales de tu proyecto Supabase y los enlaces por defecto configurables:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_anon_key

# Enlaces por defecto para plantillas y accesos rápidos (URLs externas opcionales, sin OAuth/SDK propio)
VITE_DEFAULT_CALCOM_LINK=https://cal.com/tu-usuario/discovery-call
VITE_DEFAULT_MEETING_LINK=https://meet.google.com/tu-sala-reunion
VITE_DEFAULT_DRIVE_LINK=https://tu-carpeta-compartida.ejemplo.com
```

> Nota sobre gestión de documentos: el CRM almacena archivos en el bucket privado `documentos` de **Supabase Storage** (URLs firmadas), carpetas locales vía **File System Access API** del navegador y **URLs externas** opcionales (`VITE_DEFAULT_DRIVE_LINK` es solo una variable de plantilla de texto, no existe integración OAuth/SDK con Google Drive). También puedes revisar o ajustar los valores de respaldo en `src/constants/links.ts`.

---

## 2. Instalación y ejecución local

```bash
npm install
npm run dev
```

Comandos de verificación:

```bash
npm run lint       # Verificación estricta de TypeScript y ESLint (tsc --noEmit && eslint .)
npm run test       # Suite de tests unitarios y hooks con Vitest
npm run build      # Build de producción con Vite
```

---

## 3. Base de datos Supabase (`supabase/schema.sql`)

1. Abre el **SQL Editor** en el dashboard de tu proyecto Supabase.
2. Copia y ejecuta íntegramente el contenido de `supabase/schema.sql`.
3. El script es **idempotente** y no destructivo:
   - Crea o actualiza las 14 tablas sin usar `DROP TABLE`.
   - Añade columnas faltantes en bases existentes mediante `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
   - Configura triggers de auditoría (`created_by` / `updated_by` a prueba de suplantación), `updated_at`, cálculo automático de totales en `crm_documentos` y registro automático en `crm_historial_etapas` para `negocios` y `proyectos`.
   - Activa **RLS estricto** en las 14 tablas únicamente para usuarios `authenticated` (sin acceso `anon`), con roles `admin`, `agent` y `viewer`.
   - Configura el bucket privado `documentos` (acceso mediante `createSignedUrl`) y la publicación `supabase_realtime` para 12 tablas.
   - Asigna el rol `admin` automáticamente al primer usuario registrado en Supabase Auth; los siguientes se crean como `agent` (un administrador puede cambiar roles en `public.perfiles`).

---

## 4. Deploy de la Edge Function `send-email` y Secrets

La función `supabase/functions/send-email/index.ts` valida el JWT del usuario autenticado, verifica el payload y envía el correo a través de la API de Resend devolviendo `metadata.resend_id`. El frontend registra siempre el intento en `public.mensajes` (`envio_real: true` si tuvo éxito, `envio_real: false` con `error_entrega` si falló).

### Configurar Secrets en Supabase

```bash
supabase login
supabase link --project-ref TU_PROJECT_REF

supabase secrets set \
  RESEND_API_KEY=re_tu_api_key \
  RESEND_FROM_EMAIL="SYNTX CRM <crm@tu-dominio-verificado.com>"
```

> `SUPABASE_URL` y `SUPABASE_ANON_KEY` son inyectados automáticamente por el runtime de Supabase Edge Functions.

### Desplegar la función

```bash
supabase functions deploy send-email
```

### Verificar secrets cargados

```bash
supabase secrets list
```
