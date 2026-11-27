-- ============================================================================
-- Migración 202611240004 — PERF-02
-- 1. Verificación previa de duplicados case-insensitive en contactos
--    antes de crear uq_contactos_email_normalized ON (lower(btrim(email))).
--    (Ejecutar antes supabase/checks/check_duplicate_emails_contactos.sql).
-- 2. Índices parciales y compuestos para historial abierto, listados activos
--    ordenados por created_at DESC y filtros frecuentes.
-- Idempotente y segura para re-ejecutar.
-- ============================================================================

-- 1. Índice único case-insensitive con verificación de seguridad previa
DO $$
DECLARE
  v_dup_groups integer := 0;
BEGIN
  SELECT count(*)
    INTO v_dup_groups
    FROM (
      SELECT lower(btrim(email))
        FROM public.contactos
       GROUP BY lower(btrim(email))
      HAVING count(*) > 1
    ) dup;

  IF v_dup_groups > 0 THEN
    RAISE EXCEPTION
      'PERF-02 abortado: existen % grupos de emails duplicados al normalizar lower(btrim(email)). Ejecute supabase/checks/check_duplicate_emails_contactos.sql y resuelva duplicados antes de reintentar.',
      v_dup_groups
      USING ERRCODE = '23505';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_contactos_email_normalized
  ON public.contactos (lower(btrim(email)));

-- 2. Índices parciales para tramos abiertos en crm_historial_etapas
CREATE INDEX IF NOT EXISTS idx_historial_negocio_abierto
  ON public.crm_historial_etapas (negocio_id, pipeline)
  WHERE fecha_fin IS NULL;

CREATE INDEX IF NOT EXISTS idx_historial_proyecto_abierto
  ON public.crm_historial_etapas (proyecto_id, pipeline)
  WHERE fecha_fin IS NULL;

-- 3. Índices parciales/compuestos para vistas activas y paginación servidor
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

CREATE INDEX IF NOT EXISTS idx_documentos_created_at
  ON public.crm_documentos (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_actividades_tipo_fecha
  ON public.actividades (tipo, fecha DESC);

-- ============================================================================
-- ROLLBACK (ejecutar manualmente solo si se requiere revertir):
--
-- DROP INDEX IF EXISTS public.uq_contactos_email_normalized;
-- DROP INDEX IF EXISTS public.idx_historial_negocio_abierto;
-- DROP INDEX IF EXISTS public.idx_historial_proyecto_abierto;
-- DROP INDEX IF EXISTS public.idx_contactos_activos_created_at;
-- DROP INDEX IF EXISTS public.idx_negocios_activos_created_at;
-- DROP INDEX IF EXISTS public.idx_negocios_activos_etapa;
-- DROP INDEX IF EXISTS public.idx_proyectos_activos_created_at;
-- DROP INDEX IF EXISTS public.idx_proyectos_activos_etapa;
-- DROP INDEX IF EXISTS public.idx_tareas_activas_created_at;
-- DROP INDEX IF EXISTS public.idx_tareas_activas_estado;
-- DROP INDEX IF EXISTS public.idx_documentos_created_at;
-- DROP INDEX IF EXISTS public.idx_actividades_tipo_fecha;
-- ============================================================================
