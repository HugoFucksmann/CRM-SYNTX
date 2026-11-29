import React, { useState, useMemo, useCallback } from 'react';
import { PipelineKanban } from '../components/negocios/PipelineKanban';
import { NegociosTableView } from '../components/negocios/NegociosTableView';
import { MantenimientoArchivadosModal } from '../components/mantenimiento/MantenimientoArchivadosModal';
import { useCRMActions } from '../context/CRMContext';
import { useAuth } from '../context/AuthContext';
import { useNegocios } from '../hooks/useNegocios';
import { Plus, LayoutGrid, List, Archive } from 'lucide-react';

export function PipelineVentasPage() {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [isMaintenanceOpen, setIsMaintenanceOpen] = useState(false);
  const { openQuickCreate } = useCRMActions();
  const { isAdmin, canWrite } = useAuth();
  const { allNegocios } = useNegocios({ archivado: 'todas', enabled: isAdmin });

  const archivedVentasCount = useMemo(
    () => (isAdmin ? allNegocios.filter(n => Boolean(n.archivado)).length : 0),
    [isAdmin, allNegocios]
  );

  const handleOpenMaintenance = useCallback(() => setIsMaintenanceOpen(true), []);
  const handleCloseMaintenance = useCallback(() => setIsMaintenanceOpen(false), []);
  const handleSetKanban = useCallback(() => setViewMode('kanban'), []);
  const handleSetTable = useCallback(() => setViewMode('table'), []);
  const handleCreateNegocio = useCallback(() => openQuickCreate('negocio'), [openQuickCreate]);

  return (
    <div className="space-y-2.5">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-muted">
          Embudo comercial y oportunidades activas
        </span>

        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {/* Button to open Archived / Purge modal */}
          {isAdmin && (
            <button
              onClick={handleOpenMaintenance}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-raised dark:hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer"
              title="Ver proyectos archivados y gestionar purga"
            >
              <Archive className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span>Archivados</span>
              {archivedVentasCount > 0 && (
                <span className="px-1.5 py-0.5 rounded text-3xs font-medium bg-raised dark:bg-inset text-slate-700 dark:text-zinc-300 tabular-nums">
                  {archivedVentasCount}
                </span>
              )}
            </button>
          )}

          {/* Switch Kanban / Table */}
          <div className="flex items-center bg-raised dark:bg-inset border border-line rounded-md p-0.5 text-xs">
            <button
              onClick={handleSetKanban}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-surface dark:bg-surface-hover text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
            <button
              onClick={handleSetTable}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-surface dark:bg-surface-hover text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Tabla</span>
            </button>
          </div>

          <button
            onClick={handleCreateNegocio}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo proyecto</span>
          </button>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <PipelineKanban pipeline="ventas" />
      ) : (
        <NegociosTableView pipeline="ventas" />
      )}

      {/* Maintenance & Archive Modal */}
      {isAdmin && isMaintenanceOpen && (
        <MantenimientoArchivadosModal
          isOpen={isMaintenanceOpen}
          onClose={handleCloseMaintenance}
          defaultTab="proyectos"
        />
      )}
    </div>
  );
}
