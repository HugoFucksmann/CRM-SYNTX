import { EstadoTarea, PrioridadTarea, Tarea } from '../../types/crm';
import { parseLocalDate } from '../../lib/utils';

export function isDueToday(dateString?: string | null): boolean {
  const due = parseLocalDate(dateString);
  if (!due) return false;
  const today = new Date();
  return (
    due.getFullYear() === today.getFullYear() &&
    due.getMonth() === today.getMonth() &&
    due.getDate() === today.getDate()
  );
}

export function isOverdue(dateString?: string | null, isCompleted?: boolean): boolean {
  if (!dateString || isCompleted) return false;
  const due = parseLocalDate(dateString);
  if (!due) return false;
  due.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

export function getPriorityBadge(p: PrioridadTarea): string {
  switch (p) {
    case 'urgente':
      return 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/25';
    case 'alta':
      return 'text-accent bg-accent/10 border-accent/25';
    case 'media':
      return 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/25';
    case 'baja':
    default:
      return 'text-slate-600 dark:text-zinc-400 bg-raised border-line-strong';
  }
}

export function getStatusBadge(s: EstadoTarea): string {
  switch (s) {
    case 'completada':
      return 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/25';
    case 'en_progreso':
      return 'text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/25';
    case 'cancelada':
      return 'text-slate-600 dark:text-zinc-400 bg-raised border-line-strong';
    case 'pendiente':
    default:
      return 'text-accent bg-accent/10 border-accent/25';
  }
}

export function getTipoBadge(tipo?: string): { label: string; style: string } {
  switch (tipo) {
    case 'comercial':
      return {
        label: 'Comercial',
        style: 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border-indigo-500/25',
      };
    case 'desarrollo':
      return {
        label: 'Dev',
        style: 'text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/25',
      };
    case 'general':
    default:
      return {
        label: 'General',
        style: 'text-slate-600 dark:text-zinc-400 bg-raised border-line',
      };
  }
}

export function groupTasksByDate(tareas: Tarea[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(today);
  endOfWeek.setDate(today.getDate() + (7 - today.getDay()));

  const groups = {
    hoy: [] as Tarea[],
    semana: [] as Tarea[],
    futuro: [] as Tarea[],
    sin_fecha: [] as Tarea[],
  };

  tareas.forEach(t => {
    const due = parseLocalDate(t.fecha_vencimiento);
    if (!due) {
      groups.sin_fecha.push(t);
      return;
    }

    due.setHours(0, 0, 0, 0);

    if (due.getTime() <= today.getTime()) {
      groups.hoy.push(t);
    } else if (due.getTime() <= endOfWeek.getTime()) {
      groups.semana.push(t);
    } else {
      groups.futuro.push(t);
    }
  });

  return groups;
}
