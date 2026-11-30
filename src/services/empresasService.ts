import { supabase } from '../lib/supabaseClient';
import { Empresa } from '../types/crm';
import { assertSupabaseReady, fetchAllRows, toSupabaseError } from './serviceHelpers';

export async function getEmpresasStorage(): Promise<Empresa[]> {
  assertSupabaseReady();
  const { data, error } = await fetchAllRows<Empresa>((from, to) =>
    supabase
      .from('empresas')
      .select('*')
      .order('nombre', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  );
  if (error) {
    throw toSupabaseError(error, 'Error al cargar empresas desde Supabase');
  }
  return data || [];
}
