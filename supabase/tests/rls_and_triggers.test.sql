-- ============================================================================
-- CAL-01.b — Suite de tests de integración SQL / RLS / Triggers / RPCs
-- Ejecutar en Supabase local o staging con psql:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_triggers.test.sql
-- Toda la suite corre dentro de BEGIN ... ROLLBACK para no persistir datos.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_id uuid := gen_random_uuid();
  v_agent1_id uuid := gen_random_uuid();
  v_agent2_id uuid := gen_random_uuid();
  v_viewer_id uuid := gen_random_uuid();

  v_contacto_id uuid;
  v_negocio_id uuid;
  v_negocio_del_id uuid;
  v_proyecto_id uuid;
  v_doc_id uuid;
  v_doc_keep_id uuid;
  v_task_keep_id uuid;
  v_act_keep_id uuid;
  v_res jsonb;
  v_count integer;
  v_sqlstate text;
BEGIN
  -- Asegurar que auth.users de prueba disparan handle_new_user() sin asumir tabla vacía
  INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role, created_at, updated_at)
  VALUES
    (v_admin_id, 'test-admin-' || v_admin_id || '@syntx.local', '{"full_name":"Admin Test"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (v_agent1_id, 'test-agent1-' || v_agent1_id || '@syntx.local', '{"full_name":"Agent 1"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (v_agent2_id, 'test-agent2-' || v_agent2_id || '@syntx.local', '{"full_name":"Agent 2"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (v_viewer_id, 'test-viewer-' || v_viewer_id || '@syntx.local', '{"full_name":"Viewer Test"}'::jsonb, 'authenticated', 'authenticated', now(), now());

  -- Fijar roles explícitos en perfiles como servicio interno (auth.uid() IS NULL)
  UPDATE public.perfiles SET rol = 'admin' WHERE id = v_admin_id;
  UPDATE public.perfiles SET rol = 'agent' WHERE id IN (v_agent1_id, v_agent2_id);
  UPDATE public.perfiles SET rol = 'viewer' WHERE id = v_viewer_id;

  -- ==========================================================================
  -- 1. SEC-07.b: Protección perfiles.rol y perfiles.email contra no-admins
  -- ==========================================================================
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_agent1_id::text, 'role', 'authenticated')::text, true);

  BEGIN
    UPDATE public.perfiles SET rol = 'admin' WHERE id = v_agent1_id;
    RAISE EXCEPTION 'FALLO: agent pudo escalar su rol a admin';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  BEGIN
    UPDATE public.perfiles SET email = 'hacked@syntx.local' WHERE id = v_agent1_id;
    RAISE EXCEPTION 'FALLO: agent pudo modificar perfiles.email';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- ==========================================================================
  -- 2. RLS Viewer: solo lectura
  -- ==========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_viewer_id::text, 'role', 'authenticated')::text, true);

  BEGIN
    INSERT INTO public.contactos (nombre, email) VALUES ('Viewer Forbidden', 'viewer-forbid@syntx.local');
    RAISE EXCEPTION 'FALLO: viewer pudo insertar en contactos';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- ==========================================================================
  -- 3. RLS Agent + PERF-02 unicidad email case-insensitive
  -- ==========================================================================
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_agent1_id::text, 'role', 'authenticated')::text, true);

  INSERT INTO public.contactos (nombre, email)
  VALUES ('Ana Test', 'Ana.Test.' || v_agent1_id || '@Acme.com')
  RETURNING id INTO v_contacto_id;

  -- Intento duplicado cambiando mayúsculas/espacios -> 23505
  BEGIN
    INSERT INTO public.contactos (nombre, email)
    VALUES ('Ana Dup', '  ana.test.' || v_agent1_id || '@acme.COM ');
    RAISE EXCEPTION 'FALLO: índice único case-insensitive permitió email duplicado';
  EXCEPTION WHEN SQLSTATE '23505' THEN
    NULL;
  END;

  -- Agent 2 NO puede borrar registro creado por Agent 1
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_agent2_id::text, 'role', 'authenticated')::text, true);
  DELETE FROM public.contactos WHERE id = v_contacto_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALLO: agent2 pudo borrar contacto ajeno';
  END IF;

  -- Agent 1 NO puede modificar crm_plantillas
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_agent1_id::text, 'role', 'authenticated')::text, true);
  BEGIN
    INSERT INTO public.crm_plantillas (titulo, canal, cuerpo) VALUES ('No permitido', 'email', 'x');
    RAISE EXCEPTION 'FALLO: agent pudo insertar en crm_plantillas';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- ==========================================================================
  -- 4. SEC-07.b: crm_historial_etapas solo lectura directa + escritura por trigger
  -- ==========================================================================
  BEGIN
    INSERT INTO public.crm_historial_etapas (pipeline, etapa) VALUES ('ventas', 'consulta');
    RAISE EXCEPTION 'FALLO: agent pudo insertar directamente en crm_historial_etapas';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  INSERT INTO public.negocios (contacto_id, nombre_proyecto, etapa, valor, moneda)
  VALUES (v_contacto_id, 'Deal Historial & Conversion', 'consulta', 10000, 'USD')
  RETURNING id INTO v_negocio_id;

  UPDATE public.negocios SET etapa = 'en_negociacion' WHERE id = v_negocio_id;

  SELECT count(*) INTO v_count
    FROM public.crm_historial_etapas
   WHERE negocio_id = v_negocio_id AND pipeline = 'ventas';
  IF v_count < 2 THEN
    RAISE EXCEPTION 'FALLO: trigger de historial de negocios no registró las 2 etapas';
  END IF;

  -- ==========================================================================
  -- 5. calcular_totales_documento ignora _meta
  -- ==========================================================================
  INSERT INTO public.crm_documentos (
    contacto_id, negocio_id, numero_documento, titulo, tipo, moneda, descuento_porcentaje, items, estado
  )
  VALUES (
    v_contacto_id,
    v_negocio_id,
    'PRES-TEST-001',
    'Presupuesto Test',
    'presupuesto',
    'USD',
    10,
    '[
      {"id":"1","descripcion":"Dev","cantidad":2,"precio_unitario":500,"total":1000},
      {"_meta":{"ignorar":true},"total":99999}
    ]'::jsonb,
    'borrador'
  )
  RETURNING id INTO v_doc_id;

  SELECT subtotal, total INTO v_count, v_sqlstate FROM (SELECT 0 AS s, '' AS t) _dummy;
  IF (SELECT subtotal FROM public.crm_documentos WHERE id = v_doc_id) <> 1000.00
     OR (SELECT total FROM public.crm_documentos WHERE id = v_doc_id) <> 900.00 THEN
    RAISE EXCEPTION 'FALLO: calcular_totales_documento no calculó subtotal=1000 / total=900 ignorando _meta';
  END IF;

  -- ==========================================================================
  -- 6. ARQ-01 RPCs transaccionales
  -- ==========================================================================
  -- 6.1 Viewer rechazado en RPCs mutantes
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_viewer_id::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.iniciar_desarrollo_desde_negocio(v_negocio_id, true, v_doc_id, '{}'::jsonb, '[]'::jsonb);
    RAISE EXCEPTION 'FALLO: viewer pudo ejecutar iniciar_desarrollo_desde_negocio';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- 6.2 Agent1 ejecuta iniciar_desarrollo_desde_negocio con kickoff tasks
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_agent1_id::text, 'role', 'authenticated')::text, true);
  v_res := public.iniciar_desarrollo_desde_negocio(
    v_negocio_id,
    true,
    v_doc_id,
    '{"progreso":5,"moneda":"USD"}'::jsonb,
    '[{"titulo":"Kickoff CRM","prioridad":"alta","dias_vencimiento":2}]'::jsonb
  );
  IF (v_res->>'already_existed')::boolean IS NOT FALSE OR (v_res->>'tasks_created')::integer <> 1 THEN
    RAISE EXCEPTION 'FALLO: iniciar_desarrollo_desde_negocio no creó proyecto y 1 tarea kickoff: %', v_res;
  END IF;
  v_proyecto_id := (v_res->'proyecto'->>'id')::uuid;

  -- Idempotencia en segunda llamada
  v_res := public.iniciar_desarrollo_desde_negocio(v_negocio_id, true, v_doc_id, '{}'::jsonb, '[]'::jsonb);
  IF (v_res->>'already_existed')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALLO: segunda llamada a iniciar_desarrollo_desde_negocio debió retornar already_existed=true';
  END IF;

  -- 6.3 registrar_llamada_y_actividad crea fila en mensajes + actividades
  v_res := public.registrar_llamada_y_actividad(
    v_contacto_id, v_proyecto_id, v_negocio_id, 'outbound', 'Llamada de prueba RPC', 12, 'Agent 1', '{}'::jsonb
  );
  IF (v_res->'mensaje'->>'id') IS NULL OR (v_res->'actividad'->>'id') IS NULL THEN
    RAISE EXCEPTION 'FALLO: registrar_llamada_y_actividad no retornó ambos registros';
  END IF;

  -- 6.4 archivar_en_cascada sincroniza archived_at y desarchiva
  v_res := public.archivar_en_cascada(ARRAY[v_proyecto_id], true);
  IF NOT (SELECT archivado AND archived_at IS NOT NULL FROM public.proyectos WHERE id = v_proyecto_id) THEN
    RAISE EXCEPTION 'FALLO: archivar_en_cascada(true) no marcó archived_at en proyectos';
  END IF;
  v_res := public.archivar_en_cascada(ARRAY[v_proyecto_id], false);
  IF (SELECT archivado OR archived_at IS NOT NULL FROM public.proyectos WHERE id = v_proyecto_id) THEN
    RAISE EXCEPTION 'FALLO: archivar_en_cascada(false) no limpió archived_at en proyectos';
  END IF;

  -- ==========================================================================
  -- 7. V2-A6.b: ON DELETE SET NULL en negocio_id conserva proyecto e historial
  -- ==========================================================================
  INSERT INTO public.negocios (contacto_id, nombre_proyecto, etapa, valor, moneda)
  VALUES (v_contacto_id, 'Deal Para Borrar', 'ganado', 5000, 'USD')
  RETURNING id INTO v_negocio_del_id;

  v_res := public.iniciar_desarrollo_desde_negocio(v_negocio_del_id, false, NULL, '{}'::jsonb, '[{"titulo":"Tarea Persistente","prioridad":"media"}]'::jsonb);
  v_proyecto_id := (v_res->'proyecto'->>'id')::uuid;
  SELECT id INTO v_task_keep_id FROM public.tareas WHERE proyecto_id = v_proyecto_id LIMIT 1;

  INSERT INTO public.actividades (contacto_id, negocio_id, proyecto_id, tipo, titulo)
  VALUES (v_contacto_id, v_negocio_del_id, v_proyecto_id, 'nota', 'Actividad Persistente')
  RETURNING id INTO v_act_keep_id;

  INSERT INTO public.crm_documentos (contacto_id, negocio_id, proyecto_id, numero_documento, titulo, tipo, moneda)
  VALUES (v_contacto_id, v_negocio_del_id, v_proyecto_id, 'DOC-KEEP-1', 'Doc Persistente', 'contrato', 'USD')
  RETURNING id INTO v_doc_keep_id;

  -- Eliminar negocio como admin -> proyecto, tarea, actividad y doc sobreviven con negocio_id = NULL
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);
  DELETE FROM public.negocios WHERE id = v_negocio_del_id;

  IF NOT EXISTS (SELECT 1 FROM public.proyectos WHERE id = v_proyecto_id AND negocio_id IS NULL) THEN
    RAISE EXCEPTION 'FALLO: proyecto vinculado se perdió o conservó negocio_id tras borrar negocio';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tareas WHERE id = v_task_keep_id AND negocio_id IS NULL) THEN
    RAISE EXCEPTION 'FALLO: tarea de proyecto fue borrada en cascada al eliminar negocio';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.actividades WHERE id = v_act_keep_id AND negocio_id IS NULL) THEN
    RAISE EXCEPTION 'FALLO: actividad de proyecto fue borrada en cascada al eliminar negocio';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.crm_documentos WHERE id = v_doc_keep_id AND negocio_id IS NULL) THEN
    RAISE EXCEPTION 'FALLO: documento de proyecto fue borrado en cascada al eliminar negocio';
  END IF;

  -- ==========================================================================
  -- 8. INC-03.b: purgar_registros_archivados respeta archived_at y rol admin
  -- ==========================================================================
  -- Agent rechazado con 42501
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_agent1_id::text, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.purgar_registros_archivados(30);
    RAISE EXCEPTION 'FALLO: agent pudo ejecutar purgar_registros_archivados';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Admin: tarea con created_at viejo (120d) pero archivada hoy NO se purga; tarea con archived_at viejo (120d) SÍ se purga
  RESET ROLE;
  INSERT INTO public.tareas (id, titulo, estado, archivado, created_at, archived_at)
  VALUES
    (gen_random_uuid(), 'Archivada hoy aunque creada hace 120d', 'completada', true, now() - interval '120 days', now()),
    (gen_random_uuid(), 'Archivada hace 120d', 'completada', true, now() - interval '150 days', now() - interval '120 days');

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);
  v_res := public.purgar_registros_archivados(60);
  IF (v_res->>'tareas_eliminadas')::integer < 1 THEN
    RAISE EXCEPTION 'FALLO: purgar_registros_archivados(60) no purgó la tarea con archived_at = 120d';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tareas WHERE titulo = 'Archivada hoy aunque creada hace 120d') THEN
    RAISE EXCEPTION 'FALLO: purgar_registros_archivados(60) purgó por created_at en lugar de archived_at';
  END IF;

  RAISE NOTICE 'OK: Todos los tests SQL/RLS/Triggers/RPCs de CAL-01.b pasaron correctamente.';
END $$;

ROLLBACK;
