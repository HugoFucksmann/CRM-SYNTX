-- ============================================================================
-- Migración 202611240001 — SEC-07.b
-- 1. Sacar crm_historial_etapas de op_tbls (solo SELECT para autenticados,
--    escritura exclusiva vía triggers SECURITY DEFINER, DELETE solo admin).
-- 2. Extender trg_fn_protect_perfil_rol() para impedir que usuarios no-admin
--    modifiquen perfiles.email (además de perfiles.rol).
-- Idempotente y segura para re-ejecutar.
-- ============================================================================

-- 1. RLS y permisos en crm_historial_etapas
DROP POLICY IF EXISTS crm_historial_etapas_select_role ON public.crm_historial_etapas;
DROP POLICY IF EXISTS crm_historial_etapas_insert_role ON public.crm_historial_etapas;
DROP POLICY IF EXISTS crm_historial_etapas_update_role ON public.crm_historial_etapas;
DROP POLICY IF EXISTS crm_historial_etapas_delete_role ON public.crm_historial_etapas;
DROP POLICY IF EXISTS crm_historial_etapas_delete_admin ON public.crm_historial_etapas;

REVOKE INSERT, UPDATE ON public.crm_historial_etapas FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.crm_historial_etapas TO authenticated;

CREATE POLICY crm_historial_etapas_select_role ON public.crm_historial_etapas
  FOR SELECT TO authenticated
  USING (public.mi_rol() IN ('admin', 'agent', 'viewer'));

CREATE POLICY crm_historial_etapas_delete_admin ON public.crm_historial_etapas
  FOR DELETE TO authenticated
  USING (public.es_admin());

-- 2. Protección anti-escalado y anti-cambio de email en public.perfiles
CREATE OR REPLACE FUNCTION public.trg_fn_protect_perfil_rol()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.rol IS DISTINCT FROM NEW.rol THEN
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

DROP TRIGGER IF EXISTS trg_protect_perfil_rol ON public.perfiles;
CREATE TRIGGER trg_protect_perfil_rol
  BEFORE UPDATE ON public.perfiles
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_protect_perfil_rol();

-- ============================================================================
-- ROLLBACK (ejecutar manualmente solo si se requiere revertir):
--
-- GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_historial_etapas TO authenticated;
-- DROP POLICY IF EXISTS crm_historial_etapas_delete_admin ON public.crm_historial_etapas;
-- CREATE POLICY crm_historial_etapas_insert_role ON public.crm_historial_etapas
--   FOR INSERT TO authenticated WITH CHECK (public.es_admin_o_agente());
-- CREATE POLICY crm_historial_etapas_update_role ON public.crm_historial_etapas
--   FOR UPDATE TO authenticated USING (public.es_admin_o_agente()) WITH CHECK (public.es_admin_o_agente());
-- CREATE POLICY crm_historial_etapas_delete_role ON public.crm_historial_etapas
--   FOR DELETE TO authenticated USING (public.es_admin() OR (public.mi_rol() = 'agent' AND created_by = auth.uid()));
--
-- CREATE OR REPLACE FUNCTION public.trg_fn_protect_perfil_rol() ... (sin chequeo OLD.email IS DISTINCT FROM NEW.email);
-- ============================================================================
