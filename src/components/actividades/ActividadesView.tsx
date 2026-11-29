import React, { useState, useMemo, useCallback, useDeferredValue } from 'react';
import { useNotas } from '../../hooks/useNotas';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../hooks/useUnifiedProyectos';
import { useMensajes } from '../../hooks/useMensajes';
import { useReuniones } from '../../hooks/useReuniones';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useTareas } from '../../hooks/useTareas';
import { useHistorial } from '../../hooks/useHistorial';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useAuth } from '../../context/AuthContext';
import { Nota, TipoNota } from '../../types/crm';
import { sanitizeUUID } from '../../lib/utils';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import {
  buildUnifiedTimelineEvents,
  computeTimelineStats,
  filterTimelineEvents,
  TimelineEntity,
} from './timelineBuilder';
import { ActividadesTimelineItem } from './ActividadesTimelineItem';
import { ActividadesNotaModal, ActividadesNotaFormValues } from './ActividadesNotaModal';
import { ActividadesFilterBar } from './ActividadesFilterBar';
import { Activity, Plus, StickyNote } from 'lucide-react';
import { Link } from 'react-router-dom';

export type { UnifiedTimelineEvent } from './timelineBuilder';

const TIMELINE_TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'nota', label: 'Notas' },
  { id: 'llamada', label: 'Llamadas' },
  { id: 'email', label: 'Emails' },
  { id: 'reunion', label: 'Reuniones' },
  { id: 'documento', label: 'Cotizaciones' },
  { id: 'tarea', label: 'Tareas' },
  { id: 'triggers', label: 'Triggers' },
] as const;

export function ActividadesView() {
  const { user, canWrite, canDeleteRecord } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [tipoFilter, setTipoFilter] = useState<string>('todos');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const {
    allNotas,
    totalCount: notasTotalCount,
    hasMore: notasHasMore,
    isLoadingMore: notasLoadingMore,
    loadMore: loadMoreNotas,
    isError: notasError,
    error: notasErrObj,
    refetch: refetchNotas,
    saveNota,
    deleteNota,
    isSaving,
    isDeleting,
  } = useNotas({ searchTerm: debouncedSearchTerm, paginated: true, pageSize: 50 });

  const { allContactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();

  const {
    allMensajes,
    totalCount: mensajesTotalCount,
    hasMore: mensajesHasMore,
    isLoadingMore: mensajesLoadingMore,
    loadMore: loadMoreMensajes,
    isError: mensajesError,
    error: mensajesErrObj,
    refetch: refetchMensajes,
  } = useMensajes(undefined, { paginated: true, pageSize: 50, searchTerm: debouncedSearchTerm });

  const { reuniones, isError: reunionesError, error: reunionesErrObj, refetch: refetchReuniones } = useReuniones();

  const {
    allDocumentos,
    totalCount: docsTotalCount,
    hasMore: docsHasMore,
    isLoadingMore: docsLoadingMore,
    loadMore: loadMoreDocs,
    isError: docsError,
    error: docsErrObj,
    refetch: refetchDocs,
  } = useDocumentos({
    searchTerm: debouncedSearchTerm,
    paginated: true,
    pageSize: 50,
    includeRelations: false,
  });

  const {
    tareas,
    totalCount: tareasTotalCount,
    hasMore: tareasHasMore,
    isLoadingMore: tareasLoadingMore,
    loadMore: loadMoreTareas,
    isError: tareasError,
    error: tareasErrObj,
    refetch: refetchTareas,
  } = useTareas({ searchTerm: debouncedSearchTerm, paginated: true, pageSize: 50 });

  const { data: historialEtapas = [], isError: histError, error: histErrObj, refetch: refetchHist } = useHistorial();

  const hasTimelineError = notasError || mensajesError || reunionesError || docsError || tareasError || histError;
  const timelineError = notasErrObj || mensajesErrObj || reunionesErrObj || docsErrObj || tareasErrObj || histErrObj;
  const refetchTimeline = useCallback(() => {
    void refetchNotas();
    void refetchMensajes();
    void refetchReuniones();
    void refetchDocs();
    void refetchTareas();
    void refetchHist();
  }, [refetchNotas, refetchMensajes, refetchReuniones, refetchDocs, refetchTareas, refetchHist]);

  const hasMoreTimeline = Boolean(notasHasMore || mensajesHasMore || docsHasMore || tareasHasMore);
  const isLoadingMoreTimeline = Boolean(notasLoadingMore || mensajesLoadingMore || docsLoadingMore || tareasLoadingMore);
  const handleLoadMoreTimeline = useCallback(async () => {
    await Promise.all([
      notasHasMore ? loadMoreNotas() : Promise.resolve(),
      mensajesHasMore ? loadMoreMensajes() : Promise.resolve(),
      docsHasMore ? loadMoreDocs() : Promise.resolve(),
      tareasHasMore ? loadMoreTareas() : Promise.resolve(),
    ]);
  }, [notasHasMore, loadMoreNotas, mensajesHasMore, loadMoreMensajes, docsHasMore, loadMoreDocs, tareasHasMore, loadMoreTareas]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialTipo, setModalInitialTipo] = useState<TipoNota>('nota');
  const [editingNota, setEditingNota] = useState<Nota | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const activeContactos = useMemo(() => allContactos.filter(c => !c.archivado), [allContactos]);

  const contactosMap = useMemo(() => {
    const map = new Map<string, (typeof allContactos)[0]>();
    allContactos.forEach(c => map.set(c.id, c));
    return map;
  }, [allContactos]);

  const negociosMap = useMemo(() => {
    const map = new Map<string, TimelineEntity>();
    allProyectosYNegocios.forEach(n => map.set(n.id, n));
    return map;
  }, [allProyectosYNegocios]);

  const unifiedEvents = useMemo(
    () =>
      buildUnifiedTimelineEvents({
        allNotas,
        allMensajes,
        reuniones,
        allDocumentos,
        tareas,
        historialEtapas,
        contactosMap,
        negociosMap,
      }),
    [allNotas, allMensajes, reuniones, allDocumentos, tareas, historialEtapas, contactosMap, negociosMap]
  );

  const stats = useMemo(() => computeTimelineStats(unifiedEvents), [unifiedEvents]);

  const filtered = useMemo(
    () =>
      filterTimelineEvents(unifiedEvents, {
        tipoFilter,
        searchTerm: deferredSearchTerm,
        dateFrom,
        dateTo,
        contactosMap,
        negociosMap,
      }),
    [unifiedEvents, tipoFilter, deferredSearchTerm, dateFrom, dateTo, contactosMap, negociosMap]
  );

  const estimatedTotalEvents = useMemo(() => {
    const pagedSum =
      (notasTotalCount ?? allNotas.length) +
      (mensajesTotalCount ?? allMensajes.length) +
      (docsTotalCount ?? allDocumentos.length) +
      (tareasTotalCount ?? tareas.length) +
      reuniones.length +
      historialEtapas.length;
    return Math.max(filtered.length, pagedSum);
  }, [
    notasTotalCount,
    allNotas.length,
    mensajesTotalCount,
    allMensajes.length,
    docsTotalCount,
    allDocumentos.length,
    tareasTotalCount,
    tareas.length,
    reuniones.length,
    historialEtapas.length,
    filtered.length,
  ]);

  const handleOpenCreate = useCallback(
    (initialTipo: TipoNota = 'nota') => {
      if (!canWrite) return;
      setEditingNota(null);
      setModalInitialTipo(initialTipo);
      setIsModalOpen(true);
    },
    [canWrite]
  );

  const handleOpenCreateNota = useCallback(() => {
    handleOpenCreate('nota');
  }, [handleOpenCreate]);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handleCloseDeleteModal = useCallback(() => {
    setDeleteTargetId(null);
  }, []);

  const handleOpenEdit = useCallback(
    (n: Nota) => {
      if (!canWrite) return;
      setEditingNota(n);
      setIsModalOpen(true);
    },
    [canWrite]
  );

  const handleSaveNotaForm = useCallback(
    async (values: ActividadesNotaFormValues) => {
      if (!values.titulo.trim()) return;

      const linkIds = resolveEntityLinkIds(
        values.negocioId,
        allProyectosYNegocios,
        editingNota ? { negocio_id: editingNota.negocio_id, proyecto_id: editingNota.proyecto_id } : undefined
      );

      try {
        await saveNota({
          ...(editingNota?.id ? { id: editingNota.id } : {}),
          tipo: values.tipo,
          direccion: values.tipo === 'llamada' ? values.direccion : null,
          titulo: values.titulo.trim(),
          descripcion: values.descripcion.trim() || null,
          contacto_id: values.contactoId || null,
          ...linkIds,
          responsable: editingNota?.responsable || user?.email || null,
          responsable_id: sanitizeUUID(editingNota?.responsable_id ?? user?.id),
          fecha: editingNota?.fecha || new Date().toISOString(),
          completada: true,
        });
        setIsModalOpen(false);
      } catch {
        // Error toast handled in useNotas
      }
    },
    [allProyectosYNegocios, editingNota, saveNota, user]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTargetId) return;
    try {
      await deleteNota(deleteTargetId);
      setDeleteTargetId(null);
    } catch {
      // Error toast handled in useNotas
    }
  }, [deleteTargetId, deleteNota]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
            <Activity className="w-4 h-4 text-accent" />
            <span>Línea de Tiempo 360° Unificada</span>
          </h1>
          <span className="px-2 py-0.5 rounded-md bg-inset border border-line text-2xs font-medium text-muted tabular-nums">
            {unifiedEvents.length} eventos
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/notas"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface border border-line hover:border-line-strong rounded-md transition-colors"
          >
            <StickyNote className="w-3.5 h-3.5 text-accent" />
            <span>Ver Vista de Notas</span>
          </Link>
          <button
            onClick={handleOpenCreateNota}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar Nota o Llamada</span>
          </button>
        </div>
      </div>

      {hasTimelineError && (
        <QueryErrorBanner
          title="No se pudieron cargar todos los eventos de la línea de tiempo."
          error={timelineError}
          onRetry={refetchTimeline}
        />
      )}

      <ActividadesFilterBar
        stats={stats}
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        tipoFilter={tipoFilter}
        onTipoFilterChange={setTipoFilter}
        tabs={TIMELINE_TABS}
      />

      {filtered.length === 0 ? (
        <div className="py-12 px-4 rounded-lg bg-surface border border-dashed border-line text-center space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-inset border border-line flex items-center justify-center mx-auto text-muted">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
              No se encontraron eventos en la línea de tiempo
            </h3>
            <p className="text-xs text-muted max-w-sm mx-auto mt-1">
              {searchTerm || tipoFilter !== 'todos'
                ? 'No hay actividades coincidentes con los filtros aplicados.'
                : 'Aún no hay actividad registrada. Envía un mensaje en el Inbox o registra una nota.'}
            </p>
          </div>
          <button
            onClick={handleOpenCreateNota}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="px-3 py-1.5 rounded-md bg-accent text-white text-xs font-semibold hover:bg-accent-hover transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar primera nota o llamada</span>
          </button>
        </div>
      ) : (
        <div className="relative pl-5 sm:pl-7 space-y-2.5 before:absolute before:left-2.5 sm:before:left-3 before:top-2.5 before:bottom-2.5 before:w-px before:bg-line">
          {filtered.map(evt => (
            <ActividadesTimelineItem
              key={evt.id}
              event={evt}
              contactosMap={contactosMap}
              negociosMap={negociosMap}
              canWrite={canWrite}
              canDeleteRecord={canDeleteRecord}
              onEditNota={handleOpenEdit}
              onDeleteNota={setDeleteTargetId}
            />
          ))}
        </div>
      )}

      {filtered.length > 0 && (
        <LoadMoreBar
          loadedCount={filtered.length}
          totalCount={estimatedTotalEvents}
          hasMore={hasMoreTimeline}
          isLoadingMore={isLoadingMoreTimeline}
          onLoadMore={handleLoadMoreTimeline}
          itemLabel="eventos"
        />
      )}

      {isModalOpen && (
        <ActividadesNotaModal
          key={editingNota?.id ?? `new-${modalInitialTipo}`}
          isOpen={isModalOpen}
          editingNota={editingNota}
          initialTipo={modalInitialTipo}
          activeContactos={activeContactos}
          allProyectosYNegocios={allProyectosYNegocios}
          isSaving={isSaving}
          onClose={handleCloseModal}
          onSubmit={handleSaveNotaForm}
        />
      )}

      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar Registro de Nota o Llamada?"
        message="Esta acción no se puede deshacer. El registro se eliminará permanentemente de la bitácora y la línea de tiempo."
        confirmText="Eliminar Registro"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
