import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Mensaje } from '../../types/crm';

const mockSuccess = vi.fn();
const mockError = vi.fn();
const mockWarning = vi.fn();
const mockInfo = vi.fn();
const mockFunctionsInvoke = vi.fn();
const mockFrom = vi.fn();

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({
    success: mockSuccess,
    error: mockError,
    warning: mockWarning,
    info: mockInfo,
  }),
}));

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    from: (...args: unknown[]) => mockFrom(...(args as [string])),
    functions: {
      invoke: (...args: unknown[]) => mockFunctionsInvoke(...(args as [string, unknown])),
    },
  },
}));

import { useMensajes } from '../useMensajes';

interface ChainOp {
  type: string;
  payload?: Record<string, unknown>;
}

interface ChainResult {
  data: unknown;
  error: { code?: string; message: string } | null;
}

interface MockBuilder extends PromiseLike<ChainResult> {
  select: () => MockBuilder;
  order: () => MockBuilder;
  eq: () => MockBuilder;
  insert: (payload: Record<string, unknown>) => MockBuilder;
  update: (payload: Record<string, unknown>) => MockBuilder;
  single: () => Promise<ChainResult>;
  maybeSingle: () => Promise<ChainResult>;
}

function makeBuilder(resolver: (op: ChainOp) => Promise<ChainResult>): MockBuilder {
  const state: ChainOp = { type: 'select' };
  const builder: MockBuilder = {
    select: () => builder,
    order: () => builder,
    eq: () => builder,
    insert: (payload: Record<string, unknown>) => {
      state.type = 'insert';
      state.payload = payload;
      return builder;
    },
    update: (payload: Record<string, unknown>) => {
      state.type = 'update';
      state.payload = payload;
      return builder;
    },
    single: async () => resolver(state),
    maybeSingle: async () => resolver(state),
    then: (resolve, reject) => resolver(state).then(resolve, reject),
  };
  return builder;
}

describe('useMensajes — cache reuse & retryEmail (V2-A3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('reuses React Query cache for proyectos/negocios/contactos without redundant DB fetches', async () => {
    const queriedTables: string[] = [];
    const contactId = 'c-cache-1';
    const projectId = 'p-cache-1';

    mockFrom.mockImplementation((table: string) => {
      queriedTables.push(table);
      return makeBuilder(async op => {
        if (table === 'mensajes' && op.type === 'insert') {
          return { data: { ...op.payload, contacto: { id: contactId, nombre: 'Laura', email: 'laura@test.com' } }, error: null };
        }
        return { data: [], error: null };
      });
    });

    mockFunctionsInvoke.mockResolvedValue({ data: { ok: true, metadata: { resend_id: 're_ok' } }, error: null });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(['contactos'], [{ id: contactId, nombre: 'Laura', email: 'laura@test.com' }]);
    queryClient.setQueryData(['proyectos'], [{ id: projectId, nombre_proyecto: 'App Cache', negocio_id: 'd-cache-1' }]);
    queryClient.setQueryData(['negocios'], [{ id: 'd-cache-1', nombre_proyecto: 'Deal Cache' }]);

    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useMensajes(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.sendEmail({
        contacto_id: contactId,
        proyecto_id: projectId,
        asunto: 'Hola',
        contenido: 'Mensaje usando cache',
      });
    });

    expect(queriedTables).not.toContain('contactos');
    expect(queriedTables).not.toContain('proyectos');
    expect(queriedTables).not.toContain('negocios');
  });

  it('retryEmail updates existing mensaje metadata to envio_real=true on Edge success', async () => {
    const updatedPayloads: Array<{ metadata?: Record<string, unknown> }> = [];
    const failedMsg: Mensaje = {
      id: 'msg-failed-1',
      contacto_id: 'c-1',
      contacto: {
        id: 'c-1',
        nombre: 'Pedro',
        email: 'pedro@acme.com',
        created_at: '2026-11-01T10:00:00Z',
      },
      canal: 'email',
      direccion: 'outbound',
      asunto: 'Propuesta',
      contenido: 'Adjunto propuesta.',
      metadata: {
        asunto: 'Propuesta',
        to: 'pedro@acme.com',
        envio_real: false,
        error_entrega: 'Resend timeout',
      },
      created_at: '2026-11-10T10:00:00Z',
    };

    mockFrom.mockImplementation((table: string) =>
      makeBuilder(async op => {
        if (table === 'mensajes' && op.type === 'update') {
          if (op.payload) {
            updatedPayloads.push(op.payload as { metadata?: Record<string, unknown> });
          }
          return { data: { ...failedMsg, ...op.payload }, error: null };
        }
        return { data: [failedMsg], error: null };
      })
    );

    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { ok: true, metadata: { resend_id: 're_retry_99' } },
      error: null,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(['contactos'], [failedMsg.contacto]);

    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useMensajes(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.retryEmail(failedMsg);
    });

    expect(mockFunctionsInvoke).toHaveBeenCalledWith(
      'send-email',
      expect.objectContaining({
        body: expect.objectContaining({
          to: 'pedro@acme.com',
          asunto: 'Propuesta',
          contenido: 'Adjunto propuesta.',
        }),
      })
    );
    expect(updatedPayloads[0].metadata?.envio_real).toBe(true);
    expect(updatedPayloads[0].metadata?.resend_id).toBe('re_retry_99');
    expect(updatedPayloads[0].metadata?.error_entrega).toBeUndefined();
    expect(mockSuccess).toHaveBeenCalledWith('Email reenviado y entregado correctamente');
  });

  it('sends plain-text payload and metadata without client-generated html in sendEmail (D-01.5)', async () => {
    const contactId = 'c-xss-1';
    const projectId = 'p-xss-1';

    mockFrom.mockImplementation((table: string) =>
      makeBuilder(async op => {
        if (table === 'mensajes' && op.type === 'insert') {
          return { data: { ...op.payload, contacto: { id: contactId, nombre: 'Ana', email: 'ana@test.com' } }, error: null };
        }
        return { data: [], error: null };
      })
    );
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { ok: true, metadata: { resend_id: 're_safe_1' } },
      error: null,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(['contactos'], [{ id: contactId, nombre: 'Ana', email: 'ana@test.com' }]);
    queryClient.setQueryData([
      'proyectos',
    ], [{ id: projectId, nombre_proyecto: '<img src=x onerror=alert(1)>', negocio_id: 'd-xss-1' }]);
    queryClient.setQueryData(['negocios'], [{ id: 'd-xss-1', nombre_proyecto: 'Negocio' }]);

    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useMensajes(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.sendEmail({
        contacto_id: contactId,
        proyecto_id: projectId,
        asunto: '<script>alert(1)</script>',
        contenido: 'Hola <img src=x onerror=alert(1)>\nSegunda línea',
      });
    });

    const invokedBody = mockFunctionsInvoke.mock.calls[0][1].body;
    expect(invokedBody.html).toBeUndefined();
    expect(invokedBody.asunto).toBe('<script>alert(1)</script>');
    expect(invokedBody.contenido).toBe('Hola <img src=x onerror=alert(1)>\nSegunda línea');
    expect(invokedBody.metadata.nombre_proyecto).toBe('<img src=x onerror=alert(1)>');
  });

  it('preserves existing message metadata from cache or Supabase when vincularProyecto runs (BUG-06)', async () => {
    const updatedPayloads: Array<Record<string, unknown>> = [];
    const targetMsgId = 'msg-link-1';
    const projectId = 'proj-link-1';
    const dealId = 'deal-link-1';

    mockFrom.mockImplementation((table: string) =>
      makeBuilder(async op => {
        if (table === 'mensajes' && op.type === 'select') {
          return {
            data: {
              id: targetMsgId,
              metadata: { resend_id: 're_preserve_1', asunto: 'Propuesta Q4', custom_flag: true },
            },
            error: null,
          };
        }
        if (table === 'mensajes' && op.type === 'update') {
          updatedPayloads.push(op.payload as Record<string, unknown>);
          return {
            data: { id: targetMsgId, ...(op.payload as Record<string, unknown>) },
            error: null,
          };
        }
        return { data: [], error: null };
      })
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(['proyectos'], [
      { id: projectId, nombre: 'App Delivery', negocio_id: dealId },
    ]);
    queryClient.setQueryData(['negocios'], [{ id: dealId, nombre_proyecto: 'Negocio Comercial' }]);

    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useMensajes(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Notice hook started with empty messages in query, yet maybeSingle fetches current metadata from DB
    await act(async () => {
      await result.current.vincularProyecto({
        mensajeId: targetMsgId,
        proyectoId: projectId,
      });
    });

    expect(updatedPayloads).toHaveLength(1);
    expect(updatedPayloads[0]).toMatchObject({
      proyecto_id: projectId,
      negocio_id: dealId,
      metadata: {
        resend_id: 're_preserve_1',
        asunto: 'Propuesta Q4',
        custom_flag: true,
        proyecto_id: projectId,
        negocio_id: dealId,
        nombre_proyecto: 'App Delivery',
      },
    });
  });

  it('groups Inbox conversations with sales deal negocio_id even before project conversion', async () => {
    const dealId = 'deal-only-99';
    const contactId = 'c-deal-only';

    mockFrom.mockImplementation((table: string) =>
      makeBuilder(async () => {
        if (table === 'mensajes') {
          return {
            data: [
              {
                id: 'msg-deal-1',
                contacto_id: contactId,
                contacto: { id: contactId, nombre: 'Mario', email: 'mario@deal.com' },
                proyecto_id: null,
                negocio_id: dealId,
                canal: 'email',
                direccion: 'outbound',
                contenido: 'Cotización enviada',
                metadata: { negocio_id: dealId, proyecto_id: null },
                created_at: '2026-11-20T12:00:00Z',
              },
            ],
            error: null,
          };
        }
        return { data: [], error: null };
      })
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(['proyectos'], []);
    queryClient.setQueryData(['negocios'], [{ id: dealId, nombre_proyecto: 'Landing B2B' }]);

    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useMensajes(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.conversaciones).toHaveLength(1);
    expect(result.current.conversaciones[0].proyectoId).toBe(dealId);
    expect(result.current.conversaciones[0].proyecto?.nombre_proyecto).toBe('Landing B2B');
  });
});

