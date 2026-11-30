// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  buildMensajeRow,
  extractDisplayName,
  extractEmailAddress,
  handleReceiveEmailRequest,
  htmlToPlainText,
  verifySvixSignature,
  type ReceiveEmailDeps,
  type ReceiveEmailStore,
} from '../../../supabase/functions/receive-email/handler.ts';

const SECRET_BYTES = Buffer.from('super-secret-key-for-tests-0123456789');
const SECRET = `whsec_${SECRET_BYTES.toString('base64')}`;
const NOW_MS = 1_800_000_000_000;
const NOW_S = String(Math.floor(NOW_MS / 1000));

function sign(payload: string, id = 'msg_1', ts = NOW_S, secret = SECRET_BYTES): string {
  const sig = createHmac('sha256', secret).update(`${id}.${ts}.${payload}`).digest('base64');
  return `v1,${sig}`;
}

const EVENT = JSON.stringify({
  type: 'email.received',
  created_at: '2026-11-30T10:00:00.000Z',
  data: { email_id: 'em_123', from: 'cliente@acme.com', to: ['crm@midominio.com'] },
});

const RESEND_EMAIL = {
  id: 'em_123',
  from: 'cliente@acme.com',
  to: ['crm@midominio.com'],
  subject: 'Consulta',
  text: 'Hola, quisiera una cotización',
  html: '<p>Hola</p>',
  message_id: '<abc@acme.com>',
  headers: { from: 'Ana Pérez <Cliente@Acme.com>' },
  attachments: [{ id: 'a1', filename: 'brief.pdf', content_type: 'application/pdf', size: 10 }],
};

function makeDeps(overrides?: {
  store?: Partial<ReceiveEmailStore>;
  fetchOk?: boolean;
  env?: Record<string, string | undefined>;
}) {
  const store: ReceiveEmailStore = {
    findContactoIdByEmail: vi.fn(async () => 'contact-1'),
    mensajeExists: vi.fn(async () => false),
    insertMensaje: vi.fn(async () => 'inserted' as const),
    ...overrides?.store,
  };
  const fetchFn = vi.fn(async () =>
    overrides?.fetchOk === false
      ? new Response('boom', { status: 500 })
      : new Response(JSON.stringify(RESEND_EMAIL), { status: 200 })
  );
  const env: Record<string, string | undefined> = {
    RESEND_WEBHOOK_SECRET: SECRET,
    RESEND_API_KEY: 're_test',
    ...overrides?.env,
  };
  const deps: ReceiveEmailDeps = {
    getEnv: n => env[n],
    store,
    fetchFn: fetchFn as unknown as typeof fetch,
    nowMs: () => NOW_MS,
  };
  return { deps, store, fetchFn };
}

function makeReq(body = EVENT, headers?: Record<string, string>, method = 'POST') {
  return new Request('https://x.supabase.co/functions/v1/receive-email', {
    method,
    body: method === 'POST' ? body : undefined,
    headers: {
      'svix-id': 'msg_1',
      'svix-timestamp': NOW_S,
      'svix-signature': sign(body),
      ...headers,
    },
  });
}

describe('verifySvixSignature', () => {
  const base = { payload: EVENT, id: 'msg_1', timestamp: NOW_S, secret: SECRET, nowMs: NOW_MS };

  it('accepts a valid signature, including among several v1 entries', async () => {
    expect(await verifySvixSignature({ ...base, signatureHeader: sign(EVENT) })).toBe(true);
    expect(
      await verifySvixSignature({ ...base, signatureHeader: `v1,AAAA ${sign(EVENT)}` })
    ).toBe(true);
  });

  it('rejects tampered payloads, wrong secrets and malformed headers', async () => {
    expect(
      await verifySvixSignature({ ...base, payload: EVENT + ' ', signatureHeader: sign(EVENT) })
    ).toBe(false);
    expect(
      await verifySvixSignature({
        ...base,
        signatureHeader: sign(EVENT, 'msg_1', NOW_S, Buffer.from('otra-clave')),
      })
    ).toBe(false);
    expect(await verifySvixSignature({ ...base, signatureHeader: 'garbage' })).toBe(false);
    expect(await verifySvixSignature({ ...base, signatureHeader: null })).toBe(false);
  });

  it('rejects timestamps outside the tolerance window (replay)', async () => {
    const oldTs = String(Number(NOW_S) - 3600);
    expect(
      await verifySvixSignature({
        ...base,
        timestamp: oldTs,
        signatureHeader: sign(EVENT, 'msg_1', oldTs),
      })
    ).toBe(false);
  });
});

describe('email helpers', () => {
  it('extracts and normalizes the sender address and display name', () => {
    expect(extractEmailAddress('Ana Pérez <Cliente@Acme.com>')).toBe('cliente@acme.com');
    expect(extractEmailAddress('x@y.co')).toBe('x@y.co');
    expect(extractEmailAddress('no-es-un-email')).toBeNull();
    expect(extractEmailAddress(null)).toBeNull();
    expect(extractDisplayName('"Ana Pérez" <a@b.co>')).toBe('Ana Pérez');
    expect(extractDisplayName('a@b.co')).toBeNull();
  });

  it('falls back to plain text from html and truncates long bodies', () => {
    expect(htmlToPlainText('<style>x{}</style><p>Hola&nbsp;&amp; chau</p><p>Fin</p>')).toBe(
      'Hola & chau\nFin'
    );
    const row = buildMensajeRow({ subject: '', text: null, html: '<p>x</p>' }, 'em', null, null);
    expect(row.asunto).toBe('(sin asunto)');
    expect(row.contenido).toBe('x');
    expect(row.metadata.sin_contacto).toBe(true);
    const long = buildMensajeRow({ text: 'a'.repeat(50000) }, 'em', 'c', 'a@b.co');
    expect(long.contenido).toHaveLength(20000);
  });
});

describe('handleReceiveEmailRequest', () => {
  it('stores an inbound email linked to the matching contact', async () => {
    const { deps, store, fetchFn } = makeDeps();
    const res = await handleReceiveEmailRequest(makeReq(), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, matched_contact: true });
    expect(store.findContactoIdByEmail).toHaveBeenCalledWith('cliente@acme.com');
    expect(String((fetchFn.mock.calls[0] as unknown[])[0])).toBe(
      'https://api.resend.com/emails/receiving/em_123'
    );
    const row = (store.insertMensaje as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(row).toMatchObject({
      contacto_id: 'contact-1',
      canal: 'email',
      direccion: 'inbound',
      asunto: 'Consulta',
      contenido: 'Hola, quisiera una cotización',
      leido: false,
    });
    expect(row.metadata).toMatchObject({
      resend_email_id: 'em_123',
      remitente: 'cliente@acme.com',
      remitente_nombre: 'Ana Pérez',
      sin_contacto: false,
    });
  });

  it('keeps emails from unknown senders without a contact instead of dropping them', async () => {
    const { deps, store } = makeDeps({ store: { findContactoIdByEmail: vi.fn(async () => null) } });
    const res = await handleReceiveEmailRequest(makeReq(), deps);
    expect(await res.json()).toMatchObject({ success: true, matched_contact: false });
    expect((store.insertMensaje as ReturnType<typeof vi.fn>).mock.calls[0][0].contacto_id).toBeNull();
  });

  it('rejects invalid or missing signatures without touching Resend or the DB', async () => {
    const { deps, store, fetchFn } = makeDeps();
    const bad = await handleReceiveEmailRequest(makeReq(EVENT, { 'svix-signature': 'v1,AAAA' }), deps);
    expect(bad.status).toBe(401);
    const missing = await handleReceiveEmailRequest(
      new Request('https://x', { method: 'POST', body: EVENT }),
      deps
    );
    expect(missing.status).toBe(401);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(store.insertMensaje).not.toHaveBeenCalled();
  });

  it('is idempotent: already stored emails and unique-index hits succeed without duplicating', async () => {
    const exists = makeDeps({ store: { mensajeExists: vi.fn(async () => true) } });
    const r1 = await handleReceiveEmailRequest(makeReq(), exists.deps);
    expect(await r1.json()).toMatchObject({ success: true, duplicate: true });
    expect(exists.fetchFn).not.toHaveBeenCalled();

    const race = makeDeps({ store: { insertMensaje: vi.fn(async () => 'duplicate' as const) } });
    const r2 = await handleReceiveEmailRequest(makeReq(), race.deps);
    expect(await r2.json()).toMatchObject({ success: true, duplicate: true });
  });

  it('ignores other event types but acknowledges them', async () => {
    const body = JSON.stringify({ type: 'email.delivered', data: { email_id: 'x' } });
    const { deps, store } = makeDeps();
    const res = await handleReceiveEmailRequest(makeReq(body), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignored: true });
    expect(store.insertMensaje).not.toHaveBeenCalled();
  });

  it('returns 502 when Resend cannot return the email, so the webhook is retried', async () => {
    const { deps, store } = makeDeps({ fetchOk: false });
    const res = await handleReceiveEmailRequest(makeReq(), deps);
    expect(res.status).toBe(502);
    expect(store.insertMensaje).not.toHaveBeenCalled();
  });

  it('fails closed when secrets are missing and rejects non-POST methods', async () => {
    const noSecret = makeDeps({ env: { RESEND_WEBHOOK_SECRET: undefined } });
    expect((await handleReceiveEmailRequest(makeReq(), noSecret.deps)).status).toBe(500);
    const { deps } = makeDeps();
    expect((await handleReceiveEmailRequest(makeReq(EVENT, {}, 'GET'), deps)).status).toBe(405);
  });
});
