import React, { useState, useMemo, useCallback, useDeferredValue, useRef, useEffect } from 'react';
import { useProyectos } from '../../hooks/useProyectos';
import { useNegocios } from '../../hooks/useNegocios';
import { useTareas } from '../../hooks/useTareas';
import { useAuth } from '../../context/AuthContext';
import { getStageReferenceDate } from '../../constants/pipelines';
import { Proyecto, Tarea } from '../../types/crm';
import { formatDate, formatCurrency } from '../../lib/utils';
import { StageBadge } from '../shared/StageBadge';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import {
  Archive,
  Trash2,
  RotateCcw,
  AlertTriangle,
  CheckSquare,
  Briefcase,
  Search,
  CheckCircle2,
  X,
  Info,
} from 'lucide-react';

interface MantenimientoArchivadosModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'proyectos' | 'tareas' | 'purga';
}

export function MantenimientoArchivadosModal({
  isOpen,
  onClose,
  defaultTab = 'proyectos',
}: MantenimientoArchivadosModalProps) {
  const { isAdmin } = useAuth();
  if (!isOpen || !isAdmin) return null;
  return <MantenimientoArchivadosContent key={defaultTab} onClose={onClose} defaultTab={defaultTab} />;
}

function MantenimientoArchivadosContent({
  onClose,
  defaultTab = 'proyectos',
}: Omit<MantenimientoArchivadosModalProps, 'isOpen'>) {
  const {
    allProyectos,
    toggleMultiplesArchivado: toggleMultiplesArchivadoProyectos,
    deleteMultipleProyectos,
    purgarArchivados,
    isPurgando,
    isDeletingMultiple,
  } = useProyectos(undefined, { archivado: 'todas' });

  const { allNegocios } = useNegocios(undefined, { archivado: 'todas' });

  const {
    allTareas,
    toggleArchivado: toggleTareaArchivado,
    toggleMultiplesArchivado: toggleMultiplesArchivadoTareas,
    deleteMultipleTareas,
    isDeletingMultiple: isDeletingMultipleTareas,
  } = useTareas({ archivado: 'todas' });

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [activeTab, setActiveTab] = useState<'proyectos' | 'tareas' | 'purga'>(defaultTab);

  // Search and filters
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [pipelineFilter, setPipelineFilter] = useState<'todos' | 'ventas' | 'desarrollo'>('todos');

  // Selected items for bulk operations
  const [selectedProyectosIds, setSelectedProyectosIds] = useState<string[]>([]);
  const [selectedTareasIds, setSelectedTareasIds] = useState<string[]>([]);

  // Purge settings
  const [purgaDias, setPurgaDias] = useState<number>(60);
  const [customDias, setCustomDias] = useState<string>('60');

  // Confirmation modal states
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    variant: 'danger' | 'warning' | 'primary';
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmText: 'Confirmar',
    variant: 'danger',
    onConfirm: async () => {},
  });

  // Filtered archived items (proyectos de desarrollo + negocios comerciales no duplicados)
  const proyectosArchivados = useMemo(() => {
    const archivedProjs = allProyectos.filter(p => Boolean(p.archivado));
    const archivedNegs = allNegocios.filter(n => Boolean(n.archivado));
    const projIds = new Set(allProyectos.map(p => p.id));
    const linkedNegIds = new Set(
      allProyectos.map(p => p.negocio_id).filter((id): id is string => Boolean(id))
    );
    const uniqueArchivedNegs = archivedNegs
      .filter(n => !projIds.has(n.id) && !linkedNegIds.has(n.id))
      .map(n => ({
        ...n,
        pipeline: 'ventas',
      })) as unknown as Proyecto[];
    return [...archivedProjs, ...uniqueArchivedNegs];
  }, [allProyectos, allNegocios]);

  const tareasArchivadas = useMemo(() => {
    return allTareas.filter(t => Boolean(t.archivado));
  }, [allTareas]);

  const selectedProyectosSet = useMemo(() => new Set(selectedProyectosIds), [selectedProyectosIds]);
  const selectedTareasSet = useMemo(() => new Set(selectedTareasIds), [selectedTareasIds]);

  const filteredProyectosArchivados = useMemo(() => {
    const term = deferredSearchTerm ? deferredSearchTerm.toLowerCase() : '';
    return proyectosArchivados.filter(p => {
      if (pipelineFilter !== 'todos' && p.pipeline !== pipelineFilter) return false;
      if (!term) return true;
      return (
        p.nombre_proyecto.toLowerCase().includes(term) ||
        p.contacto?.nombre?.toLowerCase().includes(term) ||
        p.contacto?.empresa?.toLowerCase().includes(term)
      );
    });
  }, [proyectosArchivados, pipelineFilter, deferredSearchTerm]);

  const filteredTareasArchivadas = useMemo(() => {
    const term = deferredSearchTerm ? deferredSearchTerm.toLowerCase() : '';
    return tareasArchivadas.filter(t => {
      if (!term) return true;
      return (
        t.titulo.toLowerCase().includes(term) ||
        t.descripcion?.toLowerCase().includes(term)
      );
    });
  }, [tareasArchivadas, deferredSearchTerm]);

  // Purge preview calculation
  const cutoffDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - purgaDias);
    return d;
  }, [purgaDias]);

  const cutoffMs = cutoffDate.getTime();

  const proyectosParaPurgar = useMemo(() => {
    return proyectosArchivados.filter(p => {
      const rawDate = p.archived_at || p.created_at;
      const refMs = rawDate ? Date.parse(rawDate) : NaN;
      return !isNaN(refMs) && refMs <= cutoffMs;
    });
  }, [proyectosArchivados, cutoffMs]);

  const tareasParaPurgar = useMemo(() => {
    return tareasArchivadas.filter(t => {
      const rawDate = t.archived_at || t.created_at;
      const refMs = rawDate ? Date.parse(rawDate) : NaN;
      return !isNaN(refMs) && refMs <= cutoffMs;
    });
  }, [tareasArchivadas, cutoffMs]);

  const {
    visibleItems: visibleProyectosArchivados,
    totalCount: visibleProyectosTotal,
    hasMore: hasMoreProyectosArchivados,
    showMore: showMoreProyectosArchivados,
  } = useProgressiveList(filteredProyectosArchivados, {
    initialLimit: 40,
    step: 40,
    resetKey: `${activeTab}:${pipelineFilter}:${deferredSearchTerm}:proyectos`,
  });

  const {
    visibleItems: visibleTareasArchivadas,
    totalCount: visibleTareasTotal,
    hasMore: hasMoreTareasArchivadas,
    showMore: showMoreTareasArchivadas,
  } = useProgressiveList(filteredTareasArchivadas, {
    initialLimit: 40,
    step: 40,
    resetKey: `${activeTab}:${deferredSearchTerm}:tareas`,
  });

  // Selection handlers
  const handleToggleSelectProyecto = useCallback((id: string) => {
    setSelectedProyectosIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  }, []);

  const handleSelectAllProyectos = useCallback(() => {
    setSelectedProyectosIds(prev =>
      prev.length === filteredProyectosArchivados.length
        ? []
        : filteredProyectosArchivados.map(p => p.id)
    );
  }, [filteredProyectosArchivados]);

  const handleToggleSelectTarea = useCallback((id: string) => {
    setSelectedTareasIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  }, []);

  const handleSelectAllTareas = useCallback(() => {
    setSelectedTareasIds(prev =>
      prev.length === filteredTareasArchivadas.length
        ? []
        : filteredTareasArchivadas.map(t => t.id)
    );
  }, [filteredTareasArchivadas]);

  // Bulk actions - Projects & Deals
  const handleRestaurarSeleccionadosProyectos = useCallback(async () => {
    if (selectedProyectosIds.length === 0) return;
    try {
      await toggleMultiplesArchivadoProyectos({ ids: selectedProyectosIds, archivado: false });
      if (isMountedRef.current) {
        setSelectedProyectosIds([]);
      }
    } catch {
      // Toast handled by mutation onError
    }
  }, [selectedProyectosIds, toggleMultiplesArchivadoProyectos]);

  const handleRestaurarProyecto = useCallback(
    async (id: string) => {
      try {
        await toggleMultiplesArchivadoProyectos({ ids: [id], archivado: false });
        if (isMountedRef.current) {
          setSelectedProyectosIds(prev => prev.filter(item => item !== id));
        }
      } catch {
        // Toast handled by mutation onError
      }
    },
    [toggleMultiplesArchivadoProyectos]
  );

  const handleEliminarSeleccionadosProyectos = useCallback(
    (idsOverride?: string[]) => {
      const targetIds = idsOverride ?? selectedProyectosIds;
      if (targetIds.length === 0) return;
      setConfirmModal({
        isOpen: true,
        title:
          targetIds.length === 1
            ? '¿Eliminar proyecto permanentemente?'
            : `¿Eliminar ${targetIds.length} proyectos permanentemente?`,
        description: `Esta acción es IRREVERSIBLE. Se eliminarán permanentemente de la base de datos ${targetIds.length === 1 ? 'el proyecto seleccionado' : `los ${targetIds.length} proyectos seleccionados`} junto con todas sus tareas asociadas y documentos.`,
        confirmText: 'Sí, eliminar permanentemente',
        variant: 'danger',
        onConfirm: async () => {
          try {
            await deleteMultipleProyectos({ ids: targetIds, eliminarTareas: true });
            if (isMountedRef.current) {
              setSelectedProyectosIds(prev => prev.filter(id => !targetIds.includes(id)));
            }
          } catch {
            // Toast error already handled by mutation onError
          } finally {
            if (isMountedRef.current) {
              setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
          }
        },
      });
    },
    [selectedProyectosIds, deleteMultipleProyectos]
  );

  const handleEliminarProyecto = useCallback(
    (id: string) => {
      handleEliminarSeleccionadosProyectos([id]);
    },
    [handleEliminarSeleccionadosProyectos]
  );

  // Bulk actions - Tasks
  const handleRestaurarSeleccionadasTareas = useCallback(async () => {
    if (selectedTareasIds.length === 0) return;
    try {
      await toggleMultiplesArchivadoTareas({ ids: selectedTareasIds, archivado: false });
      if (isMountedRef.current) {
        setSelectedTareasIds([]);
      }
    } catch {
      // Toast handled by mutation onError
    }
  }, [selectedTareasIds, toggleMultiplesArchivadoTareas]);

  const handleRestaurarTarea = useCallback(
    async (id: string) => {
      try {
        await toggleTareaArchivado({ id, archivado: false });
        if (isMountedRef.current) {
          setSelectedTareasIds(prev => prev.filter(item => item !== id));
        }
      } catch {
        // Toast handled by mutation onError
      }
    },
    [toggleTareaArchivado]
  );

  const handleEliminarSeleccionadasTareas = useCallback(
    (idsOverride?: string[]) => {
      const targetIds = idsOverride ?? selectedTareasIds;
      if (targetIds.length === 0) return;
      setConfirmModal({
        isOpen: true,
        title:
          targetIds.length === 1
            ? '¿Eliminar tarea permanentemente?'
            : `¿Eliminar ${targetIds.length} tareas permanentemente?`,
        description: `Esta acción es IRREVERSIBLE. Se eliminarán permanentemente ${targetIds.length === 1 ? 'la tarea seleccionada' : `${targetIds.length} tareas seleccionadas`}.`,
        confirmText: 'Sí, eliminar permanentemente',
        variant: 'danger',
        onConfirm: async () => {
          try {
            await deleteMultipleTareas(targetIds);
            if (isMountedRef.current) {
              setSelectedTareasIds(prev => prev.filter(id => !targetIds.includes(id)));
            }
          } catch {
            // Toast error already handled by mutation onError
          } finally {
            if (isMountedRef.current) {
              setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
          }
        },
      });
    },
    [selectedTareasIds, deleteMultipleTareas]
  );

  const handleEliminarTarea = useCallback(
    (id: string) => {
      handleEliminarSeleccionadasTareas([id]);
    },
    [handleEliminarSeleccionadasTareas]
  );

  // Purge execution
  const handleEjecutarPurga = useCallback(() => {
    const totalRegistros = proyectosParaPurgar.length + tareasParaPurgar.length;
    setConfirmModal({
      isOpen: true,
      title: `¿Ejecutar Purga de Registros Archivados (> ${purgaDias} días)?`,
      description: `Se eliminarán permanentemente ${proyectosParaPurgar.length} proyectos y ${tareasParaPurgar.length} tareas archivadas con más de ${purgaDias} días de antigüedad (según fecha de archivado). Esta operación no se puede deshacer.`,
      confirmText: `Purgar ${totalRegistros} registros ahora`,
      variant: 'danger',
      onConfirm: async () => {
        try {
          await purgarArchivados({ diasAntiguedad: purgaDias });
        } catch {
          // Toast error already handled by mutation onError
        } finally {
          if (isMountedRef.current) {
            setConfirmModal(prev => ({ ...prev, isOpen: false }));
          }
        }
      },
    });
  }, [proyectosParaPurgar.length, tareasParaPurgar.length, purgaDias, purgarArchivados]);

  const handleCloseConfirmModal = useCallback(() => {
    setConfirmModal(prev => ({ ...prev, isOpen: false }));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-surface border border-line rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-line flex items-center justify-between bg-inset">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-accent/10 text-accent flex items-center justify-center shrink-0 border border-accent/25">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                  Archivado Lógico & Purga Configurable
                </h2>
                <span className="px-1.5 py-0.5 rounded text-2xs font-medium text-accent bg-accent/10 border border-accent/25">
                  Mantenimiento
                </span>
              </div>
              <p className="text-2xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Administra registros archivados sin saturar las vistas activas, con opción de purga manual por antigüedad.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 bg-page border-b border-line text-xs tabular-nums">
          <div className="p-2 rounded-md bg-surface border border-line">
            <span className="text-2xs text-slate-400 dark:text-muted">Proyectos archivados</span>
            <div className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{proyectosArchivados.length}</div>
          </div>
          <div className="p-2 rounded-md bg-surface border border-line">
            <span className="text-2xs text-slate-400 dark:text-muted">Tareas archivadas</span>
            <div className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{tareasArchivadas.length}</div>
          </div>
          <div className="p-2 rounded-md bg-surface border border-line">
            <span className="text-2xs text-slate-400 dark:text-muted">Candidatos purga (&gt;{purgaDias}d)</span>
            <div className="text-base font-semibold text-rose-500 mt-0.5">{proyectosParaPurgar.length + tareasParaPurgar.length}</div>
          </div>
          <div className="p-2 rounded-md bg-surface border border-line flex items-center justify-between">
            <div>
              <span className="text-2xs text-slate-400 dark:text-muted">Estado DB</span>
              <div className="text-xs font-semibold text-emerald-500 flex items-center gap-1 mt-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Optimizado</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-line px-4 pt-1.5 gap-3 overflow-x-auto bg-surface tabular-nums">
          <button
            onClick={() => setActiveTab('proyectos')}
            className={`flex items-center gap-1.5 px-2 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'proyectos'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Proyectos Archivados ({proyectosArchivados.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('tareas')}
            className={`flex items-center gap-1.5 px-2 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'tareas'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Tareas Archivadas ({tareasArchivadas.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('purga')}
            className={`flex items-center gap-1.5 px-2 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'purga'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Purga Parametrizada</span>
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-3.5 custom-scrollbar min-h-[320px]">
          {/* TAB 1: PROYECTOS ARCHIVADOS */}
          {activeTab === 'proyectos' && (
            <div className="space-y-3">
              {/* Search & Bulk Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Buscar por proyecto o cliente..."
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-1 text-xs bg-inset border border-line rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-accent/70"
                    />
                  </div>
                  <select
                    value={pipelineFilter}
                    onChange={e => setPipelineFilter(e.target.value as 'todos' | 'ventas' | 'desarrollo')}
                    className="px-2.5 py-1 text-xs bg-inset border border-line rounded-md text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
                  >
                    <option value="todos">Todos los pipelines</option>
                    <option value="ventas">Ventas</option>
                    <option value="desarrollo">Desarrollo</option>
                  </select>
                </div>

                {/* Bulk Actions (Opción A) */}
                {selectedProyectosIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-accent/10 border border-accent/25 px-2.5 py-1 rounded-md text-xs tabular-nums">
                    <span className="font-semibold text-accent">
                      {selectedProyectosIds.length} seleccionados
                    </span>
                    <div className="h-3 w-px bg-accent/25" />
                    <button
                      onClick={handleRestaurarSeleccionadosProyectos}
                      className="flex items-center gap-1 text-slate-700 dark:text-zinc-200 hover:text-accent font-medium transition-colors cursor-pointer"
                      title="Restaurar proyecto y devolver a la vista activa"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar</span>
                    </button>
                    <button
                      onClick={() => handleEliminarSeleccionadosProyectos()}
                      disabled={isDeletingMultiple}
                      className="flex items-center gap-1 text-rose-500 hover:text-rose-400 font-semibold transition-colors cursor-pointer"
                      title="Eliminar permanentemente de la base de datos"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Eliminar permanente</span>
                    </button>
                  </div>
                )}
              </div>

              {filteredProyectosArchivados.length === 0 ? (
                <div className="p-6 text-center bg-inset rounded-lg border border-dashed border-line space-y-1.5">
                  <Archive className="w-7 h-7 text-slate-400 dark:text-faint mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    No hay proyectos archivados que coincidan con el filtro.
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted">
                    Los proyectos se archivan automáticamente al finalizar o manualmente desde su ficha de detalle.
                  </p>
                </div>
              ) : (
                <div className="border border-line rounded-lg overflow-hidden bg-surface">
                  <table className="w-full text-left text-xs border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-line bg-inset text-slate-500 dark:text-zinc-400 text-2xs">
                        <th className="px-3 py-2 w-10">
                          <input
                            type="checkbox"
                            checked={
                              selectedProyectosIds.length === filteredProyectosArchivados.length &&
                              filteredProyectosArchivados.length > 0
                            }
                            onChange={handleSelectAllProyectos}
                            className="rounded border-line-strong text-accent focus:ring-accent"
                          />
                        </th>
                        <th className="px-3 py-2 font-medium">Proyecto / Cliente</th>
                        <th className="px-3 py-2 font-medium">Pipeline / Etapa</th>
                        <th className="px-3 py-2 font-medium">Valor</th>
                        <th className="px-3 py-2 font-medium">Fecha Archivada</th>
                        <th className="px-3 py-2 font-medium text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {visibleProyectosArchivados.map(p => (
                        <ArchivedProyectoRow
                          key={p.id}
                          proyecto={p}
                          isSelected={selectedProyectosSet.has(p.id)}
                          onToggleSelect={handleToggleSelectProyecto}
                          onRestore={handleRestaurarProyecto}
                          onDelete={handleEliminarProyecto}
                        />
                      ))}
                    </tbody>
                  </table>
                  {hasMoreProyectosArchivados && (
                    <div className="bg-inset border-t border-line">
                      <LoadMoreBar
                        compact
                        onlyWhenHasMore
                        loadedCount={visibleProyectosArchivados.length}
                        totalCount={visibleProyectosTotal}
                        hasMore={hasMoreProyectosArchivados}
                        onLoadMore={showMoreProyectosArchivados}
                        itemLabel="proyectos archivados"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TAREAS ARCHIVADAS */}
          {activeTab === 'tareas' && (
            <div className="space-y-3">
              {/* Search & Bulk Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar tareas archivadas..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-1 text-xs bg-inset border border-line rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-accent/70"
                  />
                </div>

                {/* Bulk Actions for tasks */}
                {selectedTareasIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-accent/10 border border-accent/25 px-2.5 py-1 rounded-md text-xs tabular-nums">
                    <span className="font-semibold text-accent">
                      {selectedTareasIds.length} seleccionadas
                    </span>
                    <div className="h-3 w-px bg-accent/25" />
                    <button
                      onClick={handleRestaurarSeleccionadasTareas}
                      className="flex items-center gap-1 text-slate-700 dark:text-zinc-200 hover:text-accent font-medium transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar</span>
                    </button>
                    <button
                      onClick={() => handleEliminarSeleccionadasTareas()}
                      disabled={isDeletingMultipleTareas}
                      className="flex items-center gap-1 text-rose-500 hover:text-rose-400 font-semibold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Eliminar permanente</span>
                    </button>
                  </div>
                )}
              </div>

              {filteredTareasArchivadas.length === 0 ? (
                <div className="p-6 text-center bg-inset rounded-lg border border-dashed border-line space-y-1.5">
                  <CheckSquare className="w-7 h-7 text-slate-400 dark:text-faint mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    No hay tareas archivadas registradas.
                  </p>
                </div>
              ) : (
                <div className="border border-line rounded-lg overflow-hidden bg-surface">
                  <table className="w-full text-left text-xs border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-line bg-inset text-slate-500 dark:text-zinc-400 text-2xs">
                        <th className="px-3 py-2 w-10">
                          <input
                            type="checkbox"
                            checked={
                              selectedTareasIds.length === filteredTareasArchivadas.length &&
                              filteredTareasArchivadas.length > 0
                            }
                            onChange={handleSelectAllTareas}
                            className="rounded border-line-strong text-accent focus:ring-accent"
                          />
                        </th>
                        <th className="px-3 py-2 font-medium">Título de la Tarea</th>
                        <th className="px-3 py-2 font-medium">Prioridad</th>
                        <th className="px-3 py-2 font-medium">Estado</th>
                        <th className="px-3 py-2 font-medium">Fecha</th>
                        <th className="px-3 py-2 font-medium text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {visibleTareasArchivadas.map(t => (
                        <ArchivedTareaRow
                          key={t.id}
                          tarea={t}
                          isSelected={selectedTareasSet.has(t.id)}
                          onToggleSelect={handleToggleSelectTarea}
                          onRestore={handleRestaurarTarea}
                          onDelete={handleEliminarTarea}
                        />
                      ))}
                    </tbody>
                  </table>
                  {hasMoreTareasArchivadas && (
                    <div className="bg-inset border-t border-line">
                      <LoadMoreBar
                        compact
                        onlyWhenHasMore
                        loadedCount={visibleTareasArchivadas.length}
                        totalCount={visibleTareasTotal}
                        hasMore={hasMoreTareasArchivadas}
                        onLoadMore={showMoreTareasArchivadas}
                        itemLabel="tareas archivadas"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PURGA PARAMETRIZADA POR ANTIGÜEDAD (Opción B) */}
          {activeTab === 'purga' && (
            <div className="space-y-3">
              {/* Information Alert */}
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <h4 className="font-semibold text-slate-900 dark:text-white">
                    Purga Masiva Parametrizada por Antigüedad (Opción B)
                  </h4>
                  <p className="text-slate-600 dark:text-zinc-300 leading-relaxed">
                    Esta herramienta ejecuta la función de purga en la base de datos para eliminar en bloque aquellos registros marcados como <code className="px-1 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold">archivado = true</code> que hayan superado el período de antigüedad configurado.
                  </p>
                </div>
              </div>

              {/* Time Period Selector */}
              <div className="space-y-2.5 p-3 rounded-lg bg-inset border border-line tabular-nums">
                <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                  Seleccionar Antigüedad de Registros a Purgar:
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[30, 60, 90, 180, 365].map(dias => (
                    <button
                      key={dias}
                      type="button"
                      onClick={() => {
                        setPurgaDias(dias);
                        setCustomDias(String(dias));
                      }}
                      className={`p-2.5 rounded-md border text-center transition-colors cursor-pointer ${
                        purgaDias === dias
                          ? 'bg-accent/10 border-accent text-accent font-semibold'
                          : 'bg-surface border-line text-slate-700 dark:text-zinc-300 hover:border-line-strong'
                      }`}
                    >
                      <div className="text-base font-semibold">{dias}</div>
                      <div className="text-2xs text-slate-400 dark:text-muted mt-0.5">Días</div>
                    </button>
                  ))}
                </div>

                {/* Custom days input */}
                <div className="flex items-center gap-2 pt-1 text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">O especificar días exactos:</span>
                  <input
                    type="number"
                    min="1"
                    max="1825"
                    value={customDias}
                    onChange={e => {
                      setCustomDias(e.target.value);
                      const num = parseInt(e.target.value, 10);
                      if (!isNaN(num) && num > 0) setPurgaDias(num);
                    }}
                    className="w-20 px-2 py-1 rounded-md bg-surface border border-line text-slate-900 dark:text-white text-center focus:outline-hidden focus:border-accent/70"
                  />
                  <span className="text-slate-500 dark:text-zinc-400">días de antigüedad</span>
                </div>
              </div>

              {/* Impact Preview Card */}
              <div className="p-3 rounded-lg bg-surface border border-line space-y-2.5 tabular-nums">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                  <span>Impacto de la Purga (Fecha de corte: {formatDate(cutoffDate.toISOString())})</span>
                  <span className="text-accent">
                    {proyectosParaPurgar.length + tareasParaPurgar.length} registros a eliminar
                  </span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-md bg-inset border border-line space-y-1">
                    <div className="flex items-center justify-between text-slate-600 dark:text-zinc-400">
                      <span>Proyectos archivados &gt; {purgaDias} días:</span>
                      <strong className="text-slate-900 dark:text-white text-sm">
                        {proyectosParaPurgar.length}
                      </strong>
                    </div>
                    <p className="text-2xs text-slate-400 dark:text-muted">
                      Incluye eliminación de tareas vinculadas, historial y cotizaciones del proyecto.
                    </p>
                  </div>

                  <div className="p-2.5 rounded-md bg-inset border border-line space-y-1">
                    <div className="flex items-center justify-between text-slate-600 dark:text-zinc-400">
                      <span>Tareas archivadas &gt; {purgaDias} días:</span>
                      <strong className="text-slate-900 dark:text-white text-sm">
                        {tareasParaPurgar.length}
                      </strong>
                    </div>
                    <p className="text-2xs text-slate-400 dark:text-muted">
                      Tareas archivadas con fecha de archivado anterior al corte.
                    </p>
                  </div>
                </div>

                {/* Execute button */}
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-2xs text-slate-500 dark:text-muted">
                    Ejecuta <code className="text-slate-700 dark:text-zinc-300 font-mono">purgar_registros_archivados({purgaDias})</code>.
                  </div>

                  <button
                    onClick={handleEjecutarPurga}
                    disabled={isPurgando || (proyectosParaPurgar.length === 0 && tareasParaPurgar.length === 0)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      proyectosParaPurgar.length === 0 && tareasParaPurgar.length === 0
                        ? 'bg-inset border border-line text-slate-400 dark:text-faint cursor-not-allowed'
                        : 'bg-rose-600 hover:bg-rose-700 text-white'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isPurgando ? 'Ejecutando purga...' : `Ejecutar Purga (${proyectosParaPurgar.length + tareasParaPurgar.length})`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-line bg-inset flex items-center justify-between">
          <div className="text-2xs text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-accent" />
            <span>Los registros archivados no aparecen en Kanban ni Dashboard diarios.</span>
          </div>

          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 bg-surface hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer"
          >
            Cerrar Panel
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={handleCloseConfirmModal}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          description={confirmModal.description}
          confirmText={confirmModal.confirmText}
          variant={confirmModal.variant}
          isLoading={isPurgando || isDeletingMultiple || isDeletingMultipleTareas}
        />
      )}
    </div>
  );
}

const ArchivedProyectoRow = React.memo(function ArchivedProyectoRow({
  proyecto: p,
  isSelected,
  onToggleSelect,
  onRestore,
  onDelete,
}: {
  proyecto: Proyecto;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <tr className={`hover:bg-surface-hover transition-colors ${isSelected ? 'bg-accent/5' : ''}`}>
      <td className="px-3 py-2">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(p.id)}
          className="rounded border-line-strong text-accent focus:ring-accent"
        />
      </td>
      <td className="px-3 py-2">
        <div className="font-medium text-slate-900 dark:text-white truncate max-w-xs">{p.nombre_proyecto}</div>
        <div className="text-2xs text-slate-500 dark:text-zinc-400 truncate">
          {p.contacto?.nombre || 'Sin contacto'} {p.contacto?.empresa ? `• ${p.contacto.empresa}` : ''}
        </div>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 rounded text-2xs bg-inset border border-line text-slate-600 dark:text-zinc-400">
            {p.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'}
          </span>
          <StageBadge etapa={p.etapa} size="sm" />
        </div>
      </td>
      <td className="px-3 py-2 text-slate-700 dark:text-zinc-300">
        {p.valor_estimado ? formatCurrency(p.valor_estimado, p.moneda || 'USD') : '-'}
      </td>
      <td className="px-3 py-2 text-2xs text-slate-500 dark:text-zinc-400">
        {formatDate(p.archived_at || getStageReferenceDate(p))}
      </td>
      <td className="px-3 py-2 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => onRestore(p.id)}
            className="px-2 py-1 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:text-accent bg-inset hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer"
            title="Restaurar a tablero activo"
          >
            <span className="flex items-center gap-1">
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar</span>
            </span>
          </button>
          <button
            onClick={() => onDelete(p.id)}
            className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
            title="Eliminar permanentemente"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
});

const ArchivedTareaRow = React.memo(function ArchivedTareaRow({
  tarea: t,
  isSelected,
  onToggleSelect,
  onRestore,
  onDelete,
}: {
  tarea: Tarea;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <tr className={`hover:bg-surface-hover transition-colors ${isSelected ? 'bg-accent/5' : ''}`}>
      <td className="px-3 py-2">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(t.id)}
          className="rounded border-line-strong text-accent focus:ring-accent"
        />
      </td>
      <td className="px-3 py-2">
        <div className="font-medium text-slate-900 dark:text-white truncate max-w-sm">{t.titulo}</div>
        {t.descripcion && <p className="text-2xs text-slate-500 dark:text-zinc-400 truncate max-w-sm">{t.descripcion}</p>}
      </td>
      <td className="px-3 py-2">
        <span
          className={`px-1.5 py-0.5 rounded text-2xs font-medium capitalize ${
            t.prioridad === 'urgente'
              ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
              : t.prioridad === 'alta'
              ? 'bg-rose-500/10 text-rose-500 border border-rose-500/25'
              : t.prioridad === 'media'
              ? 'bg-amber-500/10 text-amber-500 border border-amber-500/25'
              : 'bg-inset text-slate-600 dark:text-zinc-400 border border-line'
          }`}
        >
          {t.prioridad}
        </span>
      </td>
      <td className="px-3 py-2 text-2xs">
        <span className="capitalize text-slate-600 dark:text-zinc-400">{t.estado}</span>
      </td>
      <td className="px-3 py-2 text-2xs text-slate-500 dark:text-zinc-400">
        {formatDate(t.archived_at || t.fecha_completado || t.created_at)}
      </td>
      <td className="px-3 py-2 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => onRestore(t.id)}
            className="px-2 py-1 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:text-accent bg-inset hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer"
            title="Restaurar tarea"
          >
            Restaurar
          </button>
          <button
            onClick={() => onDelete(t.id)}
            className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
            title="Eliminar permanentemente"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
});
