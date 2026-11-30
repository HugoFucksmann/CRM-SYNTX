import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useTareas } from '../../hooks/useTareas';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos } from '../../hooks/useUnifiedProyectos';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { EstadoTarea, PrioridadTarea, Tarea } from '../../types/crm';
import { normalizeString, parseLocalDate, isTaskOpen, isTaskClosed, safeGetStorage, safeSetStorage } from '../../lib/utils';
import { calculateTaskCompletionRate, filterActiveTasks } from '../../lib/documentMetrics';
import { useAuth } from '../../context/AuthContext';
import { TareaModal } from './TareaModal';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { TareasKpiStrip, TaskCategoryFilter } from './TareasKpiStrip';
import { TareasCollection, TaskEntityLink } from './TareasCollection';
import { isDueToday, isOverdue } from './tareasHelpers';
import { CheckSquare, Plus, Search, List, LayoutGrid } from 'lucide-react';

type ViewMode = 'lista' | 'grid';

const PRIORITY_ORDER: Record<PrioridadTarea, number> = {
  urgente: 0,
  alta: 1,
  media: 2,
  baja: 3,
};

export function TareasView() {
  const { canWrite, canDeleteRecord } = useAuth();
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 200);
  const [categoryFilter, setCategoryFilter] = useState<TaskCategoryFilter>('todas');
  const [statusFilter, setStatusFilter] = useState<EstadoTarea | 'todas'>('todas');
  const [priorityFilter, setPriorityFilter] = useState<PrioridadTarea | 'todas'>('todas');
  const [sortBy, setSortBy] = useState<'recientes' | 'vencimiento' | 'prioridad'>('recientes');

  const {
    tareas,
    totalCount,
    hasMore,
    isLoadingMore,
    loadMore,
    isError,
    error: tareasError,
    refetch,
    toggleComplete,
    deleteTarea,
    deleteMultipleTareas,
    updateMultipleTareas,
    saveTarea,
    isSaving,
    isDeleting,
    isDeletingMultiple,
    isUpdatingMultiple,
  } = useTareas({
    estado: statusFilter,
    prioridad: priorityFilter,
    searchTerm: debouncedSearchTerm,
    paginated: true,
    pageSize: 50,
  });
  const { tareas: summaryTareas } = useTareas({ summaryOnly: true });
  const { allContactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();
  const activeContactos = useMemo(() => allContactos.filter(c => !c.archivado), [allContactos]);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = safeGetStorage('crm_tareas_view_mode');
    return saved === 'grid' ? 'grid' : 'lista';
  });

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    safeSetStorage('crm_tareas_view_mode', mode);
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTarea, setEditingTarea] = useState<Tarea | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  const tareasByIdMap = useMemo(() => {
    const map = new Map<string, Tarea>();
    tareas.forEach(t => map.set(t.id, t));
    return map;
  }, [tareas]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedTaskIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleBulkComplete = useCallback(async () => {
    const pendingIds = Array.from(selectedTaskIds).filter(id => isTaskOpen(tareasByIdMap.get(id)));
    try {
      if (pendingIds.length > 0) {
        await updateMultipleTareas({
          ids: pendingIds,
          updates: {
            estado: 'completada',
            completed_at: new Date().toISOString(),
          },
          successMessage: `${pendingIds.length} tareas completadas`,
        });
      }
      if (isMountedRef.current) {
        setSelectedTaskIds(new Set());
      }
    } catch {
      // Error toast handled in useTareas
    }
  }, [selectedTaskIds, tareasByIdMap, updateMultipleTareas]);

  const handleBulkPostpone = useCallback(async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    const pendingIds = Array.from(selectedTaskIds).filter(id => isTaskOpen(tareasByIdMap.get(id)));
    try {
      if (pendingIds.length > 0) {
        await updateMultipleTareas({
          ids: pendingIds,
          updates: { fecha_vencimiento: tomorrowDate },
          successMessage: `${pendingIds.length} tareas pospuestas a mañana`,
        });
      }
      if (isMountedRef.current) {
        setSelectedTaskIds(new Set());
      }
    } catch {
      // Error toast handled in useTareas
    }
  }, [selectedTaskIds, tareasByIdMap, updateMultipleTareas]);

  const contactosMap = useMemo(() => {
    const map = new Map<string, (typeof allContactos)[0]>();
    allContactos.forEach(c => map.set(c.id, c));
    return map;
  }, [allContactos]);

  const negociosMap = useMemo(() => {
    const map = new Map<string, TaskEntityLink>();
    allProyectosYNegocios.forEach(n => map.set(n.id, n));
    return map;
  }, [allProyectosYNegocios]);

  const stats = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayStartMs = todayStart.getTime();

    const kpiSource = summaryTareas.length > 0 ? summaryTareas : tareas;
    const kpiActiveTasks = filterActiveTasks(kpiSource);
    let pendientes = 0;
    let enProgreso = 0;
    let urgentes = 0;
    let completadas = 0;
    for (const t of kpiActiveTasks) {
      if (t.estado === 'pendiente') pendientes++;
      else if (t.estado === 'en_progreso') enProgreso++;
      else if (t.estado === 'completada') completadas++;
      if ((t.prioridad === 'urgente' || t.prioridad === 'alta') && isTaskOpen(t)) {
        urgentes++;
      }
    }

    let hoyCount = 0;
    let comercialCount = 0;
    let devCount = 0;
    let generalCount = 0;
    let vencidasCount = 0;
    for (const t of tareas) {
      if (t.estado === 'cancelada') continue;
      const open = isTaskOpen(t);
      if (
        open &&
        (isDueToday(t.fecha_vencimiento, now) ||
          isOverdue(t.fecha_vencimiento, false, todayStartMs) ||
          t.prioridad === 'urgente')
      ) {
        hoyCount++;
      }
      if (t.tipo_tarea === 'comercial') comercialCount++;
      else if (t.tipo_tarea === 'desarrollo') devCount++;
      else generalCount++;
      if (isOverdue(t.fecha_vencimiento, isTaskClosed(t), todayStartMs)) {
        vencidasCount++;
      }
    }

    return {
      total: kpiActiveTasks.length,
      pendientes,
      enProgreso,
      urgentes,
      hoyCount,
      comercialCount,
      devCount,
      generalCount,
      vencidasCount,
      completadas,
      porcentajeCompletadas: calculateTaskCompletionRate(kpiSource),
    };
  }, [summaryTareas, tareas]);

  const canBulkDelete = useMemo(() => {
    if (selectedTaskIds.size === 0) return false;
    return Array.from(selectedTaskIds).every(tid => canDeleteRecord(tareasByIdMap.get(tid)?.created_by));
  }, [selectedTaskIds, canDeleteRecord, tareasByIdMap]);

  const filteredTareas = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayStartMs = todayStart.getTime();
    const term = debouncedSearchTerm ? normalizeString(debouncedSearchTerm) : '';

    const list = tareas.filter(t => {
      if (categoryFilter === 'hoy') {
        const isFocus =
          isTaskOpen(t) &&
          (isDueToday(t.fecha_vencimiento, now) ||
            isOverdue(t.fecha_vencimiento, false, todayStartMs) ||
            t.prioridad === 'urgente');
        if (!isFocus) return false;
      } else if (categoryFilter === 'comercial') {
        if (t.tipo_tarea !== 'comercial') return false;
      } else if (categoryFilter === 'desarrollo') {
        if (t.tipo_tarea !== 'desarrollo') return false;
      } else if (categoryFilter === 'general') {
        if (t.tipo_tarea && t.tipo_tarea !== 'general') return false;
      } else if (categoryFilter === 'vencidas') {
        if (!isOverdue(t.fecha_vencimiento, isTaskClosed(t), todayStartMs)) return false;
      }

      if (statusFilter !== 'todas' && t.estado !== statusFilter) return false;
      if (priorityFilter !== 'todas' && t.prioridad !== priorityFilter) return false;
      if (!term) return true;
      const inTitle = normalizeString(t.titulo).includes(term);
      const inDesc = normalizeString(t.descripcion || '').includes(term);
      const contact = t.contacto || (t.contacto_id ? contactosMap.get(t.contacto_id) : null);
      const inContact = contact ? normalizeString(contact.nombre).includes(term) : false;
      const deal = t.negocio || (t.negocio_id ? negociosMap.get(t.negocio_id) : null);
      const inDeal = deal ? normalizeString(deal.nombre_proyecto).includes(term) : false;
      return inTitle || inDesc || inContact || inDeal;
    });

    if (sortBy === 'vencimiento') {
      const dueMap = new Map<string, number | null>();
      for (const item of list) {
        const d = parseLocalDate(item.fecha_vencimiento);
        dueMap.set(item.id, d ? d.getTime() : null);
      }
      return list.sort((a, b) => {
        const da = dueMap.get(a.id) ?? null;
        const db = dueMap.get(b.id) ?? null;
        if (da === null && db === null) return 0;
        if (da === null) return 1;
        if (db === null) return -1;
        return da - db;
      });
    }
    if (sortBy === 'prioridad') {
      return list.sort((a, b) => PRIORITY_ORDER[a.prioridad] - PRIORITY_ORDER[b.prioridad]);
    }
    const createdMap = new Map<string, number>();
    for (const item of list) {
      const t = new Date(item.created_at).getTime();
      createdMap.set(item.id, Number.isNaN(t) ? 0 : t);
    }
    return list.sort((a, b) => (createdMap.get(b.id) ?? 0) - (createdMap.get(a.id) ?? 0));
  }, [tareas, categoryFilter, statusFilter, priorityFilter, debouncedSearchTerm, sortBy, contactosMap, negociosMap]);

  const handleToggleComplete = useCallback(
    (id: string, completed: boolean) => toggleComplete({ id, completed }),
    [toggleComplete]
  );

  const handleOpenCreate = useCallback(() => {
    setEditingTarea(null);
    setIsModalOpen(true);
  }, []);

  const handleEditTarea = useCallback((t: Tarea) => {
    setEditingTarea(t);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => setIsModalOpen(false), []);
  const handleCloseDelete = useCallback(() => setDeleteTargetId(null), []);
  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTargetId) return;
    try {
      await deleteTarea(deleteTargetId);
      if (isMountedRef.current) {
        setDeleteTargetId(null);
      }
    } catch {
      // Error toast handled in useTareas; keep modal open
    }
  }, [deleteTargetId, deleteTarea]);

  const handleOpenBulkDelete = useCallback(() => setShowBulkDeleteModal(true), []);
  const handleCloseBulkDelete = useCallback(() => setShowBulkDeleteModal(false), []);
  const handleConfirmBulkDelete = useCallback(async () => {
    const ids = Array.from(selectedTaskIds);
    try {
      if (ids.length > 0) {
        await deleteMultipleTareas(ids);
      }
      if (isMountedRef.current) {
        setSelectedTaskIds(new Set());
        setShowBulkDeleteModal(false);
      }
    } catch {
      // Error toast handled in useTareas; keep modal open
    }
  }, [selectedTaskIds, deleteMultipleTareas]);

  const totalDisplayCount = totalCount ?? tareas.length;

  return (
    <div className="space-y-3">
      {/* Top Header & Overview */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            Gestor de Tareas
          </h1>
          <span className="px-2 py-0.5 rounded-md bg-inset border border-line text-2xs font-medium text-muted tabular-nums">
            {totalDisplayCount} {totalDisplayCount === 1 ? 'tarea' : 'tareas'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-lg bg-inset border border-line">
            <button
              onClick={() => handleViewModeChange('lista')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'lista'
                  ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                  : 'text-muted hover:text-slate-800 dark:hover:text-zinc-200 border border-transparent'
              }`}
              title="Vista de Lista"
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
            <button
              onClick={() => handleViewModeChange('grid')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                  : 'text-muted hover:text-slate-800 dark:hover:text-zinc-200 border border-transparent'
              }`}
              title="Vista en Cuadrícula (Grid)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <button
            onClick={handleOpenCreate}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Tarea</span>
          </button>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title="Error al cargar las tareas."
          error={tareasError}
          onRetry={refetch}
        />
      )}

      <TareasKpiStrip
        stats={stats}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 p-2.5 rounded-lg bg-surface border border-line">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por título, mensaje adjunto, contacto o proyecto..."
            className="w-full pl-8.5 pr-3 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as EstadoTarea | 'todas')}
            className="px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
          >
            <option value="todas">Todos los estados</option>
            <option value="pendiente">Pendientes</option>
            <option value="en_progreso">En Progreso</option>
            <option value="completada">Completadas</option>
            <option value="cancelada">Canceladas</option>
          </select>

          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value as PrioridadTarea | 'todas')}
            className="px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
          >
            <option value="todas">Todas las prioridades</option>
            <option value="urgente">Urgente</option>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'recientes' | 'vencimiento' | 'prioridad')}
            className="px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
          >
            <option value="recientes">Más recientes</option>
            <option value="vencimiento">Por fecha de vencimiento</option>
            <option value="prioridad">Por nivel de prioridad</option>
          </select>
        </div>
      </div>

      {filteredTareas.length === 0 ? (
        <div className="py-12 px-4 rounded-lg bg-surface border border-dashed border-line text-center space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-inset border border-line flex items-center justify-center mx-auto text-muted">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
              No se encontraron tareas
            </h3>
            <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
              {debouncedSearchTerm || statusFilter !== 'todas' || priorityFilter !== 'todas'
                ? 'Prueba ajustando los filtros de búsqueda o el estado seleccionado.'
                : 'No tienes tareas registradas actualmente. Crea la primera para comenzar.'}
            </p>
          </div>
          <button
            onClick={handleOpenCreate}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear nueva tarea</span>
          </button>
        </div>
      ) : (
        <TareasCollection
          viewMode={viewMode}
          tareas={filteredTareas}
          contactosMap={contactosMap}
          negociosMap={negociosMap}
          selectedTaskIds={selectedTaskIds}
          canWrite={canWrite}
          canDeleteRecord={canDeleteRecord}
          canBulkDelete={canBulkDelete}
          isUpdatingMultiple={isUpdatingMultiple}
          onToggleSelect={handleToggleSelect}
          onToggleComplete={handleToggleComplete}
          onEdit={handleEditTarea}
          onDelete={setDeleteTargetId}
          onBulkPostpone={handleBulkPostpone}
          onBulkComplete={handleBulkComplete}
          onOpenBulkDelete={handleOpenBulkDelete}
        />
      )}

      {(filteredTareas.length > 0 || hasMore) && (
        <LoadMoreBar
          loadedCount={filteredTareas.length}
          totalCount={totalCount}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={loadMore}
          itemLabel="tareas"
        />
      )}

      <TareaModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSave={saveTarea}
        initialData={editingTarea}
        contactos={activeContactos}
        negocios={allProyectosYNegocios}
        isSaving={isSaving}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={handleCloseDelete}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar Tarea?"
        message="Esta acción no se puede deshacer. La tarea será eliminada permanentemente del sistema."
        confirmText="Eliminar Tarea"
        variant="danger"
        isLoading={isDeleting}
      />

      <ConfirmationModal
        isOpen={showBulkDeleteModal}
        onClose={handleCloseBulkDelete}
        onConfirm={handleConfirmBulkDelete}
        title="¿Eliminar tareas seleccionadas?"
        message={`Se eliminarán permanentemente ${selectedTaskIds.size} tareas seleccionadas. Esta acción no se puede deshacer.`}
        confirmText="Eliminar Seleccionadas"
        variant="danger"
        isLoading={isDeletingMultiple}
      />
    </div>
  );
}
