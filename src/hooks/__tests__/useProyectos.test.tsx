import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../context/ToastContext';

const {
  mockProyectosSelectOrder,
  mockProyectosMaybeSingle,
  mockProyectosUpdateEq,
  mockNegociosMaybeSingle,
  mockNegociosUpdateEq,
  mockDocsUpdateEq,
  mockFetchNegocios,
  mockSaveTareaStorage,
  mockConvertirNegocioAProyectoStorage,
  mockHandleStageEmailAutomation,
} = vi.hoisted(() => ({
  mockProyectosSelectOrder: vi.fn(),
  mockProyectosMaybeSingle: vi.fn(),
  mockProyectosUpdateEq: vi.fn(),
  mockNegociosMaybeSingle: vi.fn(),
  mockNegociosUpdateEq: vi.fn(),
  mockDocsUpdateEq: vi.fn(),
  mockFetchNegocios: vi.fn(),
  mockSaveTareaStorage: vi.fn(),
  mockConvertirNegocioAProyectoStorage: vi.fn(),
  mockHandleStageEmailAutomation: vi.fn(),
}));

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => {
      if (table === 'proyectos') {
        return {
          select: () => ({
            order: mockProyectosSelectOrder,
            eq: () => ({ maybeSingle: mockProyectosMaybeSingle }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: (col: string, val: string) => mockProyectosUpdateEq(payload, col, val),
          }),
        };
      }
      if (table === 'negocios') {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: mockNegociosMaybeSingle }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: (col: string, val: string) => mockNegociosUpdateEq(payload, col, val),
          }),
        };
      }
      if (table === 'crm_documentos') {
        return {
          update: (payload: Record<string, unknown>) => ({
            eq: (col: string, val: string) => mockDocsUpdateEq(payload, col, val),
          }),
        };
      }
      return {
        select: () => ({ order: vi.fn().mockResolvedValue({ data: [], error: null }) }),
      };
    },
  },
}));

vi.mock('../../services/mantenimientoService', () => ({
  archivarProyectoEnCascadaStorage: vi.fn().mockResolvedValue(true),
  deleteMultiplesProyectosStorage: vi.fn().mockResolvedValue(true),
  setMultiplesProyectosArchivadoStorage: vi.fn().mockResolvedValue(true),
  purgarRegistrosArchivadosStorage: vi.fn().mockResolvedValue({ total_eliminados: 0 }),
}));

vi.mock('../../services/tareasService', () => ({
  saveTareaStorage: (...args: unknown[]) => mockSaveTareaStorage(...args),
}));

vi.mock('../../services/proyectosService', () => ({
  tryIniciarDesarrolloRpc: vi.fn().mockResolvedValue(null),
  convertirNegocioAProyectoStorage: (...args: unknown[]) =>
    mockConvertirNegocioAProyectoStorage(...args),
}));

vi.mock('../../lib/automations', () => ({
  handleStageEmailAutomation: (...args: unknown[]) => mockHandleStageEmailAutomation(...args),
}));

vi.mock('../useContactos', () => ({
  fetchContactos: vi.fn().mockResolvedValue([]),
}));

vi.mock('../useNegocios', () => ({
  NEGOCIOS_LOCAL_KEY: 'crm_negocios_cache_v1',
  fetchNegocios: (...args: unknown[]) => mockFetchNegocios(...args),
}));

import { useProyectos, useProyectoDetalle } from '../useProyectos';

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

describe('useProyectos & useProyectoDetalle hooks (V2-M9)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockProyectosSelectOrder.mockResolvedValue({
      data: [
        {
          id: 'proj-1',
          negocio_id: 'deal-1',
          contacto_id: 'c-1',
          nombre: 'Plataforma SaaS',
          etapa: 'inicio_proyecto',
          progreso: 5,
          presupuesto_total: 8000,
          saldo_pendiente: 4000,
          archivado: false,
          contacto: { id: 'c-1', nombre: 'Elena Gómez', email: 'elena@saas.io', recibir_emails_etapas: true },
        },
      ],
      error: null,
    });
    mockProyectosUpdateEq.mockResolvedValue({ error: null });
    mockNegociosUpdateEq.mockResolvedValue({ error: null });
    mockDocsUpdateEq.mockResolvedValue({ error: null });
    mockSaveTareaStorage.mockResolvedValue({ id: 'task-kickoff' });
    mockHandleStageEmailAutomation.mockResolvedValue({ triggered: true, emailSent: true });
  });

  it('advances development stage updating progress monotonically and sets delivery date on entrega', async () => {
    const { result } = renderHook(() => useProyectos(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.changeEtapa({ proyectoId: 'proj-1', nuevaEtapa: 'desarrollo' });
    });

    expect(mockProyectosUpdateEq).toHaveBeenCalledWith(
      expect.objectContaining({ etapa: 'desarrollo', progreso: 45 }),
      'id',
      'proj-1'
    );

    await act(async () => {
      await result.current.changeEtapa({ proyectoId: 'proj-1', nuevaEtapa: 'entrega' });
    });

    expect(mockProyectosUpdateEq).toHaveBeenCalledWith(
      expect.objectContaining({
        etapa: 'entrega',
        progreso: 100,
        fecha_entrega_real: expect.any(String),
      }),
      'id',
      'proj-1'
    );
  });

  it('iniciarDesarrollo marks deal won, approves document, converts project, and creates kickoff tasks once', async () => {
    mockFetchNegocios.mockResolvedValue([
      {
        id: 'deal-99',
        nombre_proyecto: 'Ecommerce B2B',
        contacto_id: 'c-9',
        contacto: { id: 'c-9', nombre: 'Carlos', email: 'carlos@b2b.com', recibir_emails_etapas: true },
        empresa: { id: 'e-9', nombre: 'B2B Corp' },
      },
    ]);
    mockConvertirNegocioAProyectoStorage.mockResolvedValueOnce({
      proyecto: { id: 'deal-99', nombre: 'Ecommerce B2B' },
      alreadyExisted: false,
    });

    const { result } = renderHook(() => useProyectos(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.iniciarDesarrollo({
        negocioId: 'deal-99',
        documentoId: 'doc-99',
        montoTotal: 10000,
        moneda: 'USD',
      });
    });

    expect(mockNegociosUpdateEq).toHaveBeenCalledWith(
      expect.objectContaining({ etapa: 'ganado' }),
      'id',
      'deal-99'
    );
    expect(mockDocsUpdateEq).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'aprobado' }),
      'id',
      'doc-99'
    );
    expect(mockSaveTareaStorage).toHaveBeenCalledTimes(3);
    expect(mockHandleStageEmailAutomation).toHaveBeenCalledWith(
      expect.objectContaining({ etapa: 'inicio_proyecto', pipeline: 'desarrollo' })
    );

    // Second run with alreadyExisted=true must not duplicate kickoff tasks
    vi.clearAllMocks();
    mockFetchNegocios.mockResolvedValue([
      { id: 'deal-99', nombre_proyecto: 'Ecommerce B2B', contacto_id: 'c-9' },
    ]);
    mockNegociosUpdateEq.mockResolvedValue({ error: null });
    mockConvertirNegocioAProyectoStorage.mockResolvedValueOnce({
      proyecto: { id: 'deal-99', nombre: 'Ecommerce B2B' },
      alreadyExisted: true,
    });

    await act(async () => {
      await result.current.iniciarDesarrollo({ negocioId: 'deal-99' });
    });

    expect(mockSaveTareaStorage).not.toHaveBeenCalled();
  });

  it('useProyectoDetalle resolves proyecto first and falls back to negocios when not converted', async () => {
    mockProyectosMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockNegociosMaybeSingle.mockResolvedValueOnce({
      data: {
        id: 'deal-only',
        nombre_proyecto: 'Oportunidad Comercial',
        valor: 2200,
        contacto_id: 'c-1',
        contacto: { id: 'c-1', nombre: 'Ana' },
      },
      error: null,
    });

    const { result } = renderHook(() => useProyectoDetalle('deal-only'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toMatchObject({
      id: 'deal-only',
      nombre_proyecto: 'Oportunidad Comercial',
      pipeline: 'ventas',
      valor_estimado: 2200,
    });
  });
});
