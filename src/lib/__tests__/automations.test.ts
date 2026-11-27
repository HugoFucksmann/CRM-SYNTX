import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Contacto, PlantillaAutomaticaEtapa } from '../../types/crm';

const {
  mockSaveTareaStorage,
  mockSaveActividadStorage,
  mockSaveMensajeStorage,
  mockFunctionsInvoke,
  mockGetPlantillasAutomaticasStorage,
  mockEnsurePlantillasAutomaticasLoaded,
} = vi.hoisted(() => ({
  mockSaveTareaStorage: vi.fn(),
  mockSaveActividadStorage: vi.fn(),
  mockSaveMensajeStorage: vi.fn(),
  mockFunctionsInvoke: vi.fn(),
  mockGetPlantillasAutomaticasStorage: vi.fn(),
  mockEnsurePlantillasAutomaticasLoaded: vi.fn(),
}));

vi.mock('../../services/tareasService', () => ({
  saveTareaStorage: (...args: unknown[]) => mockSaveTareaStorage(...args),
}));

vi.mock('../../services/actividadesService', () => ({
  saveActividadStorage: (...args: unknown[]) => mockSaveActividadStorage(...args),
}));

vi.mock('../../services/mensajesService', () => ({
  saveMensajeStorage: (...args: unknown[]) => mockSaveMensajeStorage(...args),
}));

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => mockFunctionsInvoke(...args),
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }),
    }),
  },
}));

vi.mock('../../hooks/usePlantillasAutomaticas', () => ({
  getPlantillasAutomaticasStorage: () => mockGetPlantillasAutomaticasStorage(),
  ensurePlantillasAutomaticasLoaded: () => mockEnsurePlantillasAutomaticasLoaded(),
}));

import { getStageEmailDetails, runStageAutomations } from '../automations';

const baseContact: Contacto = {
  id: 'c-1',
  nombre: 'Sofía Martínez',
  email: 'sofia@client.com',
  empresa: 'ClientCo',
  recibir_emails_etapas: true,
  created_at: '2026-11-01T00:00:00Z',
};

const sampleTemplates: PlantillaAutomaticaEtapa[] = [
  {
    id: 'tpl-1',
    pipeline: 'ventas',
    etapa: 'propuesta_presupuesto',
    nombreEtapa: 'Propuesta / Presupuesto',
    canal: 'email',
    descripcion: 'Plantilla automática de propuesta',
    disparador: 'stage_change:propuesta_presupuesto',
    activa: true,
    asunto: 'Propuesta para {{proyecto}}',
    contenido: 'Hola {{nombre}} de {{empresa}}, adjuntamos la propuesta.',
    tarea_activa: true,
    tarea_titulo: 'Seguimiento propuesta {{proyecto}}',
    tarea_descripcion: 'Contactar a {{nombre}}',
    tarea_dias_vencimiento: 4,
    tarea_prioridad: 'alta',
    updated_at: '2026-11-01T00:00:00Z',
  },
  {
    id: 'tpl-disabled',
    pipeline: 'ventas',
    etapa: 'consulta',
    nombreEtapa: 'Consulta',
    canal: 'email',
    descripcion: 'Plantilla inactiva',
    disparador: 'stage_change:consulta',
    activa: false,
    asunto: 'Inactiva',
    contenido: 'No enviar',
    tarea_activa: false,
    updated_at: '2026-11-01T00:00:00Z',
  },
];

describe('automations module (V2-M9)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockEnsurePlantillasAutomaticasLoaded.mockResolvedValue(sampleTemplates);
    mockGetPlantillasAutomaticasStorage.mockReturnValue(sampleTemplates);
    mockSaveTareaStorage.mockResolvedValue({ id: 'task-1' });
    mockSaveActividadStorage.mockResolvedValue({ id: 'act-1' });
    mockSaveMensajeStorage.mockResolvedValue({ id: 'msg-1' });
  });

  it('getStageEmailDetails interpolates active template, honors inactive flag, and falls back to dev milestones', () => {
    const active = getStageEmailDetails(baseContact, 'CRM Custom', 'propuesta_presupuesto', 'ventas');
    expect(active).toEqual({
      enabled: true,
      subject: 'Propuesta para CRM Custom',
      body: 'Hola Sofía Martínez de ClientCo, adjuntamos la propuesta.',
    });

    const inactive = getStageEmailDetails(baseContact, 'CRM Custom', 'consulta', 'ventas');
    expect(inactive.enabled).toBe(false);

    const devMilestone = getStageEmailDetails(baseContact, 'App Móvil', 'revision_cliente', 'desarrollo');
    expect(devMilestone.enabled).toBe(true);
    expect(devMilestone.subject).toContain('App Móvil');

    const nonMilestone = getStageEmailDetails(baseContact, 'App Móvil', 'desarrollo', 'desarrollo');
    expect(nonMilestone.enabled).toBe(false);
  });

  it('runStageAutomations creates stage task and logs envio_real=true on Edge success', async () => {
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { metadata: { resend_id: 're_999' } },
      error: null,
    });

    const res = await runStageAutomations({
      etapa: 'propuesta_presupuesto',
      pipeline: 'ventas',
      contacto: baseContact,
      proyectoNombre: 'CRM Custom',
      proyectoId: 'deal-55',
    });

    expect(mockSaveTareaStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        negocio_id: 'deal-55',
        proyecto_id: null,
        contacto_id: 'c-1',
        titulo: 'Seguimiento propuesta CRM Custom',
        prioridad: 'alta',
      })
    );
    expect(mockFunctionsInvoke).toHaveBeenCalledWith(
      'send-email',
      expect.objectContaining({
        body: expect.objectContaining({
          to: 'sofia@client.com',
          asunto: 'Propuesta para CRM Custom',
        }),
      })
    );
    expect(mockSaveMensajeStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        canal: 'email',
        direccion: 'outbound',
        metadata: expect.objectContaining({
          envio_real: true,
          resend_id: 're_999',
        }),
      })
    );
    expect(res.emailSent).toBe(true);
    expect(res.tasksCreated).toEqual(['Seguimiento propuesta CRM Custom']);
  });

  it('records envio_real=false with emailWarning on Edge error and respects skipEmail / opt-out', async () => {
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'Resend 502 Bad Gateway' },
    });

    const failedRes = await runStageAutomations({
      etapa: 'propuesta_presupuesto',
      pipeline: 'ventas',
      contacto: baseContact,
      proyectoNombre: 'CRM Custom',
      proyectoId: 'deal-55',
    });

    expect(failedRes.emailSent).toBe(false);
    expect(failedRes.emailWarning).toContain('Resend 502 Bad Gateway');
    expect(mockSaveMensajeStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          envio_real: false,
          error_entrega: 'Resend 502 Bad Gateway',
        }),
      })
    );

    vi.clearAllMocks();
    await runStageAutomations({
      etapa: 'propuesta_presupuesto',
      pipeline: 'ventas',
      contacto: baseContact,
      proyectoNombre: 'CRM Custom',
      proyectoId: 'deal-55',
      customOptions: { skipEmail: true },
    });
    expect(mockFunctionsInvoke).not.toHaveBeenCalled();
    expect(mockSaveActividadStorage).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'nota' })
    );

    vi.clearAllMocks();
    await runStageAutomations({
      etapa: 'propuesta_presupuesto',
      pipeline: 'ventas',
      contacto: { ...baseContact, recibir_emails_etapas: false },
      proyectoNombre: 'CRM Custom',
      proyectoId: 'deal-55',
    });
    expect(mockFunctionsInvoke).not.toHaveBeenCalled();
    expect(mockSaveMensajeStorage).not.toHaveBeenCalled();
  });

  it('omits client-side html and forwards plain text fields for server-side HTML rendering (D-01.5)', async () => {
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { metadata: { resend_id: 're_xss' } },
      error: null,
    });

    const xssContact: Contacto = {
      ...baseContact,
      nombre: '<img src=x onerror=alert(1)>',
      empresa: '<b>Evil & Co</b>',
    };

    await runStageAutomations({
      etapa: 'propuesta_presupuesto',
      pipeline: 'ventas',
      contacto: xssContact,
      proyectoNombre: '<script>alert("p")</script>',
      proyectoId: 'deal-xss',
      customOptions: {
        subject: 'Asunto <svg onload=alert(1)>',
        body: 'Línea 1 <img src=x onerror=alert(1)>\nLínea 2',
      },
    });

    expect(mockFunctionsInvoke).toHaveBeenCalledTimes(1);
    const invokedBody = mockFunctionsInvoke.mock.calls[0][1].body;
    expect(invokedBody.html).toBeUndefined();
    expect(invokedBody.asunto).toBe('Asunto <svg onload=alert(1)>');
    expect(invokedBody.contenido).toBe('Línea 1 <img src=x onerror=alert(1)>\nLínea 2');
  });

  it('defaults missing tarea_activa to false and does not create automatic tasks (INC-03.a)', async () => {
    const customStage = 'etapa_custom' as PlantillaAutomaticaEtapa['etapa'];
    const templateWithoutFlag: PlantillaAutomaticaEtapa = {
      id: 'tpl-custom-stage',
      pipeline: 'ventas',
      etapa: customStage,
      nombreEtapa: 'Etapa Custom',
      canal: 'email',
      descripcion: 'Sin tarea_activa explícita',
      disparador: 'stage_change:etapa_custom',
      activa: false,
      asunto: 'Asunto',
      contenido: 'Contenido',
      tarea_titulo: 'No debe crearse por defecto',
      updated_at: '2026-11-01T00:00:00Z',
    };
    mockGetPlantillasAutomaticasStorage.mockReturnValue([templateWithoutFlag]);

    const res = await runStageAutomations({
      etapa: customStage,
      pipeline: 'ventas',
      contacto: baseContact,
      proyectoNombre: 'CRM Custom',
      proyectoId: 'deal-custom',
    });

    expect(mockSaveTareaStorage).not.toHaveBeenCalled();
    expect(res.tasksCreated).toEqual([]);
  });
});
