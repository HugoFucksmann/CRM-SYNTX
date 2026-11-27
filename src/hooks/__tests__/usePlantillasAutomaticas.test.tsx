import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockSuccess = vi.fn();
const mockError = vi.fn();
const mockFrom = vi.fn();

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({
    success: mockSuccess,
    error: mockError,
    warning: vi.fn(),
    info: vi.fn(),
  }),
}));

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    from: (...args: unknown[]) => mockFrom(...(args as [string])),
  },
}));

import {
  usePlantillasAutomaticas,
  fetchPlantillasAutomaticasStorage,
  savePlantillaAutomaticaAsync,
  DEFAULT_PLANTILLAS_AUTOMATICAS,
  mapDbRowToPlantilla,
  buildDbPayloadFromPlantilla,
  setPlantillasAutomaticasMemory,
  clearPlantillasAutomaticasMemory,
} from '../usePlantillasAutomaticas';
import { getStageEmailDetails } from '../../lib/automations';

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
}

describe('usePlantillasAutomaticas & automations (V2-A4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    clearPlantillasAutomaticasMemory();
  });

  it('keeps dias_espera independent from tarea_dias_vencimiento in condiciones JSONB', async () => {
    const eqCalls: Array<[string, unknown]> = [];
    const captured: {
      payload: {
        dias_espera?: number;
        condiciones?: { tarea_dias_vencimiento?: number };
      } | null;
      options?: { onConflict?: string };
    } = { payload: null };

    mockFrom.mockImplementation((table: string) => {
      if (table !== 'crm_plantillas_automaticas') throw new Error(`Unexpected table ${table}`);
      return {
        select: () => ({
          eq: (col: string, val: unknown) => {
            eqCalls.push([col, val]);
            return {
              eq: (col2: string, val2: unknown) => {
                eqCalls.push([col2, val2]);
                return {
                  maybeSingle: async () => ({
                    data: { id: '11111111-1111-4111-8111-111111111111' },
                    error: null,
                  }),
                };
              },
            };
          },
        }),
        upsert: (
          payload: { dias_espera?: number; condiciones?: { tarea_dias_vencimiento?: number } },
          options?: { onConflict?: string }
        ) => {
          captured.payload = payload;
          captured.options = options;
          return {
            select: () => ({
              single: async () => ({
                data: { ...payload },
                error: null,
              }),
            }),
          };
        },
      };
    });

    const base = DEFAULT_PLANTILLAS_AUTOMATICAS[0];
    const saved = await savePlantillaAutomaticaAsync({
      ...base,
      dias_espera: 5,
      tarea_dias_vencimiento: 2,
    });

    expect(eqCalls).toEqual([
      ['pipeline', base.pipeline],
      ['trigger_etapa', base.etapa],
    ]);
    expect(captured.options).toEqual({ onConflict: 'pipeline,trigger_etapa' });
    expect(captured.payload?.dias_espera).toBe(5);
    expect(captured.payload?.condiciones?.tarea_dias_vencimiento).toBe(2);
    expect(saved.dias_espera).toBe(5);
    expect(saved.tarea_dias_vencimiento).toBe(2);
  });

  it('treats Supabase as authoritative and ignores stale localStorage overrides when DB returns 0 rows', async () => {
    localStorage.setItem(
      'crm_plantillas_automaticas_v2',
      JSON.stringify([
        {
          ...DEFAULT_PLANTILLAS_AUTOMATICAS[0],
          asunto: 'STALE LOCAL OVERRIDE',
          activa: true,
        },
      ])
    );

    mockFrom.mockImplementation(() => ({
      select: () => ({
        order: async () => ({ data: [], error: null }),
      }),
    }));

    const fetched = await fetchPlantillasAutomaticasStorage();
    const consulta = fetched.find(p => p.etapa === 'consulta' && p.pipeline === 'ventas')!;
    expect(consulta.asunto).toBe(DEFAULT_PLANTILLAS_AUTOMATICAS[0].asunto);
    expect(consulta.activa).toBe(DEFAULT_PLANTILLAS_AUTOMATICAS[0].activa);
  });

  it('emits only one success toast when toggling activa or tarea_activa', async () => {
    const dbRow = {
      id: '22222222-2222-4222-8222-222222222222',
      pipeline: 'ventas',
      trigger_etapa: 'consulta',
      activo: false,
      dias_espera: 0,
      condiciones: {
        nombreEtapa: 'Consulta Inicial / Lead',
        asunto: 'Asunto test',
        contenido: 'Cuerpo test',
        tarea_activa: false,
        tarea_titulo: 'Tarea test',
        tarea_dias_vencimiento: 3,
      },
    };

    mockFrom.mockImplementation(() => ({
      select: () => ({
        order: async () => ({ data: [dbRow], error: null }),
      }),
      upsert: (payload: Record<string, unknown>) => ({
        select: () => ({
          single: async () => ({ data: { ...payload }, error: null }),
        }),
      }),
    }));

    const { result } = renderHook(() => usePlantillasAutomaticas(), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.toggleActiva('consulta', 'ventas');
    });
    expect(mockSuccess).toHaveBeenCalledTimes(1);

    mockSuccess.mockClear();
    await act(async () => {
      await result.current.toggleTareaActiva('consulta', 'ventas');
    });
    expect(mockSuccess).toHaveBeenCalledTimes(1);
  });

  it('matches automatic templates by both etapa and pipeline in getStageEmailDetails', () => {
    setPlantillasAutomaticasMemory([
      {
        id: 't-ventas',
        etapa: 'revision_cliente',
        pipeline: 'ventas',
        nombreEtapa: 'Rev Ventas',
        canal: 'email',
        disparador: 'ventas',
        descripcion: '',
        activa: true,
        asunto: 'ASUNTO VENTAS',
        contenido: 'CUERPO VENTAS',
      },
      {
        id: 't-dev',
        etapa: 'revision_cliente',
        pipeline: 'desarrollo',
        nombreEtapa: 'Rev Dev',
        canal: 'email',
        disparador: 'dev',
        descripcion: '',
        activa: true,
        asunto: 'ASUNTO DESARROLLO',
        contenido: 'CUERPO DESARROLLO',
      },
    ]);

    const contact = { id: 'c1', nombre: 'Ana', email: 'ana@test.com', fuente: 'Web', created_at: '' };
    const resDev = getStageEmailDetails(contact, 'App', 'revision_cliente', 'desarrollo');
    const resVentas = getStageEmailDetails(contact, 'App', 'revision_cliente', 'ventas');

    expect(resDev.subject).toBe('ASUNTO DESARROLLO');
    expect(resVentas.subject).toBe('ASUNTO VENTAS');
  });

  it('keeps tarea_activa consistent across mapDbRowToPlantilla and buildDbPayloadFromPlantilla round-trips (INC-03)', () => {
    // 1. Unknown stage omitting tarea_activa defaults identically to false in both directions
    const minimalRow = {
      id: '33333333-3333-4333-8333-333333333333',
      pipeline: 'ventas',
      trigger_etapa: 'etapa_custom',
      activo: false,
      condiciones: {},
    };
    const mappedUnknown = mapDbRowToPlantilla(minimalRow);
    expect(mappedUnknown.tarea_activa).toBe(false);
    const serializedUnknown = buildDbPayloadFromPlantilla({ ...mappedUnknown, tarea_activa: undefined });
    expect(serializedUnknown.condiciones.tarea_activa).toBe(false);
    expect(mapDbRowToPlantilla(serializedUnknown).tarea_activa).toBe(false);

    // 2. Known stage omitting cond.tarea_activa resolves its DEFAULT_PLANTILLAS_AUTOMATICAS value symmetrically
    const consultaRow = {
      id: '44444444-4444-4444-8444-444444444444',
      pipeline: 'ventas',
      trigger_etapa: 'consulta',
      activo: false,
      condiciones: {},
    };
    const mappedConsulta = mapDbRowToPlantilla(consultaRow);
    expect(mappedConsulta.tarea_activa).toBe(false);
    expect(buildDbPayloadFromPlantilla(mappedConsulta).condiciones.tarea_activa).toBe(false);

    const ganadoRow = {
      id: '55555555-5555-4555-8555-555555555555',
      pipeline: 'ventas',
      trigger_etapa: 'ganado',
      activo: false,
      condiciones: {},
    };
    const mappedGanado = mapDbRowToPlantilla(ganadoRow);
    expect(mappedGanado.tarea_activa).toBe(true);
    expect(buildDbPayloadFromPlantilla({ ...mappedGanado, tarea_activa: undefined }).condiciones.tarea_activa).toBe(true);
  });
});
