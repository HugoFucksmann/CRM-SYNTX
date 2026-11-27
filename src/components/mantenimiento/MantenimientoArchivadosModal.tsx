import React, { useState, useMemo } from 'react';
import { useProyectos } from '../../hooks/useProyectos';
import { useNegocios } from '../../hooks/useNegocios';
import { useTareas } from '../../hooks/useTareas';
import { useAuth } from '../../context/AuthContext';
import { getStageReferenceDate } from '../../constants/pipelines';
import { Proyecto } from '../../types/crm';
import { formatDate, formatCurrency } from '../../lib/utils';
import { StageBadge } from '../shared/StageBadge';
import { ConfirmationModal } from '../shared/ConfirmationModal';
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

  const [activeTab, setActiveTab] = useState<'proyectos' | 'tareas' | 'purga'>(defaultTab);

  // Search and filters
  const [searchTerm, setSearchTerm] = useState('');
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

  const filteredProyectosArchivados = useMemo(() => {
    return proyectosArchivados.filter(p => {
      if (pipelineFilter !== 'todos' && p.pipeline !== pipelineFilter) return false;
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return (
        p.nombre_proyecto.toLowerCase().includes(term) ||
        p.contacto?.nombre?.toLowerCase().includes(term) ||
        p.contacto?.empresa?.toLowerCase().includes(term)
      );
    });
  }, [proyectosArchivados, pipelineFilter, searchTerm]);

  const filteredTareasArchivadas = useMemo(() => {
    return tareasArchivadas.filter(t => {
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return (
        t.titulo.toLowerCase().includes(term) ||
        t.descripcion?.toLowerCase().includes(term)
      );
    });
  }, [tareasArchivadas, searchTerm]);

  // Purge preview calculation
  const cutoffDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - purgaDias);
    return d;
  }, [purgaDias]);

  const proyectosParaPurgar = useMemo(() => {
    return proyectosArchivados.filter(p => {
      const rawDate = p.archived_at || p.created_at;
      const refDate = rawDate ? new Date(rawDate) : null;
      return refDate !== null && !isNaN(refDate.getTime()) && refDate.getTime() <= cutoffDate.getTime();
    });
  }, [proyectosArchivados, cutoffDate]);

  const tareasParaPurgar = useMemo(() => {
    return tareasArchivadas.filter(t => {
      const rawDate = t.archived_at || t.created_at;
      const refDate = rawDate ? new Date(rawDate) : null;
      return refDate !== null && !isNaN(refDate.getTime()) && refDate.getTime() <= cutoffDate.getTime();
    });
  }, [tareasArchivadas, cutoffDate]);

  // Selection handlers
  const handleToggleSelectProyecto = (id: string) => {
    setSelectedProyectosIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllProyectos = () => {
    if (selectedProyectosIds.length === filteredProyectosArchivados.length) {
      setSelectedProyectosIds([]);
    } else {
      setSelectedProyectosIds(filteredProyectosArchivados.map(p => p.id));
    }
  };

  const handleToggleSelectTarea = (id: string) => {
    setSelectedTareasIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllTareas = () => {
    if (selectedTareasIds.length === filteredTareasArchivadas.length) {
      setSelectedTareasIds([]);
    } else {
      setSelectedTareasIds(filteredTareasArchivadas.map(t => t.id));
    }
  };

  // Bulk actions - Projects & Deals
  const handleRestaurarSeleccionadosProyectos = async () => {
    if (selectedProyectosIds.length === 0) return;
    await toggleMultiplesArchivadoProyectos({ ids: selectedProyectosIds, archivado: false });
    setSelectedProyectosIds([]);
  };

  const handleEliminarSeleccionadosProyectos = (idsOverride?: string[]) => {
    const targetIds = idsOverride ?? selectedProyectosIds;
    if (targetIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: targetIds.length === 1
        ? '¿Eliminar proyecto permanentemente?'
        : `¿Eliminar ${targetIds.length} proyectos permanentemente?`,
      description: `Esta acción es IRREVERSIBLE. Se eliminarán permanentemente de la base de datos ${targetIds.length === 1 ? 'el proyecto seleccionado' : `los ${targetIds.length} proyectos seleccionados`} junto con todas sus tareas asociadas y documentos.`,
      confirmText: 'Sí, eliminar permanentemente',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteMultipleProyectos({ ids: targetIds, eliminarTareas: true });
          setSelectedProyectosIds(prev => prev.filter(id => !targetIds.includes(id)));
        } catch {
          // Toast error already handled by mutation onError
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  // Bulk actions - Tasks
  const handleRestaurarSeleccionadasTareas = async () => {
    await toggleMultiplesArchivadoTareas({ ids: selectedTareasIds, archivado: false });
    setSelectedTareasIds([]);
  };

  const handleEliminarSeleccionadasTareas = (idsOverride?: string[]) => {
    const targetIds = idsOverride ?? selectedTareasIds;
    if (targetIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: targetIds.length === 1
        ? '¿Eliminar tarea permanentemente?'
        : `¿Eliminar ${targetIds.length} tareas permanentemente?`,
      description: `Esta acción es IRREVERSIBLE. Se eliminarán permanentemente ${targetIds.length === 1 ? 'la tarea seleccionada' : `${targetIds.length} tareas seleccionadas`}.`,
      confirmText: 'Sí, eliminar permanentemente',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteMultipleTareas(targetIds);
          setSelectedTareasIds(prev => prev.filter(id => !targetIds.includes(id)));
        } catch {
          // Toast error already handled by mutation onError
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  // Purge execution
  const handleEjecutarPurga = () => {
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
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between bg-slate-50/50 dark:bg-[#0b0b0d]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ff5500]/10 text-[#ff5500] flex items-center justify-center shrink-0 border border-[#ff5500]/20">
              <Archive className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Archivado Lógico & Purga Configurable
                </h2>
                <span className="px-2 py-0.5 rounded text-2xs font-bold bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30">
                  Mantenimiento
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Administra registros archivados sin saturar las vistas activas, con opción de purga manual por antigüedad.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-slate-100/60 dark:bg-[#090a0d] border-b border-slate-200 dark:border-[#1f1f24] text-xs">
          <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24]">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">Proyectos archivados</span>
            <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{proyectosArchivados.length}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24]">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">Tareas archivadas</span>
            <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{tareasArchivadas.length}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24]">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">CANDIDATOS PURGA (&gt;{purgaDias}d)</span>
            <div className="text-lg font-bold text-rose-500 mt-0.5">{proyectosParaPurgar.length + tareasParaPurgar.length}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] flex items-center justify-between">
            <div>
              <span className="text-2xs text-slate-400 dark:text-zinc-500">Estado DB</span>
              <div className="text-xs font-bold text-emerald-500 flex items-center gap-1 mt-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Optimizado</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 dark:border-[#1f1f24] px-4 pt-2 gap-2 overflow-x-auto bg-white dark:bg-[#111114]">
          <button
            onClick={() => setActiveTab('proyectos')}
            className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'proyectos'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Proyectos Archivados ({proyectosArchivados.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('tareas')}
            className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'tareas'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Tareas Archivadas ({tareasArchivadas.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('purga')}
            className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'purga'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Purga Parametrizada</span>
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar min-h-[320px]">
          {/* TAB 1: PROYECTOS ARCHIVADOS */}
          {activeTab === 'proyectos' && (
            <div className="space-y-4">
              {/* Search & Bulk Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Buscar por proyecto o cliente..."
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-[#ff5500]"
                    />
                  </div>
                  <select
                    value={pipelineFilter}
                    onChange={e => setPipelineFilter(e.target.value as 'todos' | 'ventas' | 'desarrollo')}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] rounded-lg text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
                  >
                    <option value="todos">Todos los pipelines</option>
                    <option value="ventas">Ventas</option>
                    <option value="desarrollo">Desarrollo</option>
                  </select>
                </div>

                {/* Bulk Actions (Opción A) */}
                {selectedProyectosIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-[#ff5500]/10 border border-[#ff5500]/30 px-3 py-1.5 rounded-lg text-xs">
                    <span className="font-bold text-[#ff5500]">
                      {selectedProyectosIds.length} seleccionados
                    </span>
                    <div className="h-3 w-[1px] bg-[#ff5500]/30" />
                    <button
                      onClick={handleRestaurarSeleccionadosProyectos}
                      className="flex items-center gap-1 text-slate-700 dark:text-zinc-200 hover:text-[#ff5500] font-medium transition-colors cursor-pointer"
                      title="Restaurar proyecto y devolver a la vista activa"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar</span>
                    </button>
                    <button
                      onClick={() => handleEliminarSeleccionadosProyectos()}
                      disabled={isDeletingMultiple}
                      className="flex items-center gap-1 text-rose-500 hover:text-rose-400 font-bold transition-colors cursor-pointer"
                      title="Eliminar permanentemente de la base de datos"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Eliminar permanente</span>
                    </button>
                  </div>
                )}
              </div>

              {filteredProyectosArchivados.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#0b0b0d] rounded-xl border border-dashed border-slate-200 dark:border-[#1f1f24] space-y-2">
                  <Archive className="w-8 h-8 text-slate-400 dark:text-zinc-600 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    No hay proyectos archivados que coincidan con el filtro.
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-zinc-500">
                    Los proyectos se archivan automáticamente al finalizar o manualmente desde su ficha de detalle.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-[#1f1f24] rounded-xl overflow-hidden bg-white dark:bg-[#111114]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#0a0b0e] text-slate-500 dark:text-zinc-400 text-2xs">
                        <th className="p-3 w-10">
                          <input
                            type="checkbox"
                            checked={
                              selectedProyectosIds.length === filteredProyectosArchivados.length &&
                              filteredProyectosArchivados.length > 0
                            }
                            onChange={handleSelectAllProyectos}
                            className="rounded border-slate-300 dark:border-zinc-700 text-[#ff5500] focus:ring-[#ff5500]"
                          />
                        </th>
                        <th className="p-3">Proyecto / Cliente</th>
                        <th className="p-3">Pipeline / Etapa</th>
                        <th className="p-3">Valor</th>
                        <th className="p-3">Fecha Archivada</th>
                        <th className="p-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#14161f]">
                      {filteredProyectosArchivados.map(p => {
                        const isSelected = selectedProyectosIds.includes(p.id);
                        return (
                          <tr
                            key={p.id}
                            className={`hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors ${
                              isSelected ? 'bg-[#ff5500]/5 dark:bg-[#ff5500]/10' : ''
                            }`}
                          >
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectProyecto(p.id)}
                                className="rounded border-slate-300 dark:border-zinc-700 text-[#ff5500] focus:ring-[#ff5500]"
                              />
                            </td>
                            <td className="p-3">
                              <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
                                {p.nombre_proyecto}
                              </div>
                              <div className="text-2xs text-slate-500 dark:text-zinc-400 truncate">
                                {p.contacto?.nombre || 'Sin contacto'} {p.contacto?.empresa ? `• ${p.contacto.empresa}` : ''}
                              </div>
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded text-2xs bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400">
                                  {p.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'}
                                </span>
                                <StageBadge etapa={p.etapa} size="sm" />
                              </div>
                            </td>
                            <td className="p-3 text-slate-700 dark:text-zinc-300">
                              {p.valor_estimado ? formatCurrency(p.valor_estimado, p.moneda || 'USD') : '-'}
                            </td>
                            <td className="p-3 text-2xs text-slate-500 dark:text-zinc-400">
                              {formatDate(p.archived_at || getStageReferenceDate(p))}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => toggleMultiplesArchivadoProyectos({ ids: [p.id], archivado: false })}
                                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#242735] rounded-md transition-colors cursor-pointer"
                                  title="Restaurar a tablero activo"
                                >
                                  <span className="flex items-center gap-1">
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Restaurar</span>
                                  </span>
                                </button>
                                <button
                                  onClick={() => handleEliminarSeleccionadosProyectos([p.id])}
                                  className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
                                  title="Eliminar permanentemente"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TAREAS ARCHIVADAS */}
          {activeTab === 'tareas' && (
            <div className="space-y-4">
              {/* Search & Bulk Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar tareas archivadas..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-[#ff5500]"
                  />
                </div>

                {/* Bulk Actions for tasks */}
                {selectedTareasIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-[#ff5500]/10 border border-[#ff5500]/30 px-3 py-1.5 rounded-lg text-xs">
                    <span className="font-bold text-[#ff5500]">
                      {selectedTareasIds.length} seleccionadas
                    </span>
                    <div className="h-3 w-[1px] bg-[#ff5500]/30" />
                    <button
                      onClick={handleRestaurarSeleccionadasTareas}
                      className="flex items-center gap-1 text-slate-700 dark:text-zinc-200 hover:text-[#ff5500] font-medium transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar</span>
                    </button>
                    <button
                      onClick={() => handleEliminarSeleccionadasTareas()}
                      disabled={isDeletingMultipleTareas}
                      className="flex items-center gap-1 text-rose-500 hover:text-rose-400 font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Eliminar permanente</span>
                    </button>
                  </div>
                )}
              </div>

              {filteredTareasArchivadas.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#0b0b0d] rounded-xl border border-dashed border-slate-200 dark:border-[#1f1f24] space-y-2">
                  <CheckSquare className="w-8 h-8 text-slate-400 dark:text-zinc-600 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    No hay tareas archivadas registradas.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-[#1f1f24] rounded-xl overflow-hidden bg-white dark:bg-[#111114]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#0a0b0e] text-slate-500 dark:text-zinc-400 text-2xs">
                        <th className="p-3 w-10">
                          <input
                            type="checkbox"
                            checked={
                              selectedTareasIds.length === filteredTareasArchivadas.length &&
                              filteredTareasArchivadas.length > 0
                            }
                            onChange={handleSelectAllTareas}
                            className="rounded border-slate-300 dark:border-zinc-700 text-[#ff5500] focus:ring-[#ff5500]"
                          />
                        </th>
                        <th className="p-3">Título de la Tarea</th>
                        <th className="p-3">Prioridad</th>
                        <th className="p-3">Estado</th>
                        <th className="p-3">Fecha</th>
                        <th className="p-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#14161f]">
                      {filteredTareasArchivadas.map(t => {
                        const isSelected = selectedTareasIds.includes(t.id);
                        return (
                          <tr
                            key={t.id}
                            className={`hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors ${
                              isSelected ? 'bg-[#ff5500]/5 dark:bg-[#ff5500]/10' : ''
                            }`}
                          >
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectTarea(t.id)}
                                className="rounded border-slate-300 dark:border-zinc-700 text-[#ff5500] focus:ring-[#ff5500]"
                              />
                            </td>
                            <td className="p-3">
                              <div className="font-bold text-slate-900 dark:text-white truncate max-w-sm">
                                {t.titulo}
                              </div>
                              {t.descripcion && (
                                <p className="text-2xs text-slate-500 dark:text-zinc-400 truncate max-w-sm">
                                  {t.descripcion}
                                </p>
                              )}
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-1.5 py-0.5 rounded text-2xs  font-bold  ${
                                  t.prioridad === 'urgente'
                                    ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40'
                                    : t.prioridad === 'alta'
                                    ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                                    : t.prioridad === 'media'
                                    ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                                    : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                                }`}
                              >
                                {t.prioridad}
                              </span>
                            </td>
                            <td className="p-3 text-2xs">
                              <span className="capitalize text-slate-600 dark:text-zinc-400">{t.estado}</span>
                            </td>
                            <td className="p-3 text-2xs text-slate-500 dark:text-zinc-400">
                              {formatDate(t.archived_at || t.fecha_completado || t.created_at)}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => toggleTareaArchivado({ id: t.id, archivado: false })}
                                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#242735] rounded-md transition-colors cursor-pointer"
                                  title="Restaurar tarea"
                                >
                                  Restaurar
                                </button>
                                <button
                                  onClick={() => handleEliminarSeleccionadasTareas([t.id])}
                                  className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
                                  title="Eliminar permanentemente"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PURGA PARAMETRIZADA POR ANTIGÜEDAD (Opción B) */}
          {activeTab === 'purga' && (
            <div className="space-y-5">
              {/* Information Alert */}
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Purga Masiva Parametrizada por Antigüedad (Opción B)
                  </h4>
                  <p className="text-slate-600 dark:text-zinc-300 leading-relaxed">
                    Esta herramienta ejecuta la función de purga en la base de datos para eliminar en bloque aquellos registros marcados como <code className="px-1 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold">archivado = true</code> que hayan superado el período de antigüedad configurado.
                  </p>
                </div>
              </div>

              {/* Time Period Selector */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24]">
                <label className="block text-xs font-bold text-slate-900 dark:text-white">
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
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        purgaDias === dias
                          ? 'bg-[#ff5500]/15 border-[#ff5500] text-[#ff5500] font-bold shadow-xs'
                          : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] text-slate-700 dark:text-zinc-300 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-base font-black ">{dias}</div>
                      <div className="text-2xs text-slate-400 dark:text-zinc-500 mt-0.5">Días</div>
                    </button>
                  ))}
                </div>

                {/* Custom days input */}
                <div className="flex items-center gap-2 pt-2 text-xs">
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
                    className="w-24 px-2.5 py-1 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-center focus:outline-hidden focus:border-[#ff5500]"
                  />
                  <span className="text-slate-500 dark:text-zinc-400">días de antigüedad</span>
                </div>
              </div>

              {/* Impact Preview Card */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  <span>Impacto de la Purga (Fecha de corte: {formatDate(cutoffDate.toISOString())})</span>
                  <span className="text-[#ff5500] ">
                    {proyectosParaPurgar.length + tareasParaPurgar.length} registros a eliminar
                  </span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] space-y-1">
                    <div className="flex items-center justify-between text-slate-600 dark:text-zinc-400">
                      <span>Proyectos archivados &gt; {purgaDias} días:</span>
                      <strong className="text-slate-900 dark:text-white text-sm">
                        {proyectosParaPurgar.length}
                      </strong>
                    </div>
                    <p className="text-2xs text-slate-400 dark:text-zinc-500">
                      Incluye eliminación de tareas vinculadas, historial y cotizaciones del proyecto.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] space-y-1">
                    <div className="flex items-center justify-between text-slate-600 dark:text-zinc-400">
                      <span>Tareas archivadas &gt; {purgaDias} días:</span>
                      <strong className="text-slate-900 dark:text-white text-sm">
                        {tareasParaPurgar.length}
                      </strong>
                    </div>
                    <p className="text-2xs text-slate-400 dark:text-zinc-500">
                      Tareas archivadas con fecha de archivado anterior al corte.
                    </p>
                  </div>
                </div>

                {/* Execute button */}
                <div className="pt-2 flex items-center justify-between">
                  <div className="text-2xs text-slate-500 dark:text-zinc-500">
                    💡 La purga ejecuta la Stored Procedure <code className=" text-slate-700 dark:text-zinc-300">purgar_registros_archivados({purgaDias})</code>.
                  </div>

                  <button
                    onClick={handleEjecutarPurga}
                    disabled={isPurgando || (proyectosParaPurgar.length === 0 && tareasParaPurgar.length === 0)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer ${
                      proyectosParaPurgar.length === 0 && tareasParaPurgar.length === 0
                        ? 'bg-slate-200 dark:bg-[#18181c] text-slate-400 dark:text-zinc-600 cursor-not-allowed'
                        : 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20 active:scale-[0.98]'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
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
        <div className="p-3.5 border-t border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#0b0b0d] flex items-center justify-between">
          <div className="text-2xs text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 ">
            <Info className="w-3.5 h-3.5 text-[#ff5500]" />
            <span>Los registros archivados no aparecen en Kanban ni Dashboard diarios.</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 bg-white dark:bg-[#18181c] hover:bg-slate-100 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] rounded-lg transition-colors cursor-pointer"
          >
            Cerrar Panel
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          description={confirmModal.description}
          confirmText={confirmModal.confirmText}
          variant={confirmModal.variant}
        />
      )}
    </div>
  );
}
