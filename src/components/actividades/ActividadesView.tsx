import React, { useState, useMemo } from 'react';
import { useNotas } from '../../hooks/useNotas';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../hooks/useUnifiedProyectos';
import { useMensajes } from '../../hooks/useMensajes';
import { useReuniones } from '../../hooks/useReuniones';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useTareas } from '../../hooks/useTareas';
import { useHistorial } from '../../hooks/useHistorial';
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
import { ActividadesNotaModal } from './ActividadesNotaModal';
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
  { id: 'triggers', label: 'Triggers ⚡' },
] as const;

export function ActividadesView() {
  const { user, canWrite, canDeleteRecord } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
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
  } = useNotas({ searchTerm, paginated: true, pageSize: 50 });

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
  } = useMensajes(undefined, { paginated: true, pageSize: 50, searchTerm });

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
  } = useDocumentos({ searchTerm, paginated: true, pageSize: 50 });

  const {
    tareas,
    totalCount: tareasTotalCount,
    hasMore: tareasHasMore,
    isLoadingMore: tareasLoadingMore,
    loadMore: loadMoreTareas,
    isError: tareasError,
    error: tareasErrObj,
    refetch: refetchTareas,
  } = useTareas({ searchTerm, paginated: true, pageSize: 50 });

  const { data: historialEtapas = [], isError: histError, error: histErrObj, refetch: refetchHist } = useHistorial();

  const hasTimelineError = notasError || mensajesError || reunionesError || docsError || tareasError || histError;
  const timelineError = notasErrObj || mensajesErrObj || reunionesErrObj || docsErrObj || tareasErrObj || histErrObj;
  const refetchTimeline = () => {
    void refetchNotas();
    void refetchMensajes();
    void refetchReuniones();
    void refetchDocs();
    void refetchTareas();
    void refetchHist();
  };

  const hasMoreTimeline = Boolean(notasHasMore || mensajesHasMore || docsHasMore || tareasHasMore);
  const isLoadingMoreTimeline = Boolean(notasLoadingMore || mensajesLoadingMore || docsLoadingMore || tareasLoadingMore);
  const handleLoadMoreTimeline = async () => {
    await Promise.all([
      notasHasMore ? loadMoreNotas() : Promise.resolve(),
      mensajesHasMore ? loadMoreMensajes() : Promise.resolve(),
      docsHasMore ? loadMoreDocs() : Promise.resolve(),
      tareasHasMore ? loadMoreTareas() : Promise.resolve(),
    ]);
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNota, setEditingNota] = useState<Nota | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [formTipo, setFormTipo] = useState<TipoNota>('nota');
  const [formDireccion, setFormDireccion] = useState<'entrante' | 'saliente'>('saliente');
  const [formTitulo, setFormTitulo] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formContactoId, setFormContactoId] = useState('');
  const [formNegocioId, setFormNegocioId] = useState('');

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
        searchTerm,
        dateFrom,
        dateTo,
        contactosMap,
        negociosMap,
      }),
    [unifiedEvents, tipoFilter, searchTerm, dateFrom, dateTo, contactosMap, negociosMap]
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

  const handleOpenCreate = (initialTipo: TipoNota = 'nota') => {
    if (!canWrite) return;
    setEditingNota(null);
    setFormTipo(initialTipo);
    setFormDireccion('saliente');
    setFormTitulo('');
    setFormDescripcion('');
    setFormContactoId('');
    setFormNegocioId('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (n: Nota) => {
    if (!canWrite) return;
    setEditingNota(n);
    setFormTipo((n.tipo as TipoNota) || 'nota');
    setFormDireccion(n.direccion === 'entrante' || n.direccion === 'inbound' ? 'entrante' : 'saliente');
    setFormTitulo(n.titulo || '');
    setFormDescripcion(n.descripcion || '');
    setFormContactoId(n.contacto_id || '');
    const projId = n.proyecto_id;
    const negId = n.negocio_id;
    const matchedId =
      (projId && allProyectosYNegocios.some(e => e.id === projId) ? projId : null) ||
      (negId && allProyectosYNegocios.some(e => e.id === negId) ? negId : null) ||
      projId ||
      negId ||
      '';
    setFormNegocioId(matchedId);
    setIsModalOpen(true);
  };

  const handleSaveNotaForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitulo.trim()) return;

    const linkIds = resolveEntityLinkIds(
      formNegocioId,
      allProyectosYNegocios,
      editingNota ? { negocio_id: editingNota.negocio_id, proyecto_id: editingNota.proyecto_id } : undefined
    );

    try {
      await saveNota({
        ...(editingNota?.id ? { id: editingNota.id } : {}),
        tipo: formTipo,
        direccion: formTipo === 'llamada' ? formDireccion : null,
        titulo: formTitulo.trim(),
        descripcion: formDescripcion.trim() || null,
        contacto_id: formContactoId || null,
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
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteNota(deleteTargetId);
      setDeleteTargetId(null);
    } catch {
      // Error toast handled in useNotas
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-[#ff5500]/10 border border-[#ff5500]/20 text-[#ff5500]">
                
              </span>
              Línea de Tiempo 360° Unificada
            </h1><span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-[#ff5500]/10 text-[#ff5500] border border-[#ff5500]/20">
              {unifiedEvents.length} eventos consolidados
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/notas"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 rounded-xl transition-colors shadow-2xs"
          >
            <StickyNote className="w-4 h-4 text-[#ff5500]" />
            <span>Ver Vista de Notas</span>
          </Link>
          <button
            onClick={() => handleOpenCreate('nota')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#ff5500]"
          >
            <Plus className="w-4 h-4" />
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
        <div className="py-16 px-4 rounded-2xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#1b1e2a] flex items-center justify-center mx-auto text-slate-400 dark:text-zinc-500">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              No se encontraron eventos en la línea de tiempo
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mt-1">
              {searchTerm || tipoFilter !== 'todos'
                ? 'No hay actividades coincidentes con los filtros aplicados.'
                : 'Aún no hay actividad registrada. Envía un mensaje en el Inbox o registra una nota.'}
            </p>
          </div>
          <button
            onClick={() => handleOpenCreate('nota')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="px-4 py-2 rounded-xl bg-[#ff5500] text-white text-xs font-semibold hover:bg-[#e64d00] transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#ff5500]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar primera nota o llamada</span>
          </button>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8 space-y-4 before:absolute before:left-3 sm:before:left-3.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-[#1f222d]">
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

      <ActividadesNotaModal
        isOpen={isModalOpen}
        editingNota={editingNota}
        formTipo={formTipo}
        formDireccion={formDireccion}
        formTitulo={formTitulo}
        formDescripcion={formDescripcion}
        formContactoId={formContactoId}
        formNegocioId={formNegocioId}
        activeContactos={activeContactos}
        allProyectosYNegocios={allProyectosYNegocios}
        isSaving={isSaving}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveNotaForm}
        onChangeTipo={setFormTipo}
        onChangeDireccion={setFormDireccion}
        onChangeTitulo={setFormTitulo}
        onChangeDescripcion={setFormDescripcion}
        onChangeContactoId={setFormContactoId}
        onChangeNegocioId={setFormNegocioId}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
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
