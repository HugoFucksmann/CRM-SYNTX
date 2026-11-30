import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  handleReceiveEmailRequest,
  type NewMensajeRow,
  type ReceiveEmailStore,
} from './handler.ts';

// Cliente con service role: el webhook no tiene sesión de usuario. Las claves
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY las inyecta Supabase automáticamente.
const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { persistSession: false, autoRefreshToken: false } }
);

/** Escapa los comodines de LIKE para comparar el email de forma literal e insensible a mayúsculas. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, m => `\\${m}`);

const store: ReceiveEmailStore = {
  async findContactoIdByEmail(email) {
    const { data: contacto, error } = await supabase
      .from('contactos')
      .select('id')
      .ilike('email', escapeLike(email))
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (contacto?.id) return contacto.id as string;

    const { data: identidad, error: identError } = await supabase
      .from('contactos_identidades')
      .select('contacto_id')
      .eq('proveedor', 'email')
      .eq('identificador_externo', email)
      .limit(1)
      .maybeSingle();
    if (identError) throw identError;
    return (identidad?.contacto_id as string | undefined) ?? null;
  },

  async mensajeExists(resendEmailId) {
    const { data, error } = await supabase
      .from('mensajes')
      .select('id')
      .eq('metadata->>resend_email_id', resendEmailId)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return Boolean(data);
  },

  async insertMensaje(row: NewMensajeRow) {
    const { error } = await supabase.from('mensajes').insert(row);
    if (!error) return 'inserted';
    if ((error as { code?: string }).code === '23505') return 'duplicate';
    throw error;
  },
};

Deno.serve((req: Request): Promise<Response> =>
  handleReceiveEmailRequest(req, {
    getEnv: (name: string) => Deno.env.get(name),
    store,
  })
);
