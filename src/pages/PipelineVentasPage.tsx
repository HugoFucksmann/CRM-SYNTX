import React, { useState } from 'react';
import { PipelineKanban } from '../components/negocios/PipelineKanban';
import { NegociosTableView } from '../components/negocios/NegociosTableView';
import { MantenimientoArchivadosModal } from '../components/mantenimiento/MantenimientoArchivadosModal';
import { useCRM } from '../context/CRMContext';
import { useAuth } from '../context/AuthContext';
import { useNegocios } from '../hooks/useNegocios';
import { Plus, LayoutGrid, List, Archive } from 'lucide-react';

export function PipelineVentasPage() {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [isMaintenanceOpen, setIsMaintenanceOpen] = useState(false);
  const { openQuickCreate } = useCRM();
  const { isAdmin, canWrite } = useAuth();
  const { allNegocios } = useNegocios({ archivado: 'todas' });

  const archivedVentasCount = allNegocios.filter(
    n => Boolean(n.archivado)
  ).length;

  return (
    <div className="space-y-3">
      {/* Top Controls */}
      <div className="flex items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {/* Button to open Archived / Purge modal */}
          {isAdmin && (
            <button
              onClick={() => setIsMaintenanceOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-raised dark:hover:bg-surface-hover border border-line dark:border-line-strong rounded-lg transition-colors cursor-pointer"
              title="Ver proyectos archivados y gestionar purga"
            >
              <Archive className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span>Archivados</span>
              {archivedVentasCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-2xs font-bold bg-surface-hover dark:bg-raised text-slate-700 dark:text-zinc-300">
                  {archivedVentasCount}
                </span>
              )}
            </button>
          )}

          {/* Switch Kanban / Table */}
          <div className="flex items-center bg-raised dark:bg-inset border border-line dark:border-line-strong rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setViewMode('kanban')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-surface dark:bg-surface-hover text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover/60 dark:hover:bg-surface-hover'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-surface dark:bg-surface-hover text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover/60 dark:hover:bg-surface-hover'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Tabla</span>
            </button>
          </div>

          <button
            onClick={() => openQuickCreate('negocio')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-4 h-4" />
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
          onClose={() => setIsMaintenanceOpen(false)}
          defaultTab="proyectos"
        />
      )}
    </div>
  );
}
