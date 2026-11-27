import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { logger } from '../lib/logger';

export interface SendEmailEdgeParams {
  contacto_id?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  proyectoId?: string | null;
  negocioId?: string | null;
  nombreProyecto?: string | null;
  asunto: string;
  contenido: string;
  metadata?: Record<string, unknown>;
}

export interface SendEmailEdgeResult {
  emailSent: boolean;
  resendId: string | null;
  edgeErrorDetail: string | null;
}

/**
 * Servicio único compartido para invocar la Edge Function `send-email`.
 * Elimina la duplicación previa entre `useMensajes.ts` y `automations.ts`.
 * El HTML se construye y escapa exclusivamente en el servidor (`D-01.5`).
 */
export async function invokeSendEmailEdge(
  params: SendEmailEdgeParams
): Promise<SendEmailEdgeResult> {
  if (!isSupabaseConfigured) {
    return {
      emailSent: false,
      resendId: null,
      edgeErrorDetail: 'Supabase no está configurado en este entorno',
    };
  }

  const trimmedSubject = params.asunto.trim();
  const trimmedBody = params.contenido.trim();
  const recipientEmail = params.recipientEmail.trim();
  const resolvedProyectoId = params.proyectoId ?? null;
  const resolvedNegocioId = params.negocioId ?? null;
  const resolvedNombreProyecto = params.nombreProyecto ?? null;

  const edgePayload = {
    contacto_id: params.contacto_id ?? null,
    proyecto_id: resolvedProyectoId,
    negocio_id: resolvedNegocioId,
    to: recipientEmail,
    email: recipientEmail,
    recipient: recipientEmail,
    recipient_name: params.recipientName || '',
    asunto: trimmedSubject,
    subject: trimmedSubject,
    contenido: trimmedBody,
    text: trimmedBody,
    metadata: {
      asunto: trimmedSubject,
      proyecto_id: resolvedProyectoId,
      negocio_id: resolvedNegocioId,
      ...(resolvedNombreProyecto ? { nombre_proyecto: resolvedNombreProyecto, proyecto: resolvedNombreProyecto } : {}),
      ...(params.metadata || {}),
    },
  };

  let emailSent = false;
  let resendId: string | null = null;
  let edgeErrorDetail: string | null = null;

  try {
    const fnRes = await supabase.functions.invoke('send-email', { body: edgePayload });

    if (fnRes.error) {
      let customMsg = fnRes.error.message;
      try {
        const errorContext = (fnRes.error as { context?: { json?: () => Promise<{ error?: string; message?: string }> } })
          ?.context;
        if (errorContext && typeof errorContext.json === 'function') {
          const errJson = await errorContext.json();
          customMsg = errJson?.error || errJson?.message || fnRes.error.message;
        }
      } catch {
        // Keep base fnRes.error.message if error context JSON cannot be read
      }
      edgeErrorDetail = customMsg || 'Error invocando Edge Function send-email';
      logger.error('emailService', 'Error invocando Edge Function "send-email"', edgeErrorDetail);
    } else {
      emailSent = true;
      const resData = fnRes.data as { id?: string; metadata?: { resend_id?: string } } | null;
      resendId = resData?.metadata?.resend_id || resData?.id || null;
    }
  } catch (edgeErr: unknown) {
    edgeErrorDetail =
      edgeErr instanceof Error && edgeErr.message ? edgeErr.message : 'Error al invocar Edge Function send-email';
    logger.error('emailService', 'Error inesperado invocando Edge Function "send-email"', edgeErr);
  }

  return {
    emailSent,
    resendId,
    edgeErrorDetail,
  };
}
