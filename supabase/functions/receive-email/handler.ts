/**
 * Edge Function `receive-email`: recibe el webhook `email.received` de Resend,
 * valida su firma (Svix), descarga el contenido del correo y lo registra como
 * mensaje entrante (`mensajes`, canal email / dirección inbound).
 *
 * El webhook solo trae metadatos; el cuerpo se obtiene con
 * GET https://api.resend.com/emails/receiving/{id}.
 */

export const SIGNATURE_TOLERANCE_SECONDS = 300;
export const MAX_CONTENT_LENGTH = 20000;

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export interface ReceivedEmail {
  id?: string;
  from?: string;
  to?: string[];
  subject?: string | null;
  html?: string | null;
  text?: string | null;
  message_id?: string | null;
  headers?: Record<string, string> | null;
  attachments?: Array<{ id?: string; filename?: string; content_type?: string; size?: number }>;
}

export interface NewMensajeRow {
  contacto_id: string | null;
  canal: 'email';
  direccion: 'inbound';
  asunto: string;
  contenido: string;
  leido: false;
  metadata: Record<string, unknown>;
}

export interface ReceiveEmailStore {
  /** Devuelve el id del contacto cuyo email (o identidad 'email') coincide, o null. */
  findContactoIdByEmail: (email: string) => Promise<string | null>;
  mensajeExists: (resendEmailId: string) => Promise<boolean>;
  /** Inserta el mensaje. Devuelve 'duplicate' si el índice único ya lo tenía. */
  insertMensaje: (row: NewMensajeRow) => Promise<'inserted' | 'duplicate'>;
}

export interface ReceiveEmailDeps {
  getEnv: (name: string) => string | undefined;
  store: ReceiveEmailStore;
  fetchFn?: typeof fetch;
  nowMs?: () => number;
}

export function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Verifica la firma Svix: HMAC-SHA256 de `${id}.${timestamp}.${payload}` con la
 * clave `whsec_<base64>`. Comparación en tiempo constante (crypto.subtle.verify)
 * y ventana de tolerancia anti-replay.
 */
export async function verifySvixSignature(params: {
  payload: string;
  id: string | null;
  timestamp: string | null;
  signatureHeader: string | null;
  secret: string;
  nowMs?: number;
}): Promise<boolean> {
  const { payload, id, timestamp, signatureHeader, secret } = params;
  if (!id || !timestamp || !signatureHeader || !secret) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  const nowSeconds = Math.floor((params.nowMs ?? Date.now()) / 1000);
  if (Math.abs(nowSeconds - ts) > SIGNATURE_TOLERANCE_SECONDS) return false;

  let keyBytes: Uint8Array;
  try {
    keyBytes = base64ToBytes(secret.startsWith('whsec_') ? secret.slice(6) : secret);
  } catch {
    return false;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const data = new TextEncoder().encode(`${id}.${timestamp}.${payload}`);

  for (const part of signatureHeader.split(' ')) {
    const [version, sig] = part.split(',');
    if (version !== 'v1' || !sig) continue;
    try {
      if (await crypto.subtle.verify('HMAC', key, base64ToBytes(sig), data)) return true;
    } catch {
      // firma mal formada: probar la siguiente
    }
  }
  return false;
}

/** Extrae la dirección de un valor tipo `Nombre <correo@dominio.com>` o `correo@dominio.com`. */
export function extractEmailAddress(value: string | null | undefined): string | null {
  if (!value) return null;
  const angle = value.match(/<([^<>\s]+@[^<>\s]+)>/);
  const candidate = (angle ? angle[1] : value).trim().toLowerCase();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(candidate) ? candidate : null;
}

export function extractDisplayName(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = value.match(/^\s*"?([^"<]+?)"?\s*<[^>]+>\s*$/);
  return m ? m[1].trim() || null : null;
}

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, m => HTML_ENTITIES[m] ?? m)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildMensajeRow(
  email: ReceivedEmail,
  resendEmailId: string,
  contactoId: string | null,
  senderEmail: string | null
): NewMensajeRow {
  const asunto = (email.subject ?? '').trim() || '(sin asunto)';
  const rawBody = (email.text ?? '').trim() || (email.html ? htmlToPlainText(email.html) : '');
  const contenido = (rawBody || '(sin contenido)').slice(0, MAX_CONTENT_LENGTH);
  const fromHeader = email.headers?.from ?? email.from ?? null;

  return {
    contacto_id: contactoId,
    canal: 'email',
    direccion: 'inbound',
    asunto,
    contenido,
    leido: false,
    metadata: {
      asunto,
      resend_email_id: resendEmailId,
      message_id: email.message_id ?? null,
      remitente: senderEmail,
      remitente_nombre: extractDisplayName(fromHeader),
      destinatarios: Array.isArray(email.to) ? email.to : [],
      adjuntos: (email.attachments ?? []).map(a => ({
        filename: a.filename ?? null,
        content_type: a.content_type ?? null,
        size: a.size ?? null,
      })),
      sin_contacto: contactoId === null,
      origen: 'resend_inbound',
    },
  };
}

export async function handleReceiveEmailRequest(
  req: Request,
  deps: ReceiveEmailDeps
): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Método no permitido. Use POST.' }, 405);
  }

  try {
    const webhookSecret = deps.getEnv('RESEND_WEBHOOK_SECRET');
    const resendApiKey = deps.getEnv('RESEND_API_KEY');
    if (!webhookSecret || !resendApiKey) {
      return jsonResponse(
        { success: false, error: 'Recepción de correo no configurada en los secretos de Supabase.' },
        500
      );
    }

    // La firma se calcula sobre el cuerpo crudo: no re-serializar el JSON.
    const rawBody = await req.text();
    const valid = await verifySvixSignature({
      payload: rawBody,
      id: req.headers.get('svix-id'),
      timestamp: req.headers.get('svix-timestamp'),
      signatureHeader: req.headers.get('svix-signature'),
      secret: webhookSecret,
      nowMs: deps.nowMs?.(),
    });
    if (!valid) {
      return jsonResponse({ success: false, error: 'Firma de webhook inválida.' }, 401);
    }

    let event: { type?: string; data?: { email_id?: string; from?: string } };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ success: false, error: 'Cuerpo JSON inválido.' }, 400);
    }

    if (event.type !== 'email.received') {
      return jsonResponse({ success: true, ignored: true });
    }

    const emailId = event.data?.email_id;
    if (!emailId || typeof emailId !== 'string') {
      return jsonResponse({ success: false, error: 'Falta email_id en el evento.' }, 400);
    }

    if (await deps.store.mensajeExists(emailId)) {
      return jsonResponse({ success: true, duplicate: true });
    }

    const fetchImpl = deps.fetchFn ?? fetch;
    const resendResponse = await fetchImpl(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
      { headers: { Authorization: `Bearer ${resendApiKey}` } }
    );
    if (!resendResponse.ok) {
      // 5xx hace que Resend reintente el webhook más tarde.
      return jsonResponse(
        { success: false, error: 'No se pudo obtener el correo recibido desde Resend.' },
        502
      );
    }
    const email = (await resendResponse.json().catch(() => null)) as ReceivedEmail | null;
    if (!email || typeof email !== 'object') {
      return jsonResponse({ success: false, error: 'Respuesta de Resend inválida.' }, 502);
    }

    const sender = extractEmailAddress(email.headers?.from ?? email.from ?? event.data?.from);
    const contactoId = sender ? await deps.store.findContactoIdByEmail(sender) : null;
    const result = await deps.store.insertMensaje(
      buildMensajeRow(email, emailId, contactoId, sender)
    );

    return jsonResponse({
      success: true,
      duplicate: result === 'duplicate',
      matched_contact: contactoId !== null,
    });
  } catch {
    return jsonResponse({ success: false, error: 'Error interno al procesar el correo.' }, 500);
  }
}
