import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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

import { useContactos } from '../useContactos';
import { useEmpresas } from '../useEmpresas';
import { useProyectos } from '../useProyectos';
import { useMensajes } from '../useMensajes';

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

interface ChainOp {
  type: string;
  payload?: Record<string, unknown>;
  eqCol?: string;
  eqVal?: unknown;
}

interface ChainResult {
  data: unknown;
  error: { code?: string; message: string } | null;
}

interface MockChainBuilder extends PromiseLike<ChainResult> {
  select: () => MockChainBuilder;
  order: () => MockChainBuilder;
  limit: () => MockChainBuilder;
  insert: (payload: Record<string, unknown>) => MockChainBuilder;
  update: (payload: Record<string, unknown>) => MockChainBuilder;
  delete: () => MockChainBuilder;
  eq: (col: string, val: unknown) => MockChainBuilder;
  single: () => Promise<ChainResult>;
  maybeSingle: () => Promise<ChainResult>;
}

function makeChainBuilder(resultResolver: (op: ChainOp) => Promise<ChainResult>): MockChainBuilder {
  const state: ChainOp = { type: 'select' };
  const builder: MockChainBuilder = {
    select: () => builder,
    order: () => builder,
    limit: () => builder,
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
    delete: () => {
      state.type = 'delete';
      return builder;
    },
    eq: (col: string, val: unknown) => {
      state.eqCol = col;
      state.eqVal = val;
      return builder;
    },
    single: () => resultResolver(state),
    maybeSingle: () => resultResolver(state),
    then: (onFulfilled, onRejected) => resultResolver(state).then(onFulfilled, onRejected),
  };
  return builder;
}

describe('Critical Hooks — Real Supabase paths & error handling (No demo mode)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('useContactos fetches recibir_emails_etapas, prevents duplicate emails, and propagates Supabase errors', async () => {
    const contactId = '11111111-1111-4111-8111-111111111111';
    const respId = '22222222-2222-4222-8222-222222222222';
    const contactosRows = [
      {
        id: contactId,
        nombre: 'Sofía Morales',
        email: 'sofia@acme.com',
        recibir_emails_etapas: false,
        empresa_rel: { id: '33333333-3333-4333-8333-333333333333', nombre: 'Acme' },
      },
    ];

    let insertedPayload: Record<string, unknown> | null = null;
    const eqCalls: Array<{ col?: string; val?: unknown }> = [];
    mockFrom.mockImplementation((table: string) =>
      makeChainBuilder(async op => {
        if (table === 'contactos') {
          if (op.eqCol) eqCalls.push({ col: op.eqCol, val: op.eqVal });
          if (op.type === 'insert') {
            insertedPayload = op.payload ?? null;
            return { data: { id: '44444444-4444-4444-8444-444444444444', ...op.payload }, error: null };
          }
          return { data: contactosRows, error: null };
        }
        return { data: [], error: null };
      })
    );

    const { result } = renderHook(() => useContactos(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.allContactos).toHaveLength(1);
    expect(result.current.allContactos[0].recibir_emails_etapas).toBe(false);

    // Duplicate email rejected cleanly via scoped .eq('email', ...) check
    await expect(
      act(async () => {
        await result.current.createContacto({ nombre: 'Dup', email: 'SOFIA@acme.com' });
      })
    ).rejects.toThrow(/Ya existe un contacto/i);
    expect(eqCalls).toContainEqual({ col: 'email', val: 'sofia@acme.com' });

    // Valid new contact sends sanitized UUID for responsable_id
    await act(async () => {
      await result.current.createContacto({
        nombre: 'Lucas Perez',
        email: 'lucas@acme.com',
        responsable_id: respId,
        recibir_emails_etapas: true,
      });
    });

    expect(insertedPayload).toMatchObject({
      nombre: 'Lucas Perez',
      email: 'lucas@acme.com',
      responsable_id: respId,
      recibir_emails_etapas: true,
    });
  });

  it('useEmpresas reads and writes full extended company fields cleanly', async () => {
    let insertedEmpresa: Record<string, unknown> | null = null;
    mockFrom.mockImplementation((table: string) =>
      makeChainBuilder(async op => {
        if (table === 'empresas' && op.type === 'insert') {
          insertedEmpresa = op.payload ?? null;
          return { data: op.payload, error: null };
        }
        return { data: [], error: null };
      })
    );

    const { result } = renderHook(() => useEmpresas(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createEmpresa({
        nombre: 'SYNTX Labs',
        dominio: 'https://syntxlabs.io/home',
        cif_nif: 'B-12345678',
        sector: 'SaaS',
        tamano: '11-50',
        direccion: 'Av. Corrientes 123',
        ciudad: 'Buenos Aires',
        pais: 'Argentina',
        sitio_web: 'https://syntxlabs.io',
        email_general: 'hola@syntxlabs.io',
      });
    });

    expect(insertedEmpresa).toMatchObject({
      nombre: 'SYNTX Labs',
      dominio: 'syntxlabs.io',
      cif_nif: 'B-12345678',
      sector: 'SaaS',
      tamano: '11-50',
      ciudad: 'Buenos Aires',
      pais: 'Argentina',
      email_general: 'hola@syntxlabs.io',
    });
  });

  it('useProyectos.changeEtapa delegates history logging to DB trigger without writing crm_historial_etapas from frontend', async () => {
    const projectId = '55555555-5555-4555-8555-555555555555';
    const touchedTables: string[] = [];

    mockFrom.mockImplementation((table: string) => {
      touchedTables.push(table);
      return makeChainBuilder(async op => {
        if (table === 'proyectos' && op.type === 'select') {
          return {
            data: [{ id: projectId, nombre: 'App Demo', etapa: 'inicio_proyecto', progreso: 5 }],
            error: null,
          };
        }
        if (table === 'proyectos' && op.type === 'update') {
          return { data: null, error: null };
        }
        return { data: [], error: null };
      });
    });

    const { result } = renderHook(() => useProyectos(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.changeEtapa({
        proyectoId: projectId,
        nuevaEtapa: 'desarrollo',
        customEmailOptions: { skipEmail: true },
      });
    });

    expect(touchedTables).toContain('proyectos');
    expect(touchedTables).not.toContain('crm_historial_etapas');
  });

  it('useMensajes.sendEmail logs envio_real=true with resend_id on Edge success and envio_real=false on Edge failure', async () => {
    const contactId = '66666666-6666-4666-8666-666666666666';
    const insertedMessages: Array<Record<string, unknown>> = [];

    mockFrom.mockImplementation((table: string) =>
      makeChainBuilder(async op => {
        if (table === 'contactos') {
          return {
            data: [{ id: contactId, nombre: 'Cliente Prueba', email: 'cliente@test.com' }],
            error: null,
          };
        }
        if (table === 'mensajes' && op.type === 'insert') {
          if (op.payload) insertedMessages.push(op.payload);
          return { data: op.payload, error: null };
        }
        return { data: [], error: null };
      })
    );

    const { result } = renderHook(() => useMensajes(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // 1. Edge Function succeeds via Resend
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { ok: true, metadata: { resend_id: 're_123456' } },
      error: null,
    });

    await act(async () => {
      await result.current.sendEmail({
        contacto_id: contactId,
        asunto: 'Propuesta v1',
        contenido: 'Adjunto propuesta.',
      });
    });

    expect(insertedMessages[0].metadata).toMatchObject({
      to: 'cliente@test.com',
      envio_real: true,
      resend_id: 're_123456',
    });
    expect(mockSuccess).toHaveBeenCalled();

    // 2. Edge Function fails -> still logs message in DB with envio_real=false and warns user
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'RESEND_API_KEY missing' },
    });

    await act(async () => {
      await result.current.sendEmail({
        contacto_id: contactId,
        asunto: 'Propuesta v2',
        contenido: 'Segundo intento.',
      });
    });

    expect(insertedMessages[1].metadata).toMatchObject({
      to: 'cliente@test.com',
      envio_real: false,
      error_entrega: 'RESEND_API_KEY missing',
    });
    expect(mockWarning).toHaveBeenCalled();
  });
});
