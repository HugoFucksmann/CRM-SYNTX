import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../context/ToastContext';
import { sanitizePostgrestSearchTerm } from '../../lib/utils';
import {
  patchPaginatedCacheRecord,
  removeFromPaginatedCacheRecord,
  InfinitePaginatedCache,
} from '../../lib/paginationCache';

interface QueryCallRecord {
  table: string;
  selectExpr?: string;
  selectOpts?: { count?: string };
  orArgs: string[];
  rangeArgs: Array<[number, number]>;
}

const { mockFrom, callLog, tableTotals } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  callLog: [] as QueryCallRecord[],
  tableTotals: { value: 75 },
}));

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import { getContactosPaginated } from '../../services/contactosService';
import { getDocumentosPaginated } from '../../services/documentosService';
import { getTareasPaginated } from '../../services/tareasService';
import { getActividadesPaginated, getNotasPaginated } from '../../services/actividadesService';
import { getMensajesPaginated } from '../../services/mensajesService';
import { useContactos } from '../useContactos';
import { useDocumentos } from '../useDocumentos';
import { useTareas } from '../useTareas';
import { useNotas } from '../useNotas';
import { useMensajes } from '../useMensajes';

function makeQueryMock(table: string) {
  const record: QueryCallRecord = {
    table,
    orArgs: [],
    rangeArgs: [],
  };
  callLog.push(record);

  const builder = {
    select: (expr: string, opts?: { count?: string }) => {
      record.selectExpr = expr;
      record.selectOpts = opts;
      return builder;
    },
    order: () => builder,
    eq: () => builder,
    in: () => builder,
    or: (clause: string) => {
      record.orArgs.push(clause);
      return builder;
    },
    range: async (from: number, to: number) => {
      record.rangeArgs.push([from, to]);
      const total = tableTotals.value;
      const countInSlice = Math.max(0, Math.min(to, total - 1) - from + 1);
      const items = Array.from({ length: countInSlice }, (_, idx) => {
        const num = from + idx + 1;
        return {
          id: `${table}-${num}`,
          nombre: `Contacto ${num}`,
          email: `c${num}@example.com`,
          titulo: `Item ${num}`,
          tipo: 'nota',
          estado: 'pendiente',
          prioridad: 'media',
          canal: 'email',
          direccion: 'outbound',
          contenido: `Msg ${num}`,
          numero_documento: `DOC-${num}`,
          moneda: 'USD',
          items: [],
          created_at: '2026-11-20T10:00:00Z',
          fecha: '2026-11-20T10:00:00Z',
        };
      });
      return { data: items, count: total, error: null };
    },
  };

  return builder;
}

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

describe('Server-side pagination services and hooks (PERF-01.b)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    callLog.length = 0;
    tableTotals.value = 75;
    mockFrom.mockImplementation((table: string) => makeQueryMock(table));
  });

  it('sanitizes PostgREST search terms against operator injection and wildcards', () => {
    expect(sanitizePostgrestSearchTerm('  ana,email.ilike.*,(admin)  ')).toBe('ana email.ilike. admin');
    expect(sanitizePostgrestSearchTerm('100%_real\\test')).toBe('100\\%\\_real test');
    expect(sanitizePostgrestSearchTerm('')).toBe('');
    expect(sanitizePostgrestSearchTerm(null)).toBe('');
  });

  it('queries Supabase with count=exact, range(0,49)->range(50,99), and sanitized search across all 5 paginated services', async () => {
    const services = [
      {
        table: 'contactos',
        run: (page: number, searchTerm?: string) =>
          getContactosPaginated({ searchTerm }, { page, pageSize: 50 }),
      },
      {
        table: 'crm_documentos',
        run: (page: number, searchTerm?: string) =>
          getDocumentosPaginated({ searchTerm }, { page, pageSize: 50 }),
      },
      {
        table: 'tareas',
        run: (page: number, searchTerm?: string) =>
          getTareasPaginated({ searchTerm }, { page, pageSize: 50 }),
      },
      {
        table: 'actividades',
        run: (page: number, searchTerm?: string) =>
          getActividadesPaginated({ searchTerm }, { page, pageSize: 50 }),
      },
      {
        table: 'actividades',
        run: (page: number, searchTerm?: string) =>
          getNotasPaginated({ searchTerm }, { page, pageSize: 50 }),
      },
      {
        table: 'mensajes',
        run: (page: number, searchTerm?: string) =>
          getMensajesPaginated({ searchTerm }, { page, pageSize: 50 }),
      },
    ];

    for (const svc of services) {
      callLog.length = 0;
      const page1 = await svc.run(1, 'ac(me),50%_off');
      expect(page1.items).toHaveLength(50);
      expect(page1.totalCount).toBe(75);
      expect(page1.hasMore).toBe(true);

      const firstCall = callLog[0];
      expect(firstCall.table).toBe(svc.table);
      expect(firstCall.selectOpts).toEqual({ count: 'exact' });
      expect(firstCall.rangeArgs[0]).toEqual([0, 49]);
      expect(firstCall.orArgs[0]).toContain('ac me 50\\%\\_off');
      expect(firstCall.orArgs[0]).not.toContain('ac(me),');

      const page2 = await svc.run(2);
      expect(page2.items).toHaveLength(25);
      expect(page2.totalCount).toBe(75);
      expect(page2.hasMore).toBe(false);
      expect(callLog[1].rangeArgs[0]).toEqual([50, 99]);
    }
  });

  it('paginates useContactos, useDocumentos, useTareas, useNotas and useMensajes via loadMore() and stops when exhausted', async () => {
    const wrapper = createWrapper();

    const { result: contactosHook } = renderHook(
      () => useContactos('', { paginated: true, pageSize: 50 }),
      { wrapper }
    );
    await waitFor(() => expect(contactosHook.current.isLoading).toBe(false));
    expect(contactosHook.current.contactos).toHaveLength(50);
    expect(contactosHook.current.totalCount).toBe(75);
    expect(contactosHook.current.hasMore).toBe(true);

    await act(async () => {
      await contactosHook.current.loadMore();
    });
    await waitFor(() => expect(contactosHook.current.contactos).toHaveLength(75));
    expect(contactosHook.current.hasMore).toBe(false);

    const { result: docsHook } = renderHook(
      () => useDocumentos({ paginated: true, pageSize: 50 }),
      { wrapper }
    );
    await waitFor(() => expect(docsHook.current.isLoading).toBe(false));
    expect(docsHook.current.documentos).toHaveLength(50);
    expect(docsHook.current.hasMore).toBe(true);
    await act(async () => {
      await docsHook.current.loadMore();
    });
    await waitFor(() => expect(docsHook.current.documentos).toHaveLength(75));
    expect(docsHook.current.hasMore).toBe(false);

    const { result: tareasHook } = renderHook(
      () => useTareas({ paginated: true, pageSize: 50 }),
      { wrapper }
    );
    await waitFor(() => expect(tareasHook.current.isLoading).toBe(false));
    expect(tareasHook.current.tareas).toHaveLength(50);
    await act(async () => {
      await tareasHook.current.loadMore();
    });
    await waitFor(() => expect(tareasHook.current.tareas).toHaveLength(75));
    expect(tareasHook.current.hasMore).toBe(false);

    const { result: notasHook } = renderHook(
      () => useNotas({ paginated: true, pageSize: 50 }),
      { wrapper }
    );
    await waitFor(() => expect(notasHook.current.isLoading).toBe(false));
    expect(notasHook.current.notas).toHaveLength(50);
    await act(async () => {
      await notasHook.current.loadMore();
    });
    await waitFor(() => expect(notasHook.current.notas).toHaveLength(75));
    expect(notasHook.current.hasMore).toBe(false);

    const { result: mensajesHook } = renderHook(
      () => useMensajes(undefined, { paginated: true, pageSize: 50 }),
      { wrapper }
    );
    await waitFor(() => expect(mensajesHook.current.isLoading).toBe(false));
    expect(mensajesHook.current.mensajes).toHaveLength(50);
    await act(async () => {
      await mensajesHook.current.loadMore();
    });
    await waitFor(() => expect(mensajesHook.current.mensajes).toHaveLength(75));
    expect(mensajesHook.current.hasMore).toBe(false);
  });

  it('patches and removes items cleanly inside InfinitePaginatedCache structures', () => {
    const cache: InfinitePaginatedCache<{ id: string; nombre: string }> = {
      pages: [
        { items: [{ id: '1', nombre: 'Ana' }], totalCount: 2, hasMore: true },
        { items: [{ id: '2', nombre: 'Luis' }], totalCount: 2, hasMore: false },
      ],
      pageParams: [1, 2],
    };

    const patched = patchPaginatedCacheRecord<{ id: string; nombre: string }>(cache, {
      id: '2',
      nombre: 'Luis Actualizado',
    });
    expect(patched.matched).toBe(true);
    expect((patched.next as typeof cache).pages[1].items[0].nombre).toBe('Luis Actualizado');

    const removed = removeFromPaginatedCacheRecord<{ id: string; nombre: string }>(patched.next, '1');
    expect(removed.removed).toBe(true);
    expect((removed.next as typeof cache).pages[0].items).toHaveLength(0);
    expect((removed.next as typeof cache).pages[0].totalCount).toBe(1);
  });
});
