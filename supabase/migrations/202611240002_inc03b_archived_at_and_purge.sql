-- ============================================================================
-- Migración 202611240002 — INC-03.b
-- 1. Añadir columna archived_at timestamptz a negocios, proyectos y tareas.
-- 2. Backfill inicial con now() para filas ya archivadas sin fecha
--    (evita purgas inmediatas por sorpresa según decisión en PREGUNTAS_PENDIENTES.md).
-- 3. Trigger automático BEFORE INSERT OR UPDATE para sincronizar archived_at.
-- 4. Actualizar RPC purgar_registros_archivados para filtrar por
--    COALESCE(archived_at, created_at) <= v_cutoff.
-- Idempotente y segura para re-ejecutar.
-- ============================================================================

-- 1. Columnas archived_at
ALTER TABLE public.negocios
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.proyectos
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.tareas
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- 2. Backfill no destructivo en registros ya archivados sin archived_at
UPDATE public.negocios
   SET archived_at = now()
 WHERE archivado = true
   AND archived_at IS NULL;

UPDATE public.proyectos
   SET archived_at = now()
 WHERE archivado = true
   AND archived_at IS NULL;

UPDATE public.tareas
   SET archived_at = now()
 WHERE archivado = true
   AND archived_at IS NULL;

-- 3. Trigger automático de sincronización de archived_at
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

CREATE INDEX IF NOT EXISTS idx_negocios_archived_at
  ON public.negocios (archived_at)
  WHERE archivado = true;

CREATE INDEX IF NOT EXISTS idx_proyectos_archived_at
  ON public.proyectos (archived_at)
  WHERE archivado = true;

CREATE INDEX IF NOT EXISTS idx_tareas_archived_at
  ON public.tareas (archived_at)
  WHERE archivado = true;

-- 4. RPC purgar_registros_archivados usando archived_at (fallback created_at)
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
   WHERE archivado = true
     AND COALESCE(archived_at, created_at) <= v_cutoff;

  SELECT COALESCE(array_agg(id), '{}'::uuid[])
    INTO v_proj_ids
    FROM public.proyectos
   WHERE archivado = true
     AND COALESCE(archived_at, created_at) <= v_cutoff;

  -- Eliminar tareas archivadas antiguas según fecha de archivado
  WITH del_t AS (
    DELETE FROM public.tareas
     WHERE archivado = true
       AND COALESCE(archived_at, created_at) <= v_cutoff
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

-- ============================================================================
-- ROLLBACK (ejecutar manualmente solo si se requiere revertir):
--
-- DROP TRIGGER IF EXISTS trg_sync_archived_at ON public.negocios;
-- DROP TRIGGER IF EXISTS trg_sync_archived_at ON public.proyectos;
-- DROP TRIGGER IF EXISTS trg_sync_archived_at ON public.tareas;
-- DROP FUNCTION IF EXISTS public.trg_fn_sync_archived_at();
-- DROP INDEX IF EXISTS public.idx_negocios_archived_at;
-- DROP INDEX IF EXISTS public.idx_proyectos_archived_at;
-- DROP INDEX IF EXISTS public.idx_tareas_archived_at;
-- ALTER TABLE public.negocios DROP COLUMN IF EXISTS archived_at;
-- ALTER TABLE public.proyectos DROP COLUMN IF EXISTS archived_at;
-- ALTER TABLE public.tareas DROP COLUMN IF EXISTS archived_at;
-- (y restaurar purgar_registros_archivados filtrando por created_at <= v_cutoff)
-- ============================================================================
