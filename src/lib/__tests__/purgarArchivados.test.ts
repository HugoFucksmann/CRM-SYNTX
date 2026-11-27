import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...(args as [string, unknown])),
    from: (...args: unknown[]) => mockFrom(...(args as [string])),
  },
}));

import { purgarRegistrosArchivadosStorage } from '../../services/mantenimientoService';

describe('purgarRegistrosArchivadosStorage (V2-A6 + INC-03.b)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('propagates 42501 permission error instead of falling back to client-side deletes', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'Acceso denegado: solo los administradores pueden purgar registros archivados',
      },
    });

    await expect(purgarRegistrosArchivadosStorage(60)).rejects.toThrow(
      'Acceso denegado: solo los administradores pueden purgar registros archivados'
    );
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns RPC counts when purgar_registros_archivados succeeds', async () => {
    mockRpc.mockResolvedValue({
      data: {
        tareas_eliminadas: 3,
        actividades_eliminadas: 2,
        negocios_eliminados: 1,
        proyectos_eliminados: 1,
        total_eliminados: 7,
      },
      error: null,
    });

    const res = await purgarRegistrosArchivadosStorage(90);
    expect(res).toEqual({
      success: true,
      dias_antiguedad: 90,
      tareas_eliminadas: 3,
      actividades_eliminadas: 2,
      negocios_eliminados: 1,
      proyectos_eliminados: 1,
      total_eliminados: 7,
      method: 'rpc',
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('falls back to client deletes using archived_at .or() cutoff when RPC is missing (PGRST202)', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        code: 'PGRST202',
        message: 'Could not find the function public.purgar_registros_archivados in the schema cache',
      },
    });

    interface MockPurgeChain extends PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> {
      delete: () => MockPurgeChain;
      select: () => MockPurgeChain;
      eq: () => MockPurgeChain;
      lte: (col: string, val: string) => MockPurgeChain;
      in: () => MockPurgeChain;
      or: (clause: string) => MockPurgeChain;
    }

    const orClauses: string[] = [];
    const emptyChain: MockPurgeChain = {
      delete: () => emptyChain,
      select: () => emptyChain,
      eq: () => emptyChain,
      lte: () => emptyChain,
      in: () => emptyChain,
      or: (clause: string) => {
        orClauses.push(clause);
        return emptyChain;
      },
      then: (onFulfilled, onRejected) =>
        Promise.resolve({ data: [], error: null }).then(onFulfilled, onRejected),
    };
    mockFrom.mockReturnValue(emptyChain);

    const res = await purgarRegistrosArchivadosStorage(30);
    expect(res.method).toBe('fallback');
    expect(res.total_eliminados).toBe(0);
    expect(mockFrom).toHaveBeenCalledWith('tareas');
    expect(mockFrom).toHaveBeenCalledWith('negocios');
    expect(mockFrom).toHaveBeenCalledWith('proyectos');
    expect(orClauses.length).toBe(3);
    expect(orClauses[0]).toContain('archived_at.lte.');
    expect(orClauses[0]).toContain('and(archived_at.is.null,created_at.lte.');
  });

  it('retries with created_at cutoff when archived_at column is missing (42703)', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: 'PGRST202', message: 'not found' },
    });

    interface MockRetryChain extends PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> {
      delete: () => MockRetryChain;
      select: () => MockRetryChain;
      eq: () => MockRetryChain;
      or: () => MockRetryChain;
      in: () => MockRetryChain;
      lte: (col: string, val: string) => MockRetryChain;
    }

    const lteCalls: Array<[string, string]> = [];
    let callIdx = 0;
    const makeChain = (): MockRetryChain => ({
      delete: () => makeChain(),
      select: () => makeChain(),
      eq: () => makeChain(),
      or: () => makeChain(),
      in: () => makeChain(),
      lte: (col: string, val: string) => {
        lteCalls.push([col, val]);
        return makeChain();
      },
      then: (onFulfilled, onRejected) => {
        callIdx += 1;
        // First query on tareas returns 42703 for missing archived_at; subsequent queries succeed
        if (callIdx === 1) {
          return Promise.resolve({
            data: null,
            error: { code: '42703', message: 'column "archived_at" does not exist' },
          }).then(onFulfilled, onRejected);
        }
        return Promise.resolve({ data: [], error: null }).then(onFulfilled, onRejected);
      },
    });
    mockFrom.mockImplementation(() => makeChain());

    const res = await purgarRegistrosArchivadosStorage(45);
    expect(res.method).toBe('fallback');
    expect(lteCalls.some(([col]) => col === 'created_at')).toBe(true);
  });
});
