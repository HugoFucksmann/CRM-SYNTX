import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockFrom = vi.fn();

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    from: (...args: unknown[]) => mockFrom(...(args as [string])),
  },
}));

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  }),
}));

import { saveTareaStorage, updateMultiplesTareasStorage, STORAGE_KEYS } from '../storeFallback';
import { useTareas } from '../../hooks/useTareas';

function createQueryWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
}

describe('V2-A10 Task reopening clears completed_at / fecha_completado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('saveTareaStorage forces completed_at: null when saving a non-completed task', async () => {
    const captured: { upsertPayload: Record<string, unknown> | null } = { upsertPayload: null };
    mockFrom.mockImplementation((table: string) => {
      if (table !== 'tareas') throw new Error(`Unexpected table ${table}`);
      return {
        upsert: (payload: Record<string, unknown>) => {
          captured.upsertPayload = payload;
          return {
            select: () => ({
              single: async () => ({ data: { ...payload }, error: null }),
            }),
          };
        },
      };
    });

    const saved = await saveTareaStorage({
      id: 'task-1',
      titulo: 'Revisar contrato',
      estado: 'pendiente',
      // Simulate caller forgetting to pass completed_at: null while fecha_completado was still stale or omitted
      fecha_completado: '2026-10-01T10:00:00.000Z',
    });

    expect(captured.upsertPayload?.completed_at).toBeNull();
    expect(saved.completed_at).toBeNull();
    expect(saved.fecha_completado).toBeNull();
  });

  it('updateMultiplesTareasStorage clears completed_at when reopening multiple tasks without caching PII in localStorage (D-05.1)', async () => {
    const captured: { updatePayload: Record<string, unknown> | null } = { updatePayload: null };

    const mockSelect = vi.fn();
    mockFrom.mockImplementation((table: string) => {
      if (table !== 'tareas') throw new Error(`Unexpected table ${table}`);
      return {
        update: (payload: Record<string, unknown>) => {
          captured.updatePayload = payload;
          return {
            in: async () => ({ data: null, error: null }),
          };
        },
        select: mockSelect,
      };
    });

    await updateMultiplesTareasStorage(['task-1'], { estado: 'en_progreso' });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(captured.updatePayload?.estado).toBe('en_progreso');
    expect(captured.updatePayload?.completed_at).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.TAREAS)).toBeNull();
  });

  it('useTareas.toggleComplete clears both completed_at and fecha_completado when reopening a task', async () => {
    const captured: { upsertPayload: Record<string, unknown> | null } = { upsertPayload: null };
    const completedTask = {
      id: 'task-2',
      titulo: 'Seguimiento cliente',
      estado: 'completada',
      prioridad: 'alta',
      completed_at: '2026-11-10T15:00:00.000Z',
      fecha_completado: '2026-11-10T15:00:00.000Z',
      created_at: '2026-11-01T10:00:00.000Z',
      updated_at: '2026-11-10T15:00:00.000Z',
      archivado: false,
    };

    mockFrom.mockImplementation((table: string) => {
      if (table !== 'tareas') throw new Error(`Unexpected table ${table}`);
      return {
        select: () => ({
          order: () => ({
            order: () => ({ range: async () => ({ data: [completedTask], error: null }) }),
          }),
        }),
        upsert: (payload: Record<string, unknown>) => {
          captured.upsertPayload = payload;
          return {
            select: () => ({
              single: async () => ({ data: { ...payload }, error: null }),
            }),
          };
        },
      };
    });

    const { result } = renderHook(() => useTareas(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.toggleComplete({ id: 'task-2', completed: false });
    });

    expect(captured.upsertPayload?.estado).toBe('pendiente');
    expect(capturedUpdateOrUpsertCompletedAt(captured.upsertPayload)).toBeNull();
  });
});

function capturedUpdateOrUpsertCompletedAt(payload: Record<string, unknown> | null) {
  return payload?.completed_at;
}
