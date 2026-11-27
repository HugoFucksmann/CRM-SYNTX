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
  const scopedEntityIds = Array.from(
    new Set([...(filters?.entityIds || []), ...(targetProjId ? [targetProjId] : [])].filter(Boolean))
  );
  const hasScopedEntities = scopedEntityIds.length > 0;
  const storageFilter: { contactoId?: string; entityId?: string; entityIds?: string[] } | undefined =
    filters?.contactoId || hasScopedEntities
      ? {
          contactoId: filters?.contactoId,
          ...(scopedEntityIds.length === 1
            ? { entityId: scopedEntityIds[0] }
            : hasScopedEntities
              ? { entityIds: scopedEntityIds }
              : {}),
        }
      : undefined;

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

  const allActividades = isPaginated
    ? flattenPaginatedPages(infiniteQuery.data?.pages)
    : query.data || [];

  const filteredActividades = allActividades.filter(a => {
    if (filters?.contactoId && a.contacto_id !== filters.contactoId) return false;
    if (hasScopedEntities) {
      const matchesProj = Boolean(a.proyecto_id && scopedEntityIds.includes(a.proyecto_id));
      const matchesNeg = Boolean(a.negocio_id && scopedEntityIds.includes(a.negocio_id));
      if (!matchesProj && !matchesNeg) return false;
    }
    if (filters?.tipo && filters.tipo !== 'todos' && a.tipo !== filters.tipo) return false;
    return true;
  });

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, filteredActividades.length)
    : filteredActividades.length;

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

  return {
    actividades: filteredActividades,
    allActividades,
    totalCount,
    hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
    isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
    loadMore: isPaginated ? () => infiniteQuery.fetchNextPage() : async () => undefined,
    isLoading: isPaginated ? infiniteQuery.isLoading : query.isLoading,
    isError: isPaginated ? infiniteQuery.isError : query.isError,
    error: isPaginated ? infiniteQuery.error : query.error,
    refetch: isPaginated ? infiniteQuery.refetch : query.refetch,
    saveActividad: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    deleteActividad: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
