-- ============================================================================
-- LIMPIEZA DE DATOS MOCK
-- Borra únicamente filas cuyo id empieza con 'deadbeef-' (las creadas por
-- supabase/seed_mock.sql). No toca datos reales.
-- Uso: supabase db query --linked -f supabase/seed_mock_cleanup.sql
-- ============================================================================

DELETE FROM public.crm_historial_etapas
 WHERE negocio_id::text  LIKE 'deadbeef-%'
    OR proyecto_id::text LIKE 'deadbeef-%';

DELETE FROM public.mensajes     WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.actividades  WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.tareas       WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.reuniones    WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.crm_documentos WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.proyectos    WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.negocios     WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.contactos_identidades WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.contactos    WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.empresas     WHERE id::text LIKE 'deadbeef-%';
DELETE FROM public.crm_plantillas WHERE id::text LIKE 'deadbeef-%';
