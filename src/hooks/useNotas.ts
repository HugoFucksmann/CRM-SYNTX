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

  const allNotas = isPaginated
    ? flattenPaginatedPages(infiniteQuery.data?.pages)
    : query.data || [];

  const filteredNotas = allNotas.filter(n => {
    if (filters?.contactoId && n.contacto_id !== filters.contactoId) return false;
    if (hasScopedEntities) {
      const matchesProj = Boolean(n.proyecto_id && scopedEntityIds.includes(n.proyecto_id));
      const matchesNeg = Boolean(n.negocio_id && scopedEntityIds.includes(n.negocio_id));
      if (!matchesProj && !matchesNeg) return false;
    }
    if (filters?.tipo && filters.tipo !== 'todos' && n.tipo !== filters.tipo) return false;
    return true;
  });

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, filteredNotas.length)
    : filteredNotas.length;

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

  return {
    notas: filteredNotas,
    allNotas,
    totalCount,
    hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
    isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
    loadMore: isPaginated ? () => infiniteQuery.fetchNextPage() : async () => undefined,
    isLoading: isPaginated ? infiniteQuery.isLoading : query.isLoading,
    isError: isPaginated ? infiniteQuery.isError : query.isError,
    error: isPaginated ? infiniteQuery.error : query.error,
    refetch: isPaginated ? infiniteQuery.refetch : query.refetch,
    saveNota: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    deleteNota: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
