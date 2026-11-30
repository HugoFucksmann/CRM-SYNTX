import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockFrom, mockOr } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockOr: vi.fn(),
}));

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import {
  getHistorialStorage,
  getDocumentosStorage,
  archivarProyectoEnCascadaStorage,
  deleteMultiplesProyectosStorage,
  convertirNegocioAProyectoStorage,
} from '../storeFallback';

interface ChainResult {
  data: unknown;
  error: unknown;
}

interface ChainStub {
  select: () => ChainStub;
  order: () => ChainStub;
  eq: () => ChainStub;
  in: () => ChainStub;
  limit: () => ChainStub;
  range: () => ChainStub;
  or: (clause: string) => ChainStub;
  update: () => ChainStub;
  delete: () => ChainStub;
  insert: () => ChainStub;
  single: () => Promise<ChainResult>;
  maybeSingle: () => Promise<ChainResult>;
  then: (
    resolve: (v: ChainResult) => void,
    reject?: (e: unknown) => void
  ) => Promise<void>;
}

function makeChain(result: ChainResult = { data: [], error: null }): ChainStub {
  const chain: ChainStub = {
    select: () => chain,
    order: () => chain,
    eq: () => chain,
    in: () => chain,
    limit: () => chain,
    range: () => chain,
    or: (clause: string) => {
      mockOr(clause);
      return chain;
    },
    update: () => chain,
    delete: () => chain,
    insert: () => chain,
    single: async () => result,
    maybeSingle: async () => result,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

describe('storeFallback — UUID sanitization before .or() filters (SEC-07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockImplementation(() => makeChain({ data: [], error: null }));
  });

  it('blocks malicious IDs containing commas or PostgREST operators from reaching .or()', async () => {
    const injectedId = '550e8400-e29b-41d4-a716-446655440000,id.neq.00000000-0000-0000-0000-000000000000';

    const hist = await getHistorialStorage(injectedId);
    expect(hist).toEqual([]);

    const docs = await getDocumentosStorage({ entityId: injectedId });
    expect(docs).toEqual([]);

    await expect(archivarProyectoEnCascadaStorage(injectedId, true)).rejects.toThrow(/inválido/i);
    await expect(deleteMultiplesProyectosStorage(['bad.id,other'])).rejects.toThrow(/inválidos/i);
    await expect(
      convertirNegocioAProyectoStorage({ deal: { id: injectedId } })
    ).rejects.toThrow(/inválido/i);

    expect(mockOr).not.toHaveBeenCalled();
  });

  it('passes valid canonical UUIDs cleanly to .or() filters', async () => {
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';

    await getHistorialStorage(` ${validUuid} `);
    expect(mockOr).toHaveBeenCalledWith(
      `negocio_id.eq.${validUuid},proyecto_id.eq.${validUuid}`
    );

    vi.clearAllMocks();
    await getDocumentosStorage({ entityId: validUuid });
    expect(mockOr).toHaveBeenCalledWith(
      `negocio_id.eq.${validUuid},proyecto_id.eq.${validUuid}`
    );
  });
});
