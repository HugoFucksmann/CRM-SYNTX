import React, { useRef } from 'react';
import { Activity, Calendar, FileText, Mail, Search } from 'lucide-react';

interface TimelineTabOption {
  id: string;
  label: string;
}

interface ActividadesFilterBarProps {
  stats: {
    total: number;
    emails: number;
    reunionesDocs: number;
    notasLlamadas: number;
  };
  searchTerm: string;
  onSearchTermChange: (val: string) => void;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  tipoFilter: string;
  onTipoFilterChange: (tipo: string) => void;
  tabs: ReadonlyArray<TimelineTabOption>;
}

export const ActividadesFilterBar: React.FC<ActividadesFilterBarProps> = ({
  stats,
  searchTerm,
  onSearchTermChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  tipoFilter,
  onTipoFilterChange,
  tabs,
}) => {
  const dateFromRef = useRef<HTMLInputElement>(null);
  const dateToRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">Total Actividades 360°</span>
            <Activity className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 dark:text-white">{stats.total}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">eventos</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">Emails & Mensajes</span>
            <Mail className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-sky-500">{stats.emails}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">mensajes</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">Meetings & Documentos</span>
            <Calendar className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-indigo-500 dark:text-indigo-400">{stats.reunionesDocs}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">hitos</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">Notas & Llamadas</span>
            <FileText className="w-4 h-4 text-[#ff5500]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-[#ff5500]">{stats.notasLlamadas}</span>
            <span className="text-2xs text-slate-400 dark:text-zinc-500">registros</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xs">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => onSearchTermChange(e.target.value)}
              placeholder="Buscar por notas, acuerdos, correos, clientes o negocios..."
              className="w-full pl-10 pr-3.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] rounded-lg px-2 py-1">
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-0 pointer-events-none" />
                <input
                  ref={dateFromRef}
                  type="date"
                  value={dateFrom}
                  onChange={e => onDateFromChange(e.target.value)}
                  onClick={e => {
                    try {
                      e.currentTarget.showPicker();
                    } catch {
                      // showPicker unsupported
                    }
                  }}
                  className="pl-5 relative bg-transparent text-xs text-slate-700 dark:text-zinc-300 outline-none w-32 cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                />
              </div>

              <span className="text-slate-400 mx-2">-</span>

              <div className="relative flex items-center">
                <input
                  ref={dateToRef}
                  type="date"
                  value={dateTo}
                  onChange={e => onDateToChange(e.target.value)}
                  onClick={e => {
                    try {
                      e.currentTarget.showPicker();
                    } catch {
                      // showPicker unsupported
                    }
                  }}
                  className="relative bg-transparent text-xs text-slate-700 dark:text-zinc-300 outline-none w-32 cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                />
              </div>

              {(dateFrom || dateTo) && (
                <button
                  onClick={() => {
                    onDateFromChange('');
                    onDateToChange('');
                  }}
                  className="ml-2 text-slate-400 hover:text-rose-500 transition-colors z-10 relative"
                  title="Limpiar fechas"
                >
                  &times;
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => onTipoFilterChange(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tipoFilter === tab.id
                  ? 'bg-[#ff5500] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};
