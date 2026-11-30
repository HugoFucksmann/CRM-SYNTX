import { useMemo, useCallback } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';
import { Tarea, EstadoTarea, PrioridadTarea } from '../types/crm';
import {
  getTareasStorage,
  getTareasPaginated,
  getTareasOpenCountStorage,
  getTareasSummaryStorage,
  saveTareaStorage,
  deleteTareaStorage,
  setTareaArchivadoStorage,
  setMultiplesTareasArchivadoStorage,
  updateMultiplesTareasStorage,
  deleteMultiplesTareasStorage,
} from '../services/tareasService';
import { DEFAULT_PAGE_SIZE, withSuppressedLocalChange } from '../services/serviceHelpers';
import {
  flattenPaginatedPages,
  getPaginatedTotalCount,
  isInfinitePaginatedCache,
  mapPaginatedCacheItems,
  patchPaginatedCacheRecord,
  removeFromPaginatedCacheRecord,
} from '../lib/paginationCache';
import { useToast } from '../context/ToastContext';

const EMPTY_TAREAS: Tarea[] = [];

function patchTareasQueriesUpsert(queryClient: ReturnType<typeof useQueryClient>, saved: Tarea) {
  const queries = queryClient.getQueriesData<unknown>({ queryKey: ['tareas'] });
  for (const [key, data] of queries) {
    if (isInfinitePaginatedCache<Tarea>(data)) {
      const patched = patchPaginatedCacheRecord<Tarea>(data, saved);
      if (patched.matched) {
        queryClient.setQueryData(key, patched.next);
      } else {
        queryClient.invalidateQueries({ queryKey: key });
      }
      continue;
    }
    if (!Array.isArray(data)) continue;
    const list = data as Tarea[];
    const idx = list.findIndex(t => t.id === saved.id);
    if (idx >= 0) {
      const next = list.slice();
      next[idx] = { ...list[idx], ...saved };
      queryClient.setQueryData<Tarea[]>(key, next);
      continue;
    }
    const scope = key[1] as {
      contactoId?: string | null;
      entityId?: string | null;
      entityIds?: string[] | null;
    } | undefined;
    const matchesContacto = !scope?.contactoId || scope.contactoId === saved.contacto_id;
    const scopedIds = scope?.entityIds?.length
      ? scope.entityIds
      : scope?.entityId
        ? [scope.entityId]
        : [];
    const matchesEntity =
      scopedIds.length === 0 ||
      Boolean(saved.proyecto_id && scopedIds.includes(saved.proyecto_id)) ||
      Boolean(saved.negocio_id && scopedIds.includes(saved.negocio_id));
    if (matchesContacto && matchesEntity) {
      queryClient.setQueryData<Tarea[]>(key, [saved, ...list]);
    }
  }
}

export function useTareas(filters?: {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityIds?: string[];
  estado?: EstadoTarea | 'todas';
  prioridad?: PrioridadTarea | 'todas';
  archivado?: boolean | 'todas';
  searchTerm?: string;
  enabled?: boolean;
  paginated?: boolean;
  pageSize?: number;
  includeRelations?: boolean;
  summaryOnly?: boolean;
  onlyOpenCount?: boolean;
}) {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const isEnabled = filters?.enabled ?? true;
  const isPaginated = Boolean(filters?.paginated);
  const onlyOpenCount = Boolean(filters?.onlyOpenCount);
  const summaryOnly = Boolean(filters?.summaryOnly) && !onlyOpenCount;
  const includeRelations = filters?.includeRelations ?? true;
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
  const filterEstado = filters?.estado;
  const filterPrioridad = filters?.prioridad;

  const storageFilter = useMemo<{
    contactoId?: string;
    entityId?: string;
    entityIds?: string[];
    includeRelations?: boolean;
  } | undefined>(() => {
    if (!filterContactoId && !hasScopedEntities) {
      return includeRelations ? undefined : { includeRelations: false };
    }
    return {
      contactoId: filterContactoId,
      ...(scopedEntityIds.length === 1
        ? { entityId: scopedEntityIds[0] }
        : hasScopedEntities
          ? { entityIds: scopedEntityIds }
          : {}),
      ...(includeRelations ? {} : { includeRelations: false }),
    };
  }, [filterContactoId, hasScopedEntities, scopedEntityIds, includeRelations]);

  const archivadoFilter = filters?.archivado !== undefined ? filters.archivado : false;

  const query = useQuery<Tarea[]>({
    queryKey: storageFilter
      ? [
          'tareas',
          {
            contactoId: storageFilter.contactoId ?? null,
            entityId: storageFilter.entityId ?? null,
            entityIds: storageFilter.entityIds ?? null,
            ...(includeRelations ? {} : { includeRelations: false }),
          },
        ]
      : ['tareas'],
    queryFn: () => getTareasStorage(storageFilter),
    staleTime: 1000 * 30,
    enabled: isEnabled && !isPaginated && !onlyOpenCount && !summaryOnly,
  });

  const summaryQuery = useQuery<Tarea[]>({
    queryKey: ['tareas', 'summary'],
    queryFn: () => getTareasSummaryStorage(),
    staleTime: 1000 * 30,
    enabled: isEnabled && !isPaginated && !onlyOpenCount && summaryOnly,
  });

  const openCountQuery = useQuery<number>({
    queryKey: ['tareas', 'open-count'],
    queryFn: () => getTareasOpenCountStorage(),
    staleTime: 1000 * 30,
    enabled: isEnabled && onlyOpenCount,
  });

  const infiniteQuery = useInfiniteQuery({
    queryKey: [
      'tareas',
      'paginated',
      {
        contactoId: storageFilter?.contactoId ?? null,
        entityId: storageFilter?.entityId ?? null,
        entityIds: storageFilter?.entityIds ?? null,
        estado: filterEstado ?? 'todas',
        prioridad: filterPrioridad ?? 'todas',
        archivado: archivadoFilter,
        searchTerm: (filters?.searchTerm || '').trim(),
        pageSize,
      },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getTareasPaginated(
        {
          ...storageFilter,
          estado: filterEstado,
          prioridad: filterPrioridad,
          archivado: archivadoFilter,
          searchTerm: filters?.searchTerm,
        },
        { page: Number(pageParam) || 1, pageSize }
      ),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length + 1 : undefined),
    staleTime: 1000 * 30,
    enabled: isEnabled && isPaginated && !onlyOpenCount && !summaryOnly,
  });

  const allTareas = useMemo(
    () =>
      onlyOpenCount
        ? EMPTY_TAREAS
        : summaryOnly
          ? summaryQuery.data || EMPTY_TAREAS
          : isPaginated
            ? flattenPaginatedPages(infiniteQuery.data?.pages)
            : query.data || EMPTY_TAREAS,
    [onlyOpenCount, summaryOnly, summaryQuery.data, isPaginated, infiniteQuery.data?.pages, query.data]
  );

  const filteredTareas = useMemo(() => {
    return allTareas.filter(t => {
      if (filterContactoId && t.contacto_id !== filterContactoId) return false;
      if (hasScopedEntities) {
        const matchesProj = Boolean(t.proyecto_id && scopedEntityIdSet.has(t.proyecto_id));
        const matchesNeg = Boolean(t.negocio_id && scopedEntityIdSet.has(t.negocio_id));
        if (!matchesProj && !matchesNeg) return false;
      }
      if (filterEstado && filterEstado !== 'todas' && t.estado !== filterEstado) return false;
      if (filterPrioridad && filterPrioridad !== 'todas' && t.prioridad !== filterPrioridad) return false;
      if (archivadoFilter !== 'todas') {
        const isArchived = Boolean(t.archivado);
        if (isArchived !== archivadoFilter) return false;
      }
      return true;
    });
  }, [allTareas, filterContactoId, hasScopedEntities, scopedEntityIdSet, filterEstado, filterPrioridad, archivadoFilter]);

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, filteredTareas.length)
    : filteredTareas.length;

  const fetchNextPage = infiniteQuery.fetchNextPage;
  const loadMore = useCallback(
    () => (isPaginated ? fetchNextPage() : Promise.resolve(undefined)),
    [isPaginated, fetchNextPage]
  );

  const invalidateDerivedTareasQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['tareas', 'open-count'] });
    queryClient.invalidateQueries({ queryKey: ['tareas', 'summary'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['charts'] });
  }, [queryClient]);

  const saveMutation = useMutation({
    mutationFn: async (tarea: Partial<Tarea>) => {
      return await withSuppressedLocalChange('tareas', () => saveTareaStorage(tarea));
    },
    onSuccess: (data) => {
      patchTareasQueriesUpsert(queryClient, data);
      invalidateDerivedTareasQueries();
      success(`Tarea "${data.titulo}" guardada`);
    },
    onError: (err: Error) => {
      error(`Error al guardar tarea: ${err.message}`);
    },
  });

  const toggleCompleteMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      let target = allTareas.find(t => t.id === id);
      if (!target) {
        const cachedQueries = queryClient.getQueriesData<unknown>({ queryKey: ['tareas'] });
        for (const [, cachedData] of cachedQueries) {
          if (Array.isArray(cachedData)) {
            target = (cachedData as Tarea[]).find(t => t.id === id);
          } else if (isInfinitePaginatedCache<Tarea>(cachedData)) {
            for (const page of cachedData.pages) {
              target = page.items.find(t => t.id === id);
              if (target) break;
            }
          }
          if (target) break;
        }
      }
      if (!target) {
        const { data: fetched } = await supabase
          .from('tareas')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (fetched) {
          target = fetched as Tarea;
        }
      }
      if (!target) throw new Error('Tarea no encontrada');
      const nowIso = new Date().toISOString();
      const updated: Tarea = {
        ...target,
        estado: completed ? 'completada' : 'pendiente',
        completed_at: completed ? nowIso : null,
        fecha_completado: completed ? nowIso : null,
      };
      return await withSuppressedLocalChange('tareas', () => saveTareaStorage(updated));
    },
    onSuccess: (data) => {
      patchTareasQueriesUpsert(queryClient, data);
      invalidateDerivedTareasQueries();
      success(data.estado === 'completada' ? 'Tarea completada 🎉' : 'Tarea reabierta');
    },
    onError: (err: Error) => {
      error(`Error: ${err.message}`);
    },
  });

  const toggleArchivadoMutation = useMutation({
    mutationFn: async ({ id, archivado }: { id: string; archivado: boolean }) => {
      return await withSuppressedLocalChange('tareas', () => setTareaArchivadoStorage(id, archivado));
    },
    onSuccess: (_, variables) => {
      queryClient.setQueriesData<unknown>({ queryKey: ['tareas'] }, (old: unknown) =>
        mapPaginatedCacheItems<Tarea>(old, items =>
          items.map(t => (t.id === variables.id ? { ...t, archivado: variables.archivado } : t))
        )
      );
      invalidateDerivedTareasQueries();
      success(variables.archivado ? 'Tarea archivada' : 'Tarea desarchivada');
    },
    onError: (err: Error) => {
      error(`Error al archivar tarea: ${err.message}`);
    },
  });

  const toggleMultiplesArchivadoMutation = useMutation({
    mutationFn: async ({ ids, archivado }: { ids: string[]; archivado: boolean }) => {
      return await withSuppressedLocalChange('tareas', () =>
        setMultiplesTareasArchivadoStorage(ids, archivado)
      );
    },
    onSuccess: (_, variables) => {
      const idSet = new Set(variables.ids);
      queryClient.setQueriesData<unknown>({ queryKey: ['tareas'] }, (old: unknown) =>
        mapPaginatedCacheItems<Tarea>(old, items =>
          items.map(t => (idSet.has(t.id) ? { ...t, archivado: variables.archivado } : t))
        )
      );
      invalidateDerivedTareasQueries();
      success(variables.archivado ? `${variables.ids.length} tareas archivadas` : `${variables.ids.length} tareas restauradas`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar estado de archivado: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await withSuppressedLocalChange('tareas', () => deleteTareaStorage(id));
    },
    onSuccess: (_, deletedId) => {
      queryClient.setQueriesData<unknown>({ queryKey: ['tareas'] }, (old: unknown) =>
        removeFromPaginatedCacheRecord<Tarea>(old, deletedId).next
      );
      invalidateDerivedTareasQueries();
      success('Tarea eliminada');
    },
    onError: (err: Error) => {
      error(`Error al eliminar tarea: ${err.message}`);
    },
  });

  const updateMultipleMutation = useMutation({
    mutationFn: async ({
      ids,
      updates,
    }: {
      ids: string[];
      updates: Partial<Pick<Tarea, 'estado' | 'fecha_vencimiento' | 'completed_at'>>;
      successMessage?: string;
    }) => {
      return await withSuppressedLocalChange('tareas', () =>
        updateMultiplesTareasStorage(ids, updates)
      );
    },
    onSuccess: (_, variables) => {
      const idSet = new Set(variables.ids);
      const updates = variables.updates;
      const effectiveCompletedAt =
        updates.estado !== undefined && updates.estado !== 'completada' && updates.completed_at === undefined
          ? null
          : updates.completed_at !== undefined
            ? (updates.estado && updates.estado !== 'completada' ? null : updates.completed_at)
            : undefined;
      queryClient.setQueriesData<unknown>({ queryKey: ['tareas'] }, (old: unknown) =>
        mapPaginatedCacheItems<Tarea>(old, items =>
          items.map(t =>
            idSet.has(t.id)
              ? {
                  ...t,
                  ...updates,
                  ...(effectiveCompletedAt !== undefined
                    ? { completed_at: effectiveCompletedAt, fecha_completado: effectiveCompletedAt }
                    : {}),
                }
              : t
          )
        )
      );
      invalidateDerivedTareasQueries();
      success(variables.successMessage || `${variables.ids.length} tareas actualizadas`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar tareas: ${err.message}`);
    },
  });

  const deleteMultipleMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      return await withSuppressedLocalChange('tareas', () => deleteMultiplesTareasStorage(ids));
    },
    onSuccess: (_, ids) => {
      const idSet = new Set(ids);
      queryClient.setQueriesData<unknown>({ queryKey: ['tareas'] }, (old: unknown) =>
        mapPaginatedCacheItems<Tarea>(old, items => items.filter(t => !idSet.has(t.id)))
      );
      invalidateDerivedTareasQueries();
      success(`${ids.length} tareas eliminadas permanentemente`);
    },
    onError: (err: Error) => {
      error(`Error al eliminar tareas: ${err.message}`);
    },
  });

  const activeIsLoading = onlyOpenCount
    ? openCountQuery.isLoading
    : summaryOnly
      ? summaryQuery.isLoading
      : isPaginated
        ? infiniteQuery.isLoading
        : query.isLoading;
  const activeIsError = onlyOpenCount
    ? openCountQuery.isError
    : summaryOnly
      ? summaryQuery.isError
      : isPaginated
        ? infiniteQuery.isError
        : query.isError;
  const activeError = onlyOpenCount
    ? openCountQuery.error
    : summaryOnly
      ? summaryQuery.error
      : isPaginated
        ? infiniteQuery.error
        : query.error;
  const activeRefetch = onlyOpenCount
    ? openCountQuery.refetch
    : summaryOnly
      ? summaryQuery.refetch
      : isPaginated
        ? infiniteQuery.refetch
        : query.refetch;
  const resolvedOpenCount = onlyOpenCount ? openCountQuery.data : undefined;

  return useMemo(
    () => ({
      tareas: filteredTareas,
      allTareas,
      totalCount,
      openCount: resolvedOpenCount,
      hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
      isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
      loadMore,
      isLoading: activeIsLoading,
      isError: activeIsError,
      error: activeError,
      refetch: activeRefetch,
      saveTarea: saveMutation.mutateAsync,
      isSaving: saveMutation.isPending,
      toggleComplete: toggleCompleteMutation.mutateAsync,
      toggleArchivado: toggleArchivadoMutation.mutateAsync,
      isTogglingArchivado: toggleArchivadoMutation.isPending,
      toggleMultiplesArchivado: toggleMultiplesArchivadoMutation.mutateAsync,
      isTogglingMultiplesArchivado: toggleMultiplesArchivadoMutation.isPending,
      updateMultipleTareas: updateMultipleMutation.mutateAsync,
      isUpdatingMultiple: updateMultipleMutation.isPending,
      deleteTarea: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
      deleteMultipleTareas: deleteMultipleMutation.mutateAsync,
      isDeletingMultiple: deleteMultipleMutation.isPending,
    }),
    [
      filteredTareas,
      allTareas,
      totalCount,
      resolvedOpenCount,
      isPaginated,
      infiniteQuery.hasNextPage,
      infiniteQuery.isFetchingNextPage,
      loadMore,
      activeIsLoading,
      activeIsError,
      activeError,
      activeRefetch,
      saveMutation.mutateAsync,
      saveMutation.isPending,
      toggleCompleteMutation.mutateAsync,
      toggleArchivadoMutation.mutateAsync,
      toggleArchivadoMutation.isPending,
      toggleMultiplesArchivadoMutation.mutateAsync,
      toggleMultiplesArchivadoMutation.isPending,
      updateMultipleMutation.mutateAsync,
      updateMultipleMutation.isPending,
      deleteMutation.mutateAsync,
      deleteMutation.isPending,
      deleteMultipleMutation.mutateAsync,
      deleteMultipleMutation.isPending,
    ]
  );
}
