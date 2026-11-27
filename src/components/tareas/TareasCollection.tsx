import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Trash2,
  Calendar,
  User,
  Target,
  List,
  Edit2,
  AlertTriangle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Contacto, Negocio, Proyecto, Tarea } from '../../types/crm';
import { formatDate, isTaskClosed } from '../../lib/utils';
import {
  getPriorityBadge,
  getStatusBadge,
  getTipoBadge,
  groupTasksByDate,
  isOverdue,
} from './tareasHelpers';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

export type TaskEntityLink = UnifiedProyectoNegocio | Negocio | Proyecto;

interface TareasCollectionProps {
  viewMode: 'lista' | 'grid';
  tareas: Tarea[];
  contactosMap: Map<string, Contacto>;
  negociosMap: Map<string, TaskEntityLink>;
  selectedTaskIds: Set<string>;
  canWrite: boolean;
  canDeleteRecord: (createdBy?: string | null) => boolean;
  canBulkDelete: boolean;
  isUpdatingMultiple: boolean;
  onToggleSelect: (id: string) => void;
  onToggleComplete: (id: string, completed: boolean) => void;
  onEdit: (tarea: Tarea) => void;
  onDelete: (id: string) => void;
  onBulkPostpone: () => void;
  onBulkComplete: () => void;
  onOpenBulkDelete: () => void;
}

export function TareasCollection({
  viewMode,
  tareas,
  contactosMap,
  negociosMap,
  selectedTaskIds,
  canWrite,
  canDeleteRecord,
  canBulkDelete,
  isUpdatingMultiple,
  onToggleSelect,
  onToggleComplete,
  onEdit,
  onDelete,
  onBulkPostpone,
  onBulkComplete,
  onOpenBulkDelete,
}: TareasCollectionProps) {
  // Un click en cualquier parte de la tarea alterna completada/pendiente, salvo que
  // el click sea sobre un control propio (botón, link, etc.).
  // Ctrl/Cmd + click selecciona la tarea para las acciones masivas (sin checkbox visible).
  const handleTaskClick = (e: React.MouseEvent<HTMLElement>, t: Tarea) => {
    if ((e.target as HTMLElement).closest('a, button, input, select, textarea, label')) return;
    if (e.ctrlKey || e.metaKey) {
      onToggleSelect(t.id);
      return;
    }
    if (!canWrite) return;
    // No alternar si el usuario estaba seleccionando texto.
    if (window.getSelection()?.toString()) return;
    onToggleComplete(t.id, t.estado !== 'completada');
  };

  const renderTaskRow = (t: Tarea) => {
    const isCompleted = t.estado === 'completada';
    const isClosed = isTaskClosed(t);
    const contact = t.contacto || (t.contacto_id ? contactosMap.get(t.contacto_id) : null);
    const deal = t.negocio || (t.negocio_id ? negociosMap.get(t.negocio_id) : null);
    const overdue = isOverdue(t.fecha_vencimiento, isClosed);
    const isSelected = selectedTaskIds.has(t.id);

    return (
      <div
        key={t.id}
        onClick={e => handleTaskClick(e, t)}
        className={`px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-colors ${
          canWrite ? 'cursor-pointer' : ''
        } ${
          isCompleted
            ? 'bg-inset/60 dark:bg-page/50 opacity-70 hover:opacity-100'
            : 'hover:bg-inset dark:hover:bg-surface-hover'
        } ${isSelected ? 'bg-orange-50/50 dark:bg-[#ff5500]/10 border-l-2 border-l-[#ff5500]' : ''}`}
      >
        <div className="flex items-start gap-3.5 min-w-0 flex-1 w-full">
          <button
            onClick={() => onToggleComplete(t.id, !isCompleted)}
            disabled={!canWrite}
            className={`mt-0.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
              isCompleted
                ? 'text-emerald-500 hover:text-emerald-600 dark:text-emerald-400'
                : 'text-slate-300 dark:text-faint hover:text-[#ff5500]'
            }`}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : isCompleted ? 'Marcar como pendiente' : 'Marcar como completada'}
          >
            <CheckCircle2 className="w-5 h-5" />
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-semibold text-xs sm:text-sm tracking-tight ${
                  isCompleted
                    ? 'line-through text-slate-400 dark:text-muted'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {t.titulo}
              </span>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`px-2 py-0.5 rounded-md text-2xs font-semibold   border ${getStatusBadge(t.estado)}`}>
                  {t.estado.replace('_', ' ')}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-2xs font-semibold   border ${getPriorityBadge(t.prioridad)}`}>
                  {t.prioridad}
                </span>
                {t.tipo_tarea && (
                  <span className={`px-2 py-0.5 rounded-md text-2xs font-semibold   border ${getTipoBadge(t.tipo_tarea).style}`}>
                    {getTipoBadge(t.tipo_tarea).label}
                  </span>
                )}
              </div>
            </div>

            {t.descripcion && (
              <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-1 pr-4">
                {t.descripcion}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-2xs mt-1.5">
              {t.origen_tipo === 'email' && (
                <div className="flex items-center gap-1 text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 px-1.5 py-0.5 rounded">
                  <Sparkles className="w-3 h-3" />
                  <span>Generado desde Mail</span>
                </div>
              )}
              {t.origen_tipo === 'mensaje' && (
                <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded">
                  <Sparkles className="w-3 h-3" />
                  <span>Generado desde WPP</span>
                </div>
              )}

              {contact && (
                <Link
                  to={`/contactos/${contact.id}`}
                  className="flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-[#ff5500] truncate"
                >
                  <User className="w-3 h-3 text-[#ff5500] shrink-0" />
                  <span className="truncate max-w-[120px]">{contact.nombre}</span>
                </Link>
              )}

              {deal && (
                <Link
                  to={`/negocios/${deal.id}`}
                  className="flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-indigo-500 truncate"
                >
                  <Target className="w-3 h-3 text-indigo-400 shrink-0" />
                  <span className="truncate max-w-[120px]">{deal.nombre_proyecto}</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4 pl-8 sm:pl-0">
          {t.fecha_vencimiento && (
            <div
              className={`flex items-center gap-1 text-2xs  font-medium ${
                overdue
                  ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-2 py-1 rounded-md'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              {overdue ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
              <span>{formatDate(t.fecha_vencimiento)}</span>
            </div>
          )}

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onEdit(t)}
              disabled={!canWrite}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar'}
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(t.id)}
              disabled={!canDeleteRecord(t.created_by)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canDeleteRecord(t.created_by) ? 'Eliminar' : 'Solo el administrador o el creador puede eliminar este registro'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderGroup = (title: string, icon: React.ReactNode, tasks: Tarea[]) => {
    if (tasks.length === 0) return null;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 px-2">
          {icon}
          <h3 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
            {title} ({tasks.length})
          </h3>
        </div>
        <div className="bg-surface border border-line rounded-2xl divide-y divide-line/60 dark:divide-line overflow-hidden shadow-2xs">
          {tasks.map(t => renderTaskRow(t))}
        </div>
      </div>
    );
  };

  if (viewMode === 'lista') {
    const groupedTasks = groupTasksByDate(tareas);
    return (
      <div className="space-y-4">
        {selectedTaskIds.size > 0 && (
          <div className="flex items-center justify-between p-3 bg-orange-50 dark:bg-[#ff5500]/10 border border-[#ff5500]/30 rounded-xl">
            <span className="text-xs font-semibold text-[#ff5500]">
              {selectedTaskIds.size} tareas seleccionadas
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={!canWrite || isUpdatingMultiple}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                onClick={onBulkPostpone}
                className="px-3 py-1.5 bg-raised dark:bg-inset text-slate-700 dark:text-zinc-300 text-2xs font-bold rounded-lg shadow-sm hover:bg-surface-hover dark:hover:bg-raised transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Posponer a mañana
              </button>
              <button
                disabled={!canBulkDelete}
                title={!canBulkDelete ? 'Solo el administrador o el creador puede eliminar este registro' : undefined}
                onClick={onOpenBulkDelete}
                className="px-3 py-1.5 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 text-2xs font-bold rounded-lg shadow-sm hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Eliminar
              </button>
              <button
                disabled={!canWrite || isUpdatingMultiple}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                onClick={onBulkComplete}
                className="px-3 py-1.5 bg-accent text-white text-2xs font-bold rounded-lg shadow hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Completar
              </button>
            </div>
          </div>
        )}

        {renderGroup('Para Hoy / Vencidas', <AlertTriangle className="w-4 h-4 text-rose-500" />, groupedTasks.hoy)}
        {renderGroup('Esta Semana', <Calendar className="w-4 h-4 text-[#ff5500]" />, groupedTasks.semana)}
        {renderGroup('Más Adelante', <Clock className="w-4 h-4 text-slate-400" />, groupedTasks.futuro)}
        {renderGroup('Sin Fecha Asignada', <List className="w-4 h-4 text-slate-400" />, groupedTasks.sin_fecha)}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4.5">
      {tareas.map(t => {
        const isCompleted = t.estado === 'completada';
        const isClosed = isTaskClosed(t);
        const contact = t.contacto || (t.contacto_id ? contactosMap.get(t.contacto_id) : null);
        const deal = t.negocio || (t.negocio_id ? negociosMap.get(t.negocio_id) : null);
        const overdue = isOverdue(t.fecha_vencimiento, isClosed);

        return (
          <div
            key={t.id}
            onClick={e => handleTaskClick(e, t)}
            className={`p-4.5 rounded-2xl border transition-all flex flex-col justify-between shadow-2xs ${
              canWrite ? 'cursor-pointer' : ''
            } ${
              isCompleted
                ? 'bg-inset/70 dark:bg-page/60 border-line/60 dark:border-line opacity-75'
                : 'bg-surface border-line hover:border-[#ff5500]/40'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`px-2 py-0.5 rounded-md text-2xs  font-bold  border ${getPriorityBadge(t.prioridad)}`}>
                    {t.prioridad}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md text-2xs  font-bold  border ${getStatusBadge(t.estado)}`}>
                    {t.estado.replace('_', ' ')}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md text-2xs font-semibold border ${getTipoBadge(t.tipo_tarea).style}`}>
                    {getTipoBadge(t.tipo_tarea).label}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onEdit(t)}
                    disabled={!canWrite}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar tarea'}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(t.id)}
                    disabled={!canDeleteRecord(t.created_by)}
                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    title={canDeleteRecord(t.created_by) ? 'Eliminar tarea' : 'Solo el administrador o el creador puede eliminar este registro'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2.5 mb-3">
                <button
                  onClick={() => onToggleComplete(t.id, !isCompleted)}
                  disabled={!canWrite}
                  className={`mt-0.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                    isCompleted
                      ? 'text-emerald-500 hover:text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-300 dark:text-faint hover:text-[#ff5500]'
                  }`}
                  title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : isCompleted ? 'Marcar como pendiente' : 'Marcar como completada'}
                >
                  <CheckCircle2 className="w-4.5 h-4.5" />
                </button>
                <h3
                  className={`text-sm font-semibold leading-snug break-words ${
                    isCompleted
                      ? 'line-through text-slate-400 dark:text-muted'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {t.titulo}
                </h3>
              </div>

              {t.descripcion && (
                <p className="mb-3 pl-7 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed whitespace-pre-line break-words line-clamp-4">
                  {t.descripcion}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-line/60 dark:border-line space-y-2.5">
              <div className="flex flex-col gap-1.5 text-2xs text-slate-500 dark:text-zinc-400">
                {(t.responsable || t.responsable_nombre) && (
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400 text-2xs">
                    <User className="w-3 h-3 text-[#ff5500] shrink-0" />
                    <span className="truncate">Asignado: {t.responsable || t.responsable_nombre}</span>
                  </div>
                )}

                {t.fecha_vencimiento && (
                  <div
                    className={`flex items-center gap-1.5  ${
                      overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {overdue ? '⚠️ Vencido el ' : 'Vence el '}
                      {formatDate(t.fecha_vencimiento)}
                    </span>
                  </div>
                )}

                {contact && (
                  <Link
                    to={`/contactos/${contact.id}`}
                    className="flex items-center gap-1.5 hover:text-[#ff5500] transition-colors truncate"
                  >
                    <User className="w-3.5 h-3.5 text-[#ff5500] shrink-0" />
                    <span className="truncate">{contact.nombre}</span>
                    {contact.empresa && (
                      <span className="text-slate-400 dark:text-faint truncate">· {contact.empresa}</span>
                    )}
                  </Link>
                )}

                {deal && (
                  <Link
                    to={`/negocios/${deal.id}`}
                    className="flex items-center gap-1.5 hover:text-[#ff5500] transition-colors truncate"
                  >
                    <Target className="w-3.5 h-3.5 text-[#ff5500] shrink-0" />
                    <span className="truncate">{deal.nombre_proyecto}</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
