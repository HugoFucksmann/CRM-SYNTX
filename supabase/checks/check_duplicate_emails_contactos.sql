-- ============================================================================
-- PERF-02 — Diagnóstico READ-ONLY de duplicados de email en public.contactos
-- Ejecutar en SQL Editor de Supabase (staging/producción) ANTES de aplicar
-- 202611240004_perf02_indexes_and_unique_email.sql.
-- ============================================================================

-- 1. Listado de emails normalizados (lower + trim) con más de 1 fila
SELECT
  lower(btrim(email)) AS email_normalizado,
  count(*) AS total_filas,
  array_agg(id ORDER BY created_at ASC) AS ids_por_antiguedad,
  array_agg(nombre ORDER BY created_at ASC) AS nombres,
  array_agg(email ORDER BY created_at ASC) AS emails_originales,
  min(created_at) AS primer_registro,
  max(created_at) AS ultimo_registro
FROM public.contactos
GROUP BY lower(btrim(email))
HAVING count(*) > 1
ORDER BY total_filas DESC, email_normalizado ASC;

-- 2. Conteo resumen de conflictos (0 = listo para crear índice único)
SELECT
  count(*) AS grupos_duplicados,
  COALESCE(sum(cnt - 1), 0) AS filas_sobrantes
FROM (
  SELECT count(*) AS cnt
  FROM public.contactos
  GROUP BY lower(btrim(email))
  HAVING count(*) > 1
) AS dup;
