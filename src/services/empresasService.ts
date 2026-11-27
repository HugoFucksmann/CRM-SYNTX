import { supabase } from '../lib/supabaseClient';
import { Empresa } from '../types/crm';
import { assertSupabaseReady, toSupabaseError } from './serviceHelpers';

export async function getEmpresasStorage(): Promise<Empresa[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from('empresas')
    .select('*')
    .order('nombre', { ascending: true });
  if (error) {
    throw toSupabaseError(error, 'Error al cargar empresas desde Supabase');
  }
  return (data || []) as Empresa[];
}
