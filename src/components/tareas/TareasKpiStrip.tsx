import React from 'react';
import { CheckSquare, Clock, AlertTriangle, CheckCircle, Sun, Target, Code2, ListTodo } from 'lucide-react';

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

export function TareasKpiStrip({ stats, categoryFilter, onCategoryChange }: TareasKpiStripProps) {
  return (
    <>
      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-lg bg-surface border border-line">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-muted">
              Total Tareas
            </span>
            <CheckSquare className="w-3.5 h-3.5 text-faint" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-lg font-semibold text-slate-900 dark:text-white tabular-nums">{stats.total}</span>
            <span className="text-2xs text-faint">en sistema</span>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-surface border border-line">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-muted">
              Pendientes
            </span>
            <Clock className="w-3.5 h-3.5 text-accent" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-lg font-semibold text-accent tabular-nums">{stats.pendientes}</span>
            <span className="text-2xs text-faint tabular-nums">
              {stats.enProgreso > 0 ? `+${stats.enProgreso} en progreso` : 'por realizar'}
            </span>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-surface border border-line">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-muted">
              Alta Prioridad
            </span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">{stats.urgentes}</span>
            <span className="text-2xs text-faint">urgentes/altas</span>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-surface border border-line">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-muted">
              Completadas
            </span>
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">{stats.completadas}</span>
            <span className="text-2xs text-emerald-600/80 dark:text-emerald-400/80 tabular-nums">
              ({stats.porcentajeCompletadas}%)
            </span>
          </div>
        </div>
      </div>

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
}
