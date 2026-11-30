-- ============================================================================
-- SYNTX CRM — SCHEMA SQL DEFINITIVO PARA SUPABASE
-- Idempotente: seguro para ejecutar en proyectos nuevos o re-ejecutar.
-- Incluye: 14 tablas, FKs seguras, triggers de auditoría/historial/totales,
-- RLS estricto por rol (admin / agent / viewer), RPC de purga protegida,
-- Supabase Realtime (12 tablas) y Storage privado ('documentos').
-- ============================================================================

-- 1. EXTENSIONES
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 2. TABLAS (14)
-- ============================================================================

-- 2.1 Perfiles de usuario (vinculados a auth.users)
CREATE TABLE IF NOT EXISTS public.perfiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  nombre_completo text,
  rol text NOT NULL DEFAULT 'agent' CHECK (rol IN ('admin', 'agent', 'viewer')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Empresas (18 columnas)
CREATE TABLE IF NOT EXISTS public.empresas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  dominio text,
  industria text,
  sector text,
  tamano text,
  cif_nif text,
  sitio_web text,
  email_general text,
  direccion text,
  ciudad text,
  pais text,
  telefono text,
  notas text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.3 Contactos
CREATE TABLE IF NOT EXISTS public.contactos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES public.empresas(id) ON DELETE SET NULL,
  nombre text NOT NULL,
  email text NOT NULL UNIQUE,
  telefono text,
  cargo text,
  empresa text,
  fuente text DEFAULT 'Manual CRM',
  responsable text,
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  recibir_emails_etapas boolean NOT NULL DEFAULT true,
  archivado boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.4 Identidades externas de contactos
CREATE TABLE IF NOT EXISTS public.contactos_identidades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid NOT NULL REFERENCES public.contactos(id) ON DELETE CASCADE,
  proveedor text NOT NULL,
  identificador_externo text NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proveedor, identificador_externo)
);

-- 2.5 Negocios (Pipeline de Ventas)
CREATE TABLE IF NOT EXISTS public.negocios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE SET NULL,
  empresa_id uuid REFERENCES public.empresas(id) ON DELETE SET NULL,
  nombre_proyecto text NOT NULL,
  etapa text NOT NULL DEFAULT 'consulta' CHECK (
    etapa IN (
      'consulta',
      'reunion_agendada',
      'propuesta_presupuesto',
      'en_negociacion',
      'ganado',
      'perdido'
    )
  ),
  valor numeric(14,2) DEFAULT 0,
  moneda text NOT NULL DEFAULT 'USD' CHECK (moneda IN ('USD', 'EUR', 'ARS')),
  probabilidad integer DEFAULT 20 CHECK (probabilidad BETWEEN 0 AND 100),
  responsable text,
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  motivo_perdida text,
  link_reunion text,
  notas text,
  fecha_inicio date,
  fecha_fin date,
  fecha_cambio_etapa timestamptz NOT NULL DEFAULT now(),
  archivado boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.6 Proyectos (Pipeline de Desarrollo / Delivery)
CREATE TABLE IF NOT EXISTS public.proyectos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE SET NULL,
  empresa_id uuid REFERENCES public.empresas(id) ON DELETE SET NULL,
  nombre text NOT NULL,
  descripcion text,
  etapa text NOT NULL DEFAULT 'inicio_proyecto' CHECK (
    etapa IN (
      'inicio_proyecto',
      'planificacion',
      'desarrollo',
      'revision_cliente',
      'ajustes',
      'revision_final',
      'entrega',
      'finalizado'
    )
  ),
  progreso integer DEFAULT 0 CHECK (progreso BETWEEN 0 AND 100),
  responsable text,
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  presupuesto_total numeric(14,2) DEFAULT 0,
  anticipo_monto numeric(14,2) DEFAULT 0,
  anticipo_porcentaje numeric(5,2) DEFAULT 50,
  anticipo_cobrado boolean NOT NULL DEFAULT false,
  saldo_pendiente numeric(14,2) DEFAULT 0,
  moneda text NOT NULL DEFAULT 'USD' CHECK (moneda IN ('USD', 'EUR', 'ARS')),
  figma_url text,
  repositorio_url text,
  staging_url text,
  produccion_url text,
  fecha_inicio timestamptz,
  fecha_fin_estimada timestamptz,
  fecha_entrega_real timestamptz,
  fecha_cambio_etapa timestamptz NOT NULL DEFAULT now(),
  archivado boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.7 Mensajes (Inbox multicanal: email / llamada)
CREATE TABLE IF NOT EXISTS public.mensajes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE CASCADE,
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE SET NULL,
  canal text NOT NULL CHECK (canal IN ('email', 'llamada')),
  direccion text NOT NULL CHECK (direccion IN ('inbound', 'outbound')),
  asunto text,
  contenido text NOT NULL,
  leido boolean NOT NULL DEFAULT false,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.8 Tareas
CREATE TABLE IF NOT EXISTS public.tareas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE SET NULL,
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  descripcion text,
  estado text NOT NULL DEFAULT 'pendiente' CHECK (
    estado IN ('pendiente', 'en_progreso', 'completada', 'cancelada')
  ),
  prioridad text NOT NULL DEFAULT 'media' CHECK (
    prioridad IN ('baja', 'media', 'alta', 'urgente')
  ),
  tipo_tarea text NOT NULL DEFAULT 'general' CHECK (
    tipo_tarea IN ('comercial', 'desarrollo', 'general')
  ),
  responsable text,
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  fecha_vencimiento timestamptz,
  completed_at timestamptz,
  archivado boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.9 Actividades y Notas
CREATE TABLE IF NOT EXISTS public.actividades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE SET NULL,
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'nota' CHECK (
    tipo IN ('llamada', 'reunion', 'nota', 'seguimiento', 'email', 'cambio_etapa')
  ),
  direccion text CHECK (
    direccion IS NULL OR direccion IN ('entrante', 'saliente', 'inbound', 'outbound')
  ),
  titulo text NOT NULL,
  descripcion text,
  responsable text,
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  completada boolean NOT NULL DEFAULT true,
  fecha timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.10 Reuniones / Agenda
CREATE TABLE IF NOT EXISTS public.reuniones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE SET NULL,
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE SET NULL,
  titulo text NOT NULL,
  fecha_inicio timestamptz NOT NULL,
  fecha_fin timestamptz,
  link text,
  notas text,
  organizador text,
  tipo text NOT NULL DEFAULT 'manual' CHECK (tipo IN ('calcom', 'manual')),
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.11 Historial de Etapas (gestionado por triggers en BD)
CREATE TABLE IF NOT EXISTS public.crm_historial_etapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE CASCADE,
  pipeline text NOT NULL DEFAULT 'ventas',
  etapa text NOT NULL,
  fecha_inicio timestamptz NOT NULL DEFAULT now(),
  fecha_fin timestamptz,
  duracion_dias numeric(10,2),
  responsable text,
  responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.12 Plantillas de respuesta / snippets
CREATE TABLE IF NOT EXISTS public.crm_plantillas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  canal text NOT NULL DEFAULT 'general' CHECK (canal IN ('email', 'llamada', 'general')),
  categoria text NOT NULL DEFAULT 'propuesta',
  atajo text,
  asunto text,
  cuerpo text NOT NULL DEFAULT '',
  tags text[] DEFAULT '{}'::text[],
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.13 Plantillas automáticas por etapa de pipeline
CREATE TABLE IF NOT EXISTS public.crm_plantillas_automaticas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plantilla_id uuid REFERENCES public.crm_plantillas(id) ON DELETE SET NULL,
  pipeline text NOT NULL,
  trigger_etapa text NOT NULL,
  dias_espera integer DEFAULT 0,
  activo boolean NOT NULL DEFAULT true,
  condiciones jsonb DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pipeline, trigger_etapa)
);

-- 2.14 Documentos, Cotizaciones y Adjuntos
CREATE TABLE IF NOT EXISTS public.crm_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contacto_id uuid REFERENCES public.contactos(id) ON DELETE SET NULL,
  negocio_id uuid REFERENCES public.negocios(id) ON DELETE SET NULL,
  proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE CASCADE,
  numero_documento text NOT NULL,
  titulo text NOT NULL,
  tipo text NOT NULL DEFAULT 'presupuesto' CHECK (
    tipo IN (
      'presupuesto',
      'propuesta',
      'propuesta_mantenimiento',
      'acta_entrega',
      'nda',
      'brief',
      'contrato',
      'factura',
      'adjunto_supabase',
      'adjunto_drive',
      'enlace'
    )
  ),
  moneda text NOT NULL DEFAULT 'USD' CHECK (moneda IN ('USD', 'EUR', 'ARS')),
  descuento_porcentaje numeric(5,2) DEFAULT 0,
  subtotal numeric(14,2) DEFAULT 0,
  total numeric(14,2) DEFAULT 0,
  items jsonb DEFAULT '[]'::jsonb,
  estado text NOT NULL DEFAULT 'borrador' CHECK (
    estado IN ('borrador', 'enviado', 'aprobado', 'rechazado', 'aceptado')
  ),
  url_externa text,
  servicio_cloud text,
  storage_path text,
  storage_bucket text DEFAULT 'documentos',
  archivo_nombre text,
  file_size bigint,
  mime_type text,
  local_folder_path text,
  notas text,
  terminos_condiciones text,
  fecha_emision date DEFAULT CURRENT_DATE,
  fecha_vencimiento date,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.15 Migraciones idempotentes no destructivas sobre bases existentes
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS sector text,
  ADD COLUMN IF NOT EXISTS tamano text,
  ADD COLUMN IF NOT EXISTS cif_nif text,
  ADD COLUMN IF NOT EXISTS sitio_web text,
  ADD COLUMN IF NOT EXISTS email_general text,
  ADD COLUMN IF NOT EXISTS direccion text,
  ADD COLUMN IF NOT EXISTS ciudad text,
  ADD COLUMN IF NOT EXISTS pais text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.contactos
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS recibir_emails_etapas boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS archivado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.contactos_identidades
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.negocios
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS fecha_cambio_etapa timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS archivado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.proyectos
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS fecha_cambio_etapa timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS archivado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.mensajes
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.tareas
  ADD COLUMN IF NOT EXISTS tipo_tarea text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archivado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Backfill archived_at en registros archivados heredados sin fecha
UPDATE public.negocios SET archived_at = now() WHERE archivado = true AND archived_at IS NULL;
UPDATE public.proyectos SET archived_at = now() WHERE archivado = true AND archived_at IS NULL;
UPDATE public.tareas SET archived_at = now() WHERE archivado = true AND archived_at IS NULL;

-- Garantizar ON DELETE SET NULL en negocio_id sobre bases existentes (V2-A6.b)
DO $$
DECLARE
  v_table text;
  v_conname text;
  v_tables text[] := ARRAY['tareas', 'actividades', 'crm_documentos', 'crm_historial_etapas'];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    FOR v_conname IN
      SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a
          ON a.attrelid = c.conrelid
         AND a.attnum = ANY(c.conkey)
       WHERE c.conrelid = format('public.%I', v_table)::regclass
         AND c.confrelid = 'public.negocios'::regclass
         AND c.contype = 'f'
         AND a.attname = 'negocio_id'
    LOOP
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I;', v_table, v_conname);
    END LOOP;

    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE SET NULL;',
      v_table,
      v_table || '_negocio_id_fkey'
    );
  END LOOP;
END $$;

ALTER TABLE public.actividades
  ADD COLUMN IF NOT EXISTS direccion text,
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS completada boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.reuniones
  ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.crm_historial_etapas
  ADD COLUMN IF NOT EXISTS responsable_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.crm_plantillas
  ADD COLUMN IF NOT EXISTS atajo text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.crm_plantillas
  DROP CONSTRAINT IF EXISTS crm_plantillas_canal_check;
ALTER TABLE public.crm_plantillas
  ADD CONSTRAINT crm_plantillas_canal_check CHECK (canal IN ('email', 'llamada', 'general'));

ALTER TABLE public.crm_plantillas_automaticas
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.crm_documentos
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS storage_bucket text DEFAULT 'documentos',
  ADD COLUMN IF NOT EXISTS archivo_nombre text,
  ADD COLUMN IF NOT EXISTS file_size bigint,
  ADD COLUMN IF NOT EXISTS mime_type text,
  ADD COLUMN IF NOT EXISTS local_folder_path text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Garantizar DEFAULT auth.uid() en created_by para las 13 tablas operativas
DO $$
DECLARE
  t text;
  tbls text[] := ARRAY[
    'empresas', 'contactos', 'contactos_identidades', 'negocios', 'proyectos',
    'mensajes', 'tareas', 'actividades', 'reuniones', 'crm_historial_etapas',
    'crm_plantillas', 'crm_plantillas_automaticas', 'crm_documentos'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN created_by SET DEFAULT auth.uid();', t);
  END LOOP;
END $$;

-- ============================================================================
-- 3. ÍNDICES DE RENDIMIENTO
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_empresas_nombre ON public.empresas (nombre);
CREATE INDEX IF NOT EXISTS idx_empresas_cif_nif ON public.empresas (cif_nif);
CREATE INDEX IF NOT EXISTS idx_contactos_empresa_id ON public.contactos (empresa_id);
CREATE INDEX IF NOT EXISTS idx_contactos_responsable_id ON public.contactos (responsable_id);
CREATE INDEX IF NOT EXISTS idx_contactos_archivado ON public.contactos (archivado);
CREATE INDEX IF NOT EXISTS idx_identidades_contacto_id ON public.contactos_identidades (contacto_id);

CREATE INDEX IF NOT EXISTS idx_negocios_contacto_id ON public.negocios (contacto_id);
CREATE INDEX IF NOT EXISTS idx_negocios_empresa_id ON public.negocios (empresa_id);
CREATE INDEX IF NOT EXISTS idx_negocios_etapa ON public.negocios (etapa);
CREATE INDEX IF NOT EXISTS idx_negocios_archivado ON public.negocios (archivado);
CREATE INDEX IF NOT EXISTS idx_negocios_responsable_id ON public.negocios (responsable_id);

CREATE INDEX IF NOT EXISTS idx_proyectos_negocio_id ON public.proyectos (negocio_id);
CREATE INDEX IF NOT EXISTS idx_proyectos_contacto_id ON public.proyectos (contacto_id);
CREATE INDEX IF NOT EXISTS idx_proyectos_empresa_id ON public.proyectos (empresa_id);
CREATE INDEX IF NOT EXISTS idx_proyectos_etapa ON public.proyectos (etapa);
CREATE INDEX IF NOT EXISTS idx_proyectos_archivado ON public.proyectos (archivado);
CREATE INDEX IF NOT EXISTS idx_proyectos_responsable_id ON public.proyectos (responsable_id);

CREATE INDEX IF NOT EXISTS idx_mensajes_contacto_id ON public.mensajes (contacto_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_negocio_id ON public.mensajes (negocio_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_proyecto_id ON public.mensajes (proyecto_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_created_at ON public.mensajes (created_at DESC);

-- Deduplicación de correos entrantes de Resend (Edge Function receive-email)
CREATE UNIQUE INDEX IF NOT EXISTS uq_mensajes_resend_email_id
  ON public.mensajes ((metadata->>'resend_email_id'))
  WHERE metadata->>'resend_email_id' IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tareas_contacto_id ON public.tareas (contacto_id);
CREATE INDEX IF NOT EXISTS idx_tareas_negocio_id ON public.tareas (negocio_id);
CREATE INDEX IF NOT EXISTS idx_tareas_proyecto_id ON public.tareas (proyecto_id);
CREATE INDEX IF NOT EXISTS idx_tareas_estado ON public.tareas (estado);
CREATE INDEX IF NOT EXISTS idx_tareas_archivado ON public.tareas (archivado);

CREATE INDEX IF NOT EXISTS idx_actividades_contacto_id ON public.actividades (contacto_id);
CREATE INDEX IF NOT EXISTS idx_actividades_negocio_id ON public.actividades (negocio_id);
CREATE INDEX IF NOT EXISTS idx_actividades_proyecto_id ON public.actividades (proyecto_id);
CREATE INDEX IF NOT EXISTS idx_actividades_fecha ON public.actividades (fecha DESC);

CREATE INDEX IF NOT EXISTS idx_reuniones_contacto_id ON public.reuniones (contacto_id);
CREATE INDEX IF NOT EXISTS idx_reuniones_negocio_id ON public.reuniones (negocio_id);
CREATE INDEX IF NOT EXISTS idx_reuniones_proyecto_id ON public.reuniones (proyecto_id);
CREATE INDEX IF NOT EXISTS idx_reuniones_fecha_inicio ON public.reuniones (fecha_inicio);

CREATE INDEX IF NOT EXISTS idx_historial_negocio_id ON public.crm_historial_etapas (negocio_id);
CREATE INDEX IF NOT EXISTS idx_historial_proyecto_id ON public.crm_historial_etapas (proyecto_id);
CREATE INDEX IF NOT EXISTS idx_historial_pipeline ON public.crm_historial_etapas (pipeline);
CREATE INDEX IF NOT EXISTS idx_historial_fecha_inicio ON public.crm_historial_etapas (fecha_inicio DESC);

CREATE INDEX IF NOT EXISTS idx_documentos_contacto_id ON public.crm_documentos (contacto_id);
CREATE INDEX IF NOT EXISTS idx_documentos_negocio_id ON public.crm_documentos (negocio_id);
CREATE INDEX IF NOT EXISTS idx_documentos_proyecto_id ON public.crm_documentos (proyecto_id);
CREATE INDEX IF NOT EXISTS idx_documentos_storage_path ON public.crm_documentos (storage_path);
CREATE INDEX IF NOT EXISTS idx_documentos_created_at ON public.crm_documentos (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_actividades_tipo_fecha ON public.actividades (tipo, fecha DESC);

-- Índices parciales y compuestos (PERF-02) + archived_at (INC-03.b)
CREATE INDEX IF NOT EXISTS idx_historial_negocio_abierto
  ON public.crm_historial_etapas (negocio_id, pipeline)
  WHERE fecha_fin IS NULL;
CREATE INDEX IF NOT EXISTS idx_historial_proyecto_abierto
  ON public.crm_historial_etapas (proyecto_id, pipeline)
  WHERE fecha_fin IS NULL;

CREATE INDEX IF NOT EXISTS idx_contactos_activos_created_at
  ON public.contactos (created_at DESC)
  WHERE archivado = false;
CREATE INDEX IF NOT EXISTS idx_negocios_activos_created_at
  ON public.negocios (created_at DESC)
  WHERE archivado = false;
CREATE INDEX IF NOT EXISTS idx_negocios_activos_etapa
  ON public.negocios (etapa, created_at DESC)
  WHERE archivado = false;
CREATE INDEX IF NOT EXISTS idx_proyectos_activos_created_at
  ON public.proyectos (created_at DESC)
  WHERE archivado = false;
CREATE INDEX IF NOT EXISTS idx_proyectos_activos_etapa
  ON public.proyectos (etapa, created_at DESC)
  WHERE archivado = false;
CREATE INDEX IF NOT EXISTS idx_tareas_activas_created_at
  ON public.tareas (created_at DESC)
  WHERE archivado = false;
CREATE INDEX IF NOT EXISTS idx_tareas_activas_estado
  ON public.tareas (estado, fecha_vencimiento)
  WHERE archivado = false;

CREATE INDEX IF NOT EXISTS idx_negocios_archived_at
  ON public.negocios (archived_at)
  WHERE archivado = true;
CREATE INDEX IF NOT EXISTS idx_proyectos_archived_at
  ON public.proyectos (archived_at)
  WHERE archivado = true;
CREATE INDEX IF NOT EXISTS idx_tareas_archived_at
  ON public.tareas (archived_at)
  WHERE archivado = true;

-- Índice único case-insensitive en contactos.email (resguardado contra duplicados previos)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.contactos
     GROUP BY lower(btrim(email))
    HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_contactos_email_normalized
      ON public.contactos (lower(btrim(email)));
  ELSE
    RAISE NOTICE 'Omitiendo uq_contactos_email_normalized: existen emails duplicados al normalizar lower(btrim(email)).';
  END IF;
END $$;

-- ============================================================================
-- 4. FUNCIONES DE SEGURIDAD Y ROLES (SECURITY DEFINER, SIN RECURSIÓN)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.mi_rol()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT rol FROM public.perfiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.es_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(public.mi_rol() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.es_admin_o_agente()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(public.mi_rol() IN ('admin', 'agent'), false);
$$;

REVOKE ALL ON FUNCTION public.mi_rol() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.es_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.es_admin_o_agente() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_rol() TO authenticated;
GRANT EXECUTE ON FUNCTION public.es_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.es_admin_o_agente() TO authenticated;

-- ============================================================================
-- 5. FUNCIONES TRIGGER Y NEGOCIO
-- ============================================================================

-- 5.1 Actualización automática de updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 5.2 Auditoría anti-suplantación de created_by / updated_by
CREATE OR REPLACE FUNCTION public.trg_fn_audit_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      IF NOT (public.es_admin() AND NEW.created_by IS NOT NULL) THEN
        NEW.created_by := auth.uid();
      END IF;
      NEW.updated_by := auth.uid();
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_by := OLD.created_by;
    IF auth.uid() IS NOT NULL THEN
      NEW.updated_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 5.2b Auditoría anti-suplantación para tablas inmutables sin updated_by (mensajes)
CREATE OR REPLACE FUNCTION public.trg_fn_audit_created_by_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      IF NOT (public.es_admin() AND NEW.created_by IS NOT NULL) THEN
        NEW.created_by := auth.uid();
      END IF;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

-- 5.3 Protección anti-escalado de privilegios y cambio de email en perfiles
CREATE OR REPLACE FUNCTION public.trg_fn_protect_perfil_rol()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.rol IS DISTINCT FROM NEW.rol THEN
    -- Permitir cambios desde SQL Editor / servicio interno (auth.uid() IS NULL) o por un admin autenticado
    IF auth.uid() IS NOT NULL AND NOT public.es_admin() THEN
      RAISE EXCEPTION 'Acceso denegado: solo un administrador puede modificar roles de usuario'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF OLD.email IS DISTINCT FROM NEW.email THEN
    IF auth.uid() IS NOT NULL AND NOT public.es_admin() THEN
      RAISE EXCEPTION 'Acceso denegado: solo un administrador puede modificar el email del perfil'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5.4 Sincronización de responsable / responsable_id con perfiles
CREATE OR REPLACE FUNCTION public.trg_fn_sync_responsable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nombre text;
  v_perfil_id uuid;
BEGIN
  IF NEW.responsable_id IS NOT NULL AND (NEW.responsable IS NULL OR btrim(NEW.responsable) = '') THEN
    SELECT COALESCE(NULLIF(btrim(nombre_completo), ''), email)
      INTO v_nombre
      FROM public.perfiles
     WHERE id = NEW.responsable_id;
    IF v_nombre IS NOT NULL THEN
      NEW.responsable := v_nombre;
    END IF;
  ELSIF NEW.responsable_id IS NULL AND NEW.responsable IS NOT NULL AND btrim(NEW.responsable) <> '' THEN
    SELECT id
      INTO v_perfil_id
      FROM public.perfiles
     WHERE lower(email) = lower(btrim(NEW.responsable))
        OR lower(COALESCE(nombre_completo, '')) = lower(btrim(NEW.responsable))
     LIMIT 1;
    IF v_perfil_id IS NOT NULL THEN
      NEW.responsable_id := v_perfil_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 5.5 Sincronización específica de organizador <-> responsable_id en reuniones
CREATE OR REPLACE FUNCTION public.trg_fn_sync_reunion_responsable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nombre text;
  v_perfil_id uuid;
BEGIN
  IF NEW.responsable_id IS NOT NULL AND (NEW.organizador IS NULL OR btrim(NEW.organizador) = '') THEN
    SELECT COALESCE(NULLIF(btrim(nombre_completo), ''), email)
      INTO v_nombre
      FROM public.perfiles
     WHERE id = NEW.responsable_id;
    IF v_nombre IS NOT NULL THEN
      NEW.organizador := v_nombre;
    END IF;
  ELSIF NEW.responsable_id IS NULL AND NEW.organizador IS NOT NULL AND btrim(NEW.organizador) <> '' THEN
    SELECT id
      INTO v_perfil_id
      FROM public.perfiles
     WHERE lower(email) = lower(btrim(NEW.organizador))
        OR lower(COALESCE(nombre_completo, '')) = lower(btrim(NEW.organizador))
     LIMIT 1;
    IF v_perfil_id IS NOT NULL THEN
      NEW.responsable_id := v_perfil_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 5.6 Creación automática de perfil al registrar usuario en Auth (primer usuario = admin)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_admin boolean;
  v_rol text;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.perfiles WHERE rol = 'admin') INTO v_has_admin;
  v_rol := CASE WHEN v_has_admin THEN 'agent' ELSE 'admin' END;

  INSERT INTO public.perfiles (id, email, nombre_completo, rol, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'nombre_completo', split_part(NEW.email, '@', 1)),
    v_rol,
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 5.7 Timestamp automático cuando cambia la etapa de negocio o proyecto
CREATE OR REPLACE FUNCTION public.trg_fn_stage_change_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.etapa IS DISTINCT FROM NEW.etapa THEN
    NEW.fecha_cambio_etapa := now();
  END IF;
  RETURN NEW;
END;
$$;

-- 5.8 Historial automático de etapas para NEGOCIOS (pipeline ventas)
CREATE OR REPLACE FUNCTION public.trg_fn_log_cambio_etapa_negocio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_actor uuid := COALESCE(NEW.updated_by, NEW.created_by, auth.uid());
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_historial_etapas (
      negocio_id, pipeline, etapa, fecha_inicio, responsable, responsable_id, created_by, updated_by
    )
    VALUES (
      NEW.id, 'ventas', NEW.etapa, COALESCE(NEW.fecha_cambio_etapa, v_now), NEW.responsable, NEW.responsable_id, v_actor, v_actor
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.etapa IS DISTINCT FROM NEW.etapa THEN
    UPDATE public.crm_historial_etapas
       SET fecha_fin = v_now,
           duracion_dias = ROUND((EXTRACT(EPOCH FROM (v_now - fecha_inicio)) / 86400.0)::numeric, 2),
           updated_by = v_actor
     WHERE negocio_id = NEW.id
       AND pipeline = 'ventas'
       AND fecha_fin IS NULL;

    INSERT INTO public.crm_historial_etapas (
      negocio_id, pipeline, etapa, fecha_inicio, responsable, responsable_id, created_by, updated_by
    )
    VALUES (
      NEW.id, 'ventas', NEW.etapa, v_now, NEW.responsable, NEW.responsable_id, v_actor, v_actor
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 5.9 Historial automático de etapas para PROYECTOS (pipeline desarrollo — única fuente de verdad)
CREATE OR REPLACE FUNCTION public.trg_fn_log_cambio_etapa_proyecto()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_actor uuid := COALESCE(NEW.updated_by, NEW.created_by, auth.uid());
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_historial_etapas (
      proyecto_id, negocio_id, pipeline, etapa, fecha_inicio, responsable, responsable_id, created_by, updated_by
    )
    VALUES (
      NEW.id, NEW.negocio_id, 'desarrollo', NEW.etapa, COALESCE(NEW.fecha_cambio_etapa, v_now), NEW.responsable, NEW.responsable_id, v_actor, v_actor
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.etapa IS DISTINCT FROM NEW.etapa THEN
    UPDATE public.crm_historial_etapas
       SET fecha_fin = v_now,
           duracion_dias = ROUND((EXTRACT(EPOCH FROM (v_now - fecha_inicio)) / 86400.0)::numeric, 2),
           updated_by = v_actor
     WHERE proyecto_id = NEW.id
       AND pipeline = 'desarrollo'
       AND fecha_fin IS NULL;

    INSERT INTO public.crm_historial_etapas (
      proyecto_id, negocio_id, pipeline, etapa, fecha_inicio, responsable, responsable_id, created_by, updated_by
    )
    VALUES (
      NEW.id, NEW.negocio_id, 'desarrollo', NEW.etapa, v_now, NEW.responsable, NEW.responsable_id, v_actor, v_actor
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 5.10 Cálculo automático de subtotal/total en documentos (ignorando _meta heredado)
CREATE OR REPLACE FUNCTION public.calcular_totales_documento()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_subtotal numeric(14,2) := 0;
  v_commercial_count integer := 0;
  v_elem jsonb;
  v_qty numeric;
  v_price numeric;
  v_line_total numeric;
  v_desc numeric;
BEGIN
  IF NEW.items IS NOT NULL AND jsonb_typeof(NEW.items) = 'array' THEN
    FOR v_elem IN SELECT value FROM jsonb_array_elements(NEW.items)
    LOOP
      IF jsonb_typeof(v_elem) = 'object' AND NOT (v_elem ? '_meta') THEN
        v_commercial_count := v_commercial_count + 1;
        v_qty := COALESCE(NULLIF(v_elem->>'cantidad', '')::numeric, 0);
        v_price := COALESCE(NULLIF(v_elem->>'precio_unitario', '')::numeric, 0);
        v_line_total := COALESCE(NULLIF(v_elem->>'total', '')::numeric, v_qty * v_price);
        v_subtotal := v_subtotal + COALESCE(v_line_total, 0);
      END IF;
    END LOOP;
  END IF;

  IF v_commercial_count > 0 THEN
    v_desc := GREATEST(0, LEAST(100, COALESCE(NEW.descuento_porcentaje, 0)));
    NEW.subtotal := ROUND(v_subtotal, 2);
    NEW.total := ROUND(v_subtotal * (1 - v_desc / 100.0), 2);
  ELSE
    NEW.subtotal := COALESCE(NEW.subtotal, 0);
    NEW.total := COALESCE(NEW.total, 0);
  END IF;

  RETURN NEW;
END;
$$;

-- 5.11 Sincronización automática de archived_at (INC-03.b)
CREATE OR REPLACE FUNCTION public.trg_fn_sync_archived_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.archivado, false) THEN
      NEW.archived_at := COALESCE(NEW.archived_at, now());
    ELSE
      NEW.archived_at := NULL;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF COALESCE(NEW.archivado, false) IS DISTINCT FROM COALESCE(OLD.archivado, false) THEN
      IF COALESCE(NEW.archivado, false) THEN
        IF NEW.archived_at IS NULL OR NEW.archived_at IS NOT DISTINCT FROM OLD.archived_at THEN
          NEW.archived_at := now();
        END IF;
      ELSE
        NEW.archived_at := NULL;
      END IF;
    ELSIF COALESCE(NEW.archivado, false) AND NEW.archived_at IS NULL THEN
      NEW.archived_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 6. RPCs TRANSACCIONALES Y DE MANTENIMIENTO
-- ============================================================================

CREATE OR REPLACE FUNCTION public.purgar_registros_archivados(dias_antiguedad integer DEFAULT 90)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cutoff timestamptz;
  v_tareas_count integer := 0;
  v_act_count integer := 0;
  v_neg_count integer := 0;
  v_proj_count integer := 0;
  v_neg_ids uuid[];
  v_proj_ids uuid[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.es_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo los administradores pueden purgar registros archivados'
      USING ERRCODE = '42501';
  END IF;

  v_cutoff := now() - make_interval(days => GREATEST(1, COALESCE(dias_antiguedad, 90)));

  SELECT COALESCE(array_agg(id), '{}'::uuid[])
    INTO v_neg_ids
    FROM public.negocios
   WHERE archivado = true AND COALESCE(archived_at, created_at) <= v_cutoff;

  SELECT COALESCE(array_agg(id), '{}'::uuid[])
    INTO v_proj_ids
    FROM public.proyectos
   WHERE archivado = true AND COALESCE(archived_at, created_at) <= v_cutoff;

  -- Eliminar tareas archivadas antiguas
  WITH del_t AS (
    DELETE FROM public.tareas
     WHERE archivado = true AND COALESCE(archived_at, created_at) <= v_cutoff
    RETURNING id
  )
  SELECT count(*) INTO v_tareas_count FROM del_t;

  -- Eliminar actividades vinculadas a negocios o proyectos a purgar
  WITH del_a AS (
    DELETE FROM public.actividades
     WHERE (cardinality(v_neg_ids) > 0 AND negocio_id = ANY(v_neg_ids))
        OR (cardinality(v_proj_ids) > 0 AND proyecto_id = ANY(v_proj_ids))
    RETURNING id
  )
  SELECT count(*) INTO v_act_count FROM del_a;

  -- Eliminar proyectos archivados antiguos
  IF cardinality(v_proj_ids) > 0 THEN
    WITH del_p AS (
      DELETE FROM public.proyectos
       WHERE id = ANY(v_proj_ids)
      RETURNING id
    )
    SELECT count(*) INTO v_proj_count FROM del_p;
  END IF;

  -- Eliminar negocios archivados antiguos
  IF cardinality(v_neg_ids) > 0 THEN
    WITH del_n AS (
      DELETE FROM public.negocios
       WHERE id = ANY(v_neg_ids)
      RETURNING id
    )
    SELECT count(*) INTO v_neg_count FROM del_n;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'dias_antiguedad', GREATEST(1, COALESCE(dias_antiguedad, 90)),
    'tareas_eliminadas', v_tareas_count,
    'actividades_eliminadas', v_act_count,
    'proyectos_eliminados', v_proj_count,
    'negocios_eliminados', v_neg_count,
    'total_eliminados', v_tareas_count + v_act_count + v_proj_count + v_neg_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.purgar_registros_archivados(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purgar_registros_archivados(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.iniciar_desarrollo_desde_negocio(
  p_negocio_id uuid,
  p_mark_deal_ganado boolean DEFAULT false,
  p_documento_id uuid DEFAULT NULL,
  p_custom_payload jsonb DEFAULT '{}'::jsonb,
  p_kickoff_tasks jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_now timestamptz := now();
  v_deal public.negocios%ROWTYPE;
  v_existing public.proyectos%ROWTYPE;
  v_created public.proyectos%ROWTYPE;
  v_budget numeric(14,2);
  v_anticipo_pct numeric(5,2);
  v_anticipo_monto numeric(14,2);
  v_saldo numeric(14,2);
  v_progreso integer;
  v_moneda text;
  v_nombre text;
  v_descripcion text;
  v_responsable text;
  v_responsable_id uuid;
  v_contacto_id uuid;
  v_empresa_id uuid;
  v_fecha_inicio timestamptz;
  v_fecha_fin_estimada timestamptz;
  v_task jsonb;
  v_task_title text;
  v_task_priority text;
  v_task_days integer;
  v_due_at timestamptz;
  v_tasks_created integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT public.es_admin_o_agente() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores o agentes pueden iniciar desarrollo'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_deal
    FROM public.negocios
   WHERE id = p_negocio_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Negocio % no encontrado', p_negocio_id
      USING ERRCODE = 'P0002';
  END IF;

  IF COALESCE(p_mark_deal_ganado, false) AND v_deal.etapa IS DISTINCT FROM 'ganado' THEN
    UPDATE public.negocios
       SET etapa = 'ganado',
           fecha_cambio_etapa = v_now,
           updated_by = v_actor,
           updated_at = v_now
     WHERE id = p_negocio_id
     RETURNING * INTO v_deal;
  END IF;

  IF p_documento_id IS NOT NULL THEN
    UPDATE public.crm_documentos
       SET estado = 'aprobado',
           updated_by = v_actor,
           updated_at = v_now
     WHERE id = p_documento_id;
  END IF;

  SELECT * INTO v_existing
    FROM public.proyectos
   WHERE id = p_negocio_id
      OR negocio_id = p_negocio_id
   LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'proyecto', to_jsonb(v_existing),
      'already_existed', true,
      'tasks_created', 0
    );
  END IF;

  v_budget := COALESCE(NULLIF(p_custom_payload->>'presupuesto_total', '')::numeric, v_deal.valor, 0);
  v_anticipo_pct := COALESCE(NULLIF(p_custom_payload->>'anticipo_porcentaje', '')::numeric, 50);
  v_anticipo_monto := ROUND((v_budget * v_anticipo_pct / 100.0)::numeric, 2);
  v_saldo := ROUND((v_budget - v_anticipo_monto)::numeric, 2);
  v_progreso := GREATEST(0, LEAST(100, COALESCE(NULLIF(p_custom_payload->>'progreso', '')::integer, 5)));
  v_moneda := COALESCE(NULLIF(btrim(p_custom_payload->>'moneda'), ''), v_deal.moneda, 'USD');
  IF v_moneda NOT IN ('USD', 'EUR', 'ARS') THEN
    v_moneda := 'USD';
  END IF;

  v_nombre := COALESCE(NULLIF(btrim(p_custom_payload->>'nombre'), ''), NULLIF(btrim(v_deal.nombre_proyecto), ''), 'Nuevo Proyecto');
  v_descripcion := COALESCE(NULLIF(btrim(p_custom_payload->>'descripcion'), ''), NULLIF(btrim(v_deal.notas), ''), 'Proyecto derivado del negocio ' || v_nombre);
  v_responsable := COALESCE(NULLIF(btrim(p_custom_payload->>'responsable'), ''), v_deal.responsable, 'Equipo SYNTX');
  v_responsable_id := COALESCE(NULLIF(p_custom_payload->>'responsable_id', '')::uuid, v_deal.responsable_id);
  v_contacto_id := CASE WHEN p_custom_payload ? 'contacto_id' THEN NULLIF(p_custom_payload->>'contacto_id', '')::uuid ELSE v_deal.contacto_id END;
  v_empresa_id := CASE WHEN p_custom_payload ? 'empresa_id' THEN NULLIF(p_custom_payload->>'empresa_id', '')::uuid ELSE v_deal.empresa_id END;
  v_fecha_inicio := COALESCE(NULLIF(p_custom_payload->>'fecha_inicio', '')::timestamptz, v_deal.fecha_inicio::timestamptz, v_now);
  v_fecha_fin_estimada := COALESCE(NULLIF(p_custom_payload->>'fecha_fin_estimada', '')::timestamptz, v_deal.fecha_fin::timestamptz);

  INSERT INTO public.proyectos (
    id, negocio_id, contacto_id, empresa_id, nombre, descripcion, etapa, progreso,
    responsable, responsable_id, presupuesto_total, anticipo_monto, anticipo_porcentaje,
    anticipo_cobrado, saldo_pendiente, moneda, figma_url, repositorio_url, staging_url,
    produccion_url, fecha_inicio, fecha_fin_estimada, fecha_cambio_etapa, archivado,
    created_by, updated_by
  )
  VALUES (
    gen_random_uuid(), p_negocio_id, v_contacto_id, v_empresa_id, v_nombre, v_descripcion,
    'inicio_proyecto', v_progreso, v_responsable, v_responsable_id, v_budget, v_anticipo_monto,
    v_anticipo_pct, COALESCE((p_custom_payload->>'anticipo_cobrado')::boolean, false), v_saldo,
    v_moneda, NULLIF(btrim(p_custom_payload->>'figma_url'), ''),
    NULLIF(btrim(p_custom_payload->>'repositorio_url'), ''),
    NULLIF(btrim(p_custom_payload->>'staging_url'), ''),
    NULLIF(btrim(p_custom_payload->>'produccion_url'), ''),
    v_fecha_inicio, v_fecha_fin_estimada, v_now, false, v_actor, v_actor
  )
  RETURNING * INTO v_created;

  IF p_kickoff_tasks IS NOT NULL AND jsonb_typeof(p_kickoff_tasks) = 'array' THEN
    FOR v_task IN SELECT value FROM jsonb_array_elements(p_kickoff_tasks)
    LOOP
      v_task_title := btrim(COALESCE(v_task->>'titulo', ''));
      IF v_task_title <> '' THEN
        v_task_priority := COALESCE(NULLIF(v_task->>'prioridad', ''), 'alta');
        IF v_task_priority NOT IN ('baja', 'media', 'alta', 'urgente') THEN
          v_task_priority := 'alta';
        END IF;
        IF NULLIF(v_task->>'dias_vencimiento', '') IS NOT NULL THEN
          v_task_days := GREATEST(0, (v_task->>'dias_vencimiento')::integer);
          v_due_at := v_now + make_interval(days => v_task_days);
        ELSE
          v_due_at := NULL;
        END IF;

        INSERT INTO public.tareas (
          id, proyecto_id, negocio_id, contacto_id, titulo, prioridad, estado, tipo_tarea,
          fecha_vencimiento, archivado, created_by, updated_by
        )
        VALUES (
          gen_random_uuid(), v_created.id, p_negocio_id, v_contacto_id, v_task_title,
          v_task_priority, 'pendiente', 'desarrollo', v_due_at, false, v_actor, v_actor
        );
        v_tasks_created := v_tasks_created + 1;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'proyecto', to_jsonb(v_created),
    'already_existed', false,
    'tasks_created', v_tasks_created
  );
END;
$$;

REVOKE ALL ON FUNCTION public.iniciar_desarrollo_desde_negocio(uuid, boolean, uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.iniciar_desarrollo_desde_negocio(uuid, boolean, uuid, jsonb, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.archivar_en_cascada(
  p_target_ids uuid[],
  p_archivado boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_now timestamptz := now();
  v_arch boolean := COALESCE(p_archivado, true);
  v_proyecto_ids uuid[] := '{}'::uuid[];
  v_negocio_ids uuid[] := '{}'::uuid[];
  v_neg_count integer := 0;
  v_proj_count integer := 0;
  v_task_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT public.es_admin_o_agente() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores o agentes pueden archivar registros'
      USING ERRCODE = '42501';
  END IF;

  IF p_target_ids IS NULL OR cardinality(p_target_ids) = 0 THEN
    RETURN jsonb_build_object(
      'success', true,
      'negocios_actualizados', 0,
      'proyectos_actualizados', 0,
      'tareas_actualizadas', 0
    );
  END IF;

  SELECT
    COALESCE(array_agg(DISTINCT id), '{}'::uuid[]),
    COALESCE(array_agg(DISTINCT negocio_id) FILTER (WHERE negocio_id IS NOT NULL), '{}'::uuid[])
    INTO v_proyecto_ids, v_negocio_ids
    FROM public.proyectos
   WHERE id = ANY(p_target_ids)
      OR negocio_id = ANY(p_target_ids);

  v_proyecto_ids := ARRAY(SELECT DISTINCT x FROM unnest(v_proyecto_ids || p_target_ids) AS t(x) WHERE x IS NOT NULL);
  v_negocio_ids := ARRAY(SELECT DISTINCT x FROM unnest(v_negocio_ids || p_target_ids) AS t(x) WHERE x IS NOT NULL);

  UPDATE public.negocios
     SET archivado = v_arch, updated_by = v_actor, updated_at = v_now
   WHERE id = ANY(v_negocio_ids);
  GET DIAGNOSTICS v_neg_count = ROW_COUNT;

  UPDATE public.proyectos
     SET archivado = v_arch, updated_by = v_actor, updated_at = v_now
   WHERE id = ANY(v_proyecto_ids) OR negocio_id = ANY(v_negocio_ids);
  GET DIAGNOSTICS v_proj_count = ROW_COUNT;

  UPDATE public.tareas
     SET archivado = v_arch, updated_by = v_actor, updated_at = v_now
   WHERE negocio_id = ANY(v_negocio_ids) OR proyecto_id = ANY(v_proyecto_ids);
  GET DIAGNOSTICS v_task_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', true,
    'archivado', v_arch,
    'negocios_actualizados', v_neg_count,
    'proyectos_actualizados', v_proj_count,
    'tareas_actualizadas', v_task_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.archivar_en_cascada(uuid[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archivar_en_cascada(uuid[], boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.registrar_llamada_y_actividad(
  p_contacto_id uuid DEFAULT NULL,
  p_proyecto_id uuid DEFAULT NULL,
  p_negocio_id uuid DEFAULT NULL,
  p_direccion text DEFAULT 'outbound',
  p_resumen text DEFAULT '',
  p_duracion_minutos integer DEFAULT 5,
  p_responsable text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_now timestamptz := now();
  v_dir text;
  v_dur integer := GREATEST(1, COALESCE(p_duracion_minutos, 5));
  v_clean_summary text := btrim(COALESCE(p_resumen, ''));
  v_titulo text;
  v_msg public.mensajes%ROWTYPE;
  v_act public.actividades%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR NOT public.es_admin_o_agente() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores o agentes pueden registrar llamadas'
      USING ERRCODE = '42501';
  END IF;

  v_dir := CASE WHEN lower(COALESCE(p_direccion, 'outbound')) IN ('inbound', 'entrante') THEN 'inbound' ELSE 'outbound' END;
  v_titulo := format('Llamada %s (%s min)', CASE WHEN v_dir = 'inbound' THEN 'Entrante' ELSE 'Saliente' END, v_dur);

  INSERT INTO public.mensajes (
    id, contacto_id, proyecto_id, negocio_id, canal, direccion, contenido, leido, metadata, created_by, created_at
  )
  VALUES (
    gen_random_uuid(), p_contacto_id, p_proyecto_id, p_negocio_id, 'llamada', v_dir, v_clean_summary, true,
    COALESCE(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'duracion_minutos', v_dur,
      'registrado_manualmente', true,
      'proyecto_id', p_proyecto_id,
      'negocio_id', p_negocio_id,
      'responsable', NULLIF(btrim(COALESCE(p_responsable, '')), ''),
      'fecha', v_now
    ),
    v_actor, v_now
  )
  RETURNING * INTO v_msg;

  INSERT INTO public.actividades (
    id, tipo, direccion, titulo, descripcion, contacto_id, negocio_id, proyecto_id, responsable,
    fecha, completada, created_by, updated_by
  )
  VALUES (
    gen_random_uuid(), 'llamada', v_dir, v_titulo, v_clean_summary, p_contacto_id, p_negocio_id,
    p_proyecto_id, NULLIF(btrim(COALESCE(p_responsable, '')), ''), v_now, true, v_actor, v_actor
  )
  RETURNING * INTO v_act;

  RETURN jsonb_build_object('mensaje', to_jsonb(v_msg), 'actividad', to_jsonb(v_act));
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_llamada_y_actividad(uuid, uuid, uuid, text, text, integer, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_llamada_y_actividad(uuid, uuid, uuid, text, text, integer, text, jsonb) TO authenticated;

-- ============================================================================
-- 7. TRIGGERS
-- ============================================================================

-- Auth -> Perfiles
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Protección de rol en perfiles
DROP TRIGGER IF EXISTS trg_protect_perfil_rol ON public.perfiles;
CREATE TRIGGER trg_protect_perfil_rol
  BEFORE UPDATE ON public.perfiles
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_protect_perfil_rol();

-- Backfill idempotente para usuarios Auth creados antes de ejecutar este script
DO $$
DECLARE
  v_first_uid uuid;
BEGIN
  INSERT INTO public.perfiles (id, email, nombre_completo, rol, avatar_url)
  SELECT
    u.id,
    u.email,
    COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'nombre_completo', split_part(u.email, '@', 1)),
    'agent',
    u.raw_user_meta_data->>'avatar_url'
  FROM auth.users u
  WHERE u.email IS NOT NULL
  ON CONFLICT (id) DO NOTHING;

  -- Si aún no existe ningún admin, promover al usuario más antiguo
  IF NOT EXISTS (SELECT 1 FROM public.perfiles WHERE rol = 'admin') THEN
    SELECT id INTO v_first_uid FROM public.perfiles ORDER BY created_at ASC LIMIT 1;
    IF v_first_uid IS NOT NULL THEN
      UPDATE public.perfiles SET rol = 'admin' WHERE id = v_first_uid;
    END IF;
  END IF;
END $$;

-- updated_at en todas las tablas con columna updated_at
DO $$
DECLARE
  t text;
  tbls text[] := ARRAY[
    'perfiles', 'empresas', 'contactos', 'negocios', 'proyectos',
    'tareas', 'actividades', 'reuniones', 'crm_plantillas',
    'crm_plantillas_automaticas', 'crm_documentos'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_updated_at ON public.%I;', t);
    EXECUTE format('CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();', t);
  END LOOP;
END $$;

-- Auditoría created_by / updated_by
DO $$
DECLARE
  t text;
  audit_tbls text[] := ARRAY[
    'empresas', 'contactos', 'contactos_identidades', 'negocios', 'proyectos',
    'tareas', 'actividades', 'reuniones', 'crm_historial_etapas',
    'crm_plantillas', 'crm_plantillas_automaticas', 'crm_documentos'
  ];
BEGIN
  FOREACH t IN ARRAY audit_tbls LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_metadata ON public.%I;', t);
    EXECUTE format('CREATE TRIGGER trg_audit_metadata BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_fn_audit_metadata();', t);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS trg_audit_created_by ON public.mensajes;
CREATE TRIGGER trg_audit_created_by
  BEFORE INSERT OR UPDATE ON public.mensajes
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_audit_created_by_only();

-- Sync responsable <-> responsable_id
DO $$
DECLARE
  t text;
  resp_tbls text[] := ARRAY[
    'contactos', 'negocios', 'proyectos', 'tareas', 'actividades', 'crm_historial_etapas'
  ];
BEGIN
  FOREACH t IN ARRAY resp_tbls LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_sync_responsable ON public.%I;', t);
    EXECUTE format('CREATE TRIGGER trg_sync_responsable BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_responsable();', t);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS trg_sync_reunion_responsable ON public.reuniones;
CREATE TRIGGER trg_sync_reunion_responsable
  BEFORE INSERT OR UPDATE ON public.reuniones
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_reunion_responsable();

-- Timestamp + Historial de etapas en Negocios y Proyectos
DROP TRIGGER IF EXISTS trg_negocios_stage_timestamp ON public.negocios;
CREATE TRIGGER trg_negocios_stage_timestamp
  BEFORE UPDATE ON public.negocios
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_stage_change_timestamp();

DROP TRIGGER IF EXISTS trg_negocios_log_etapa_change ON public.negocios;
CREATE TRIGGER trg_negocios_log_etapa_change
  AFTER INSERT OR UPDATE ON public.negocios
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_log_cambio_etapa_negocio();

DROP TRIGGER IF EXISTS trg_proyectos_stage_timestamp ON public.proyectos;
CREATE TRIGGER trg_proyectos_stage_timestamp
  BEFORE UPDATE ON public.proyectos
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_stage_change_timestamp();

DROP TRIGGER IF EXISTS trg_proyectos_log_etapa_change ON public.proyectos;
CREATE TRIGGER trg_proyectos_log_etapa_change
  AFTER INSERT OR UPDATE ON public.proyectos
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_log_cambio_etapa_proyecto();

-- Totales automáticos en crm_documentos
DROP TRIGGER IF EXISTS trg_documentos_calcular_totales ON public.crm_documentos;
CREATE TRIGGER trg_documentos_calcular_totales
  BEFORE INSERT OR UPDATE ON public.crm_documentos
  FOR EACH ROW EXECUTE FUNCTION public.calcular_totales_documento();

-- Sincronización automática de archived_at en negocios, proyectos y tareas
DROP TRIGGER IF EXISTS trg_sync_archived_at ON public.negocios;
CREATE TRIGGER trg_sync_archived_at
  BEFORE INSERT OR UPDATE ON public.negocios
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_archived_at();

DROP TRIGGER IF EXISTS trg_sync_archived_at ON public.proyectos;
CREATE TRIGGER trg_sync_archived_at
  BEFORE INSERT OR UPDATE ON public.proyectos
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_archived_at();

DROP TRIGGER IF EXISTS trg_sync_archived_at ON public.tareas;
CREATE TRIGGER trg_sync_archived_at
  BEFORE INSERT OR UPDATE ON public.tareas
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_archived_at();

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) ESTRICTO — SOLO AUTHENTICATED (NADA PARA ANON)
-- ============================================================================

REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Purgar policies heredadas en las 14 tablas antes de recrear las políticas definitivas
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = ANY(ARRAY[
         'perfiles', 'empresas', 'contactos', 'contactos_identidades',
         'negocios', 'proyectos', 'mensajes', 'tareas', 'actividades',
         'reuniones', 'crm_historial_etapas', 'crm_plantillas',
         'crm_plantillas_automaticas', 'crm_documentos'
       ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- Activar RLS en las 14 tablas
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contactos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contactos_identidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negocios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proyectos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mensajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tareas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actividades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reuniones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_historial_etapas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_plantillas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_plantillas_automaticas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_documentos ENABLE ROW LEVEL SECURITY;

-- 8.1 Policies de PERFILES
DROP POLICY IF EXISTS perfiles_select_auth ON public.perfiles;
CREATE POLICY perfiles_select_auth ON public.perfiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.mi_rol() IN ('admin', 'agent', 'viewer'));

DROP POLICY IF EXISTS perfiles_insert_admin ON public.perfiles;
CREATE POLICY perfiles_insert_admin ON public.perfiles
  FOR INSERT TO authenticated
  WITH CHECK (public.es_admin());

DROP POLICY IF EXISTS perfiles_update_admin_or_self ON public.perfiles;
CREATE POLICY perfiles_update_admin_or_self ON public.perfiles
  FOR UPDATE TO authenticated
  USING (public.es_admin() OR id = auth.uid())
  WITH CHECK (public.es_admin() OR id = auth.uid());

DROP POLICY IF EXISTS perfiles_delete_admin ON public.perfiles;
CREATE POLICY perfiles_delete_admin ON public.perfiles
  FOR DELETE TO authenticated
  USING (public.es_admin());

-- 8.2 Policies para TABLAS OPERATIVAS (con created_by)
-- admin: todo | agent: leer/crear/editar todo, borrar solo propios | viewer: solo lectura
DO $$
DECLARE
  t text;
  op_tbls text[] := ARRAY[
    'empresas', 'contactos', 'negocios', 'proyectos',
    'mensajes', 'tareas', 'actividades', 'reuniones',
    'crm_documentos'
  ];
BEGIN
  FOREACH t IN ARRAY op_tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select_role ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_select_role ON public.%I FOR SELECT TO authenticated USING (public.mi_rol() IN (''admin'', ''agent'', ''viewer''));',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_insert_role ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_insert_role ON public.%I FOR INSERT TO authenticated WITH CHECK (public.es_admin_o_agente());',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_update_role ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_update_role ON public.%I FOR UPDATE TO authenticated USING (public.es_admin_o_agente()) WITH CHECK (public.es_admin_o_agente());',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_delete_role ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_delete_role ON public.%I FOR DELETE TO authenticated USING (public.es_admin() OR (public.mi_rol() = ''agent'' AND created_by = auth.uid()));',
      t, t
    );
  END LOOP;
END $$;

-- 8.2b Policies para CRM_HISTORIAL_ETAPAS (solo SELECT autenticados; escritura exclusiva vía triggers SECURITY DEFINER; DELETE solo admin)
REVOKE INSERT, UPDATE ON public.crm_historial_etapas FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.crm_historial_etapas TO authenticated;

DROP POLICY IF EXISTS crm_historial_etapas_select_role ON public.crm_historial_etapas;
CREATE POLICY crm_historial_etapas_select_role ON public.crm_historial_etapas
  FOR SELECT TO authenticated
  USING (public.mi_rol() IN ('admin', 'agent', 'viewer'));

DROP POLICY IF EXISTS crm_historial_etapas_delete_admin ON public.crm_historial_etapas;
CREATE POLICY crm_historial_etapas_delete_admin ON public.crm_historial_etapas
  FOR DELETE TO authenticated
  USING (public.es_admin());

-- 8.3 Policies para CONTACTOS_IDENTIDADES (created_by propio o dueño del contacto padre)
DROP POLICY IF EXISTS contactos_identidades_select_role ON public.contactos_identidades;
CREATE POLICY contactos_identidades_select_role ON public.contactos_identidades
  FOR SELECT TO authenticated
  USING (public.mi_rol() IN ('admin', 'agent', 'viewer'));

DROP POLICY IF EXISTS contactos_identidades_insert_role ON public.contactos_identidades;
CREATE POLICY contactos_identidades_insert_role ON public.contactos_identidades
  FOR INSERT TO authenticated
  WITH CHECK (public.es_admin_o_agente());

DROP POLICY IF EXISTS contactos_identidades_update_role ON public.contactos_identidades;
CREATE POLICY contactos_identidades_update_role ON public.contactos_identidades
  FOR UPDATE TO authenticated
  USING (public.es_admin_o_agente())
  WITH CHECK (public.es_admin_o_agente());

DROP POLICY IF EXISTS contactos_identidades_delete_role ON public.contactos_identidades;
CREATE POLICY contactos_identidades_delete_role ON public.contactos_identidades
  FOR DELETE TO authenticated
  USING (
    public.es_admin()
    OR (
      public.mi_rol() = 'agent'
      AND (
        created_by = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.contactos c
           WHERE c.id = contacto_id AND c.created_by = auth.uid()
        )
      )
    )
  );

-- 8.4 Policies para PLANTILLAS (lectura todos los roles; escritura solo admin)
DO $$
DECLARE
  t text;
  tpl_tbls text[] := ARRAY['crm_plantillas', 'crm_plantillas_automaticas'];
BEGIN
  FOREACH t IN ARRAY tpl_tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select_role ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_select_role ON public.%I FOR SELECT TO authenticated USING (public.mi_rol() IN (''admin'', ''agent'', ''viewer''));',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_insert_admin ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_insert_admin ON public.%I FOR INSERT TO authenticated WITH CHECK (public.es_admin());',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_update_admin ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_update_admin ON public.%I FOR UPDATE TO authenticated USING (public.es_admin()) WITH CHECK (public.es_admin());',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_delete_admin ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_delete_admin ON public.%I FOR DELETE TO authenticated USING (public.es_admin());',
      t, t
    );
  END LOOP;
END $$;

-- ============================================================================
-- 9. SUPABASE REALTIME (12 TABLAS)
-- ============================================================================

DO $$
DECLARE
  t text;
  rt_tbls text[] := ARRAY[
    'mensajes', 'negocios', 'proyectos', 'contactos', 'empresas',
    'crm_documentos', 'actividades', 'tareas', 'reuniones',
    'crm_plantillas', 'crm_plantillas_automaticas', 'crm_historial_etapas'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH t IN ARRAY rt_tbls LOOP
      IF NOT EXISTS (
        SELECT 1
          FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime'
           AND schemaname = 'public'
           AND tablename = t
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
      END IF;
    END LOOP;
  END IF;
END $$;

-- ============================================================================
-- 10. STORAGE PRIVADO: BUCKET 'documentos' + RLS
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documentos',
  'documentos',
  false,
  52428800, -- 50 MB
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS documentos_storage_select_role ON storage.objects;
CREATE POLICY documentos_storage_select_role ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos'
    AND public.mi_rol() IN ('admin', 'agent', 'viewer')
  );

DROP POLICY IF EXISTS documentos_storage_insert_role ON storage.objects;
CREATE POLICY documentos_storage_insert_role ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documentos'
    AND public.es_admin_o_agente()
  );

DROP POLICY IF EXISTS documentos_storage_update_role ON storage.objects;
CREATE POLICY documentos_storage_update_role ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documentos'
    AND (
      public.es_admin()
      OR (public.mi_rol() = 'agent' AND owner = auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'documentos'
    AND (
      public.es_admin()
      OR (public.mi_rol() = 'agent' AND owner = auth.uid())
    )
  );

DROP POLICY IF EXISTS documentos_storage_delete_role ON storage.objects;
CREATE POLICY documentos_storage_delete_role ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documentos'
    AND (
      public.es_admin()
      OR (public.mi_rol() = 'agent' AND owner = auth.uid())
    )
  );
