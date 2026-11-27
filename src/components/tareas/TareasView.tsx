import React, { useState, useMemo } from 'react';
import { useTareas } from '../../hooks/useTareas';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos } from '../../hooks/useUnifiedProyectos';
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

export function TareasView() {
  const { canWrite, canDeleteRecord } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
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
    searchTerm,
    paginated: true,
    pageSize: 50,
  });
  const { allContactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();
  const activeContactos = useMemo(() => allContactos.filter(c => !c.archivado), [allContactos]);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = safeGetStorage('crm_tareas_view_mode');
    return saved === 'grid' ? 'grid' : 'lista';
  });

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    safeSetStorage('crm_tareas_view_mode', mode);
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTarea, setEditingTarea] = useState<Tarea | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  const handleToggleSelect = (id: string) => {
    setSelectedTaskIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkComplete = async () => {
    const pendingIds = Array.from(selectedTaskIds).filter(id => {
      const t = tareas.find(x => x.id === id);
      return isTaskOpen(t);
    });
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
    setSelectedTaskIds(new Set());
  };

  const handleBulkPostpone = async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    const pendingIds = Array.from(selectedTaskIds).filter(id => {
      const t = tareas.find(x => x.id === id);
      return isTaskOpen(t);
    });
    if (pendingIds.length > 0) {
      await updateMultipleTareas({
        ids: pendingIds,
        updates: { fecha_vencimiento: tomorrowDate },
        successMessage: `${pendingIds.length} tareas pospuestas a mañana`,
      });
    }
    setSelectedTaskIds(new Set());
  };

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
    const activeTasks = filterActiveTasks(tareas);
    return {
      total: activeTasks.length,
      pendientes: activeTasks.filter(t => t.estado === 'pendiente').length,
      enProgreso: activeTasks.filter(t => t.estado === 'en_progreso').length,
      urgentes: activeTasks.filter(t => (t.prioridad === 'urgente' || t.prioridad === 'alta') && isTaskOpen(t)).length,
      hoyCount: activeTasks.filter(t => isTaskOpen(t) && (isDueToday(t.fecha_vencimiento) || isOverdue(t.fecha_vencimiento, false))).length,
      comercialCount: activeTasks.filter(t => t.tipo_tarea === 'comercial').length,
      devCount: activeTasks.filter(t => t.tipo_tarea === 'desarrollo').length,
      generalCount: activeTasks.filter(t => !t.tipo_tarea || t.tipo_tarea === 'general').length,
      vencidasCount: activeTasks.filter(t => isOverdue(t.fecha_vencimiento, isTaskClosed(t))).length,
      completadas: activeTasks.filter(t => t.estado === 'completada').length,
      porcentajeCompletadas: calculateTaskCompletionRate(tareas),
    };
  }, [tareas]);

  const canBulkDelete =
    selectedTaskIds.size > 0 &&
    Array.from(selectedTaskIds).every(tid => canDeleteRecord(tareas.find(x => x.id === tid)?.created_by));

  const filteredTareas = useMemo(() => {
    const list = tareas.filter(t => {
      if (categoryFilter === 'hoy') {
        const isToday = isDueToday(t.fecha_vencimiento);
        const isPastDuePending = isOverdue(t.fecha_vencimiento, isTaskClosed(t));
        if (!isToday && !isPastDuePending && t.prioridad !== 'urgente') return false;
      } else if (categoryFilter === 'comercial') {
        if (t.tipo_tarea !== 'comercial') return false;
      } else if (categoryFilter === 'desarrollo') {
        if (t.tipo_tarea !== 'desarrollo') return false;
      } else if (categoryFilter === 'general') {
        if (t.tipo_tarea && t.tipo_tarea !== 'general') return false;
      } else if (categoryFilter === 'vencidas') {
        if (!isOverdue(t.fecha_vencimiento, isTaskClosed(t))) return false;
      }

      if (statusFilter !== 'todas' && t.estado !== statusFilter) return false;
      if (priorityFilter !== 'todas' && t.prioridad !== priorityFilter) return false;
      if (!searchTerm) return true;
      const term = normalizeString(searchTerm);
      const inTitle = normalizeString(t.titulo).includes(term);
      const inDesc = normalizeString(t.descripcion || '').includes(term);
      const contact = t.contacto || (t.contacto_id ? contactosMap.get(t.contacto_id) : null);
      const inContact = contact ? normalizeString(contact.nombre).includes(term) : false;
      const deal = t.negocio || (t.negocio_id ? negociosMap.get(t.negocio_id) : null);
      const inDeal = deal ? normalizeString(deal.nombre_proyecto).includes(term) : false;
      return inTitle || inDesc || inContact || inDeal;
    });

    return list.sort((a, b) => {
      if (sortBy === 'vencimiento') {
        const da = parseLocalDate(a.fecha_vencimiento);
        const db = parseLocalDate(b.fecha_vencimiento);
        if (!da && !db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return da.getTime() - db.getTime();
      }
      if (sortBy === 'prioridad') {
        const pOrder: Record<PrioridadTarea, number> = { urgente: 0, alta: 1, media: 2, baja: 3 };
        return pOrder[a.prioridad] - pOrder[b.prioridad];
      }
      const tb = new Date(b.created_at).getTime();
      const ta = new Date(a.created_at).getTime();
      return (isNaN(tb) ? 0 : tb) - (isNaN(ta) ? 0 : ta);
    });
  }, [tareas, categoryFilter, statusFilter, priorityFilter, searchTerm, sortBy, contactosMap, negociosMap]);

  const totalDisplayCount = totalCount ?? tareas.length;

  return (
    <div className="space-y-5">
      {/* Top Header & Overview */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              Gestor de Tareas
            </h1><span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-[#ff5500]/10 text-[#ff5500] border border-[#ff5500]/20">
              {totalDisplayCount} {totalDisplayCount === 1 ? 'tarea' : 'tareas'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
            <button
              onClick={() => handleViewModeChange('lista')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === 'lista'
                  ? 'bg-white dark:bg-[#1f1f24] text-[#ff5500] dark:text-[#ff5500] shadow-xs'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
              title="Vista de Lista"
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
            <button
              onClick={() => handleViewModeChange('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#1f1f24] text-[#ff5500] dark:text-[#ff5500] shadow-xs'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
              title="Vista en Cuadrícula (Grid)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <button
            onClick={() => {
              setEditingTarea(null);
              setIsModalOpen(true);
            }}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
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
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por título, mensaje adjunto, contacto o proyecto..."
            className="w-full pl-10 pr-3.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as EstadoTarea | 'todas')}
            className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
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
            className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
          >
            <option value="todas">Todas las prioridades</option>
            <option value="urgente">Urgente 🔥</option>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'recientes' | 'vencimiento' | 'prioridad')}
            className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
          >
            <option value="recientes">Más recientes</option>
            <option value="vencimiento">Por fecha de vencimiento</option>
            <option value="prioridad">Por nivel de prioridad</option>
          </select>
        </div>
      </div>

      {filteredTareas.length === 0 ? (
        <div className="py-16 px-4 rounded-2xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#1b1e2a] flex items-center justify-center mx-auto text-slate-400 dark:text-zinc-500">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              No se encontraron tareas
            </h3>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 max-w-sm mx-auto">
              {searchTerm || statusFilter !== 'todas' || priorityFilter !== 'todas'
                ? 'Prueba ajustando los filtros de búsqueda o el estado seleccionado.'
                : 'No tienes tareas registradas actualmente. ¡Crea la primera para comenzar!'}
            </p>
          </div>
          <button
            onClick={() => {
              setEditingTarea(null);
              setIsModalOpen(true);
            }}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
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
          onToggleComplete={(id, completed) => toggleComplete({ id, completed })}
          onEdit={t => {
            setEditingTarea(t);
            setIsModalOpen(true);
          }}
          onDelete={setDeleteTargetId}
          onBulkPostpone={handleBulkPostpone}
          onBulkComplete={handleBulkComplete}
          onOpenBulkDelete={() => setShowBulkDeleteModal(true)}
        />
      )}

      {filteredTareas.length > 0 && (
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
        onClose={() => setIsModalOpen(false)}
        onSave={saveTarea}
        initialData={editingTarea}
        contactos={activeContactos}
        negocios={allProyectosYNegocios}
        isSaving={isSaving}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (!deleteTargetId) return;
          await deleteTarea(deleteTargetId);
          setDeleteTargetId(null);
        }}
        title="¿Eliminar Tarea?"
        message="Esta acción no se puede deshacer. La tarea será eliminada permanentemente del sistema."
        confirmText="Eliminar Tarea"
        variant="danger"
        isLoading={isDeleting}
      />

      <ConfirmationModal
        isOpen={showBulkDeleteModal}
        onClose={() => setShowBulkDeleteModal(false)}
        onConfirm={async () => {
          const ids = Array.from(selectedTaskIds);
          if (ids.length > 0) {
            await deleteMultipleTareas(ids);
          }
          setSelectedTaskIds(new Set());
          setShowBulkDeleteModal(false);
        }}
        title="¿Eliminar tareas seleccionadas?"
        message={`Se eliminarán permanentemente ${selectedTaskIds.size} tareas seleccionadas. Esta acción no se puede deshacer.`}
        confirmText="Eliminar Seleccionadas"
        variant="danger"
        isLoading={isDeletingMultiple}
      />
    </div>
  );
}
