import React from 'react';
import {
  Activity as ActivityIcon,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Plus,
  Video,
} from 'lucide-react';
import { Mensaje, Nota, Reunion, Tarea } from '../../types/crm';
import { formatDate, formatDateTime } from '../../lib/utils';
import { ChannelBadge } from '../shared/ChannelBadge';
import { SafeExternalLink } from '../shared/SafeExternalLink';

export type ContactoTimelineItem =
  | { id: string; date: string; type: 'mensaje'; data: Mensaje }
  | { id: string; date: string; type: 'actividad'; data: Nota }
  | { id: string; date: string; type: 'reunion'; data: Reunion };

interface ContactoHubTabsProps {
  activeHubTab: 'timeline' | 'tareas' | 'reuniones';
  setActiveHubTab: (tab: 'timeline' | 'tareas' | 'reuniones') => void;
  timelineFilter: 'todos' | 'mensajes' | 'actividades' | 'reuniones';
  setTimelineFilter: (f: 'todos' | 'mensajes' | 'actividades' | 'reuniones') => void;
  taskFilter: 'todas' | 'pendientes' | 'completadas';
  setTaskFilter: (f: 'todas' | 'pendientes' | 'completadas') => void;
  timelineCount: number;
  filteredTimeline: ContactoTimelineItem[];
  tareasCount: number;
  filteredTareas: Tarea[];
  reuniones: Reunion[];
  canWrite: boolean;
  onToggleTask: (params: { id: string; completed: boolean }) => void;
  onNewTask: () => void;
  onNewReunion: () => void;
}

export const ContactoHubTabs: React.FC<ContactoHubTabsProps> = ({
  activeHubTab,
  setActiveHubTab,
  timelineFilter,
  setTimelineFilter,
  taskFilter,
  setTaskFilter,
  timelineCount,
  filteredTimeline,
  tareasCount,
  filteredTareas,
  reuniones,
  canWrite,
  onToggleTask,
  onNewTask,
  onNewReunion,
}) => (
  <div className="lg:col-span-7 space-y-3 sm:space-y-3.5">
    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 shadow-xs space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#1f1f24] gap-2 flex-wrap">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0b0b0d] p-0.5 rounded-lg border border-slate-200 dark:border-[#1f1f24] text-xs">
          <button
            onClick={() => setActiveHubTab('timeline')}
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeHubTab === 'timeline'
                ? 'bg-[#ff5500] text-white shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ActivityIcon className="w-3.5 h-3.5" />
            <span>Historial 360°</span>
            <span className=" text-2xs opacity-80">({timelineCount})</span>
          </button>

          <button
            onClick={() => setActiveHubTab('tareas')}
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeHubTab === 'tareas'
                ? 'bg-[#ff5500] text-white shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Tareas</span>
            <span className=" text-2xs opacity-80">({tareasCount})</span>
          </button>

          <button
            onClick={() => setActiveHubTab('reuniones')}
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeHubTab === 'reuniones'
                ? 'bg-[#ff5500] text-white shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Reuniones</span>
            <span className=" text-2xs opacity-80">({reuniones.length})</span>
          </button>
        </div>

        {activeHubTab === 'timeline' && (
          <div className="flex items-center gap-1 text-2xs">
            {(['todos', 'mensajes', 'actividades', 'reuniones'] as const).map(f => (
              <button
                key={f}
                onClick={() => setTimelineFilter(f)}
                className={`px-2 py-0.5 rounded capitalize transition-colors font-medium cursor-pointer ${
                  timelineFilter === f
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                {f === 'actividades' ? 'notas' : f}
              </button>
            ))}
          </div>
        )}

        {activeHubTab === 'tareas' && (
          <div className="flex items-center gap-1 text-2xs">
            {(['pendientes', 'todas', 'completadas'] as const).map(f => (
              <button
                key={f}
                onClick={() => setTaskFilter(f)}
                className={`px-2 py-0.5 rounded capitalize transition-colors font-medium cursor-pointer ${
                  taskFilter === f
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                {f}
              </button>
            ))}
            <button
              onClick={onNewTask}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Agregar tarea'}
              className="ml-1 text-2xs font-bold text-[#ff5500] hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-3 h-3" />
              <span>Agregar</span>
            </button>
          </div>
        )}

        {activeHubTab === 'reuniones' && (
          <button
            onClick={onNewReunion}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Agendar nueva cita'}
            className="text-2xs font-bold text-[#ff5500] hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-3 h-3" />
            <span>Agendar Cita</span>
          </button>
        )}
      </div>

      {activeHubTab === 'timeline' && (
        <div>
          {filteredTimeline.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500 ">
              No hay interacciones registradas en este filtro.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTimeline.map(item => {
                if (item.type === 'mensaje') {
                  const m = item.data;
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-blue-500/20 dark:border-blue-500/10 hover:border-blue-500/40 transition-colors space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ChannelBadge canal={m.canal} direccion={m.direccion} size="sm" />
                          {m.metadata?.asunto && (
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {m.metadata.asunto}
                            </span>
                          )}
                        </div>
                        <span className="text-2xs text-slate-400 dark:text-zinc-500 shrink-0">
                          {formatDateTime(m.created_at)}
                        </span>
                      </div>
                      <p className="text-2xs text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap pl-1">
                        {m.contenido}
                      </p>
                    </div>
                  );
                }

                if (item.type === 'actividad') {
                  const a = item.data;
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-amber-500/20 dark:border-amber-500/10 hover:border-amber-500/40 transition-colors space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="p-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 text-2xs font-bold">
                            {a.tipo || 'NOTA'}
                          </span>
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {a.titulo || 'Nota técnica'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 text-2xs text-slate-400 dark:text-zinc-500 ">
                          {a.responsable && (
                            <span className="text-slate-500 dark:text-zinc-400">{a.responsable} •</span>
                          )}
                          <span>{formatDateTime(a.created_at)}</span>
                        </div>
                      </div>
                      {a.descripcion && (
                        <p className="text-2xs text-slate-700 dark:text-zinc-300 leading-relaxed pl-1">
                          {a.descripcion}
                        </p>
                      )}
                    </div>
                  );
                }

                const r = item.data;
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-purple-500/20 dark:border-purple-500/10 hover:border-purple-500/40 transition-colors space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="p-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 text-2xs font-bold">
                          Reunión
                        </span>
                        <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {r.titulo}
                        </span>
                      </div>
                      <span className="text-2xs font-semibold text-purple-600 dark:text-purple-400 shrink-0">
                        {formatDateTime(r.fecha_inicio)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-1 text-2xs">
                      {r.notas ? (
                        <p className="text-slate-600 dark:text-zinc-400 truncate">{r.notas}</p>
                      ) : (
                        <span className="text-slate-400 dark:text-zinc-500 text-2xs">Sin notas</span>
                      )}
                      {r.link && (
                        <SafeExternalLink
                          href={r.link}
                          className="inline-flex items-center gap-1 text-2xs text-[#ff5500] hover:underline font-bold shrink-0"
                        >
                          <Video className="w-3 h-3" />
                          <span>Entrar</span>
                        </SafeExternalLink>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeHubTab === 'tareas' && (
        <div>
          {filteredTareas.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500 ">
              No hay tareas en este estado.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredTareas.map(t => (
                <div
                  key={t.id}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <button
                        onClick={() => canWrite && onToggleTask({ id: t.id, completed: t.estado !== 'completada' })}
                        disabled={!canWrite}
                        className="text-slate-400 hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          !canWrite
                            ? 'Solo lectura: tu rol no permite modificar datos'
                            : t.estado === 'completada'
                            ? 'Marcar pendiente'
                            : 'Marcar completada'
                        }
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            t.estado === 'completada'
                              ? 'text-emerald-500 fill-emerald-500/20'
                              : 'text-slate-400 dark:text-zinc-500'
                          }`}
                        />
                      </button>
                      <span
                        className={`font-semibold text-xs truncate ${
                          t.estado === 'completada'
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {t.titulo}
                      </span>
                    </div>

                    <span
                      className={`text-2xs font-bold  px-1.5 py-0.5 rounded  ${
                        t.prioridad === 'urgente'
                          ? 'bg-rose-600/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                          : t.prioridad === 'alta'
                          ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                          : t.prioridad === 'media'
                          ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                          : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      {t.prioridad || 'normal'}
                    </span>
                  </div>

                  {t.fecha_vencimiento && (
                    <div className="text-2xs text-slate-500 dark:text-zinc-500 flex items-center gap-1 mt-1 pl-5.5">
                      <Clock className="w-2.5 h-2.5 text-slate-400" />
                      <span>Vence: {formatDate(t.fecha_vencimiento)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeHubTab === 'reuniones' && (
        <div>
          {reuniones.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500 ">
              No hay reuniones registradas con este contacto.
            </div>
          ) : (
            <div className="space-y-1.5">
              {reuniones.map(r => (
                <div
                  key={r.id}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{r.titulo}</span>
                    <span className="text-2xs font-semibold text-purple-600 dark:text-purple-400 shrink-0">
                      {formatDateTime(r.fecha_inicio)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1 text-2xs">
                    <span className="text-slate-600 dark:text-zinc-400 truncate text-2xs">
                      {r.tipo || 'calcom'}
                    </span>
                    {r.link && (
                      <SafeExternalLink
                        href={r.link}
                        className="inline-flex items-center gap-1 text-2xs text-[#ff5500] hover:underline font-bold shrink-0"
                      >
                        <Video className="w-3 h-3" />
                        <span>Entrar a la sala</span>
                      </SafeExternalLink>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  </div>
);
