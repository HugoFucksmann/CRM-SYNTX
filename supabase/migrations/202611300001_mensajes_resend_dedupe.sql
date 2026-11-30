-- ============================================================================
-- Deduplicación de correos entrantes de Resend (Edge Function `receive-email`).
-- Resend reintenta los webhooks; este índice garantiza que un mismo correo
-- (metadata.resend_email_id) se registre una sola vez, incluso con reintentos
-- concurrentes. Idempotente.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_mensajes_resend_email_id
  ON public.mensajes ((metadata->>'resend_email_id'))
  WHERE metadata->>'resend_email_id' IS NOT NULL;

-- ============================================================================
-- ROLLBACK (ejecutar manualmente solo si se requiere revertir):
--
-- DROP INDEX IF EXISTS public.uq_mensajes_resend_email_id;
-- ============================================================================
