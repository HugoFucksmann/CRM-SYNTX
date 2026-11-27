import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../context/ToastContext';

const {
  mockNegociosSelectOrder,
  mockNegociosInsertSingle,
  mockNegociosUpdateEq,
  mockDocsUpdateEq,
  mockSaveDocumentoStorage,
  mockSaveTareaStorage,
  mockConvertirNegocioAProyectoStorage,
  mockHandleStageEmailAutomation,
  mockEnsurePlantillasAutomaticasLoaded,
  mockGetPlantillasAutomaticasStorage,
} = vi.hoisted(() => ({
  mockNegociosSelectOrder: vi.fn(),
  mockNegociosInsertSingle: vi.fn(),
  mockNegociosUpdateEq: vi.fn(),
  mockDocsUpdateEq: vi.fn(),
  mockSaveDocumentoStorage: vi.fn(),
  mockSaveTareaStorage: vi.fn(),
  mockConvertirNegocioAProyectoStorage: vi.fn(),
  mockHandleStageEmailAutomation: vi.fn(),
  mockEnsurePlantillasAutomaticasLoaded: vi.fn(),
  mockGetPlantillasAutomaticasStorage: vi.fn(),
}));

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => {
      if (table === 'negocios') {
        return {
          select: () => ({ order: mockNegociosSelectOrder }),
          insert: () => ({ select: () => ({ single: mockNegociosInsertSingle }) }),
          update: (payload: Record<string, unknown>) => ({
            eq: (col: string, val: string) => {
              const res = mockNegociosUpdateEq(payload, col, val);
              return {
                ...res,
                select: () => ({ single: () => Promise.resolve(res) }),
              };
            },
          }),
          delete: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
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

vi.mock('../../services/documentosService', () => ({
  saveDocumentoStorage: (...args: unknown[]) => mockSaveDocumentoStorage(...args),
}));

vi.mock('../../services/tareasService', () => ({
  saveTareaStorage: (...args: unknown[]) => mockSaveTareaStorage(...args),
}));

vi.mock('../../services/mantenimientoService', () => ({
  archivarProyectoEnCascadaStorage: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../services/proyectosService', () => ({
  tryIniciarDesarrolloRpc: vi.fn().mockResolvedValue(null),
  convertirNegocioAProyectoStorage: (...args: unknown[]) =>
    mockConvertirNegocioAProyectoStorage(...args),
}));

vi.mock('../../lib/automations', () => ({
  handleStageEmailAutomation: (...args: unknown[]) => mockHandleStageEmailAutomation(...args),
}));

vi.mock('../usePlantillasAutomaticas', () => ({
  DEFAULT_INICIO_PROYECTO_KICKOFF_TAREAS: [
    { titulo: 'Kickoff {{proyecto}}', prioridad: 'alta', dias_vencimiento: 2 },
  ],
  ensurePlantillasAutomaticasLoaded: () => mockEnsurePlantillasAutomaticasLoaded(),
  getPlantillasAutomaticasStorage: () => mockGetPlantillasAutomaticasStorage(),
}));

vi.mock('../useContactos', () => ({
  fetchContactos: vi.fn().mockResolvedValue([]),
}));

import { useNegocios } from '../useNegocios';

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

describe('useNegocios hook (V2-M9)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockNegociosSelectOrder.mockResolvedValue({
      data: [
        {
          id: 'neg-1',
          nombre_proyecto: 'Portal Clientes Acme',
          contacto_id: 'c-1',
          etapa: 'consulta',
          valor: 4500,
          moneda: 'USD',
          archivado: false,
          contacto: { id: 'c-1', nombre: 'Lucía Pérez', empresa: 'Acme Corp', email: 'lucia@acme.com' },
          empresa: { id: 'emp-1', nombre: 'Acme Corp' },
        },
        {
          id: 'neg-2',
          nombre_proyecto: 'App Archivada',
          contacto_id: 'c-2',
          etapa: 'perdido',
          valor: 1200,
          moneda: 'USD',
          archivado: true,
          contacto: { id: 'c-2', nombre: 'Mario', empresa: 'Beta' },
        },
      ],
      error: null,
    });
    mockNegociosUpdateEq.mockResolvedValue({ data: {}, error: null });
    mockDocsUpdateEq.mockResolvedValue({ error: null });
    mockSaveDocumentoStorage.mockResolvedValue({ id: 'doc-new' });
    mockSaveTareaStorage.mockResolvedValue({ id: 'task-kickoff' });
    mockEnsurePlantillasAutomaticasLoaded.mockResolvedValue(undefined);
    mockGetPlantillasAutomaticasStorage.mockReturnValue([]);
    mockConvertirNegocioAProyectoStorage.mockResolvedValue({
      proyecto: { id: 'proj-new-1', negocio_id: 'neg-1', nombre: 'Portal Clientes Acme' },
      alreadyExisted: false,
    });
    mockHandleStageEmailAutomation.mockResolvedValue({ triggered: true, emailSent: true });
  });

  it('filters active vs archived opportunities and normalizes searchTerm queries', async () => {
    const { result } = renderHook(() => useNegocios({ searchTerm: 'lucia' }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.negocios).toHaveLength(1);
    expect(result.current.negocios[0].id).toBe('neg-1');
    expect(result.current.negocios[0].valor_estimado).toBe(4500);
    expect(result.current.negociosArchivados).toHaveLength(0);
    expect(result.current.allNegocios).toHaveLength(2);
  });

  it('creates an opportunity via Supabase and propagates DB errors cleanly', async () => {
    mockNegociosInsertSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'RLS permission denied' },
    });

    const { result } = renderHook(() => useNegocios(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await expect(
      act(async () => {
        await result.current.createNegocio({ nombre_proyecto: 'Nuevo CRM', valor: 3000 });
      })
    ).rejects.toThrow('RLS permission denied');
  });

  it('generates draft budget document on propuesta_presupuesto and converts deal on ganado', async () => {
    const { result } = renderHook(() => useNegocios(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.changeEtapa({
        negocioId: 'neg-1',
        nuevaEtapa: 'propuesta_presupuesto',
        crearDocumentoPresupuesto: true,
        valorEstimado: 5000,
        moneda: 'EUR',
      });
    });

    expect(mockNegociosUpdateEq).toHaveBeenCalledWith(
      expect.objectContaining({ etapa: 'propuesta_presupuesto', valor: 5000, moneda: 'EUR' }),
      'id',
      'neg-1'
    );
    expect(mockSaveDocumentoStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        negocio_id: 'neg-1',
        contacto_id: 'c-1',
        tipo: 'presupuesto',
        estado: 'borrador',
        moneda: 'EUR',
      })
    );

    await act(async () => {
      await result.current.changeEtapa({
        negocioId: 'neg-1',
        nuevaEtapa: 'ganado',
        nombreProyectoNuevo: 'Portal Clientes Acme v2',
        valorEstimado: 5200,
        documentoId: 'doc-approved-1',
      });
    });

    expect(mockDocsUpdateEq).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'aprobado' }),
      'id',
      'doc-approved-1'
    );
    expect(mockConvertirNegocioAProyectoStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        customPayload: { nombre: 'Portal Clientes Acme v2' },
        montoTotal: 5200,
        progresoInicial: 5,
      })
    );
    expect(mockSaveTareaStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        proyecto_id: 'proj-new-1',
        negocio_id: 'neg-1',
        titulo: 'Kickoff Portal Clientes Acme',
      })
    );
    expect(mockHandleStageEmailAutomation).toHaveBeenCalledWith(
      expect.objectContaining({
        etapa: 'inicio_proyecto',
        pipeline: 'desarrollo',
        proyectoId: 'proj-new-1',
        skipAutoTask: true,
      })
    );
  });

  it('completes Supabase mutation without writing PII mirrors to localStorage (D-05.1)', async () => {
    mockNegociosInsertSingle.mockResolvedValueOnce({
      data: {
        id: 'neg-new',
        nombre_proyecto: 'CRM Resiliente',
        contacto_id: 'c-1',
        etapa: 'consulta',
        valor: 3200,
        moneda: 'USD',
        archivado: false,
      },
      error: null,
    });

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    const { result } = renderHook(() => useNegocios(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let createdId: string | undefined;
    await act(async () => {
      const created = await result.current.createNegocio({
        nombre_proyecto: 'CRM Resiliente',
        valor: 3200,
      });
      createdId = created?.id;
    });

    expect(createdId).toBe('neg-new');
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });
});
