import React, { useMemo, useCallback } from 'react';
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
import { useCardHover } from '../../hooks/useCardHover';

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

interface TaskItemProps {
  tarea: Tarea;
  contact: Pick<Contacto, 'id' | 'nombre' | 'empresa'> | null | undefined;
  deal: Pick<TaskEntityLink, 'id' | 'nombre_proyecto'> | null | undefined;
  todayStartMs: number;
  isSelected: boolean;
  canWrite: boolean;
  canDelete: boolean;
  cardHover?: string;
  onTaskClick: (e: React.MouseEvent<HTMLElement>, t: Tarea) => void;
  onToggleComplete: (id: string, completed: boolean) => void;
  onEdit: (tarea: Tarea) => void;
  onDelete: (id: string) => void;
}

const TaskRow = React.memo(function TaskRow({
  tarea: t,
  contact,
  deal,
  todayStartMs,
  isSelected,
  canWrite,
  canDelete,
  onTaskClick,
  onToggleComplete,
  onEdit,
  onDelete,
}: TaskItemProps) {
  const isCompleted = t.estado === 'completada';
  const isClosed = isTaskClosed(t);
  const overdue = isOverdue(t.fecha_vencimiento, isClosed, todayStartMs);
  const tipoBadge = t.tipo_tarea ? getTipoBadge(t.tipo_tarea) : null;

  return (
    <div
      onClick={e => onTaskClick(e, t)}
      className={`px-3 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 transition-colors ${
        canWrite ? 'cursor-pointer' : ''
      } ${
        isCompleted
          ? 'bg-inset/60 dark:bg-page/50 opacity-70 hover:opacity-100'
          : 'hover:bg-inset dark:hover:bg-surface-hover'
      } ${isSelected ? 'bg-inset border-l-2 border-l-accent' : ''}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1 w-full">
        <button
          onClick={() => onToggleComplete(t.id, !isCompleted)}
          disabled={!canWrite}
          className={`mt-0.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
            isCompleted
              ? 'text-emerald-500 hover:text-emerald-600 dark:text-emerald-400'
              : 'text-slate-300 dark:text-faint hover:text-accent'
          }`}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : isCompleted ? 'Marcar como pendiente' : 'Marcar como completada'}
        >
          <CheckCircle2 className="w-4.5 h-4.5" />
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`font-semibold text-xs tracking-tight ${
                isCompleted
                  ? 'line-through text-muted'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {t.titulo}
            </span>

            <div className="flex items-center gap-1.5 flex-wrap text-2xs font-medium capitalize">
              <span className={getStatusBadge(t.estado)}>
                {t.estado.replace('_', ' ')}
              </span>
              <span className="text-faint">·</span>
              <span className={getPriorityBadge(t.prioridad)}>
                {t.prioridad}
              </span>
              {tipoBadge && (
                <>
                  <span className="text-faint">·</span>
                  <span className={tipoBadge.style}>
                    {tipoBadge.label}
                  </span>
                </>
              )}
            </div>
          </div>

          {t.descripcion && (
            <p className="text-xs text-muted line-clamp-1 pr-4">
              {t.descripcion}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs">
            {t.origen_tipo === 'email' && (
              <div className="flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium">
                <Sparkles className="w-3 h-3" />
                <span>Generado desde Mail</span>
              </div>
            )}
            {t.origen_tipo === 'mensaje' && (
              <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <Sparkles className="w-3 h-3" />
                <span>Generado desde WPP</span>
              </div>
            )}

            {contact && (
              <Link
                to={`/contactos/${contact.id}`}
                className="flex items-center gap-1 text-muted hover:text-accent truncate"
              >
                <User className="w-3 h-3 text-faint shrink-0" />
                <span className="truncate max-w-[140px]">{contact.nombre}</span>
              </Link>
            )}

            {deal && (
              <Link
                to={`/negocios/${deal.id}`}
                className="flex items-center gap-1 text-muted hover:text-accent truncate"
              >
                <Target className="w-3 h-3 text-faint shrink-0" />
                <span className="truncate max-w-[140px]">{deal.nombre_proyecto}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-3 pl-7 sm:pl-0">
        {t.fecha_vencimiento && (
          <div
            className={`flex items-center gap-1 text-2xs font-medium tabular-nums ${
              overdue
                ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded'
                : 'text-muted'
            }`}
          >
            {overdue ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            <span>{formatDate(t.fecha_vencimiento)}</span>
          </div>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => onEdit(t)}
            disabled={!canWrite}
            className="p-1.5 rounded-md text-faint hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar'}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDelete(t.id)}
            disabled={!canDelete}
            className="p-1.5 rounded-md text-faint hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canDelete ? 'Eliminar' : 'Solo el administrador o el creador puede eliminar este registro'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});

const TaskGridCard = React.memo(function TaskGridCard({
  tarea: t,
  contact,
  deal,
  todayStartMs,
  isSelected,
  canWrite,
  canDelete,
  cardHover,
  onTaskClick,
  onToggleComplete,
  onEdit,
  onDelete,
}: TaskItemProps) {
  const isCompleted = t.estado === 'completada';
  const isClosed = isTaskClosed(t);
  const overdue = isOverdue(t.fecha_vencimiento, isClosed, todayStartMs);
  const tipoBadge = getTipoBadge(t.tipo_tarea);

  return (
    <div
      onClick={e => onTaskClick(e, t)}
      className={`${cardHover ?? ''} p-3 rounded-lg border transition-colors flex flex-col justify-between ${
        canWrite ? 'cursor-pointer' : ''
      } ${
        isSelected
          ? 'bg-inset border-accent/60 ring-1 ring-accent/40'
          : isCompleted
          ? 'bg-inset/70 dark:bg-page/60 border-line opacity-75'
          : 'bg-surface border-line hover:border-line-strong'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap text-2xs font-medium capitalize">
            <span className={getPriorityBadge(t.prioridad)}>
              {t.prioridad}
            </span>
            <span className="text-faint">·</span>
            <span className={getStatusBadge(t.estado)}>
              {t.estado.replace('_', ' ')}
            </span>
            <span className="text-faint">·</span>
            <span className={tipoBadge.style}>
              {tipoBadge.label}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => onEdit(t)}
              disabled={!canWrite}
              className="p-1 text-faint hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar tarea'}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDelete(t.id)}
              disabled={!canDelete}
              className="p-1 text-faint hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canDelete ? 'Eliminar tarea' : 'Solo el administrador o el creador puede eliminar este registro'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2 mb-2">
          <button
            onClick={() => onToggleComplete(t.id, !isCompleted)}
            disabled={!canWrite}
            className={`mt-0.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
              isCompleted
                ? 'text-emerald-500 hover:text-emerald-600 dark:text-emerald-400'
                : 'text-slate-300 dark:text-faint hover:text-accent'
            }`}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : isCompleted ? 'Marcar como pendiente' : 'Marcar como completada'}
          >
            <CheckCircle2 className="w-4 h-4" />
          </button>
          <h3
            className={`text-xs font-semibold leading-snug break-words ${
              isCompleted
                ? 'line-through text-muted'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {t.titulo}
          </h3>
        </div>

        {t.descripcion && (
          <p className="mb-2.5 pl-6 text-xs text-muted leading-relaxed whitespace-pre-line break-words line-clamp-3">
            {t.descripcion}
          </p>
        )}
      </div>

      <div className="pt-2.5 border-t border-line space-y-1.5">
        <div className="flex flex-col gap-1 text-2xs text-muted">
          {(t.responsable || t.responsable_nombre) && (
            <div className="flex items-center gap-1.5 text-muted text-2xs">
              <User className="w-3 h-3 text-faint shrink-0" />
              <span className="truncate">Asignado: {t.responsable || t.responsable_nombre}</span>
            </div>
          )}

          {t.fecha_vencimiento && (
            <div
              className={`flex items-center gap-1.5 tabular-nums ${
                overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-muted'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {overdue ? 'Vencido el ' : 'Vence el '}
                {formatDate(t.fecha_vencimiento)}
              </span>
            </div>
          )}

          {contact && (
            <Link
              to={`/contactos/${contact.id}`}
              className="flex items-center gap-1.5 hover:text-accent transition-colors truncate"
            >
              <User className="w-3.5 h-3.5 text-faint shrink-0" />
              <span className="truncate">{contact.nombre}</span>
              {contact.empresa && (
                <span className="text-faint truncate">· {contact.empresa}</span>
              )}
            </Link>
          )}

          {deal && (
            <Link
              to={`/negocios/${deal.id}`}
              className="flex items-center gap-1.5 hover:text-accent transition-colors truncate"
            >
              <Target className="w-3.5 h-3.5 text-faint shrink-0" />
              <span className="truncate">{deal.nombre_proyecto}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
});

export const TareasCollection = React.memo(function TareasCollection({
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
  const cardHover = useCardHover();
  const groupedTasks = useMemo(
    () => (viewMode === 'lista' ? groupTasksByDate(tareas) : null),
    [tareas, viewMode]
  );

  const now = new Date();
  const todayStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  // Un click en cualquier parte de la tarea alterna completada/pendiente, salvo que
  // el click sea sobre un control propio (botón, link, etc.).
  // Ctrl/Cmd + click selecciona la tarea para las acciones masivas (sin checkbox visible).
  const handleTaskClick = useCallback(
    (e: React.MouseEvent<HTMLElement>, t: Tarea) => {
      if ((e.target as HTMLElement).closest('a, button, input, select, textarea, label')) return;
      if (e.ctrlKey || e.metaKey) {
        onToggleSelect(t.id);
        return;
      }
      if (!canWrite) return;
      // No alternar si el usuario estaba seleccionando texto.
      if (window.getSelection()?.toString()) return;
      onToggleComplete(t.id, t.estado !== 'completada');
    },
    [onToggleSelect, canWrite, onToggleComplete]
  );

  const renderGroup = (title: string, icon: React.ReactNode, tasks: Tarea[]) => {
    if (tasks.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 px-1">
          {icon}
          <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
            {title} ({tasks.length})
          </h3>
        </div>
        <div className="bg-surface border border-line rounded-lg divide-y divide-line overflow-hidden">
          {tasks.map(t => (
            <TaskRow
              key={t.id}
              tarea={t}
              contact={t.contacto || (t.contacto_id ? contactosMap.get(t.contacto_id) : null)}
              deal={t.negocio || (t.negocio_id ? negociosMap.get(t.negocio_id) : null)}
              todayStartMs={todayStartMs}
              isSelected={selectedTaskIds.has(t.id)}
              canWrite={canWrite}
              canDelete={canDeleteRecord(t.created_by)}
              onTaskClick={handleTaskClick}
              onToggleComplete={onToggleComplete}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </div>
    );
  };

  const bulkToolbar =
    selectedTaskIds.size > 0 ? (
      <div className="flex items-center justify-between p-2.5 bg-inset border border-accent/30 rounded-lg">
        <span className="text-xs font-semibold text-accent tabular-nums">
          {selectedTaskIds.size} {selectedTaskIds.size === 1 ? 'tarea seleccionada' : 'tareas seleccionadas'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            disabled={!canWrite || isUpdatingMultiple}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            onClick={onBulkPostpone}
            className="px-2.5 py-1 bg-raised border border-line text-slate-700 dark:text-zinc-300 text-2xs font-medium rounded-md hover:bg-surface-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            Posponer a mañana
          </button>
          <button
            disabled={!canBulkDelete}
            title={!canBulkDelete ? 'Solo el administrador o el creador puede eliminar este registro' : undefined}
            onClick={onOpenBulkDelete}
            className="px-2.5 py-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 text-2xs font-medium rounded-md hover:bg-rose-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Eliminar
          </button>
          <button
            disabled={!canWrite || isUpdatingMultiple}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            onClick={onBulkComplete}
            className="px-2.5 py-1 bg-accent text-white text-2xs font-semibold rounded-md hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Completar
          </button>
        </div>
      </div>
    ) : null;

  if (viewMode === 'lista' && groupedTasks) {
    return (
      <div className="space-y-3">
        {bulkToolbar}

        {renderGroup('Para Hoy / Vencidas', <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />, groupedTasks.hoy)}
        {renderGroup('Esta Semana', <Calendar className="w-3.5 h-3.5 text-accent" />, groupedTasks.semana)}
        {renderGroup('Más Adelante', <Clock className="w-3.5 h-3.5 text-faint" />, groupedTasks.futuro)}
        {renderGroup('Sin Fecha Asignada', <List className="w-3.5 h-3.5 text-faint" />, groupedTasks.sin_fecha)}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {bulkToolbar}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {tareas.map(t => (
          <TaskGridCard
            key={t.id}
            tarea={t}
            contact={t.contacto || (t.contacto_id ? contactosMap.get(t.contacto_id) : null)}
            deal={t.negocio || (t.negocio_id ? negociosMap.get(t.negocio_id) : null)}
            todayStartMs={todayStartMs}
            isSelected={selectedTaskIds.has(t.id)}
            canWrite={canWrite}
            canDelete={canDeleteRecord(t.created_by)}
            cardHover={cardHover}
            onTaskClick={handleTaskClick}
            onToggleComplete={onToggleComplete}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  );
});
