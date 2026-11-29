import React from 'react';
import { CheckSquare, Clock, AlertTriangle, CheckCircle, Sun, Target, Code2, ListTodo } from 'lucide-react';
import { KpiGrid, KpiCard } from '../shared/KpiCard';

export type TaskCategoryFilter = 'todas' | 'hoy' | 'comercial' | 'desarrollo' | 'general' | 'vencidas';

export interface TareasStats {
  total: number;
  pendientes: number;
  enProgreso: number;
  urgentes: number;
  hoyCount: number;
  comercialCount: number;
  devCount: number;
  generalCount: number;
  vencidasCount: number;
  completadas: number;
  porcentajeCompletadas: number;
}

interface TareasKpiStripProps {
  stats: TareasStats;
  categoryFilter: TaskCategoryFilter;
  onCategoryChange: (category: TaskCategoryFilter) => void;
}

export const TareasKpiStrip = React.memo(function TareasKpiStrip({
  stats,
  categoryFilter,
  onCategoryChange,
}: TareasKpiStripProps) {
  return (
    <>
      {/* KPI Cards Strip */}
      <KpiGrid>
        <KpiCard
          label="Total Tareas"
          value={stats.total}
          subtext="en sistema"
          tone="sky"
          icon={<CheckSquare />}
        />
        <KpiCard
          label="Pendientes"
          value={stats.pendientes}
          subtext={stats.enProgreso > 0 ? `+${stats.enProgreso} en progreso` : 'por realizar'}
          tone="amber"
          icon={<Clock />}
        />
        <KpiCard
          label="Alta Prioridad"
          value={stats.urgentes}
          subtext="urgentes/altas"
          tone="rose"
          icon={<AlertTriangle />}
        />
        <KpiCard
          label="Completadas"
          value={stats.completadas}
          subtext={`(${stats.porcentajeCompletadas}%)`}
          tone="emerald"
          icon={<CheckCircle />}
        />
      </KpiGrid>

      {/* Quick Category Tabs Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scrollbar">
        <button
          onClick={() => onCategoryChange('todas')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'todas'
              ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
              : 'bg-surface border-line text-muted hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>Todas</span>
          <span className="px-1.5 py-0.5 rounded bg-inset text-2xs text-muted tabular-nums">
            {stats.total}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('hoy')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'hoy'
              ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
              : 'bg-surface border-line text-muted hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sun className="w-3.5 h-3.5 text-amber-500" />
          <span>Mis tareas de hoy</span>
          {stats.hoyCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-2xs text-amber-600 dark:text-amber-400 tabular-nums">
              {stats.hoyCount}
            </span>
          )}
        </button>

        <button
          onClick={() => onCategoryChange('comercial')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'comercial'
              ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
              : 'bg-surface border-line text-muted hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Target className="w-3.5 h-3.5 text-indigo-500" />
          <span>Comercial / Ventas</span>
          <span className="px-1.5 py-0.5 rounded bg-inset text-2xs text-muted tabular-nums">
            {stats.comercialCount}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('desarrollo')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'desarrollo'
              ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
              : 'bg-surface border-line text-muted hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Code2 className="w-3.5 h-3.5 text-sky-500" />
          <span>Desarrollo / Dev</span>
          <span className="px-1.5 py-0.5 rounded bg-inset text-2xs text-muted tabular-nums">
            {stats.devCount}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('general')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'general'
              ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
              : 'bg-surface border-line text-muted hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ListTodo className="w-3.5 h-3.5 text-muted" />
          <span>General</span>
          <span className="px-1.5 py-0.5 rounded bg-inset text-2xs text-muted tabular-nums">
            {stats.generalCount}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('vencidas')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            categoryFilter === 'vencidas'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              : 'bg-surface border-line text-muted hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
          <span>Vencidas</span>
          {stats.vencidasCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-2xs text-rose-600 dark:text-rose-400 tabular-nums">
              {stats.vencidasCount}
            </span>
          )}
        </button>
      </div>
    </>
  );
});
