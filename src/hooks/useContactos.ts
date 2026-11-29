import { useMemo, useCallback } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { Contacto } from '../types/crm';
import { normalizeString, sanitizeUUID, isMissingJoinRelationError } from '../lib/utils';
import { getContactosPaginated } from '../services/contactosService';
import { DEFAULT_PAGE_SIZE } from '../services/serviceHelpers';
import { flattenPaginatedPages, getPaginatedTotalCount } from '../lib/paginationCache';
import { useToast } from '../context/ToastContext';

const EMPTY_CONTACTOS: Contacto[] = [];

export async function fetchContactos(): Promise<Contacto[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  // Try joined query with empresas
  const joinedRes = await supabase
    .from('contactos')
    .select('*, empresa_rel:empresas(*)')
    .order('created_at', { ascending: false });

  let data = joinedRes.data;
  if (joinedRes.error) {
    if (!isMissingJoinRelationError(joinedRes.error)) {
      throw new Error(joinedRes.error.message || 'Error al cargar contactos desde Supabase');
    }
    // Try simple query without join only on missing relation/column error
    const simpleRes = await supabase
      .from('contactos')
      .select('*')
      .order('created_at', { ascending: false });

    if (simpleRes.error) {
      throw new Error(simpleRes.error.message || 'Error al cargar contactos desde Supabase');
    }
    data = simpleRes.data;
  }

  const merged: Contacto[] = ((data || []) as Array<Record<string, unknown> & { empresa_rel?: { nombre?: string | null } }>).map(c => ({
    ...c,
    empresa: (c.empresa as string | null) || c.empresa_rel?.nombre || '',
    recibir_emails_etapas: (c.recibir_emails_etapas as boolean | undefined) ?? true,
  })) as Contacto[];
  return merged;
}

export function useContactos(
  searchTerm: string = '',
  options?: { enabled?: boolean; paginated?: boolean; pageSize?: number }
) {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const isEnabled = options?.enabled ?? true;
  const isPaginated = Boolean(options?.paginated);
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;

  const query = useQuery({
    queryKey: ['contactos'],
    queryFn: fetchContactos,
    staleTime: 1000 * 30, // 30s
    enabled: isEnabled && !isPaginated,
  });

  const infiniteQuery = useInfiniteQuery({
    queryKey: ['contactos', 'paginated', { searchTerm: searchTerm.trim(), pageSize }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getContactosPaginated({ searchTerm }, { page: Number(pageParam) || 1, pageSize }),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length + 1 : undefined),
    staleTime: 1000 * 30,
    enabled: isEnabled && isPaginated,
  });

  const pagedContactos = useMemo(
    () => flattenPaginatedPages(infiniteQuery.data?.pages),
    [infiniteQuery.data?.pages]
  );
  const unpagedContactos = query.data || EMPTY_CONTACTOS;
  const contactos = isPaginated ? pagedContactos : unpagedContactos;

  const filteredContactos = useMemo(() => {
    if (isPaginated) return pagedContactos;
    if (!searchTerm) return unpagedContactos;
    const term = normalizeString(searchTerm);
    return unpagedContactos.filter(c => (
      normalizeString(c.nombre).includes(term) ||
      normalizeString(c.email).includes(term) ||
      (c.empresa && normalizeString(c.empresa).includes(term)) ||
      (c.empresa_rel?.nombre && normalizeString(c.empresa_rel.nombre).includes(term)) ||
      (c.cargo && normalizeString(c.cargo).includes(term)) ||
      (c.telefono && normalizeString(c.telefono).includes(term)) ||
      (c.fuente && normalizeString(c.fuente).includes(term))
    ));
  }, [isPaginated, pagedContactos, unpagedContactos, searchTerm]);

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, pagedContactos.length)
    : filteredContactos.length;

  const fetchNextPage = infiniteQuery.fetchNextPage;
  const loadMore = useCallback(
    () => (isPaginated ? fetchNextPage() : Promise.resolve(undefined)),
    [isPaginated, fetchNextPage]
  );

  const createMutation = useMutation({
    mutationFn: async (nuevoContacto: Partial<Contacto> & { nombre: string; email: string }) => {
      // Normalization
      const emailNormalized = nuevoContacto.email.toLowerCase().trim();

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      // Scoped duplicate check (avoids downloading full contactos table)
      const { data: dupRows, error: dupCheckError } = await supabase
        .from('contactos')
        .select('id, nombre, email')
        .eq('email', emailNormalized)
        .limit(1);

      if (dupCheckError) {
        throw new Error(dupCheckError.message || 'Error al verificar email duplicado');
      }

      const duplicateEmail = ((dupRows || []) as Array<{ id: string; nombre?: string; email?: string }>).find(
        c => (c.email || '').toLowerCase().trim() === emailNormalized
      );
      if (duplicateEmail) {
        throw new Error(`Ya existe un contacto con el email "${emailNormalized}" (${duplicateEmail.nombre || 'existente'}). Evita crear duplicados.`);
      }

      const payload: Record<string, unknown> = {
        nombre: nuevoContacto.nombre.trim(),
        email: emailNormalized,
        telefono: nuevoContacto.telefono?.trim() || null,
        cargo: nuevoContacto.cargo?.trim() || null,
        empresa_id: nuevoContacto.empresa_id || null,
        empresa: nuevoContacto.empresa?.trim() || null,
        fuente: nuevoContacto.fuente?.trim() || 'Manual CRM',
        responsable: nuevoContacto.responsable?.trim() || null,
        responsable_id: sanitizeUUID(nuevoContacto.responsable_id),
        recibir_emails_etapas: nuevoContacto.recibir_emails_etapas ?? true,
        archivado: nuevoContacto.archivado ?? false,
      };

      const { data: createdData, error: sbError } = await supabase
        .from('contactos')
        .insert(payload)
        .select('*, empresa_rel:empresas(*)')
        .single();

      if (sbError) {
        if ((sbError as { code?: string }).code === '23505') {
          throw new Error(`Ya existe un contacto con el email "${emailNormalized}". Evita crear duplicados.`);
        }
        throw new Error(sbError.message || 'Error al crear contacto en Supabase');
      }

      const finalContact: Contacto = {
        ...createdData,
        empresa: createdData.empresa || createdData.empresa_rel?.nombre || '',
        recibir_emails_etapas: createdData.recibir_emails_etapas ?? nuevoContacto.recibir_emails_etapas ?? true,
      };

      return finalContact;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Contacto ${data.nombre} creado exitosamente`);
    },
    onError: (err: Error) => {
      error(err.message || 'Error al crear contacto');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (contacto: Partial<Contacto> & { id: string }) => {
      const payload: Record<string, unknown> = {};
      if (contacto.nombre !== undefined) payload.nombre = contacto.nombre.trim();
      if (contacto.email !== undefined) payload.email = contacto.email.toLowerCase().trim();
      if (contacto.telefono !== undefined) payload.telefono = contacto.telefono?.trim() || null;
      if (contacto.cargo !== undefined) payload.cargo = contacto.cargo?.trim() || null;
      if (contacto.empresa_id !== undefined) payload.empresa_id = contacto.empresa_id || null;
      if (contacto.empresa !== undefined) payload.empresa = contacto.empresa?.trim() || null;
      if (contacto.fuente !== undefined) payload.fuente = contacto.fuente?.trim() || null;
      if (contacto.responsable !== undefined) payload.responsable = contacto.responsable?.trim() || null;
      if (contacto.responsable_id !== undefined) payload.responsable_id = sanitizeUUID(contacto.responsable_id);
      if (contacto.recibir_emails_etapas !== undefined) payload.recibir_emails_etapas = contacto.recibir_emails_etapas;
      if (contacto.archivado !== undefined) payload.archivado = contacto.archivado;
      payload.updated_at = new Date().toISOString();

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data: contactRecord, error: sbError } = await supabase
        .from('contactos')
        .update(payload)
        .eq('id', contacto.id)
        .select('*, empresa_rel:empresas(*)')
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al actualizar contacto en Supabase');
      }

      const finalContact: Contacto = {
        ...contactRecord,
        empresa: contactRecord.empresa || contactRecord.empresa_rel?.nombre || '',
        recibir_emails_etapas: contactRecord.recibir_emails_etapas ?? true,
      };

      return finalContact;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto', data.id] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Contacto ${data.nombre} actualizado`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar contacto: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { error: sbError } = await supabase.from('contactos').delete().eq('id', id);
      if (sbError) {
        throw new Error(sbError.message || 'Error al eliminar contacto en Supabase');
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success('Contacto eliminado correctamente');
    },
    onError: (err: Error) => {
      error(`No se pudo eliminar el contacto: ${err.message}`);
    },
  });

  return useMemo(
    () => ({
      contactos: filteredContactos,
      allContactos: contactos,
      totalCount,
      hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
      isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
      loadMore,
      isLoading: isPaginated ? infiniteQuery.isLoading : query.isLoading,
      isError: isPaginated ? infiniteQuery.isError : query.isError,
      error: isPaginated ? infiniteQuery.error : query.error,
      refetch: isPaginated ? infiniteQuery.refetch : query.refetch,
      createContacto: createMutation.mutateAsync,
      isCreating: createMutation.isPending,
      updateContacto: updateMutation.mutateAsync,
      isUpdating: updateMutation.isPending,
      deleteContacto: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
    }),
    [
      filteredContactos,
      contactos,
      totalCount,
      isPaginated,
      infiniteQuery.hasNextPage,
      infiniteQuery.isFetchingNextPage,
      loadMore,
      infiniteQuery.isLoading,
      query.isLoading,
      infiniteQuery.isError,
      query.isError,
      infiniteQuery.error,
      query.error,
      infiniteQuery.refetch,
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

export function useContactoDetalle(id?: string) {
  return useQuery({
    queryKey: ['contacto', id],
    queryFn: async () => {
      if (!id) return null;

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      const joined = await supabase
        .from('contactos')
        .select('*, empresa_rel:empresas(*)')
        .eq('id', id)
        .maybeSingle();

      let data = joined.data;
      if (joined.error) {
        if (!isMissingJoinRelationError(joined.error)) {
          throw new Error(joined.error.message || 'Error al cargar detalle del contacto en Supabase');
        }
        const simple = await supabase.from('contactos').select('*').eq('id', id).maybeSingle();
        if (simple.error) {
          throw new Error(simple.error.message || 'Error al cargar detalle del contacto en Supabase');
        }
        data = simple.data;
      }

      if (!data) return null;

      return {
        ...data,
        empresa: data.empresa || data.empresa_rel?.nombre || '',
        recibir_emails_etapas: data.recibir_emails_etapas ?? true,
      } as Contacto;
    },
    staleTime: 1000 * 30,
    enabled: Boolean(id),
  });
}
