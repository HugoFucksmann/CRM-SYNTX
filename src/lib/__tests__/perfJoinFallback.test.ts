import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFrom = vi.fn();

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    from: (...args: unknown[]) => mockFrom(...(args as [string])),
  },
}));

import {
  getTareasStorage,
  getActividadesStorage,
  getHistorialStorage,
  getDocumentosStorage,
} from '../storeFallback';
import { fetchContactos } from '../../hooks/useContactos';

function makeSelectSequence(responses: Array<{ data: unknown; error: unknown }>) {
  let idx = 0;
  const selects: string[] = [];
  const makeChain = () => {
    const chain: Record<string, unknown> = {
      order: () => chain,
      eq: () => chain,
      or: () => chain,
      limit: () => chain,
      range: () => chain,
      maybeSingle: async () => responses[idx++] ?? { data: null, error: null },
      then: (resolve: (val: { data: unknown; error: unknown }) => void) =>
        resolve(responses[idx++] ?? { data: [], error: null }),
    };
    return chain;
  };
  return {
    selects,
    fromMock: () => ({
      select: (cols: string) => {
        selects.push(cols);
        return makeChain();
      },
    }),
  };
}

describe('PERF-03 — Join fallbacks only retry on PGRST200 / 42703', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('propagates 401 and 42501 errors immediately without issuing a second select(*) query', async () => {
    for (const authError of [
      { code: '401', message: 'JWT expired' },
      { code: '42501', message: 'permission denied' },
    ]) {
      const seq1 = makeSelectSequence([{ data: null, error: authError }]);
      mockFrom.mockImplementation(seq1.fromMock);
      await expect(getTareasStorage()).rejects.toThrow(authError.message);
      expect(seq1.selects).toHaveLength(1);

      const seq2 = makeSelectSequence([{ data: null, error: authError }]);
      mockFrom.mockImplementation(seq2.fromMock);
      await expect(getActividadesStorage()).rejects.toThrow(authError.message);
      expect(seq2.selects).toHaveLength(1);

      const seq3 = makeSelectSequence([{ data: null, error: authError }]);
      mockFrom.mockImplementation(seq3.fromMock);
      await expect(getHistorialStorage()).rejects.toThrow(authError.message);
      expect(seq3.selects).toHaveLength(1);

      const seq4 = makeSelectSequence([{ data: null, error: authError }]);
      mockFrom.mockImplementation(seq4.fromMock);
      await expect(getDocumentosStorage()).rejects.toThrow(authError.message);
      expect(seq4.selects).toHaveLength(1);

      const seq5 = makeSelectSequence([{ data: null, error: authError }]);
      mockFrom.mockImplementation(seq5.fromMock);
      await expect(fetchContactos()).rejects.toThrow(authError.message);
      expect(seq5.selects).toHaveLength(1);
    }
  });

  it('falls back to select(*) when PostgREST/Postgres returns PGRST200 or 42703', async () => {
    const seq1 = makeSelectSequence([
      { data: null, error: { code: 'PGRST200', message: 'relation missing' } },
      { data: [{ id: 't-1', titulo: 'Sin join', estado: 'pendiente', prioridad: 'media' }], error: null },
    ]);
    mockFrom.mockImplementation(seq1.fromMock);
    const tareas = await getTareasStorage();
    expect(seq1.selects).toEqual([
      '*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)',
      '*',
    ]);
    expect(tareas).toHaveLength(1);

    const seq2 = makeSelectSequence([
      { data: null, error: { code: '42703', message: 'column does not exist' } },
      { data: [{ id: 'c-1', nombre: 'Ana', email: 'ana@x.com' }], error: null },
    ]);
    mockFrom.mockImplementation(seq2.fromMock);
    const contactos = await fetchContactos();
    expect(seq2.selects).toEqual(['*, empresa_rel:empresas(*)', '*']);
    expect(contactos).toHaveLength(1);
  });
});
