/**
 * Vista previa del correo tal como lo recibirá el destinatario.
 *
 * ⚠️ Replica el HTML que arma la Edge Function `send-email`
 * (supabase/functions/send-email/handler.ts, variable `finalHtml`).
 * Si cambia la plantilla del servidor, actualizar también esta función
 * para que el preview siga siendo fiel.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface EmailPreviewInput {
  subject: string;
  body: string;
  projectRef?: string;
  recipientName?: string;
  /** Mail automático por cambio de etapa (cambia el encabezado y el pie). */
  isAuto?: boolean;
}

export function buildEmailPreviewHtml({
  subject,
  body,
  projectRef = '',
  recipientName = '',
  isAuto = false,
}: EmailPreviewInput): string {
  const safeSubject = escapeHtml(subject.trim());
  const safeBody = escapeHtml(body.trim()).replace(/\r?\n/g, '<br/>');
  const safeProject = projectRef.trim() ? escapeHtml(projectRef.trim()) : '';
  const safeName = recipientName.trim() ? escapeHtml(recipientName.trim()) : '';

  const card = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
          <div style="border-bottom: 2px solid #ff5500; padding-bottom: 12px; margin-bottom: 18px;">
            <h2 style="color: #ff5500; margin: 0; font-size: 18px;">SYNTX SOFTWARE</h2>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">${isAuto ? 'Notificación de avance de proyecto' : 'Comunicación comercial'}</p>
          </div>
          <h3 style="color: #0f172a; margin-top: 0; font-size: 16px;">${safeSubject}</h3>
          <p style="white-space: pre-line; font-size: 14px; color: #334155;">${safeBody}</p>
          ${safeProject ? `<p style="font-size: 12px; color: #64748b; margin-top: 16px;"><strong>Ref. Proyecto:</strong> ${safeProject}</p>` : ''}
          <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
          <p style="font-size: 11px; color: #94a3b8; margin: 0;">${isAuto && safeName ? `Mensaje emitido automáticamente desde SYNTX CRM para ${safeName}.` : 'Enviado desde SYNTX CRM'}</p>
        </div>`;

  // Documento completo para el iframe: fondo gris como en un cliente de correo.
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;padding:0}body{background:#f1f5f9;padding:20px 12px;box-sizing:border-box}a{color:#ff5500}</style></head><body>${card}</body></html>`;
}
