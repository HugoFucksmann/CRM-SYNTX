import React from 'react';
import { CheckSquare, Clock, AlertTriangle, CheckCircle } from 'lucide-react';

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Total Tareas
            </span>
            <CheckSquare className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 dark:text-white">{stats.total}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">en sistema</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Pendientes
            </span>
            <Clock className="w-4 h-4 text-[#ff5500]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-[#ff5500]">{stats.pendientes}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">
              {stats.enProgreso > 0 ? `+${stats.enProgreso} en progreso` : 'por realizar'}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Alta Prioridad
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-rose-500">{stats.urgentes}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">urgentes/altas</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Completadas
            </span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-emerald-500">{stats.completadas}</span>
            <span className="text-2xs text-emerald-600/80 dark:text-emerald-400/80 ">
              ({stats.porcentajeCompletadas}%)
            </span>
          </div>
        </div>
      </div>

      {/* Quick Category Tabs Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        <button
          onClick={() => onCategoryChange('todas')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            categoryFilter === 'todas'
              ? 'bg-[#ff5500] text-white shadow-xs'
              : 'bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>Todas</span>
          <span className={`px-1.5 py-0.5 rounded-full text-2xs  ${categoryFilter === 'todas' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'}`}>
            {stats.total}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('hoy')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            categoryFilter === 'hoy'
              ? 'bg-[#ff5500] text-white shadow-xs'
              : 'bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>☀️ Mis tareas de hoy</span>
          {stats.hoyCount > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-2xs  ${categoryFilter === 'hoy' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'}`}>
              {stats.hoyCount}
            </span>
          )}
        </button>

        <button
          onClick={() => onCategoryChange('comercial')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            categoryFilter === 'comercial'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>🎯 Comercial / Ventas</span>
          <span className={`px-1.5 py-0.5 rounded-full text-2xs  ${categoryFilter === 'comercial' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'}`}>
            {stats.comercialCount}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('desarrollo')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            categoryFilter === 'desarrollo'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>💻 Desarrollo / Dev</span>
          <span className={`px-1.5 py-0.5 rounded-full text-2xs  ${categoryFilter === 'desarrollo' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'}`}>
            {stats.devCount}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('general')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            categoryFilter === 'general'
              ? 'bg-[#ff5500] text-white shadow-xs'
              : 'bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>📋 General</span>
          <span className={`px-1.5 py-0.5 rounded-full text-2xs  ${categoryFilter === 'general' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'}`}>
            {stats.generalCount}
          </span>
        </button>

        <button
          onClick={() => onCategoryChange('vencidas')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            categoryFilter === 'vencidas'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>⚠️ Vencidas</span>
          {stats.vencidasCount > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-2xs  ${categoryFilter === 'vencidas' ? 'bg-white/20 text-white' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'}`}>
              {stats.vencidasCount}
            </span>
          )}
        </button>
      </div>
    </>
  );
}
