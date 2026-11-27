import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useNotifications, MAX_READ_NOTIFICATIONS, pruneReadNotificationIds } from '../useNotifications';
import type { Tarea } from '../../types/crm';

const mockTareas: Tarea[] = [
  {
    id: 't-cancelled',
    titulo: 'Tarea cancelada vencida',
    estado: 'cancelada',
    prioridad: 'urgente',
    fecha_vencimiento: '2020-01-01',
    created_at: '2020-01-01T00:00:00Z',
  },
  {
    id: 't-completed',
    titulo: 'Tarea completada vencida',
    estado: 'completada',
    prioridad: 'alta',
    fecha_vencimiento: '2020-01-01',
    created_at: '2020-01-01T00:00:00Z',
  },
  {
    id: 't-open',
    titulo: 'Tarea pendiente vencida',
    estado: 'pendiente',
    prioridad: 'alta',
    fecha_vencimiento: '2020-01-01',
    created_at: '2020-01-01T00:00:00Z',
  },
  {
    id: 't-in-progress',
    titulo: 'Tarea en progreso vencida',
    estado: 'en_progreso',
    prioridad: 'media',
    fecha_vencimiento: '2020-01-01',
    created_at: '2020-01-01T00:00:00Z',
  },
];

vi.mock('../useTareas', () => ({
  useTareas: () => ({
    tareas: mockTareas,
    toggleComplete: vi.fn(),
  }),
}));

vi.mock('../useReuniones', () => ({
  useReuniones: () => ({ reuniones: [] }),
}));

vi.mock('../useNegocios', () => ({
  useNegocios: () => ({ negocios: [] }),
}));

vi.mock('../useDocumentos', () => ({
  useDocumentos: () => ({ documentos: [] }),
}));

vi.mock('../../lib/automations', () => ({
  getAutomationLogs: () => [],
}));

describe('useNotifications — BUG-01 & MEM-01', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('excludes cancelled and completed overdue tasks and only alerts on open overdue tasks', () => {
    const { result } = renderHook(() => useNotifications());

    const alertIds = result.current.alertas.map(a => a.id);
    expect(alertIds).not.toContain('overdue-task-t-cancelled');
    expect(alertIds).not.toContain('overdue-task-t-completed');
    expect(alertIds).toContain('overdue-task-t-open');
    expect(alertIds).toContain('overdue-task-t-in-progress');
    expect(result.current.unreadCount).toBe(2);
  });

  it('prunes stale IDs no longer present in active alerts and caps persisted readIds at 500 entries (MEM-01)', () => {
    const staleIds = Array.from({ length: 600 }, (_, idx) => `stale-alert-${idx}`);
    localStorage.setItem(
      'crm_read_notifications_ids_v1',
      JSON.stringify([...staleIds, 'overdue-task-t-open'])
    );

    const { result } = renderHook(() => useNotifications());

    expect(result.current.unreadCount).toBe(1);

    act(() => {
      result.current.markAsRead('overdue-task-t-in-progress');
    });

    expect(result.current.unreadCount).toBe(0);
    const storedAfterPrune = JSON.parse(localStorage.getItem('crm_read_notifications_ids_v1') || '[]') as string[];
    expect(storedAfterPrune).toEqual(['overdue-task-t-open', 'overdue-task-t-in-progress']);

    const manyIds = Array.from({ length: 750 }, (_, idx) => `bulk-alert-${idx}`);
    const capped = pruneReadNotificationIds([], manyIds, new Set(manyIds));
    expect(capped).toHaveLength(MAX_READ_NOTIFICATIONS);
    expect(capped[0]).toBe('bulk-alert-250');
    expect(capped[capped.length - 1]).toBe('bulk-alert-749');

    act(() => {
      result.current.markAllAsRead(manyIds);
    });

    const storedAfterBulk = JSON.parse(localStorage.getItem('crm_read_notifications_ids_v1') || '[]') as string[];
    expect(storedAfterBulk.length).toBeLessThanOrEqual(MAX_READ_NOTIFICATIONS);
    expect(storedAfterBulk).toHaveLength(MAX_READ_NOTIFICATIONS);
  });
});
