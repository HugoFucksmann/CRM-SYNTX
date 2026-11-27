import { useQuery } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { Perfil } from '../types/crm';

export async function fetchPerfiles(): Promise<Perfil[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data, error } = await supabase
    .from('perfiles')
    .select('*')
    .order('nombre_completo', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Error al cargar perfiles desde Supabase');
  }

  return data || [];
}

export function usePerfiles() {
  const query = useQuery({
    queryKey: ['perfiles'],
    queryFn: fetchPerfiles,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  return {
    perfiles: query.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
