import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockChannel = vi.fn();
const mockGetChannels = vi.fn(() => []);
const mockRemoveChannel = vi.fn();
let mockInfoFn = vi.fn();

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    channel: (...args: unknown[]) => mockChannel(...(args as [string, unknown])),
    getChannels: () => mockGetChannels(),
    removeChannel: (...args: unknown[]) => mockRemoveChannel(...(args as [unknown])),
  },
}));

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({
    info: mockInfoFn,
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  }),
}));

const mockClearPlantillasAutomaticasMemory = vi.fn();

vi.mock('../usePlantillasAutomaticas', () => ({
  clearPlantillasAutomaticasMemory: (...args: unknown[]) =>
    mockClearPlantillasAutomaticasMemory(...args),
}));

import { useRealtime, useRealtimeStatus } from '../useRealtime';

function createChannelMock() {
  const handlers: Record<string, (payload: Record<string, unknown>) => void> = {};
  const ch = {
    on: vi.fn((_event: string, filter: { table?: string }, cb: (payload: Record<string, unknown>) => void) => {
      if (filter?.table) {
        handlers[filter.table] = cb;
      }
      return ch;
    }),
    subscribe: vi.fn((cb: (status: string) => void) => {
      cb('SUBSCRIBED');
      return ch;
    }),
    handlers,
  };
  return ch;
}

describe('useRealtime lifecycle (V2-A11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInfoFn = vi.fn();
    mockChannel.mockImplementation(() => createChannelMock());
  });

  function createWrapper(client: QueryClient) {
    return ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client }, children);
  }

  it('does not open a realtime channel when enabled is false', () => {
    const client = new QueryClient();
    const { result } = renderHook(
      () => {
        useRealtime(false);
        return useRealtimeStatus();
      },
      { wrapper: createWrapper(client) }
    );

    expect(mockChannel).not.toHaveBeenCalled();
    expect(result.current.status).toBe('DISCONNECTED');
  });

  it('subscribes on enabled=true, removes channel and resets state on enabled=false', () => {
    const client = new QueryClient();
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => {
        useRealtime(enabled);
        return useRealtimeStatus();
      },
      {
        initialProps: { enabled: false },
        wrapper: createWrapper(client),
      }
    );

    expect(mockChannel).not.toHaveBeenCalled();

    rerender({ enabled: true });
    expect(mockChannel).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('SUBSCRIBED');

    rerender({ enabled: false });
    expect(mockRemoveChannel).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('DISCONNECTED');
    expect(result.current.eventsCount).toBe(0);
  });

  it('does not recreate the channel when toast info reference changes across renders', () => {
    const client = new QueryClient();
    const { rerender, unmount } = renderHook(() => useRealtime(true), {
      wrapper: createWrapper(client),
    });

    expect(mockChannel).toHaveBeenCalledTimes(1);

    mockInfoFn = vi.fn();
    rerender();

    expect(mockChannel).toHaveBeenCalledTimes(1);
    expect(mockRemoveChannel).not.toHaveBeenCalled();

    unmount();
    expect(mockRemoveChannel).toHaveBeenCalledTimes(1);
  });

  it('keeps crm_store_change listener active across overlapping subscribers and cleans up when last unmounts', () => {
    const client = new QueryClient();
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    const wrapper = createWrapper(client);

    const first = renderHook(() => useRealtime(true), { wrapper });
    const second = renderHook(
      () => {
        useRealtime(true);
        return useRealtimeStatus();
      },
      { wrapper }
    );

    // Channel created once even with 2 subscribers
    expect(mockChannel).toHaveBeenCalledTimes(1);

    // Unmount first subscriber while second remains mounted
    first.unmount();
    expect(mockRemoveChannel).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new CustomEvent('crm_store_change', { detail: { table: 'tareas' } }));
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['tareas'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['charts'] });
    expect(second.result.current.lastEventTable).toBe('tareas');

    second.unmount();
    expect(mockRemoveChannel).toHaveBeenCalledTimes(1);
  });

  it('uses active second instance callbacks in channel.on handlers after first instance unmounts (BUG-05)', () => {
    const channelMock = createChannelMock();
    mockChannel.mockImplementation(() => channelMock);

    const client1 = new QueryClient();
    const client2 = new QueryClient();
    const invalidate1 = vi.spyOn(client1, 'invalidateQueries');
    const invalidate2 = vi.spyOn(client2, 'invalidateQueries');

    const first = renderHook(() => useRealtime(true), { wrapper: createWrapper(client1) });
    const secondInfo = vi.fn();
    mockInfoFn = secondInfo;
    const second = renderHook(() => useRealtime(true), { wrapper: createWrapper(client2) });

    // Unmount first instance while second remains active
    first.unmount();
    expect(mockRemoveChannel).not.toHaveBeenCalled();

    act(() => {
      channelMock.handlers.negocios({
        eventType: 'INSERT',
        new: { id: 'neg-1', nombre_proyecto: 'Portal Activo' },
      });
    });

    expect(invalidate1).not.toHaveBeenCalled();
    expect(invalidate2).toHaveBeenCalledWith({ queryKey: ['negocios'] });
    expect(secondInfo).toHaveBeenCalledTimes(1);

    second.unmount();
    expect(mockRemoveChannel).toHaveBeenCalledTimes(1);
  });

  it('narrows invalidations per table and applies setQueryData on cached payloads (MEM-02)', () => {
    const channelMock = createChannelMock();
    mockChannel.mockImplementation(() => channelMock);

    const client = new QueryClient();
    client.setQueryData(['mensajes'], [{ id: 'msg-1', contenido: 'Hola', direccion: 'inbound' }]);
    client.setQueryData(['reuniones'], []);

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    const setDataSpy = vi.spyOn(client, 'setQueryData');

    const { unmount } = renderHook(() => useRealtime(true), { wrapper: createWrapper(client) });

    act(() => {
      channelMock.handlers.mensajes({
        eventType: 'INSERT',
        new: { id: 'msg-2', canal: 'email', direccion: 'inbound', metadata: { asunto: 'Consulta' } },
      });
    });

    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['mensajes'] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['actividades'] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['notas'] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['contactos'] });

    invalidateSpy.mockClear();

    act(() => {
      channelMock.handlers.mensajes({
        eventType: 'UPDATE',
        new: { id: 'msg-1', contenido: 'Editado', direccion: 'saliente' },
      });
    });

    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(setDataSpy).toHaveBeenCalled();
    const updatedMsgs = client.getQueryData<Array<{ id: string; contenido: string; direccion: string }>>(['mensajes']);
    expect(updatedMsgs?.[0].contenido).toBe('Editado');
    expect(updatedMsgs?.[0].direccion).toBe('outbound');

    act(() => {
      channelMock.handlers.reuniones({
        eventType: 'INSERT',
        new: { id: 'reu-1', titulo: 'Demo [Cal.com]' },
      });
    });

    expect(invalidateSpy).not.toHaveBeenCalled();
    const updatedReuniones = client.getQueryData<Array<{ id: string; titulo: string }>>(['reuniones']);
    expect(updatedReuniones).toHaveLength(1);
    expect(updatedReuniones?.[0].id).toBe('reu-1');

    unmount();
  });

  it('does not emit false stage-change toast when payload.old lacks etapa and cached etapa matches new.etapa', () => {
    const channelMock = createChannelMock();
    mockChannel.mockImplementation(() => channelMock);

    const client = new QueryClient();
    client.setQueryData(['negocios'], [
      { id: 'neg-1', nombre_proyecto: 'CRM Core', etapa: 'negociacion', valor: 5000 },
    ]);

    const { unmount } = renderHook(() => useRealtime(true), { wrapper: createWrapper(client) });

    // Non-stage update (e.g., notes/value edit where REPLICA IDENTITY omits old.etapa)
    act(() => {
      channelMock.handlers.negocios({
        eventType: 'UPDATE',
        old: { id: 'neg-1' },
        new: { id: 'neg-1', nombre_proyecto: 'CRM Core', etapa: 'negociacion', valor: 6500 },
      });
    });

    expect(mockInfoFn).not.toHaveBeenCalled();

    // Real stage transition relative to cached etapa
    act(() => {
      channelMock.handlers.negocios({
        eventType: 'UPDATE',
        old: { id: 'neg-1' },
        new: { id: 'neg-1', nombre_proyecto: 'CRM Core', etapa: 'ganado', valor: 6500 },
      });
    });

    expect(mockInfoFn).toHaveBeenCalledTimes(1);
    expect(mockInfoFn).toHaveBeenCalledWith(
      '"CRM Core" avanzó a "ganado"',
      '⚡ Cambio de Etapa'
    );

    unmount();
  });

  it('ignores stale channel events after teardown, clears plantillas memory, and invalidates paginated filter or FK changes', () => {
    const channels: Array<ReturnType<typeof createChannelMock>> = [];
    mockChannel.mockImplementation(() => {
      const ch = createChannelMock();
      channels.push(ch);
      return ch;
    });

    const client = new QueryClient();
    const paginatedKey = [
      'tareas',
      'paginated',
      { estado: 'pendiente', archivado: false },
    ] as const;
    client.setQueryData(paginatedKey, {
      pages: [
        {
          items: [{ id: 't-1', titulo: 'Llamar', estado: 'pendiente', contacto_id: 'c-1', archivado: false }],
          totalCount: 1,
          hasMore: false,
        },
      ],
      pageParams: [1],
    });

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const { rerender, unmount } = renderHook(
      ({ enabled }: { enabled: boolean }) => useRealtime(enabled),
      { initialProps: { enabled: true }, wrapper: createWrapper(client) }
    );

    const firstChannel = channels[0];
    rerender({ enabled: false });
    rerender({ enabled: true });
    const secondChannel = channels[1];

    // Events emitted on replaced channel #1 must be ignored
    act(() => {
      firstChannel.handlers.tareas({
        eventType: 'INSERT',
        new: { id: 't-stale', titulo: 'Stale' },
      });
    });
    expect(invalidateSpy).not.toHaveBeenCalled();

    // Plantillas automáticas event clears module-level cache and invalidates query
    act(() => {
      secondChannel.handlers.crm_plantillas_automaticas({ eventType: 'UPDATE', new: { id: 'auto-1' } });
    });
    expect(mockClearPlantillasAutomaticasMemory).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['plantillas_automaticas'] });

    invalidateSpy.mockClear();

    // Paginated tareas UPDATE moving record out of estado='pendiente' invalidates that paginated query
    act(() => {
      secondChannel.handlers.tareas({
        eventType: 'UPDATE',
        new: { id: 't-1', estado: 'completada' },
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: paginatedKey });

    invalidateSpy.mockClear();

    // Foreign key change on cached record invalidates instead of leaving stale relation join
    act(() => {
      secondChannel.handlers.tareas({
        eventType: 'UPDATE',
        new: { id: 't-1', contacto_id: 'c-2', estado: 'pendiente' },
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: paginatedKey });

    unmount();
  });
});
