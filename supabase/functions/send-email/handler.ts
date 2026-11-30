export const corsHeaders = {
  // D-01.3: por defecto abierto. Para restringir, definir el secret ALLOWED_ORIGINS
  // (lista separada por comas, ej. "https://crm.midominio.com"). Ver buildCorsHeaders.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * Devuelve los headers CORS. Sin `allowedOrigins` mantiene el comportamiento abierto (`*`).
 * Con una lista, solo refleja el Origin de la petición si está permitido (y agrega `Vary`).
 */
export function buildCorsHeaders(
  requestOrigin: string | null,
  allowedOrigins?: string
): Record<string, string> {
  const list = (allowedOrigins ?? '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);
  if (list.length === 0 || list.includes('*')) return corsHeaders;
  const headers: Record<string, string> = { ...corsHeaders, Vary: 'Origin' };
  if (requestOrigin && list.includes(requestOrigin)) {
    headers['Access-Control-Allow-Origin'] = requestOrigin;
  } else {
    delete headers['Access-Control-Allow-Origin'];
  }
  return headers;
}

export const ALLOWED_EMAIL_ROLES = ['admin', 'agent'] as const;

export interface SendEmailPayload {
  contacto_id?: string | null;
  proyecto_id?: string | null;
  negocio_id?: string | null;
  to?: string;
  email?: string;
  recipient?: string;
  recipient_name?: string;
  asunto?: string;
  subject?: string;
  contenido?: string;
  text?: string;
  metadata?: Record<string, unknown>;
}

export interface SendEmailSupabaseClient {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string; email?: string | null } | null };
      error: { message?: string } | null;
    }>;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        col: string,
        val: string
      ) => {
        maybeSingle: () => Promise<{
          data: { rol?: string | null } | null;
          error: { message?: string } | null;
        }>;
      };
    };
  };
}

export interface SendEmailDeps {
  getEnv: (name: string) => string | undefined;
  createSupabaseClient: (
    url: string,
    anonKey: string,
    authHeader: string
  ) => SendEmailSupabaseClient;
  fetchFn?: typeof fetch;
}

export function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  cors: Record<string, string> = corsHeaders
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      'Content-Type': 'application/json',
    },
  });
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function handleSendEmailRequest(
  req: Request,
  deps: SendEmailDeps
): Promise<Response> {
  const cors = buildCorsHeaders(req.headers.get('Origin'), deps.getEnv('ALLOWED_ORIGINS'));
  const json = (payload: Record<string, unknown>, status = 200) =>
    jsonResponse(payload, status, cors);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  if (req.method !== 'POST') {
    return json({ success: false, error: 'Método no permitido. Use POST.' }, 405);
  }

  try {
    const supabaseUrl = deps.getEnv('SUPABASE_URL');
    const supabaseAnonKey = deps.getEnv('SUPABASE_ANON_KEY');
    const resendApiKey = deps.getEnv('RESEND_API_KEY');
    const resendFromEmail = deps.getEnv('RESEND_FROM_EMAIL');

    if (!supabaseUrl || !supabaseAnonKey) {
      return json(
        { success: false, error: 'Configuración de autenticación incompleta en el servidor.' },
        500
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length === 0) {
      return json(
        { success: false, error: 'No autorizado: falta el token Bearer de sesión.' },
        401
      );
    }

    const supabaseClient = deps.createSupabaseClient(supabaseUrl, supabaseAnonKey, authHeader);

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return json(
        { success: false, error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' },
        401
      );
    }

    // D-01.1: solo los roles admin y agent pueden enviar correos
    const { data: perfilData, error: perfilError } = await supabaseClient
      .from('perfiles')
      .select('rol')
      .eq('id', user.id)
      .maybeSingle();

    if (perfilError) {
      return json(
        { success: false, error: 'No se pudieron verificar los permisos del usuario.' },
        500
      );
    }

    const userRole = typeof perfilData?.rol === 'string' ? perfilData.rol.trim().toLowerCase() : '';
    if (!ALLOWED_EMAIL_ROLES.includes(userRole as (typeof ALLOWED_EMAIL_ROLES)[number])) {
      return json(
        { success: false, error: 'No tenés permisos para enviar correos.' },
        403
      );
    }

    if (!resendApiKey || !resendFromEmail) {
      return json(
        {
          success: false,
          error: 'Servicio de correo no configurado en Supabase Edge Function Secrets.',
        },
        500
      );
    }

    let payload: SendEmailPayload;
    try {
      payload = (await req.json()) as SendEmailPayload;
    } catch {
      return json(
        { success: false, error: 'El cuerpo JSON de la petición es inválido.' },
        400
      );
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return json(
        { success: false, error: 'El cuerpo JSON de la petición es inválido.' },
        400
      );
    }

    // D-01.2: permite enviar a cualquier destinatario con formato válido
    const recipientEmail = (payload.to || payload.email || payload.recipient || '').trim();
    const subject = (payload.asunto || payload.subject || '').trim();
    const textContent = (payload.contenido || payload.text || '').trim();

    if (!recipientEmail || !isValidEmail(recipientEmail)) {
      return json(
        {
          success: false,
          error:
            'El destinatario (to/email/recipient) es obligatorio y debe tener un formato válido.',
        },
        400
      );
    }

    if (!subject) {
      return json(
        { success: false, error: 'El asunto del correo (asunto/subject) es obligatorio.' },
        400
      );
    }

    if (!textContent) {
      return json(
        { success: false, error: 'El contenido del correo (contenido/text) es obligatorio.' },
        400
      );
    }

    // D-01.5: ignorar cualquier HTML del cliente y construir HTML escapado exclusivamente en el servidor
    const safeSubjectHtml = escapeHtml(subject);
    const safeBodyHtml = escapeHtml(textContent).replace(/\r?\n/g, '<br/>');
    const rawProjectRef =
      payload.metadata && typeof payload.metadata === 'object'
        ? payload.metadata.nombre_proyecto ?? payload.metadata.proyecto
        : undefined;
    const projectRef = typeof rawProjectRef === 'string' ? rawProjectRef.trim() : '';
    const safeProjectRefHtml = projectRef ? escapeHtml(projectRef) : '';
    const recipientName =
      typeof payload.recipient_name === 'string' ? payload.recipient_name.trim() : '';
    const safeRecipientNameHtml = recipientName ? escapeHtml(recipientName) : '';
    const isAuto = Boolean(
      payload.metadata && typeof payload.metadata === 'object' && payload.metadata.autoSent === true
    );

    const finalHtml = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
          <div style="border-bottom: 2px solid #ff5500; padding-bottom: 12px; margin-bottom: 18px;">
            <h2 style="color: #ff5500; margin: 0; font-size: 18px;">SYNTX SOFTWARE</h2>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">${isAuto ? 'Notificación de avance de proyecto' : 'Comunicación comercial'}</p>
          </div>
          <h3 style="color: #0f172a; margin-top: 0; font-size: 16px;">${safeSubjectHtml}</h3>
          <p style="white-space: pre-line; font-size: 14px; color: #334155;">${safeBodyHtml}</p>
          ${safeProjectRefHtml ? `<p style="font-size: 12px; color: #64748b; margin-top: 16px;"><strong>Ref. Proyecto:</strong> ${safeProjectRefHtml}</p>` : ''}
          <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
          <p style="font-size: 11px; color: #94a3b8; margin: 0;">${isAuto && safeRecipientNameHtml ? `Mensaje emitido automáticamente desde SYNTX CRM para ${safeRecipientNameHtml}.` : 'Enviado desde SYNTX CRM'}</p>
        </div>`;

    const fetchImpl = deps.fetchFn ?? fetch;
    const resendResponse = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [recipientEmail],
        subject,
        text: textContent,
        html: finalHtml,
        tags: [
          ...(payload.contacto_id ? [{ name: 'contacto_id', value: String(payload.contacto_id) }] : []),
          ...(payload.negocio_id ? [{ name: 'negocio_id', value: String(payload.negocio_id) }] : []),
          ...(payload.proyecto_id ? [{ name: 'proyecto_id', value: String(payload.proyecto_id) }] : []),
        ],
      }),
    });

    const resendData = (await resendResponse.json().catch(() => ({}))) as { id?: unknown };

    if (!resendResponse.ok) {
      const isClientReject = resendResponse.status >= 400 && resendResponse.status < 500;
      return json(
        {
          success: false,
          error: isClientReject
            ? 'La solicitud de envío fue rechazada por el proveedor de correo.'
            : 'El proveedor de correo no pudo completar el envío.',
        },
        isClientReject ? 400 : 502
      );
    }

    const resendId = typeof resendData?.id === 'string' ? resendData.id : null;

    return json({
      success: true,
      id: resendId,
      metadata: {
        ...(payload.metadata && typeof payload.metadata === 'object' ? payload.metadata : {}),
        resend_id: resendId,
        envio_real: true,
        sent_by_user_id: user.id,
      },
    });
  } catch {
    return json(
      { success: false, error: 'Error interno inesperado al enviar correo.' },
      500
    );
  }
}
