import { EstadoTarea, PrioridadTarea, Tarea } from '../../types/crm';
import { parseLocalDate } from '../../lib/utils';

export function isDueToday(dateString?: string | null, referenceDate?: Date): boolean {
  const due = parseLocalDate(dateString);
  if (!due) return false;
  const today = referenceDate ?? new Date();
  return (
    due.getFullYear() === today.getFullYear() &&
    due.getMonth() === today.getMonth() &&
    due.getDate() === today.getDate()
  );
}

export function isOverdue(dateString?: string | null, isCompleted?: boolean, todayStartMs?: number): boolean {
  if (!dateString || isCompleted) return false;
  const due = parseLocalDate(dateString);
  if (!due) return false;
  due.setHours(0, 0, 0, 0);
  if (todayStartMs !== undefined) {
    return due.getTime() < todayStartMs;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

export function getPriorityBadge(p: PrioridadTarea): string {
  switch (p) {
    case 'urgente':
      return 'text-rose-600 dark:text-rose-400';
    case 'alta':
      return 'text-accent';
    case 'media':
      return 'text-amber-600 dark:text-amber-400';
    case 'baja':
    default:
      return 'text-muted';
  }
}

export function getStatusBadge(s: EstadoTarea): string {
  switch (s) {
    case 'completada':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'en_progreso':
      return 'text-sky-600 dark:text-sky-400';
    case 'cancelada':
      return 'text-muted';
    case 'pendiente':
    default:
      return 'text-accent';
  }
}

export function getTipoBadge(tipo?: string): { label: string; style: string } {
  switch (tipo) {
    case 'comercial':
      return {
        label: 'Comercial',
        style: 'text-indigo-600 dark:text-indigo-400',
      };
    case 'desarrollo':
      return {
        label: 'Dev',
        style: 'text-sky-600 dark:text-sky-400',
      };
    case 'general':
    default:
      return {
        label: 'General',
        style: 'text-muted',
      };
  }
}

export function groupTasksByDate(tareas: Tarea[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();
  const endOfWeek = new Date(today);
  endOfWeek.setDate(today.getDate() + (7 - today.getDay()));
  const endOfWeekMs = endOfWeek.getTime();

  const groups = {
    hoy: [] as Tarea[],
    semana: [] as Tarea[],
    futuro: [] as Tarea[],
    sin_fecha: [] as Tarea[],
  };

  for (const t of tareas) {
    const due = parseLocalDate(t.fecha_vencimiento);
    if (!due) {
      groups.sin_fecha.push(t);
      continue;
    }

    due.setHours(0, 0, 0, 0);
    const dueMs = due.getTime();

    if (dueMs <= todayMs) {
      groups.hoy.push(t);
    } else if (dueMs <= endOfWeekMs) {
      groups.semana.push(t);
    } else {
      groups.futuro.push(t);
    }
  }

  return groups;
}
