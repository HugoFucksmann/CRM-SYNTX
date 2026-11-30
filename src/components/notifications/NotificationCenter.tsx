import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../lib/utils';
import { AlertaNotificacion } from '../../types/crm';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  Video,
  FileText,
  Zap,
  Check,
  Trash2,
  X,
} from 'lucide-react';

const NOTIFICATION_FILTERS = ['todas', 'urgentes', 'tareas', 'reuniones'] as const;
type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

const ALERT_ICON_CONFIG: Record<string, { Icon: React.ComponentType<{ className?: string }>; colorClass: string }> = {
  tarea_vencida: { Icon: AlertTriangle, colorClass: 'text-rose-400' },
  tarea_hoy: { Icon: Clock, colorClass: 'text-amber-400' },
  reunion_hoy: { Icon: Video, colorClass: 'text-indigo-400' },
  negocio_estancado: { Icon: Clock, colorClass: 'text-accent-400' },
  presupuesto_pendiente: { Icon: FileText, colorClass: 'text-blue-400' },
  automatizacion_trigger: { Icon: Zap, colorClass: 'text-accent' },
};

const DEFAULT_ALERT_ICON = { Icon: Bell, colorClass: 'text-zinc-400' };
const EMPTY_ALERTS: AlertaNotificacion[] = [];

const NotificationAlertRow = React.memo(function NotificationAlertRow({
  alerta,
  canWrite,
  onClick,
  onQuickCompleteTask,
}: {
  alerta: AlertaNotificacion;
  canWrite: boolean;
  onClick: (alerta: AlertaNotificacion) => void;
  onQuickCompleteTask: (e: React.MouseEvent, tareaId: string, alertId: string) => void;
}) {
  const iconCfg = ALERT_ICON_CONFIG[alerta.tipo] ?? DEFAULT_ALERT_ICON;
  const AlertIcon = iconCfg.Icon;

  return (
    <div
      onClick={() => onClick(alerta)}
      className={`p-2.5 rounded-md flex items-start gap-2 text-xs transition-colors cursor-pointer group ${
        !alerta.leida
          ? 'bg-inset/80 dark:bg-surface hover:bg-raised dark:hover:bg-surface-hover'
          : 'hover:bg-inset dark:hover:bg-surface-hover text-slate-500 dark:text-zinc-400 opacity-85'
      }`}
    >
      <div className="mt-0.5">
        <AlertIcon className={`w-4 h-4 shrink-0 ${iconCfg.colorClass}`} />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-1">
          <h4
            className={`text-xs font-medium truncate ${
              !alerta.leida ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-zinc-300'
            }`}
          >
            {alerta.titulo}
          </h4>
          {!alerta.leida && (
            <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
          )}
        </div>

        <p className="text-2xs text-slate-600 dark:text-zinc-400 leading-snug line-clamp-2">
          {alerta.descripcion}
        </p>

        <div className="flex items-center justify-between pt-0.5 text-2xs text-slate-400 dark:text-muted tabular-nums">
          <span>{formatDateTime(alerta.fecha)}</span>

          <div className="flex items-center gap-1.5">
            {alerta.metadata?.tareaId && (
              <button
                type="button"
                disabled={!canWrite}
                onClick={e => {
                  const tareaId = alerta.metadata?.tareaId;
                  if (tareaId) onQuickCompleteTask(e, tareaId, alerta.id);
                }}
                className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:text-white hover:bg-emerald-600 dark:hover:bg-emerald-800 text-2xs flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-emerald-50 dark:disabled:hover:bg-emerald-950/60 disabled:hover:text-emerald-700 dark:disabled:hover:text-emerald-300"
                title={canWrite ? 'Marcar tarea como completada' : 'Solo lectura: tu rol no permite modificar datos'}
              >
                <Check className="w-2.5 h-2.5" />
                <span>Completar</span>
              </button>
            )}

            {alerta.metadata?.linkVideollamada && (
              <SafeExternalLink
                href={alerta.metadata.linkVideollamada}
                onClick={e => e.stopPropagation()}
                className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:text-white hover:bg-purple-600 dark:hover:bg-purple-800 text-2xs flex items-center gap-1 transition-colors"
              >
                <Video className="w-2.5 h-2.5" />
                <span>Entrar</span>
              </SafeExternalLink>
            )}

            <span className="text-slate-400 dark:text-muted group-hover:text-slate-700 dark:group-hover:text-zinc-300 flex items-center gap-0.5">
              Ver <ExternalLink className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

export const NotificationCenter = React.memo(function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>('todas');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { alertas, unreadCount, markAsRead, markAllAsRead, clearAllNotifications, toggleComplete } =
    useNotifications();
  const { canWrite } = useAuth();

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filteredAlertas = useMemo(() => {
    if (!isOpen) return EMPTY_ALERTS;
    if (filter === 'todas') return alertas;
    return alertas.filter(a => {
      if (filter === 'urgentes') return a.prioridad === 'urgente' || a.prioridad === 'alta';
      if (filter === 'tareas') return a.tipo === 'tarea_vencida' || a.tipo === 'tarea_hoy';
      return a.tipo === 'reunion_hoy';
    });
  }, [isOpen, alertas, filter]);

  const {
    visibleItems: visibleAlertas,
    visibleCount: visibleAlertasCount,
    totalCount: totalAlertasCount,
    hasMore: hasMoreAlertas,
    showMore: showMoreAlertas,
  } = useProgressiveList(filteredAlertas, {
    initialLimit: 30,
    step: 30,
    resetKey: `${filter}:${isOpen}`,
  });

  const handleToggleOpen = useCallback(() => {
    setIsOpen(prev => !prev);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleAlertClick = useCallback(
    (alerta: AlertaNotificacion) => {
      markAsRead(alerta.id);
      if (alerta.link) {
        navigate(alerta.link);
        setIsOpen(false);
      }
    },
    [markAsRead, navigate]
  );

  const handleQuickCompleteTask = useCallback(
    async (e: React.MouseEvent, tareaId: string, alertId: string) => {
      e.stopPropagation();
      if (!canWrite) return;
      markAsRead(alertId);
      await toggleComplete({ id: tareaId, completed: true });
    },
    [canWrite, markAsRead, toggleComplete]
  );

  const handleMarkAllAsRead = useCallback(() => {
    markAllAsRead(alertas.map(a => a.id));
  }, [alertas, markAllAsRead]);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        id="btn-notification-center"
        onClick={handleToggleOpen}
        className="relative p-1.5 rounded-md bg-inset dark:bg-surface hover:bg-surface-hover border border-line hover:border-line-strong text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer flex items-center justify-center"
        title="Centro de notificaciones y recordatorios"
      >
        <Bell className="w-3.5 h-3.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 bg-accent text-white text-3xs font-semibold rounded-full flex items-center justify-center tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown Modal */}
      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-surface dark:bg-page border border-line rounded-lg shadow-xl z-50 overflow-hidden flex flex-col max-h-[80vh]">
          {/* Header */}
          <div className="px-3 py-2 bg-inset dark:bg-surface border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Notificaciones
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-300 text-3xs font-medium tabular-nums">
                  {unreadCount} pendientes
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-2xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 px-2 py-0.5 rounded bg-raised dark:bg-inset hover:bg-surface-hover border border-line transition-colors cursor-pointer"
                  title="Marcar todas como leídas"
                >
                  <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                  <span>Leídas</span>
                </button>
              )}
              <button
                onClick={handleClose}
                className="p-1 text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 px-2.5 py-1.5 bg-inset/60 dark:bg-page border-b border-line overflow-x-auto text-2xs">
            {NOTIFICATION_FILTERS.map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2 py-0.5 rounded capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  filter === f
                    ? 'bg-raised text-slate-900 dark:text-white border border-line-strong font-medium'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 border border-transparent'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* List of Alerts */}
          <div className="overflow-y-auto divide-y divide-line/60 flex-1 max-h-[360px] p-1 custom-scrollbar">
            {filteredAlertas.length === 0 ? (
              <div className="p-4 text-center space-y-1.5">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                <p className="text-xs text-slate-700 dark:text-zinc-300 font-medium">Todo al día</p>
                <p className="text-2xs text-slate-400 dark:text-muted">
                  No hay tareas vencidas ni reuniones inmediatas pendientes.
                </p>
              </div>
            ) : (
              <>
                {visibleAlertas.map(alerta => (
                  <NotificationAlertRow
                    key={alerta.id}
                    alerta={alerta}
                    canWrite={canWrite}
                    onClick={handleAlertClick}
                    onQuickCompleteTask={handleQuickCompleteTask}
                  />
                ))}
                <LoadMoreBar
                  compact
                  onlyWhenHasMore
                  loadedCount={visibleAlertasCount}
                  totalCount={totalAlertasCount}
                  hasMore={hasMoreAlertas}
                  onLoadMore={showMoreAlertas}
                  itemLabel="notificaciones"
                />
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-3 py-2 bg-inset dark:bg-surface border-t border-line flex items-center justify-between text-2xs">
            <Link
              to="/tareas"
              onClick={handleClose}
              className="text-accent hover:underline font-medium"
            >
              Ver todas las tareas →
            </Link>

            <button
              onClick={clearAllNotifications}
              className="text-slate-400 dark:text-muted hover:text-rose-600 dark:hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Limpiar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
