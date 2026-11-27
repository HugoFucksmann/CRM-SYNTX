-- ============================================================================
-- Migración 202611240003 — ARQ-01 + INC-01 + V2-A6.b
-- 1. Cambiar ON DELETE CASCADE -> ON DELETE SET NULL en negocio_id de
--    tareas, actividades, crm_documentos y crm_historial_etapas
--    (se conserva ON DELETE CASCADE en proyecto_id).
-- 2. Crear RPCs transaccionales SECURITY DEFINER:
--    - iniciar_desarrollo_desde_negocio
--    - archivar_en_cascada
--    - registrar_llamada_y_actividad
--    Todas validan auth.uid() IS NOT NULL AND public.es_admin_o_agente().
-- Idempotente y segura para re-ejecutar.
-- ============================================================================

-- 1. FKs seguras ON DELETE SET NULL en negocio_id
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

-- 2. RPC 1: Conversión transaccional Negocio -> Proyecto + Kickoff tasks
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

  -- Idempotencia: reutilizar proyecto existente por id heredado o negocio_id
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

  v_budget := COALESCE(
    NULLIF(p_custom_payload->>'presupuesto_total', '')::numeric,
    v_deal.valor,
    0
  );
  v_anticipo_pct := COALESCE(
    NULLIF(p_custom_payload->>'anticipo_porcentaje', '')::numeric,
    50
  );
  v_anticipo_monto := ROUND((v_budget * v_anticipo_pct / 100.0)::numeric, 2);
  v_saldo := ROUND((v_budget - v_anticipo_monto)::numeric, 2);
  v_progreso := GREATEST(0, LEAST(100, COALESCE(NULLIF(p_custom_payload->>'progreso', '')::integer, 5)));
  v_moneda := COALESCE(NULLIF(btrim(p_custom_payload->>'moneda'), ''), v_deal.moneda, 'USD');
  IF v_moneda NOT IN ('USD', 'EUR', 'ARS') THEN
    v_moneda := 'USD';
  END IF;

  v_nombre := COALESCE(
    NULLIF(btrim(p_custom_payload->>'nombre'), ''),
    NULLIF(btrim(v_deal.nombre_proyecto), ''),
    'Nuevo Proyecto'
  );
  v_descripcion := COALESCE(
    NULLIF(btrim(p_custom_payload->>'descripcion'), ''),
    NULLIF(btrim(v_deal.notas), ''),
    'Proyecto derivado del negocio ' || v_nombre
  );
  v_responsable := COALESCE(
    NULLIF(btrim(p_custom_payload->>'responsable'), ''),
    v_deal.responsable,
    'Equipo SYNTX'
  );
  v_responsable_id := COALESCE(
    NULLIF(p_custom_payload->>'responsable_id', '')::uuid,
    v_deal.responsable_id
  );
  v_contacto_id := CASE
    WHEN p_custom_payload ? 'contacto_id' THEN NULLIF(p_custom_payload->>'contacto_id', '')::uuid
    ELSE v_deal.contacto_id
  END;
  v_empresa_id := CASE
    WHEN p_custom_payload ? 'empresa_id' THEN NULLIF(p_custom_payload->>'empresa_id', '')::uuid
    ELSE v_deal.empresa_id
  END;
  v_fecha_inicio := COALESCE(
    NULLIF(p_custom_payload->>'fecha_inicio', '')::timestamptz,
    v_deal.fecha_inicio::timestamptz,
    v_now
  );
  v_fecha_fin_estimada := COALESCE(
    NULLIF(p_custom_payload->>'fecha_fin_estimada', '')::timestamptz,
    v_deal.fecha_fin::timestamptz
  );

  INSERT INTO public.proyectos (
    id,
    negocio_id,
    contacto_id,
    empresa_id,
    nombre,
    descripcion,
    etapa,
    progreso,
    responsable,
    responsable_id,
    presupuesto_total,
    anticipo_monto,
    anticipo_porcentaje,
    anticipo_cobrado,
    saldo_pendiente,
    moneda,
    figma_url,
    repositorio_url,
    staging_url,
    produccion_url,
    fecha_inicio,
    fecha_fin_estimada,
    fecha_cambio_etapa,
    archivado,
    created_by,
    updated_by
  )
  VALUES (
    gen_random_uuid(),
    p_negocio_id,
    v_contacto_id,
    v_empresa_id,
    v_nombre,
    v_descripcion,
    'inicio_proyecto',
    v_progreso,
    v_responsable,
    v_responsable_id,
    v_budget,
    v_anticipo_monto,
    v_anticipo_pct,
    COALESCE((p_custom_payload->>'anticipo_cobrado')::boolean, false),
    v_saldo,
    v_moneda,
    NULLIF(btrim(p_custom_payload->>'figma_url'), ''),
    NULLIF(btrim(p_custom_payload->>'repositorio_url'), ''),
    NULLIF(btrim(p_custom_payload->>'staging_url'), ''),
    NULLIF(btrim(p_custom_payload->>'produccion_url'), ''),
    v_fecha_inicio,
    v_fecha_fin_estimada,
    v_now,
    false,
    v_actor,
    v_actor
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
          id,
          proyecto_id,
          negocio_id,
          contacto_id,
          titulo,
          prioridad,
          estado,
          tipo_tarea,
          fecha_vencimiento,
          archivado,
          created_by,
          updated_by
        )
        VALUES (
          gen_random_uuid(),
          v_created.id,
          p_negocio_id,
          v_contacto_id,
          v_task_title,
          v_task_priority,
          'pendiente',
          'desarrollo',
          v_due_at,
          false,
          v_actor,
          v_actor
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

-- 3. RPC 2: Archivado / desarchivado atómico en cascada (negocios + proyectos + tareas)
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

  v_proyecto_ids := ARRAY(
    SELECT DISTINCT x FROM unnest(v_proyecto_ids || p_target_ids) AS t(x) WHERE x IS NOT NULL
  );
  v_negocio_ids := ARRAY(
    SELECT DISTINCT x FROM unnest(v_negocio_ids || p_target_ids) AS t(x) WHERE x IS NOT NULL
  );

  UPDATE public.negocios
     SET archivado = v_arch,
         updated_by = v_actor,
         updated_at = v_now
   WHERE id = ANY(v_negocio_ids);
  GET DIAGNOSTICS v_neg_count = ROW_COUNT;

  UPDATE public.proyectos
     SET archivado = v_arch,
         updated_by = v_actor,
         updated_at = v_now
   WHERE id = ANY(v_proyecto_ids)
      OR negocio_id = ANY(v_negocio_ids);
  GET DIAGNOSTICS v_proj_count = ROW_COUNT;

  UPDATE public.tareas
     SET archivado = v_arch,
         updated_by = v_actor,
         updated_at = v_now
   WHERE negocio_id = ANY(v_negocio_ids)
      OR proyecto_id = ANY(v_proyecto_ids);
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

-- 4. RPC 3: Registro atómico de llamada (mensajes + actividades)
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

  v_dir := CASE
    WHEN lower(COALESCE(p_direccion, 'outbound')) IN ('inbound', 'entrante') THEN 'inbound'
    ELSE 'outbound'
  END;

  v_titulo := format(
    'Llamada %s (%s min)',
    CASE WHEN v_dir = 'inbound' THEN 'Entrante' ELSE 'Saliente' END,
    v_dur
  );

  INSERT INTO public.mensajes (
    id,
    contacto_id,
    proyecto_id,
    negocio_id,
    canal,
    direccion,
    contenido,
    leido,
    metadata,
    created_by,
    created_at
  )
  VALUES (
    gen_random_uuid(),
    p_contacto_id,
    p_proyecto_id,
    p_negocio_id,
    'llamada',
    v_dir,
    v_clean_summary,
    true,
    COALESCE(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'duracion_minutos', v_dur,
      'registrado_manualmente', true,
      'proyecto_id', p_proyecto_id,
      'negocio_id', p_negocio_id,
      'responsable', NULLIF(btrim(COALESCE(p_responsable, '')), ''),
      'fecha', v_now
    ),
    v_actor,
    v_now
  )
  RETURNING * INTO v_msg;

  INSERT INTO public.actividades (
    id,
    tipo,
    direccion,
    titulo,
    descripcion,
    contacto_id,
    negocio_id,
    proyecto_id,
    responsable,
    fecha,
    completada,
    created_by,
    updated_by
  )
  VALUES (
    gen_random_uuid(),
    'llamada',
    v_dir,
    v_titulo,
    v_clean_summary,
    p_contacto_id,
    p_negocio_id,
    p_proyecto_id,
    NULLIF(btrim(COALESCE(p_responsable, '')), ''),
    v_now,
    true,
    v_actor,
    v_actor
  )
  RETURNING * INTO v_act;

  RETURN jsonb_build_object(
    'mensaje', to_jsonb(v_msg),
    'actividad', to_jsonb(v_act)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_llamada_y_actividad(uuid, uuid, uuid, text, text, integer, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_llamada_y_actividad(uuid, uuid, uuid, text, text, integer, text, jsonb) TO authenticated;

-- ============================================================================
-- ROLLBACK (ejecutar manualmente solo si se requiere revertir):
--
-- DROP FUNCTION IF EXISTS public.registrar_llamada_y_actividad(uuid, uuid, uuid, text, text, integer, text, jsonb);
-- DROP FUNCTION IF EXISTS public.archivar_en_cascada(uuid[], boolean);
-- DROP FUNCTION IF EXISTS public.iniciar_desarrollo_desde_negocio(uuid, boolean, uuid, jsonb, jsonb);
-- (y restaurar ON DELETE CASCADE en negocio_id si fuese requerido)
-- ============================================================================
