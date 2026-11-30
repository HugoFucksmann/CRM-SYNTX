import { useMemo, useCallback } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Actividad, TipoActividad } from '../types/crm';
import {
  getActividadesStorage,
  getActividadesPaginated,
  saveActividadStorage,
  deleteActividadStorage,
} from '../services/actividadesService';
import { DEFAULT_PAGE_SIZE } from '../services/serviceHelpers';
import { flattenPaginatedPages, getPaginatedTotalCount } from '../lib/paginationCache';
import { useToast } from '../context/ToastContext';

const EMPTY_ACTIVIDADES: Actividad[] = [];

export function useActividades(filters?: {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityIds?: string[];
  tipo?: TipoActividad | 'todos';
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

  const query = useQuery<Actividad[]>({
    queryKey: storageFilter
      ? [
          'actividades',
          {
            contactoId: storageFilter.contactoId ?? null,
            entityId: storageFilter.entityId ?? null,
            entityIds: storageFilter.entityIds ?? null,
          },
        ]
      : ['actividades'],
    queryFn: () => getActividadesStorage(storageFilter),
    enabled: isEnabled && !isPaginated,
  });

  const infiniteQuery = useInfiniteQuery({
    queryKey: [
      'actividades',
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
      getActividadesPaginated(
        {
          ...storageFilter,
          tipo: filters?.tipo,
          searchTerm: filters?.searchTerm,
        },
        { page: Number(pageParam) || 1, pageSize }
      ),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length + 1 : undefined),
    enabled: isEnabled && isPaginated,
  });

  const allActividades = useMemo(
    () => (isPaginated ? flattenPaginatedPages(infiniteQuery.data?.pages) : query.data || EMPTY_ACTIVIDADES),
    [isPaginated, infiniteQuery.data?.pages, query.data]
  );

  const filteredActividades = useMemo(() => {
    return allActividades.filter(a => {
      if (filterContactoId && a.contacto_id !== filterContactoId) return false;
      if (hasScopedEntities) {
        const matchesProj = Boolean(a.proyecto_id && scopedEntityIds.includes(a.proyecto_id));
        const matchesNeg = Boolean(a.negocio_id && scopedEntityIds.includes(a.negocio_id));
        if (!matchesProj && !matchesNeg) return false;
      }
      if (filterTipo && filterTipo !== 'todos' && a.tipo !== filterTipo) return false;
      return true;
    });
  }, [allActividades, filterContactoId, hasScopedEntities, scopedEntityIds, filterTipo]);

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, filteredActividades.length)
    : filteredActividades.length;

  const fetchNextPage = infiniteQuery.fetchNextPage;
  const loadMore = useCallback(
    () => (isPaginated ? fetchNextPage() : Promise.resolve(undefined)),
    [isPaginated, fetchNextPage]
  );

  const saveMutation = useMutation({
    mutationFn: async (actividad: Partial<Actividad>) => {
      return await saveActividadStorage(actividad);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['notas'] });
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['charts'] });
      success(`Actividad "${data.titulo}" guardada`);
    },
    onError: (err: Error) => {
      error(`Error al guardar actividad: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await deleteActividadStorage(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['notas'] });
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['charts'] });
      success('Actividad eliminada');
    },
    onError: (err: Error) => {
      error(`Error al eliminar actividad: ${err.message}`);
    },
  });

  return useMemo(
    () => ({
      actividades: filteredActividades,
      allActividades,
      totalCount,
      hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
      isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
      loadMore,
      isLoading: isPaginated ? infiniteQuery.isLoading : query.isLoading,
      isError: isPaginated ? infiniteQuery.isError : query.isError,
      error: isPaginated ? infiniteQuery.error : query.error,
      refetch: isPaginated ? infiniteQuery.refetch : query.refetch,
      saveActividad: saveMutation.mutateAsync,
      isSaving: saveMutation.isPending,
      deleteActividad: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
    }),
    [
      filteredActividades,
      allActividades,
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
