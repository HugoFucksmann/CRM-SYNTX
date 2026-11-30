import { describe, it, expect, vi } from 'vitest';
import {
  buildCorsHeaders,
  escapeHtml,
  handleSendEmailRequest,
  isValidEmail,
  type SendEmailDeps,
} from '../../../supabase/functions/send-email/handler.ts';

function createMockDeps(overrides?: {
  user?: { id: string; email?: string | null } | null;
  userError?: { message?: string } | null;
  rol?: string | null;
  noPerfilRow?: boolean;
  perfilError?: { message?: string } | null;
  fetchFn?: typeof fetch;
  env?: Record<string, string | undefined>;
}): SendEmailDeps {
  const envMap: Record<string, string | undefined> = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    RESEND_API_KEY: 're_test_123',
    RESEND_FROM_EMAIL: 'crm@syntx.io',
    ...(overrides?.env ?? {}),
  };

  return {
    getEnv: (name: string) => envMap[name],
    createSupabaseClient: () => ({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: overrides?.user === undefined ? { id: 'user-1', email: 'agent@syntx.io' } : overrides.user,
          },
          error: overrides?.userError ?? null,
        }),
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: overrides?.noPerfilRow ? null : { rol: overrides?.rol ?? 'agent' },
              error: overrides?.perfilError ?? null,
            }),
          }),
        }),
      }),
    }),
    fetchFn:
      overrides?.fetchFn ??
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: 'resend_123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      ),
  };
}

describe('send-email handler (D-01.1, D-01.2, V2-M6, CAL-01.a)', () => {
  it('escapes HTML payloads and validates email syntax', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)> & "a" \'b\'')).toBe(
      '&lt;img src=x onerror=alert(1)&gt; &amp; &quot;a&quot; &#39;b&#39;'
    );
    expect(isValidEmail('cliente@empresa.com')).toBe(true);
    expect(isValidEmail('sin-arroba')).toBe(false);
  });

  it('returns 200 on OPTIONS, 405 on GET, and 401 when Authorization Bearer token is missing or invalid', async () => {
    const deps = createMockDeps();

    const optRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', { method: 'OPTIONS' }),
      deps
    );
    expect(optRes.status).toBe(200);

    const getRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', { method: 'GET' }),
      deps
    );
    expect(getRes.status).toBe(405);

    const noAuthRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', { method: 'POST', body: '{}' }),
      deps
    );
    expect(noAuthRes.status).toBe(401);

    const badSessionRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer expired' },
        body: '{}',
      }),
      createMockDeps({ user: null, userError: { message: 'JWT expired' } })
    );
    expect(badSessionRes.status).toBe(401);
  });

  it('blocks viewer role and users without a perfil row with 403 (D-01.1)', async () => {
    const reqBody = JSON.stringify({
      to: 'cliente@externo.com',
      asunto: 'Seguimiento',
      contenido: 'Hola',
    });

    const viewerRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: reqBody,
      }),
      createMockDeps({ rol: 'viewer' })
    );
    expect(viewerRes.status).toBe(403);

    const noProfileRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: reqBody,
      }),
      createMockDeps({ noPerfilRow: true })
    );
    expect(noProfileRes.status).toBe(403);
  });

  it('allows admin and agent to send to any valid recipient, builds escaped server HTML, and ignores client html (D-01.1, D-01.2, D-01.5)', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 're_ok_99' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const adminRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'nuevo-prospecto@empresa.io',
          asunto: 'Propuesta <svg onload=alert(1)>',
          contenido: 'Hola <script>alert(1)</script>\nLínea 2',
          recipient_name: 'Ana <b>Cliente</b>',
          html: '<script>evilClientHtml()</script><h1>Spoof</h1>',
          metadata: { nombre_proyecto: '<img src=x onerror=alert(1)>' },
        }),
      }),
      createMockDeps({ rol: 'admin', fetchFn: fetchSpy })
    );

    expect(adminRes.status).toBe(200);
    const adminBody = await adminRes.json();
    expect(adminBody).toMatchObject({
      success: true,
      id: 're_ok_99',
      metadata: { envio_real: true, sent_by_user_id: 'user-1' },
    });

    const sentPayload = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(sentPayload.to).toEqual(['nuevo-prospecto@empresa.io']);
    expect(sentPayload.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br/>Línea 2');
    expect(sentPayload.html).toContain('&lt;svg onload=alert(1)&gt;');
    expect(sentPayload.html).toContain('<strong>Ref. Proyecto:</strong> &lt;img src=x onerror=alert(1)&gt;');
    expect(sentPayload.html).not.toContain('<script>');
    expect(sentPayload.html).not.toContain('evilClientHtml');
    expect(sentPayload.html).not.toContain('Spoof');

    const htmlOnlyRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'cliente@empresa.com',
          asunto: 'Solo HTML',
          html: '<p>Sin texto plano</p>',
        }),
      }),
      createMockDeps({ rol: 'agent' })
    );
    expect(htmlOnlyRes.status).toBe(400);

    const agentRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'empresa@cliente.com',
          subject: 'Confirmación',
          text: 'Todo listo.',
        }),
      }),
      createMockDeps({ rol: 'agent' })
    );
    expect(agentRes.status).toBe(200);
  });

  it('returns 400 on invalid payload and sanitizes Resend / unexpected internal errors (V2-M6)', async () => {
    const invalidRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: 'bad-email', asunto: 'Hola', contenido: 'Test' }),
      }),
      createMockDeps({ rol: 'admin' })
    );
    expect(invalidRes.status).toBe(400);

    const failFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Internal Resend token leak sk_live_xyz' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const failRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'cliente@empresa.com',
          asunto: 'Asunto',
          contenido: 'Cuerpo',
        }),
      }),
      createMockDeps({ rol: 'agent', fetchFn: failFetch })
    );
    expect(failRes.status).toBe(502);
    const failJson = await failRes.json();
    expect(JSON.stringify(failJson)).not.toContain('sk_live_xyz');

    const crashRes = await handleSendEmailRequest(
      new Request('https://edge.local/send-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'cliente@empresa.com',
          asunto: 'Asunto',
          contenido: 'Cuerpo',
        }),
      }),
      createMockDeps({
        rol: 'admin',
        fetchFn: vi.fn().mockRejectedValue(new Error('DB connection string postgres://secret')),
      })
    );
    expect(crashRes.status).toBe(500);
    const crashJson = await crashRes.json();
    expect(JSON.stringify(crashJson)).not.toContain('postgres://secret');
  });
});

describe('buildCorsHeaders', () => {
  it('stays open (*) when ALLOWED_ORIGINS is not configured', () => {
    expect(buildCorsHeaders('https://a.com')['Access-Control-Allow-Origin']).toBe('*');
    expect(buildCorsHeaders(null, '')['Access-Control-Allow-Origin']).toBe('*');
  });

  it('reflects only allowed origins when configured', () => {
    const allowed = 'https://crm.example.com, https://admin.example.com';
    const ok = buildCorsHeaders('https://admin.example.com', allowed);
    expect(ok['Access-Control-Allow-Origin']).toBe('https://admin.example.com');
    expect(ok.Vary).toBe('Origin');
    const denied = buildCorsHeaders('https://evil.com', allowed);
    expect(denied['Access-Control-Allow-Origin']).toBeUndefined();
  });
});
