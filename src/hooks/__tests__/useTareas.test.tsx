import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../context/ToastContext';
import { Tarea } from '../../types/crm';

const {
  mockGetTareasStorage,
  mockSaveTareaStorage,
  mockUpdateMultiplesTareasStorage,
  mockDeleteMultiplesTareasStorage,
} = vi.hoisted(() => ({
  mockGetTareasStorage: vi.fn(),
  mockSaveTareaStorage: vi.fn(),
  mockUpdateMultiplesTareasStorage: vi.fn(),
  mockDeleteMultiplesTareasStorage: vi.fn(),
}));

vi.mock('../../services/tareasService', () => ({
  getTareasStorage: (...args: unknown[]) => mockGetTareasStorage(...args),
  saveTareaStorage: (...args: unknown[]) => mockSaveTareaStorage(...args),
  deleteTareaStorage: vi.fn().mockResolvedValue(true),
  setTareaArchivadoStorage: vi.fn().mockResolvedValue(true),
  setMultiplesTareasArchivadoStorage: vi.fn().mockResolvedValue(true),
  updateMultiplesTareasStorage: (...args: unknown[]) => mockUpdateMultiplesTareasStorage(...args),
  deleteMultiplesTareasStorage: (...args: unknown[]) => mockDeleteMultiplesTareasStorage(...args),
}));

import { useTareas } from '../useTareas';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

describe('useTareas hook (V2-M9)', () => {
  const sampleTasks: Tarea[] = [
    {
      id: 't-1',
      titulo: 'Enviar propuesta',
      estado: 'pendiente',
      prioridad: 'alta',
      proyecto_id: 'proj-1',
      archivado: false,
      created_at: '2026-11-01T10:00:00Z',
    },
    {
      id: 't-2',
      titulo: 'Revisar contrato',
      estado: 'completada',
      prioridad: 'media',
      negocio_id: 'deal-2',
      completed_at: '2026-11-05T12:00:00Z',
      fecha_completado: '2026-11-05T12:00:00Z',
      archivado: false,
      created_at: '2026-11-01T10:00:00Z',
    },
    {
      id: 't-3',
      titulo: 'Tarea archivada',
      estado: 'pendiente',
      prioridad: 'baja',
      proyecto_id: 'proj-1',
      archivado: true,
      created_at: '2026-10-01T10:00:00Z',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetTareasStorage.mockResolvedValue(sampleTasks);
    mockSaveTareaStorage.mockImplementation(async (t: Partial<Tarea>) => ({ ...t, id: t.id || 't-new' }));
    mockUpdateMultiplesTareasStorage.mockResolvedValue(true);
    mockDeleteMultiplesTareasStorage.mockResolvedValue(true);
  });

  it('excludes archived tasks by default and respects project/priority/archivado filters', async () => {
    const wrapper = createWrapper();
    const { result: activeHook } = renderHook(() => useTareas({ proyectoId: 'proj-1' }), { wrapper });
    await waitFor(() => expect(activeHook.current.isLoading).toBe(false));

    expect(activeHook.current.tareas.map(t => t.id)).toEqual(['t-1']);
    expect(activeHook.current.allTareas).toHaveLength(3);

    const { result: allHook } = renderHook(
      () => useTareas({ proyectoId: 'proj-1', archivado: 'todas' }),
      { wrapper }
    );
    await waitFor(() => expect(allHook.current.isLoading).toBe(false));
    expect(allHook.current.tareas.map(t => t.id)).toEqual(['t-1', 't-3']);
  });

  it('toggleComplete sets completed_at when completing and clears both timestamps when reopening', async () => {
    const { result } = renderHook(() => useTareas(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.toggleComplete({ id: 't-1', completed: true });
    });

    expect(mockSaveTareaStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 't-1',
        estado: 'completada',
        completed_at: expect.any(String),
        fecha_completado: expect.any(String),
      })
    );

    await act(async () => {
      await result.current.toggleComplete({ id: 't-2', completed: false });
    });

    expect(mockSaveTareaStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 't-2',
        estado: 'pendiente',
        completed_at: null,
        fecha_completado: null,
      })
    );
  });

  it('executes batch update and batch delete mutations', async () => {
    const { result } = renderHook(() => useTareas(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateMultipleTareas({
        ids: ['t-1', 't-2'],
        updates: { estado: 'pendiente', completed_at: null },
      });
    });

    expect(mockUpdateMultiplesTareasStorage).toHaveBeenCalledWith(['t-1', 't-2'], {
      estado: 'pendiente',
      completed_at: null,
    });

    await act(async () => {
      await result.current.deleteMultipleTareas(['t-1']);
    });

    expect(mockDeleteMultiplesTareasStorage).toHaveBeenCalledWith(['t-1']);
  });

  it('passes contactoId/entityId to getTareasStorage and updates cache granularly without refetching on archive/batch update (PERF-01)', async () => {
    const { result } = renderHook(
      () => useTareas({ contactoId: 'c-1', proyectoId: 'proj-1' }),
      { wrapper: createWrapper() }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockGetTareasStorage).toHaveBeenCalledTimes(1);
    expect(mockGetTareasStorage).toHaveBeenCalledWith({ contactoId: 'c-1', entityId: 'proj-1' });

    await act(async () => {
      await result.current.updateMultipleTareas({
        ids: ['t-1'],
        updates: { estado: 'completada' },
      });
    });

    expect(mockGetTareasStorage).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(result.current.allTareas.find(t => t.id === 't-1')?.estado).toBe('completada');
    });
  });
});
