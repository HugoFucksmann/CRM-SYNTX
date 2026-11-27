/**
 * Tests Deno para la Edge Function `send-email` (CAL-01.a / D-01).
 *
 * Cómo ejecutar con Deno instalado:
 *   deno test --allow-env --allow-net supabase/functions/send-email/index.test.ts
 */

import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  escapeHtml,
  handleSendEmailRequest,
  isValidEmail,
  type SendEmailDeps,
} from './handler.ts';

function buildDeps(overrides?: {
  user?: { id: string; email?: string | null } | null;
  userError?: { message?: string } | null;
  rol?: string | null;
  perfilError?: { message?: string } | null;
  fetchStatus?: number;
  fetchBody?: Record<string, unknown>;
  env?: Record<string, string | undefined>;
}): SendEmailDeps {
  const envMap: Record<string, string | undefined> = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    RESEND_API_KEY: 're_test_123',
    RESEND_FROM_EMAIL: 'noreply@example.com',
    ...(overrides?.env ?? {}),
  };

  return {
    getEnv: (name: string) => envMap[name],
    createSupabaseClient: () => ({
      auth: {
        getUser: async () => ({
          data: { user: overrides?.user === undefined ? { id: 'u1', email: 'u1@example.com' } : overrides.user },
          error: overrides?.userError ?? null,
        }),
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: overrides?.rol === undefined ? { rol: 'agent' } : overrides.rol === null ? null : { rol: overrides.rol },
              error: overrides?.perfilError ?? null,
            }),
          }),
        }),
      }),
    }),
    fetchFn: async () =>
      new Response(JSON.stringify(overrides?.fetchBody ?? { id: 're_msg_1' }), {
        status: overrides?.fetchStatus ?? 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  };
}

Deno.test('escapeHtml neutraliza etiquetas e inyecciones XSS y valida emails', () => {
  const payload = '<img src=x onerror=alert(1)> & "comilla" \'simple\'';
  assertEquals(
    escapeHtml(payload),
    '&lt;img src=x onerror=alert(1)&gt; &amp; &quot;comilla&quot; &#39;simple&#39;'
  );
  assertEquals(isValidEmail('cliente@empresa.com'), true);
  assertEquals(isValidEmail('no-es-email'), false);
});

Deno.test('rechaza métodos distintos de POST/OPTIONS (405) y peticiones sin Bearer (401)', async () => {
  const deps = buildDeps();
  const getRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', { method: 'GET' }),
    deps
  );
  assertEquals(getRes.status, 405);

  const unauthRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', { method: 'POST', body: '{}' }),
    deps
  );
  assertEquals(unauthRes.status, 401);
});

Deno.test('solo roles admin y agent pueden enviar correos (D-01.1)', async () => {
  const viewerRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: 'dest@example.com', asunto: 'Hola', contenido: 'Mensaje' }),
    }),
    buildDeps({ rol: 'viewer' })
  );
  assertEquals(viewerRes.status, 403);

  const noProfileRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: 'dest@example.com', asunto: 'Hola', contenido: 'Mensaje' }),
    }),
    buildDeps({ rol: null })
  );
  assertEquals(noProfileRes.status, 403);
});

Deno.test('valida payload (400), envía con rol admin/agent (200) y sanitiza errores externos', async () => {
  const badRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: 'invalido', asunto: '', contenido: '' }),
    }),
    buildDeps({ rol: 'admin' })
  );
  assertEquals(badRes.status, 400);

  const htmlOnlyRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: 'externo@otraempresa.com', asunto: 'Sin texto', html: '<p>XSS</p>' }),
    }),
    buildDeps({ rol: 'admin' })
  );
  assertEquals(htmlOnlyRes.status, 400);

  const okRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'externo@otraempresa.com',
        asunto: 'Propuesta',
        contenido: 'Hola <script>alert(1)</script>',
        html: '<script>spoof()</script>',
      }),
    }),
    buildDeps({ rol: 'admin' })
  );
  assertEquals(okRes.status, 200);
  const okJson = await okRes.json();
  assertEquals(okJson.success, true);

  const providerFailRes = await handleSendEmailRequest(
    new Request('https://edge.local/send-email', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'externo@otraempresa.com',
        asunto: 'Propuesta',
        contenido: 'Texto',
      }),
    }),
    buildDeps({ rol: 'agent', fetchStatus: 500, fetchBody: { message: 'secret internal stack' } })
  );
  assertEquals(providerFailRes.status, 502);
  const failText = await providerFailRes.text();
  assertEquals(failText.includes('secret internal stack'), false);
  assertStringIncludes(failText, 'proveedor de correo');
});
