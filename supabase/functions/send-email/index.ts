import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  corsHeaders,
  escapeHtml,
  handleSendEmailRequest,
  isValidEmail,
  type SendEmailSupabaseClient,
} from './handler.ts';

export { corsHeaders, escapeHtml, handleSendEmailRequest, isValidEmail };

Deno.serve(async (req: Request): Promise<Response> =>
  handleSendEmailRequest(req, {
    getEnv: (name: string) => Deno.env.get(name),
    createSupabaseClient: (url: string, anonKey: string, authHeader: string) =>
      createClient(url, anonKey, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false },
      }) as unknown as SendEmailSupabaseClient,
  })
);
