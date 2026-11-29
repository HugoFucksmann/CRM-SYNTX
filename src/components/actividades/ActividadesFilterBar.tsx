import React, { useRef } from 'react';
import { Activity, Calendar, FileText, Mail, Search } from 'lucide-react';
import { KpiGrid, KpiCard } from '../shared/KpiCard';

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

export const ActividadesFilterBar: React.FC<ActividadesFilterBarProps> = React.memo(({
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
      <KpiGrid>
        <KpiCard
          label="Total Actividades 360°"
          value={stats.total}
          subtext="eventos"
          tone="sky"
          icon={<Activity />}
        />
        <KpiCard
          label="Emails & Mensajes"
          value={stats.emails}
          subtext="mensajes"
          tone="accent"
          icon={<Mail />}
        />
        <KpiCard
          label="Meetings & Documentos"
          value={stats.reunionesDocs}
          subtext="hitos"
          tone="indigo"
          icon={<Calendar />}
        />
        <KpiCard
          label="Notas & Llamadas"
          value={stats.notasLlamadas}
          subtext="registros"
          tone="purple"
          icon={<FileText />}
        />
      </KpiGrid>

      <div className="flex flex-col gap-2.5 p-2.5 rounded-lg bg-surface border border-line">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => onSearchTermChange(e.target.value)}
              placeholder="Buscar por notas, acuerdos, correos, clientes o negocios..."
              className="w-full pl-8.5 pr-3 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs placeholder:text-faint focus:outline-hidden focus:border-accent/70"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-inset dark:bg-page border border-line rounded-md px-2 py-1">
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-faint absolute left-0 pointer-events-none" />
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
                  className="pl-5 relative bg-transparent text-xs text-slate-700 dark:text-zinc-300 tabular-nums outline-none w-30 cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                />
              </div>

              <span className="text-faint mx-1.5">-</span>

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
                  className="relative bg-transparent text-xs text-slate-700 dark:text-zinc-300 tabular-nums outline-none w-28 cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                />
              </div>

              {(dateFrom || dateTo) && (
                <button
                  onClick={() => {
                    onDateFromChange('');
                    onDateToChange('');
                  }}
                  className="ml-1.5 text-faint hover:text-rose-500 transition-colors z-10 relative cursor-pointer"
                  title="Limpiar fechas"
                >
                  &times;
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 overflow-x-auto pb-0.5 md:pb-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => onTipoFilterChange(tab.id)}
              className={`px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                tipoFilter === tab.id
                  ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
                  : 'bg-inset border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
});
