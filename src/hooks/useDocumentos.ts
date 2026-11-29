import { useMemo, useCallback } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Documento, TipoDocumento } from '../types/crm';
import {
  getDocumentosStorage,
  getDocumentosPaginated,
  saveDocumentoStorage,
  updateDocumentoEstadoStorage,
  deleteDocumentoStorage,
} from '../services/documentosService';
import { DEFAULT_PAGE_SIZE } from '../services/serviceHelpers';
import { flattenPaginatedPages, getPaginatedTotalCount } from '../lib/paginationCache';
import { useContactos } from './useContactos';
import { useNegocios } from './useNegocios';
import { useProyectos } from './useProyectos';
import { useToast } from '../context/ToastContext';
import { normalizeString } from '../lib/utils';
import { calculateDocumentMetrics } from '../lib/documentMetrics';

const EMPTY_DOCUMENTOS: Documento[] = [];

export function useDocumentos(filters?: {
  tipo?: TipoDocumento | 'todos' | 'documentos_comerciales' | 'cloud_links' | 'supabase_storage';
  estado?: string;
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityIds?: string[];
  searchTerm?: string;
  enabled?: boolean;
  includeRelations?: boolean;
  paginated?: boolean;
  pageSize?: number;
}) {
  const isEnabled = filters?.enabled ?? true;
  const includeRelations = filters?.includeRelations ?? true;
  const isPaginated = Boolean(filters?.paginated);
  const pageSize = filters?.pageSize ?? DEFAULT_PAGE_SIZE;
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const { contactos } = useContactos('', { enabled: isEnabled && includeRelations });
  const { allNegocios } = useNegocios({ enabled: isEnabled && includeRelations });
  const { allProyectos } = useProyectos({ enabled: isEnabled && includeRelations });

  const targetProjectId = filters?.proyectoId || filters?.negocioId;
  const entityIdsKey = filters?.entityIds?.filter(Boolean).join('|') || '';
  const scopedEntityIds = useMemo(
    () =>
      Array.from(
        new Set([...(entityIdsKey ? entityIdsKey.split('|') : []), ...(targetProjectId ? [targetProjectId] : [])])
      ),
    [entityIdsKey, targetProjectId]
  );
  const hasScopedEntities = scopedEntityIds.length > 0;
  const filterContactoId = filters?.contactoId;
  const filterTipo = filters?.tipo;
  const filterEstado = filters?.estado;
  const filterSearchTerm = filters?.searchTerm;

  const scopedFilter = useMemo<{ contactoId?: string; entityId?: string; entityIds?: string[] } | undefined>(() => {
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

  const query = useQuery({
    queryKey: [
      'documentos',
      filters?.contactoId,
      targetProjectId,
      scopedEntityIds.length > 1 ? scopedEntityIds.join(',') : undefined,
    ],
    queryFn: () => getDocumentosStorage(scopedFilter),
    staleTime: 1000 * 30,
    enabled: isEnabled && !isPaginated,
  });

  const infiniteQuery = useInfiniteQuery({
    queryKey: [
      'documentos',
      'paginated',
      {
        contactoId: filters?.contactoId ?? null,
        targetProjectId: targetProjectId ?? null,
        entityIds: scopedEntityIds.length > 1 ? scopedEntityIds.join(',') : null,
        tipo: filters?.tipo ?? 'todos',
        estado: filters?.estado ?? 'todos',
        searchTerm: (filters?.searchTerm || '').trim(),
        pageSize,
      },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getDocumentosPaginated(
        {
          ...scopedFilter,
          tipo: filters?.tipo,
          estado: filters?.estado,
          searchTerm: filters?.searchTerm,
        },
        { page: Number(pageParam) || 1, pageSize }
      ),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length + 1 : undefined),
    staleTime: 1000 * 30,
    enabled: isEnabled && isPaginated,
  });

  const rawDocumentos = useMemo(
    () => (isPaginated ? flattenPaginatedPages(infiniteQuery.data?.pages) : query.data || EMPTY_DOCUMENTOS),
    [isPaginated, infiniteQuery.data?.pages, query.data]
  );

  // Enriquecer con datos de contacto y proyecto/negocio usando Maps O(1)
  const allDocumentos: Documento[] = useMemo(() => {
    if (rawDocumentos.length === 0) return EMPTY_DOCUMENTOS;

    if (!includeRelations) {
      return rawDocumentos.map(doc => ({
        ...doc,
        proyecto_id: doc.proyecto_id || null,
        negocio_id: doc.negocio_id || null,
        contacto: doc.contacto || null,
        negocio: doc.negocio || null,
        proyecto: doc.proyecto || null,
      }));
    }

    const contactosById = new Map(contactos.map(c => [c.id, c]));
    const negociosById = new Map(allNegocios.map(n => [n.id, n]));
    const proyectosById = new Map(allProyectos.map(p => [p.id, p]));
    const proyectosByNegocioId = new Map<string, (typeof allProyectos)[number]>();
    for (const p of allProyectos) {
      if (p.negocio_id && !proyectosByNegocioId.has(p.negocio_id)) {
        proyectosByNegocioId.set(p.negocio_id, p);
      }
    }

    return rawDocumentos.map(doc => {
      const projId = doc.proyecto_id || doc.negocio_id;
      const contacto =
        (doc.contacto_id ? contactosById.get(doc.contacto_id) : null) ||
        doc.contacto ||
        null;
      const negocio =
        (doc.negocio_id ? negociosById.get(doc.negocio_id) : null) ||
        (projId ? negociosById.get(projId) : null) ||
        doc.negocio ||
        null;
      const proyecto =
        (doc.proyecto_id ? proyectosById.get(doc.proyecto_id) : null) ||
        (doc.negocio_id ? proyectosByNegocioId.get(doc.negocio_id) || proyectosById.get(doc.negocio_id) : null) ||
        doc.proyecto ||
        null;
      return {
        ...doc,
        proyecto_id: doc.proyecto_id || null,
        negocio_id: doc.negocio_id || null,
        contacto,
        negocio,
        proyecto,
      };
    });
  }, [rawDocumentos, includeRelations, contactos, allNegocios, allProyectos]);

  const filteredDocumentos = useMemo(() => {
    const term = !isPaginated && filterSearchTerm && filterSearchTerm.trim() !== ''
      ? normalizeString(filterSearchTerm)
      : '';
    return allDocumentos.filter(doc => {
      if (filterContactoId && doc.contacto_id !== filterContactoId) return false;
      if (hasScopedEntities) {
        const matchesProj = Boolean(doc.proyecto_id && scopedEntityIds.includes(doc.proyecto_id));
        const matchesNeg = Boolean(doc.negocio_id && scopedEntityIds.includes(doc.negocio_id));
        if (!matchesProj && !matchesNeg) return false;
      }

      if (filterTipo && filterTipo !== 'todos') {
        if (filterTipo === 'documentos_comerciales') {
          if (!['presupuesto', 'propuesta', 'brief', 'contrato', 'factura'].includes(doc.tipo)) return false;
        } else if (filterTipo === 'cloud_links') {
          if (!['adjunto_supabase', 'adjunto_drive', 'enlace'].includes(doc.tipo)) return false;
        } else if (filterTipo === 'supabase_storage') {
          if (!doc.storage_path && doc.tipo !== 'adjunto_supabase') return false;
        } else if (doc.tipo !== filterTipo) {
          return false;
        }
      }

      if (filterEstado && filterEstado !== 'todos' && doc.estado !== filterEstado) {
        return false;
      }

      if (term) {
        const inTitle = normalizeString(doc.titulo).includes(term);
        const inNumber = normalizeString(doc.numero_documento).includes(term);
        const inContact = doc.contacto?.nombre ? normalizeString(doc.contacto.nombre).includes(term) : false;
        const inCompany = doc.contacto?.empresa ? normalizeString(doc.contacto.empresa).includes(term) : false;
        const inDeal = doc.negocio?.nombre_proyecto ? normalizeString(doc.negocio.nombre_proyecto).includes(term) : false;
        const inStorage = doc.storage_path ? normalizeString(doc.storage_path).includes(term) : false;
        return inTitle || inNumber || inContact || inCompany || inDeal || inStorage;
      }

      return true;
    });
  }, [allDocumentos, filterContactoId, hasScopedEntities, scopedEntityIds, filterTipo, filterEstado, filterSearchTerm, isPaginated]);

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, filteredDocumentos.length)
    : filteredDocumentos.length;

  const fetchNextPage = infiniteQuery.fetchNextPage;
  const loadMore = useCallback(
    () => (isPaginated ? fetchNextPage() : Promise.resolve(undefined)),
    [isPaginated, fetchNextPage]
  );

  const saveMutation = useMutation({
    mutationFn: async (doc: Partial<Documento>) => {
      return await saveDocumentoStorage(doc);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['documentos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Documento "${data.titulo}" guardado`);
    },
    onError: (err: Error) => {
      error(`Error al guardar documento: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await deleteDocumentoStorage(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documentos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success('Documento eliminado');
    },
    onError: (err: Error) => {
      error(`Error al eliminar documento: ${err.message}`);
    },
  });

  const updateEstadoMutation = useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: 'borrador' | 'enviado' | 'aprobado' | 'rechazado' }) => {
      return await updateDocumentoEstadoStorage(id, estado);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['documentos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Estado actualizado a ${data.estado}`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar estado: ${err.message}`);
    },
  });

  // Estadísticas rápidas unificadas (D-04.2: presupuesto + propuesta)
  const docMetrics = useMemo(() => calculateDocumentMetrics(allDocumentos), [allDocumentos]);

  const stats = useMemo(
    () => ({
      totalCotizado: docMetrics.totalCotizado,
      totalAprobado: docMetrics.totalAprobado,
      totalCotizadoText: docMetrics.totalCotizadoText,
      totalAprobadoText: docMetrics.totalAprobadoText,
      totalPendienteText: docMetrics.totalPendienteText,
      cotizacionesCount: docMetrics.cotizacionesCount,
      aprobadosCount: docMetrics.aprobadosCount,
      pendientesCount: docMetrics.pendientesCount,
      approvalRate: docMetrics.approvalRate,
      totalDocumentos: docMetrics.totalDocumentos,
      totalCloudLinks: docMetrics.cloudLinksCount,
    }),
    [docMetrics]
  );

  return useMemo(
    () => ({
      documentos: filteredDocumentos,
      allDocumentos,
      totalCount,
      hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
      isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
      loadMore,
      isLoading: isPaginated ? infiniteQuery.isLoading : query.isLoading,
      isError: isPaginated ? infiniteQuery.isError : query.isError,
      error: isPaginated ? infiniteQuery.error : query.error,
      refetch: isPaginated ? infiniteQuery.refetch : query.refetch,
      saveDocumento: saveMutation.mutateAsync,
      deleteDocumento: deleteMutation.mutateAsync,
      updateEstado: updateEstadoMutation.mutateAsync,
      isSaving: saveMutation.isPending,
      isDeleting: deleteMutation.isPending,
      stats,
    }),
    [
      filteredDocumentos,
      allDocumentos,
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
      deleteMutation.mutateAsync,
      updateEstadoMutation.mutateAsync,
      saveMutation.isPending,
      deleteMutation.isPending,
      stats,
    ]
  );
}
