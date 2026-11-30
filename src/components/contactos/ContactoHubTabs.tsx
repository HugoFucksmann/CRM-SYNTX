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
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';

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

export const ContactoHubTabs: React.FC<ContactoHubTabsProps> = React.memo(({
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
}) => {
  const {
    visibleItems: visibleTimeline,
    hasMore: hasMoreTimeline,
    showMore: showMoreTimeline,
  } = useProgressiveList(filteredTimeline, {
    initialLimit: 30,
    step: 30,
    resetKey: `timeline:${timelineFilter}`,
  });

  const {
    visibleItems: visibleTareas,
    hasMore: hasMoreTareas,
    showMore: showMoreTareas,
  } = useProgressiveList(filteredTareas, {
    initialLimit: 30,
    step: 30,
    resetKey: `tareas:${taskFilter}`,
  });

  const {
    visibleItems: visibleReuniones,
    hasMore: hasMoreReuniones,
    showMore: showMoreReuniones,
  } = useProgressiveList(reuniones, {
    initialLimit: 30,
    step: 30,
    resetKey: `reuniones:${activeHubTab}`,
  });

  return (
  <div className="lg:col-span-7 space-y-3">
    <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
      <div className="flex items-center justify-between pb-2 border-b border-line gap-2 flex-wrap">
        <div className="flex items-center gap-0.5 bg-inset p-0.5 rounded-md border border-line text-xs">
          <button
            onClick={() => setActiveHubTab('timeline')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeHubTab === 'timeline'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-slate-500 dark:text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            <ActivityIcon className={`w-3.5 h-3.5 ${activeHubTab === 'timeline' ? 'text-accent' : ''}`} />
            <span>Historial 360°</span>
            <span className="text-2xs opacity-75 tabular-nums">({timelineCount})</span>
          </button>

          <button
            onClick={() => setActiveHubTab('tareas')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeHubTab === 'tareas'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-slate-500 dark:text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            <CheckSquare className={`w-3.5 h-3.5 ${activeHubTab === 'tareas' ? 'text-accent' : ''}`} />
            <span>Tareas</span>
            <span className="text-2xs opacity-75 tabular-nums">({tareasCount})</span>
          </button>

          <button
            onClick={() => setActiveHubTab('reuniones')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeHubTab === 'reuniones'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-slate-500 dark:text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            <Calendar className={`w-3.5 h-3.5 ${activeHubTab === 'reuniones' ? 'text-accent' : ''}`} />
            <span>Reuniones</span>
            <span className="text-2xs opacity-75 tabular-nums">({reuniones.length})</span>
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
                    ? 'bg-raised text-slate-900 dark:text-white border border-line-strong'
                    : 'text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200 border border-transparent'
                }`}
              >
                {f === 'actividades' ? 'notas' : f}
              </button>
            ))}
          </div>
        )}

        {activeHubTab === 'tareas' && (
          <div className="flex items-center gap-1 text-2xs">
            {(['todas', 'pendientes', 'completadas'] as const).map(f => (
              <button
                key={f}
                onClick={() => setTaskFilter(f)}
                className={`px-2 py-0.5 rounded capitalize transition-colors font-medium cursor-pointer ${
                  taskFilter === f
                    ? 'bg-raised text-slate-900 dark:text-white border border-line-strong'
                    : 'text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200 border border-transparent'
                }`}
              >
                {f}
              </button>
            ))}
            <button
              onClick={onNewTask}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Agregar tarea'}
              className="ml-1 text-2xs font-medium text-accent hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
            className="text-2xs font-medium text-accent hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-3 h-3" />
            <span>Agendar Cita</span>
          </button>
        )}
      </div>

      {activeHubTab === 'timeline' && (
        <div>
          {filteredTimeline.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-muted">
              No hay interacciones registradas en este filtro.
            </div>
          ) : (
            <div className="divide-y divide-line border border-line rounded-md bg-inset/40 dark:bg-page/40">
              {visibleTimeline.map(item => {
                if (item.type === 'mensaje') {
                  const m = item.data;
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 hover:bg-surface-hover/50 transition-colors space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ChannelBadge canal={m.canal} direccion={m.direccion} size="sm" />
                          {m.metadata?.asunto && (
                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                              {m.metadata.asunto}
                            </span>
                          )}
                        </div>
                        <span className="text-2xs text-slate-400 dark:text-muted shrink-0 tabular-nums">
                          {formatDateTime(m.created_at)}
                        </span>
                      </div>
                      <p className="text-2xs text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap pl-0.5">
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
                      className="p-2.5 hover:bg-surface-hover/50 transition-colors space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-3xs font-semibold uppercase tracking-wide text-accent">
                            {a.tipo || 'NOTA'}
                          </span>
                          <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                            {a.titulo || 'Nota técnica'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 text-2xs text-slate-400 dark:text-muted tabular-nums">
                          {a.responsable && (
                            <span className="text-slate-500 dark:text-zinc-400">{a.responsable} •</span>
                          )}
                          <span>{formatDateTime(a.created_at)}</span>
                        </div>
                      </div>
                      {a.descripcion && (
                        <p className="text-2xs text-slate-600 dark:text-zinc-300 leading-relaxed pl-0.5">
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
                    className="p-2.5 hover:bg-surface-hover/50 transition-colors space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-400 text-3xs font-semibold">
                          Reunión
                        </span>
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          {r.titulo}
                        </span>
                      </div>
                      <span className="text-2xs font-medium text-purple-600 dark:text-purple-400 shrink-0 tabular-nums">
                        {formatDateTime(r.fecha_inicio)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-0.5 text-2xs">
                      {r.notas ? (
                        <p className="text-slate-600 dark:text-muted truncate">{r.notas}</p>
                      ) : (
                        <span className="text-slate-400 dark:text-faint text-2xs">Sin notas</span>
                      )}
                      {r.link && (
                        <SafeExternalLink
                          href={r.link}
                          className="inline-flex items-center gap-1 text-2xs text-accent hover:underline font-medium shrink-0"
                        >
                          <Video className="w-3 h-3" />
                          <span>Entrar</span>
                        </SafeExternalLink>
                      )}
                    </div>
                  </div>
                );
              })}
              <LoadMoreBar
                compact
                onlyWhenHasMore
                loadedCount={visibleTimeline.length}
                totalCount={filteredTimeline.length}
                hasMore={hasMoreTimeline}
                onLoadMore={showMoreTimeline}
                itemLabel="interacciones"
              />
            </div>
          )}
        </div>
      )}

      {activeHubTab === 'tareas' && (
        <div>
          {filteredTareas.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-muted space-y-1.5">
              <p>
                {tareasCount === 0
                  ? 'No hay tareas registradas con este contacto.'
                  : taskFilter === 'pendientes'
                  ? 'No hay tareas pendientes.'
                  : taskFilter === 'completadas'
                  ? 'No hay tareas completadas.'
                  : 'No hay tareas en este estado.'}
              </p>
              {tareasCount > 0 && taskFilter !== 'todas' && (
                <button
                  type="button"
                  onClick={() => setTaskFilter('todas')}
                  className="text-2xs font-medium text-accent hover:underline cursor-pointer"
                >
                  Ver todas ({tareasCount})
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-line border border-line rounded-md bg-inset/40 dark:bg-page/40">
              {visibleTareas.map(t => (
                <div
                  key={t.id}
                  className="p-2.5 hover:bg-surface-hover/50 transition-colors"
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
                              : 'text-slate-400 dark:text-muted'
                          }`}
                        />
                      </button>
                      <span
                        className={`font-medium text-xs truncate ${
                          t.estado === 'completada' || t.estado === 'cancelada'
                            ? 'line-through text-slate-400 dark:text-muted'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {t.titulo}
                      </span>
                      {t.estado !== 'pendiente' && (
                        <span
                          className={`text-2xs font-medium shrink-0 ${
                            t.estado === 'completada'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : t.estado === 'en_progreso'
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-slate-400 dark:text-muted'
                          }`}
                        >
                          {t.estado === 'en_progreso'
                            ? 'En progreso'
                            : t.estado === 'completada'
                            ? 'Completada'
                            : 'Cancelada'}
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-2xs font-medium px-1.5 py-0.5 rounded ${
                        t.prioridad === 'urgente'
                          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                          : t.prioridad === 'alta'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                          : t.prioridad === 'media'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                          : 'bg-raised text-slate-600 dark:text-muted border border-line'
                      }`}
                    >
                      {t.prioridad || 'normal'}
                    </span>
                  </div>

                  {t.fecha_vencimiento && (
                    <div className="text-2xs text-slate-500 dark:text-muted flex items-center gap-1 mt-1 pl-5.5 tabular-nums">
                      <Clock className="w-2.5 h-2.5 text-slate-400 dark:text-faint" />
                      <span>Vence: {formatDate(t.fecha_vencimiento)}</span>
                    </div>
                  )}
                </div>
              ))}
              <LoadMoreBar
                compact
                onlyWhenHasMore
                loadedCount={visibleTareas.length}
                totalCount={filteredTareas.length}
                hasMore={hasMoreTareas}
                onLoadMore={showMoreTareas}
                itemLabel="tareas"
              />
            </div>
          )}
        </div>
      )}

      {activeHubTab === 'reuniones' && (
        <div>
          {reuniones.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-muted">
              No hay reuniones registradas con este contacto.
            </div>
          ) : (
            <div className="divide-y divide-line border border-line rounded-md bg-inset/40 dark:bg-page/40">
              {visibleReuniones.map(r => (
                <div
                  key={r.id}
                  className="p-2.5 hover:bg-surface-hover/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">{r.titulo}</span>
                    <span className="text-2xs font-medium text-purple-600 dark:text-purple-400 shrink-0 tabular-nums">
                      {formatDateTime(r.fecha_inicio)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1 text-2xs">
                    <span className="text-slate-500 dark:text-muted truncate text-2xs">
                      {r.tipo || 'calcom'}
                    </span>
                    {r.link && (
                      <SafeExternalLink
                        href={r.link}
                        className="inline-flex items-center gap-1 text-2xs text-accent hover:underline font-medium shrink-0"
                      >
                        <Video className="w-3 h-3" />
                        <span>Entrar a la sala</span>
                      </SafeExternalLink>
                    )}
                  </div>
                </div>
              ))}
              <LoadMoreBar
                compact
                onlyWhenHasMore
                loadedCount={visibleReuniones.length}
                totalCount={reuniones.length}
                hasMore={hasMoreReuniones}
                onLoadMore={showMoreReuniones}
                itemLabel="reuniones"
              />
            </div>
          )}
        </div>
      )}
    </div>
  </div>
  );
});
