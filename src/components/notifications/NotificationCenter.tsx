import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../lib/utils';
import { AlertaNotificacion } from '../../types/crm';
import { SafeExternalLink } from '../shared/SafeExternalLink';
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

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'todas' | 'urgentes' | 'tareas' | 'reuniones'>('todas');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { alertas, unreadCount, markAsRead, markAllAsRead, clearAllNotifications, toggleComplete } =
    useNotifications();
  const { canWrite } = useAuth();

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filteredAlertas = alertas.filter(a => {
    if (filter === 'urgentes') return a.prioridad === 'urgente' || a.prioridad === 'alta';
    if (filter === 'tareas') return a.tipo === 'tarea_vencida' || a.tipo === 'tarea_hoy';
    if (filter === 'reuniones') return a.tipo === 'reunion_hoy';
    return true;
  });

  const getAlertIcon = (tipo: string, _prioridad: string) => {
    switch (tipo) {
      case 'tarea_vencida':
        return <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'tarea_hoy':
        return <Clock className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'reunion_hoy':
        return <Video className="w-4 h-4 text-indigo-400 shrink-0" />;
      case 'negocio_estancado':
        return <Clock className="w-4 h-4 text-orange-400 shrink-0" />;
      case 'presupuesto_pendiente':
        return <FileText className="w-4 h-4 text-blue-400 shrink-0" />;
      case 'automatizacion_trigger':
        return <Zap className="w-4 h-4 text-[#ff5500] shrink-0" />;
      default:
        return <Bell className="w-4 h-4 text-zinc-400 shrink-0" />;
    }
  };

  const handleAlertClick = (alerta: AlertaNotificacion) => {
    markAsRead(alerta.id);
    if (alerta.link) {
      navigate(alerta.link);
      setIsOpen(false);
    }
  };

  const handleQuickCompleteTask = async (e: React.MouseEvent, tareaId: string, alertId: string) => {
    e.stopPropagation();
    if (!canWrite) return;
    markAsRead(alertId);
    await toggleComplete({ id: tareaId, completed: true });
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        id="btn-notification-center"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg bg-slate-100 dark:bg-[#111114] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#222227] hover:border-slate-300 dark:hover:border-[#2d3244] text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer flex items-center justify-center"
        title="Centro de notificaciones y recordatorios"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#ff5500] text-white text-2xs font-bold rounded-full flex items-center justify-center shadow-lg shadow-[#ff5500]/40 animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown Modal */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#090a0e] border border-slate-200 dark:border-[#222227] rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[85vh]">
          {/* Header */}
          <div className="p-3.5 bg-slate-50 dark:bg-[#111114] border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#ff5500]" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Notificaciones & Recordatorios
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#ff5500]/20 border border-[#ff5500]/40 text-[#ff5500] text-2xs font-bold">
                  {unreadCount} pendientes
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllAsRead(alertas.map(a => a.id))}
                  className="text-2xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] transition-colors cursor-pointer"
                  title="Marcar todas como leídas"
                >
                  <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                  <span>Leídas</span>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 px-3 py-2 bg-slate-50/60 dark:bg-[#0b0c10] border-b border-slate-200 dark:border-[#161820] overflow-x-auto text-2xs">
            {(['todas', 'urgentes', 'tareas', 'reuniones'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded  capitalize transition-all whitespace-nowrap cursor-pointer ${
                  filter === f
                    ? 'bg-[#ff5500] text-white font-bold shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 bg-slate-100 dark:bg-[#141417]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* List of Alerts */}
          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-[#151720] flex-1 max-h-[380px] p-1 custom-scrollbar">
            {filteredAlertas.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-xs text-slate-700 dark:text-zinc-300 font-semibold">¡Todo al día!</p>
                <p className="text-2xs text-slate-400 dark:text-zinc-500 ">
                  No hay tareas vencidas ni reuniones inmediatas pendientes.
                </p>
              </div>
            ) : (
              filteredAlertas.map(alerta => (
                <div
                  key={alerta.id}
                  onClick={() => handleAlertClick(alerta)}
                  className={`p-3 rounded-lg flex items-start gap-2.5 text-xs transition-all cursor-pointer group ${
                    !alerta.leida
                      ? 'bg-orange-50/60 dark:bg-[#11131a] hover:bg-orange-100/60 dark:hover:bg-surface-hover border border-orange-200 dark:border-[#26262c]'
                      : 'hover:bg-slate-50 dark:hover:bg-surface-hover text-slate-500 dark:text-zinc-400 opacity-85'
                  }`}
                >
                  <div className="mt-0.5">{getAlertIcon(alerta.tipo, alerta.prioridad)}</div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <h4
                        className={`text-xs font-semibold truncate ${
                          !alerta.leida ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        {alerta.titulo}
                      </h4>
                      {!alerta.leida && (
                        <span className="w-2 h-2 rounded-full bg-[#ff5500] shrink-0" />
                      )}
                    </div>

                    <p className="text-2xs text-slate-600 dark:text-zinc-400 leading-snug line-clamp-2">
                      {alerta.descripcion}
                    </p>

                    <div className="flex items-center justify-between pt-1 text-2xs text-slate-400 dark:text-zinc-500 ">
                      <span>{formatDateTime(alerta.fecha)}</span>

                      <div className="flex items-center gap-2">
                        {/* Action: Quick Complete Task */}
                        {alerta.metadata?.tareaId && (
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={e => {
                              const tareaId = alerta.metadata?.tareaId;
                              if (tareaId) handleQuickCompleteTask(e, tareaId, alerta.id);
                            }}
                            className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:text-white hover:bg-emerald-600 dark:hover:bg-emerald-800 text-2xs flex items-center gap-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-emerald-50 dark:disabled:hover:bg-emerald-950/60 disabled:hover:text-emerald-700 dark:disabled:hover:text-emerald-300"
                            title={canWrite ? 'Marcar tarea como completada' : 'Solo lectura: tu rol no permite modificar datos'}
                          >
                            <Check className="w-2.5 h-2.5" />
                            <span>Completar</span>
                          </button>
                        )}

                        {/* Action: Join Meeting Link */}
                        {alerta.metadata?.linkVideollamada && (
                          <SafeExternalLink
                            href={alerta.metadata.linkVideollamada}
                            onClick={e => e.stopPropagation()}
                            className="px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:text-white hover:bg-purple-600 dark:hover:bg-purple-800 text-2xs flex items-center gap-1 transition-all"
                          >
                            <Video className="w-2.5 h-2.5" />
                            <span>Entrar</span>
                          </SafeExternalLink>
                        )}

                        <span className="text-slate-400 dark:text-zinc-500 group-hover:text-slate-700 dark:group-hover:text-zinc-300 flex items-center gap-0.5">
                          Ver <ExternalLink className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-slate-50 dark:bg-[#111114] border-t border-slate-200 dark:border-[#1f1f24] flex items-center justify-between text-2xs ">
            <Link
              to="/tareas"
              onClick={() => setIsOpen(false)}
              className="text-[#ff5500] hover:underline font-semibold"
            >
              Ver todas las tareas →
            </Link>

            <button
              onClick={clearAllNotifications}
              className="text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Limpiar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
