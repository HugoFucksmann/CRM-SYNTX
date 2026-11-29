import { useMemo, useCallback } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Nota, TipoNota } from '../types/crm';
import {
  getNotasStorage,
  getNotasPaginated,
  saveNotaStorage,
  deleteNotaStorage,
} from '../services/actividadesService';
import { DEFAULT_PAGE_SIZE } from '../services/serviceHelpers';
import { flattenPaginatedPages, getPaginatedTotalCount } from '../lib/paginationCache';
import { useToast } from '../context/ToastContext';

const EMPTY_NOTAS: Nota[] = [];

export function useNotas(filters?: {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityIds?: string[];
  tipo?: TipoNota | 'todos';
  searchTerm?: string;
  enabled?: boolean;
  paginated?: boolean;
  pageSize?: number;
}) {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const isEnabled = filters?.enabled ?? true;
  const isPaginated = Boolean(filters?.paginated);
  const pageSize = filters?.pageSize ?? DEFAULT_PAGE_SIZE;

  const targetProjId = filters?.proyectoId || filters?.negocioId;
  const entityIdsKey = filters?.entityIds?.filter(Boolean).join('|') || '';
  const scopedEntityIds = useMemo(
    () =>
      Array.from(
        new Set([...(entityIdsKey ? entityIdsKey.split('|') : []), ...(targetProjId ? [targetProjId] : [])])
      ),
    [entityIdsKey, targetProjId]
  );
  const hasScopedEntities = scopedEntityIds.length > 0;
  const scopedEntityIdSet = useMemo(() => new Set(scopedEntityIds), [scopedEntityIds]);
  const filterContactoId = filters?.contactoId;
  const filterTipo = filters?.tipo;

  const storageFilter = useMemo<{ contactoId?: string; entityId?: string; entityIds?: string[] } | undefined>(() => {
    if (!filterContactoId && !hasScopedEntities) return undefined;
    return {
      contactoId: filterContactoId,
      ...(scopedEntityIds.length === 1
        ? { entityId: scopedEntityIds[0] }
        : hasScopedEntities
          ? { entityIds: scopedEntityIds }
          : {}),
    };
  }, [filterContactoId, hasScopedEntities, scopedEntityIds]);

  const query = useQuery<Nota[]>({
    queryKey: storageFilter
      ? [
          'notas',
          {
            contactoId: storageFilter.contactoId ?? null,
            entityId: storageFilter.entityId ?? null,
            entityIds: storageFilter.entityIds ?? null,
          },
        ]
      : ['notas'],
    queryFn: () => getNotasStorage(storageFilter),
    staleTime: 1000 * 30,
    enabled: isEnabled && !isPaginated,
  });

  const infiniteQuery = useInfiniteQuery({
    queryKey: [
      'notas',
      'paginated',
      {
        contactoId: storageFilter?.contactoId ?? null,
        entityId: storageFilter?.entityId ?? null,
        entityIds: storageFilter?.entityIds ?? null,
        tipo: filters?.tipo ?? 'todos',
        searchTerm: (filters?.searchTerm || '').trim(),
        pageSize,
      },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getNotasPaginated(
        {
          ...storageFilter,
          tipo: filters?.tipo,
          searchTerm: filters?.searchTerm,
        },
        { page: Number(pageParam) || 1, pageSize }
      ),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length + 1 : undefined),
    staleTime: 1000 * 30,
    enabled: isEnabled && isPaginated,
  });

  const allNotas = useMemo(
    () => (isPaginated ? flattenPaginatedPages(infiniteQuery.data?.pages) : query.data || EMPTY_NOTAS),
    [isPaginated, infiniteQuery.data?.pages, query.data]
  );

  const filteredNotas = useMemo(() => {
    return allNotas.filter(n => {
      if (filterContactoId && n.contacto_id !== filterContactoId) return false;
      if (hasScopedEntities) {
        const matchesProj = Boolean(n.proyecto_id && scopedEntityIdSet.has(n.proyecto_id));
        const matchesNeg = Boolean(n.negocio_id && scopedEntityIdSet.has(n.negocio_id));
        if (!matchesProj && !matchesNeg) return false;
      }
      if (filterTipo && filterTipo !== 'todos' && n.tipo !== filterTipo) return false;
      return true;
    });
  }, [allNotas, filterContactoId, hasScopedEntities, scopedEntityIdSet, filterTipo]);

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, filteredNotas.length)
    : filteredNotas.length;

  const fetchNextPage = infiniteQuery.fetchNextPage;
  const loadMore = useCallback(
    () => (isPaginated ? fetchNextPage() : Promise.resolve(undefined)),
    [isPaginated, fetchNextPage]
  );

  const saveMutation = useMutation({
    mutationFn: async (nota: Partial<Nota>) => {
      return await saveNotaStorage(nota);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['notas'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['charts'] });
      success(`Nota "${data.titulo}" guardada`);
    },
    onError: (err: Error) => {
      error(`Error al guardar nota: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await deleteNotaStorage(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notas'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['charts'] });
      success('Nota eliminada');
    },
    onError: (err: Error) => {
      error(`Error al eliminar nota: ${err.message}`);
    },
  });

  return useMemo(
    () => ({
      notas: filteredNotas,
      allNotas,
      totalCount,
      hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
      isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
      loadMore,
      isLoading: isPaginated ? infiniteQuery.isLoading : query.isLoading,
      isError: isPaginated ? infiniteQuery.isError : query.isError,
      error: isPaginated ? infiniteQuery.error : query.error,
      refetch: isPaginated ? infiniteQuery.refetch : query.refetch,
      saveNota: saveMutation.mutateAsync,
      isSaving: saveMutation.isPending,
      deleteNota: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
    }),
    [
      filteredNotas,
      allNotas,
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
      saveMutation.mutateAsync,
      saveMutation.isPending,
      deleteMutation.mutateAsync,
      deleteMutation.isPending,
    ]
  );
}
