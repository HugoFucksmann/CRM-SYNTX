import { describe, it, expect, vi, beforeEach } from 'vitest';

interface ServiceQueryLog {
  table: string;
  orArgs: string[];
  updatePayload?: Record<string, unknown>;
}

const { mockFrom, mockRpc, logs } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  logs: [] as ServiceQueryLog[],
}));

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

import {
  detectCloudServiceFromUrl,
  getDocumentosPaginated,
  updateDocumentoEstadoStorage,
} from '../../services/documentosService';
import { getActividadesPaginated } from '../../services/actividadesService';
import { registrarLlamadaYActividad } from '../../services/mensajesService';
import { getTareasPaginated } from '../../services/tareasService';
import { calculateDocumentMetrics } from '../documentMetrics';
import { buildNegocioUpdatePayload } from '../../components/negocios/negocioEditHelpers';
import type { Proyecto } from '../../types/crm';

function makeServiceQueryMock(table: string) {
  const entry: ServiceQueryLog = { table, orArgs: [] };
  logs.push(entry);

  const builder = {
    select: () => builder,
    order: () => builder,
    eq: () => builder,
    in: () => builder,
    or: (clause: string) => {
      entry.orArgs.push(clause);
      return builder;
    },
    insert: (payload: Record<string, unknown>) => {
      entry.updatePayload = payload;
      return builder;
    },
    upsert: (payload: Record<string, unknown>) => {
      entry.updatePayload = payload;
      return builder;
    },
    update: (payload: Record<string, unknown>) => {
      entry.updatePayload = payload;
      return builder;
    },
    single: async () => ({
      data: {
        id: '11111111-1111-4111-8111-111111111111',
        titulo: 'Propuesta',
        numero_documento: 'PROP-1',
        tipo: 'propuesta',
        moneda: 'USD',
        items: [],
        estado: entry.updatePayload?.estado || 'aprobado',
        created_at: '2026-11-20T00:00:00Z',
      },
      error: null,
    }),
    range: async () => ({ data: [], count: 0, error: null }),
  };

  return builder;
}

describe('Technical Audit Remediation (Services, Security URL Parsing, Metrics & Payloads)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    logs.length = 0;
    mockFrom.mockImplementation((table: string) => makeServiceQueryMock(table));
  });

  it('detectCloudServiceFromUrl rejects spoofed hostnames, query strings, and non-HTTP schemes', () => {
    expect(detectCloudServiceFromUrl('https://www.figma.com/file/abc123/Design')).toBe('figma');
    expect(detectCloudServiceFromUrl('https://figma.com/design/xyz')).toBe('figma');
    expect(detectCloudServiceFromUrl('https://drive.google.com/file/d/123')).toBe('google_drive');
    expect(detectCloudServiceFromUrl('https://app.notion.so/Workspace-123')).toBe('notion');

    // Security PoC: substring spoofing attempts MUST NOT classify as figma/notion/drive
    expect(detectCloudServiceFromUrl('https://evil.example/?ref=figma.com')).toBe('otro');
    expect(detectCloudServiceFromUrl('https://figma.com.evil.example/file/abc')).toBe('otro');
    expect(detectCloudServiceFromUrl('https://evil.example/figma.com/login')).toBe('otro');
    expect(detectCloudServiceFromUrl('javascript:alert(1)//figma.com')).toBe('otro');
  });

  it('keeps searchTerm filters active even when entityIds are present across documentos, actividades, and tareas', async () => {
    const entityIds = ['11111111-1111-4111-8111-111111111111'];

    await getDocumentosPaginated(
      { entityIds, searchTerm: 'Propuesta', tipo: 'supabase_storage' },
      { page: 1, pageSize: 20 }
    );
    await getActividadesPaginated({ entityIds, searchTerm: 'Reunion' }, { page: 1, pageSize: 20 });
    await getTareasPaginated({ entityIds, searchTerm: 'Deploy' }, { page: 1, pageSize: 20 });

    expect(logs[0].orArgs.some(c => c.includes('negocio_id.eq.'))).toBe(true);
    expect(logs[0].orArgs.some(c => c.includes('storage_path.not.is.null'))).toBe(true);
    expect(logs[0].orArgs.some(c => c.includes('titulo.ilike.%Propuesta%'))).toBe(true);

    expect(logs[1].orArgs.some(c => c.includes('negocio_id.eq.'))).toBe(true);
    expect(logs[1].orArgs.some(c => c.includes('titulo.ilike.%Reunion%'))).toBe(true);

    expect(logs[2].orArgs.some(c => c.includes('negocio_id.eq.'))).toBe(true);
    expect(logs[2].orArgs.some(c => c.includes('titulo.ilike.%Deploy%'))).toBe(true);
  });

  it('updateDocumentoEstadoStorage performs targeted update without requiring full record lookup', async () => {
    const doc = await updateDocumentoEstadoStorage('11111111-1111-4111-8111-111111111111', 'aceptado');

    expect(logs[0].table).toBe('crm_documentos');
    expect(logs[0].updatePayload).toEqual(expect.objectContaining({ estado: 'aprobado' }));
    expect(doc.estado).toBe('aprobado');
  });

  it('calculateDocumentMetrics counts adjunto_supabase under cloudLinksCount', () => {
    const summary = calculateDocumentMetrics([
      { tipo: 'adjunto_supabase', total: 0, moneda: 'USD', estado: 'borrador' },
      { tipo: 'adjunto_drive', total: 0, moneda: 'USD', estado: 'borrador' },
      { tipo: 'enlace', total: 0, moneda: 'USD', estado: 'borrador' },
      { tipo: 'presupuesto', total: 1000, moneda: 'USD', estado: 'aprobado' },
    ]);

    expect(summary.cloudLinksCount).toBe(3);
  });

  it('buildNegocioUpdatePayload converts cleared valorEstimado to null instead of undefined', () => {
    const baseNegocio = {
      id: 'neg-1',
      nombre: 'Portal Web',
      nombre_proyecto: 'Portal Web',
      etapa: 'consulta',
      created_at: '2026-11-01T00:00:00Z',
    } as Proyecto;

    const ventasPayload = buildNegocioUpdatePayload(
      baseNegocio,
      {
        nombre: 'Portal Web',
        contactoId: '',
        responsableId: '',
        valorEstimado: '',
        moneda: 'USD',
        etapa: 'consulta',
        fechaInicio: '',
        fechaFin: '',
        linkReunion: '',
        repositorioUrl: '',
        stagingUrl: '',
        produccionUrl: '',
        figmaUrl: '',
        anticipoPorcentaje: '50',
        notas: '',
      },
      [],
      true
    );

    expect(ventasPayload.valor).toBeNull();

    const devPayload = buildNegocioUpdatePayload(
      baseNegocio,
      {
        nombre: 'Portal Web',
        contactoId: '',
        responsableId: '',
        valorEstimado: '   ',
        moneda: 'USD',
        etapa: 'inicio_proyecto',
        fechaInicio: '',
        fechaFin: '',
        linkReunion: '',
        repositorioUrl: '',
        stagingUrl: '',
        produccionUrl: '',
        figmaUrl: '',
        anticipoPorcentaje: '50',
        notas: '',
      },
      [],
      false
    );

    expect(devPayload.presupuesto_total).toBeNull();
    expect(devPayload.anticipo_monto).toBeNull();
    expect(devPayload.saldo_pendiente).toBeNull();
  });

  it('registrarLlamadaYActividad fallback dispatches local change events for mensajes and actividades', async () => {
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'PGRST202', message: 'function registrar_llamada_y_actividad not found' },
    });

    const events: string[] = [];
    const listener = (ev: Event) => {
      const detail = (ev as CustomEvent<{ table?: string }>).detail;
      if (detail?.table) events.push(detail.table);
    };
    window.addEventListener('crm_store_change', listener);

    try {
      await registrarLlamadaYActividad({
        contacto_id: '11111111-1111-4111-8111-111111111111',
        direccion: 'outbound',
        resumen: 'Llamada de seguimiento',
        duracion_minutos: 10,
      });
    } finally {
      window.removeEventListener('crm_store_change', listener);
    }

    expect(events).toContain('actividades');
    expect(events).toContain('mensajes');
  });
});
