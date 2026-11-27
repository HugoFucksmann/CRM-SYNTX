import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Negocio, Proyecto, Contacto, PlantillaAutomaticaEtapa } from '../../types/crm';

const {
  mockNegocioUpdateEq,
  mockDocumentoUpdateEq,
  mockRpc,
  mockTryIniciarDesarrolloRpc,
  mockConvertirNegocioAProyectoStorage,
  mockSaveTareaStorage,
  mockHandleStageEmailAutomation,
  mockEnsurePlantillasAutomaticasLoaded,
  mockGetPlantillasAutomaticasStorage,
} = vi.hoisted(() => ({
  mockNegocioUpdateEq: vi.fn(),
  mockDocumentoUpdateEq: vi.fn(),
  mockRpc: vi.fn(),
  mockTryIniciarDesarrolloRpc: vi.fn(),
  mockConvertirNegocioAProyectoStorage: vi.fn(),
  mockSaveTareaStorage: vi.fn(),
  mockHandleStageEmailAutomation: vi.fn(),
  mockEnsurePlantillasAutomaticasLoaded: vi.fn(),
  mockGetPlantillasAutomaticasStorage: vi.fn(),
}));

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => ({
      update: () => ({
        eq: table === 'negocios' ? mockNegocioUpdateEq : mockDocumentoUpdateEq,
      }),
    }),
  },
}));

vi.mock('../../services/proyectosService', () => ({
  tryIniciarDesarrolloRpc: (...args: unknown[]) => mockTryIniciarDesarrolloRpc(...args),
  convertirNegocioAProyectoStorage: (...args: unknown[]) =>
    mockConvertirNegocioAProyectoStorage(...args),
}));

vi.mock('../../services/tareasService', () => ({
  saveTareaStorage: (...args: unknown[]) => mockSaveTareaStorage(...args),
}));

vi.mock('../automations', () => ({
  handleStageEmailAutomation: (...args: unknown[]) =>
    mockHandleStageEmailAutomation(...args),
}));

vi.mock('../../hooks/usePlantillasAutomaticas', () => ({
  DEFAULT_INICIO_PROYECTO_KICKOFF_TAREAS: [
    { titulo: 'Default task {{proyecto}}', prioridad: 'alta', dias_vencimiento: 1 },
  ],
  ensurePlantillasAutomaticasLoaded: () => mockEnsurePlantillasAutomaticasLoaded(),
  getPlantillasAutomaticasStorage: () => mockGetPlantillasAutomaticasStorage(),
}));

import { convertDealToProjectWorkflow } from '../projectConversion';

const sampleContact: Contacto = {
  id: 'contact-1',
  nombre: 'Laura Gómez',
  email: 'laura@acme.io',
  empresa: 'Acme Corp',
  created_at: '2026-11-01T00:00:00Z',
};

const sampleDeal: Negocio = {
  id: 'deal-uuid-1',
  nombre_proyecto: 'Plataforma E-Commerce',
  etapa: 'negociacion',
  pipeline: 'ventas',
  valor: 4500,
  valor_estimado: 4500,
  moneda: 'USD',
  contacto_id: 'contact-1',
  contacto: sampleContact,
  created_at: '2026-11-01T00:00:00Z',
};

const sampleProyecto: Proyecto = {
  id: 'proj-uuid-99',
  negocio_id: 'deal-uuid-1',
  nombre: 'Plataforma E-Commerce',
  nombre_proyecto: 'Plataforma E-Commerce',
  etapa: 'inicio_proyecto',
  pipeline: 'desarrollo',
  progreso: 5,
  presupuesto_total: 4500,
  valor_estimado: 4500,
  moneda: 'USD',
  contacto_id: 'contact-1',
  created_at: '2026-11-20T00:00:00Z',
};

const customInicioTemplate: PlantillaAutomaticaEtapa = {
  id: 'tpl-inicio',
  pipeline: 'desarrollo',
  etapa: 'inicio_proyecto',
  nombreEtapa: 'Inicio Proyecto',
  canal: 'email',
  descripcion: 'Kickoff',
  disparador: 'stage_change:inicio_proyecto',
  activa: true,
  asunto: 'Inicio {{proyecto}}',
  contenido: 'Hola {{nombre}}',
  tarea_activa: true,
  tareas_kickoff: [
    { titulo: 'Configurar repo para {{proyecto}}', prioridad: 'alta', dias_vencimiento: 1 },
    { titulo: 'Kickoff con {{nombre}}', prioridad: 'media', dias_vencimiento: 2 },
  ],
  updated_at: '2026-11-01T00:00:00Z',
};

describe('projectConversion workflow (D-03.1..D-03.4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNegocioUpdateEq.mockResolvedValue({ error: null });
    mockDocumentoUpdateEq.mockResolvedValue({ error: null });
    mockEnsurePlantillasAutomaticasLoaded.mockResolvedValue(undefined);
    mockGetPlantillasAutomaticasStorage.mockReturnValue([customInicioTemplate]);
    mockSaveTareaStorage.mockResolvedValue({ id: 'task-new' });
    mockHandleStageEmailAutomation.mockResolvedValue({ emailSent: true });
    mockTryIniciarDesarrolloRpc.mockResolvedValue(null);
    mockConvertirNegocioAProyectoStorage.mockResolvedValue({
      proyecto: sampleProyecto,
      alreadyExisted: false,
    });
  });

  it('creates linked project with progresoInicial=5, custom kickoff tasks, approved doc, and separate negocio_id', async () => {
    const res = await convertDealToProjectWorkflow({
      deal: sampleDeal,
      documentoId: 'doc-123',
      montoTotal: 4500,
      moneda: 'USD',
      markDealGanado: true,
    });

    expect(mockNegocioUpdateEq).toHaveBeenCalledWith('id', 'deal-uuid-1');
    expect(mockDocumentoUpdateEq).toHaveBeenCalledWith('id', 'doc-123');
    expect(mockConvertirNegocioAProyectoStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        deal: sampleDeal,
        progresoInicial: 5,
      })
    );

    expect(mockEnsurePlantillasAutomaticasLoaded).toHaveBeenCalled();
    expect(mockSaveTareaStorage).toHaveBeenCalledTimes(2);
    expect(mockSaveTareaStorage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        proyecto_id: 'proj-uuid-99',
        negocio_id: 'deal-uuid-1',
        contacto_id: 'contact-1',
        titulo: 'Configurar repo para Plataforma E-Commerce',
        prioridad: 'alta',
        estado: 'pendiente',
      })
    );
    expect(mockSaveTareaStorage).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        proyecto_id: 'proj-uuid-99',
        negocio_id: 'deal-uuid-1',
        titulo: 'Kickoff con Laura Gómez',
        prioridad: 'media',
      })
    );

    expect(mockHandleStageEmailAutomation).toHaveBeenCalledWith(
      expect.objectContaining({
        etapa: 'inicio_proyecto',
        pipeline: 'desarrollo',
        proyectoId: 'proj-uuid-99',
        skipAutoTask: true,
        negocio: expect.objectContaining({
          negocio_id: 'deal-uuid-1',
        }),
      })
    );

    expect(res).toEqual({
      proyecto: sampleProyecto,
      alreadyExisted: false,
      tasksCreated: 2,
      emailWarning: undefined,
    });
  });

  it('skips kickoff tasks and emails when project already existed (idempotent)', async () => {
    mockConvertirNegocioAProyectoStorage.mockResolvedValueOnce({
      proyecto: sampleProyecto,
      alreadyExisted: true,
    });

    const res = await convertDealToProjectWorkflow({
      deal: sampleDeal,
    });

    expect(res.alreadyExisted).toBe(true);
    expect(res.tasksCreated).toBe(0);
    expect(mockSaveTareaStorage).not.toHaveBeenCalled();
    expect(mockHandleStageEmailAutomation).not.toHaveBeenCalled();
  });

  it('uses transactional tryIniciarDesarrolloRpc result when RPC succeeds without client inserts (ARQ-01)', async () => {
    mockTryIniciarDesarrolloRpc.mockResolvedValueOnce({
      proyecto: sampleProyecto,
      alreadyExisted: false,
      tasksCreated: 2,
      usedRpc: true,
    });

    const res = await convertDealToProjectWorkflow({
      deal: sampleDeal,
      documentoId: 'doc-123',
      montoTotal: 4500,
      moneda: 'USD',
      markDealGanado: true,
    });

    expect(mockTryIniciarDesarrolloRpc).toHaveBeenCalledWith(
      expect.objectContaining({
        kickoffTasks: expect.arrayContaining([
          expect.objectContaining({
            titulo: 'Configurar repo para Plataforma E-Commerce',
            dias_vencimiento: 1,
          }),
          expect.objectContaining({
            titulo: 'Kickoff con Laura Gómez',
            dias_vencimiento: 2,
          }),
        ]),
      })
    );
    expect(mockNegocioUpdateEq).not.toHaveBeenCalled();
    expect(mockDocumentoUpdateEq).not.toHaveBeenCalled();
    expect(mockConvertirNegocioAProyectoStorage).not.toHaveBeenCalled();
    expect(mockSaveTareaStorage).not.toHaveBeenCalled();
    expect(mockHandleStageEmailAutomation).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      proyecto: sampleProyecto,
      alreadyExisted: false,
      tasksCreated: 2,
      emailWarning: undefined,
    });
  });

  it('skips email automation when transactional RPC reports alreadyExisted=true and propagates 42501 error', async () => {
    mockTryIniciarDesarrolloRpc.mockResolvedValueOnce({
      proyecto: sampleProyecto,
      alreadyExisted: true,
      tasksCreated: 0,
      usedRpc: true,
    });

    const idempotentRes = await convertDealToProjectWorkflow({ deal: sampleDeal });
    expect(idempotentRes.alreadyExisted).toBe(true);
    expect(mockHandleStageEmailAutomation).not.toHaveBeenCalled();

    mockTryIniciarDesarrolloRpc.mockRejectedValueOnce(new Error('permission denied for iniciar_desarrollo_desde_negocio'));
    await expect(convertDealToProjectWorkflow({ deal: sampleDeal })).rejects.toThrow(/permission denied/i);
  });
});
