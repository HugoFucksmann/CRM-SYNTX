import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { Empresa } from '../types/crm';
import { normalizeString, generateUUID } from '../lib/utils';
import { useToast } from '../context/ToastContext';

const EMPRESAS_SELECT_COLS =
  'id, nombre, dominio, industria, sector, tamano, cif_nif, sitio_web, email_general, direccion, ciudad, pais, telefono, notas, created_by, updated_by, created_at, updated_at';
const EMPTY_EMPRESAS: Empresa[] = [];

export async function fetchEmpresas(): Promise<Empresa[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data, error } = await supabase
    .from('empresas')
    .select(EMPRESAS_SELECT_COLS)
    .order('nombre', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Error al cargar empresas desde Supabase');
  }

  return (data || []) as Empresa[];
}

export function useEmpresas(searchTerm: string = '', options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const query = useQuery({
    queryKey: ['empresas'],
    queryFn: fetchEmpresas,
    staleTime: 1000 * 60, // 1 min
    enabled: options?.enabled ?? true,
  });

  const empresas = query.data || EMPTY_EMPRESAS;

  const filteredEmpresas = useMemo(() => {
    if (!searchTerm) return empresas;
    const term = normalizeString(searchTerm);
    return empresas.filter(e => (
      normalizeString(e.nombre).includes(term) ||
      (e.dominio && normalizeString(e.dominio).includes(term)) ||
      (e.industria && normalizeString(e.industria).includes(term)) ||
      (e.sector && normalizeString(e.sector).includes(term)) ||
      (e.cif_nif && normalizeString(e.cif_nif).includes(term)) ||
      (e.ciudad && normalizeString(e.ciudad).includes(term)) ||
      (e.pais && normalizeString(e.pais).includes(term)) ||
      (e.email_general && normalizeString(e.email_general).includes(term)) ||
      (e.telefono && normalizeString(e.telefono).includes(term))
    ));
  }, [empresas, searchTerm]);

  const createMutation = useMutation({
    mutationFn: async (nueva: Partial<Empresa> & { nombre: string }) => {
      const rawDomain = nueva.dominio?.trim() || null;
      const cleanDomain = rawDomain ? rawDomain.replace(/^https?:\/\//, '').split('/')[0] : null;
      const payload = {
        id: nueva.id || generateUUID(),
        nombre: nueva.nombre.trim(),
        dominio: cleanDomain,
        industria: nueva.industria?.trim() || null,
        sector: nueva.sector?.trim() || null,
        tamano: nueva.tamano?.trim() || null,
        cif_nif: nueva.cif_nif?.trim() || null,
        sitio_web: nueva.sitio_web?.trim() || null,
        email_general: nueva.email_general?.trim() || null,
        direccion: nueva.direccion?.trim() || null,
        ciudad: nueva.ciudad?.trim() || null,
        pais: nueva.pais?.trim() || null,
        telefono: nueva.telefono?.trim() || null,
        notas: nueva.notas?.trim() || null,
      };

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data, error: sbError } = await supabase
        .from('empresas')
        .insert(payload)
        .select(EMPRESAS_SELECT_COLS)
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al crear empresa en Supabase');
      }
      return data as Empresa;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['empresas'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Empresa "${data.nombre}" creada`);
    },
    onError: (err: Error) => {
      error(`Error al crear empresa: ${err.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (empresa: Partial<Empresa> & { id: string }) => {
      const { id, ...rest } = empresa;
      const dbPayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (rest.nombre !== undefined) dbPayload.nombre = rest.nombre.trim();
      if (rest.dominio !== undefined) {
        const rawDomain = rest.dominio?.trim() || null;
        dbPayload.dominio = rawDomain ? rawDomain.replace(/^https?:\/\//, '').split('/')[0] : null;
      }
      if (rest.industria !== undefined) dbPayload.industria = rest.industria?.trim() || null;
      if (rest.sector !== undefined) dbPayload.sector = rest.sector?.trim() || null;
      if (rest.tamano !== undefined) dbPayload.tamano = rest.tamano?.trim() || null;
      if (rest.cif_nif !== undefined) dbPayload.cif_nif = rest.cif_nif?.trim() || null;
      if (rest.sitio_web !== undefined) dbPayload.sitio_web = rest.sitio_web?.trim() || null;
      if (rest.email_general !== undefined) dbPayload.email_general = rest.email_general?.trim() || null;
      if (rest.direccion !== undefined) dbPayload.direccion = rest.direccion?.trim() || null;
      if (rest.ciudad !== undefined) dbPayload.ciudad = rest.ciudad?.trim() || null;
      if (rest.pais !== undefined) dbPayload.pais = rest.pais?.trim() || null;
      if (rest.telefono !== undefined) dbPayload.telefono = rest.telefono?.trim() || null;
      if (rest.notas !== undefined) dbPayload.notas = rest.notas?.trim() || null;

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data, error: sbError } = await supabase
        .from('empresas')
        .update(dbPayload)
        .eq('id', id)
        .select(EMPRESAS_SELECT_COLS)
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al actualizar empresa en Supabase');
      }
      return data as Empresa;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['empresas'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Empresa actualizada`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar empresa: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { error: sbError } = await supabase.from('empresas').delete().eq('id', id);
      if (sbError) {
        throw new Error(sbError.message || 'Error al eliminar empresa en Supabase');
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['empresas'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success('Empresa eliminada');
    },
    onError: (err: Error) => {
      error(`Error al eliminar empresa: ${err.message}`);
    },
  });

  return useMemo(
    () => ({
      empresas: filteredEmpresas,
      allEmpresas: empresas,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: query.refetch,
      createEmpresa: createMutation.mutateAsync,
      isCreating: createMutation.isPending,
      updateEmpresa: updateMutation.mutateAsync,
      isUpdating: updateMutation.isPending,
      deleteEmpresa: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
    }),
    [
      filteredEmpresas,
      empresas,
      query.isLoading,
      query.isError,
      query.error,
      query.refetch,
      createMutation.mutateAsync,
      createMutation.isPending,
      updateMutation.mutateAsync,
      updateMutation.isPending,
      deleteMutation.mutateAsync,
      deleteMutation.isPending,
    ]
  );
}
