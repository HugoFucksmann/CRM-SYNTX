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
      return 'text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/30';
    case 'alta':
      return 'text-orange-900 dark:text-[#ff7733] border-orange-300 dark:border-[#ff5500]/30';
    case 'media':
      return 'text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-500/30';
    case 'baja':
    default:
      return 'text-slate-700 dark:text-zinc-400 border-line-strong';
  }
}

export function getStatusBadge(s: EstadoTarea): string {
  switch (s) {
    case 'completada':
      return 'text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30';
    case 'en_progreso':
      return 'text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-500/30';
    case 'cancelada':
      return 'text-slate-600 dark:text-zinc-400 border-line-strong';
    case 'pendiente':
    default:
      return 'text-orange-900 dark:text-[#ff7733] border-orange-300 dark:border-[#ff5500]/30';
  }
}

export function getTipoBadge(tipo?: string): { label: string; style: string } {
  switch (tipo) {
    case 'comercial':
      return {
        label: '🎯 Comercial',
        style: 'text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/30',
      };
    case 'desarrollo':
      return {
        label: '💻 Dev',
        style: 'text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-500/30',
      };
    case 'general':
    default:
      return {
        label: '📋 General',
        style: 'text-slate-700 dark:text-zinc-400 border-line',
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
