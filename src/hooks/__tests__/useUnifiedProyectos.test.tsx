import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFetchProyectos, mockFetchNegocios } = vi.hoisted(() => ({
  mockFetchProyectos: vi.fn(),
  mockFetchNegocios: vi.fn(),
}));

vi.mock('../useProyectos', () => ({
  fetchProyectos: (...args: unknown[]) => mockFetchProyectos(...args),
}));

vi.mock('../useNegocios', () => ({
  fetchNegocios: (...args: unknown[]) => mockFetchNegocios(...args),
}));

import { resolveEntityLinkIds, useUnifiedProyectos } from '../useUnifiedProyectos';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useUnifiedProyectos & resolveEntityLinkIds (V2-M9)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves proyecto_id and negocio_id cleanly for development, sales, empty, and fallback links', () => {
    const entities = [
      { id: 'proj-1', pipeline: 'desarrollo' as const, negocio_id: 'deal-1' },
      { id: 'deal-2', pipeline: 'ventas' as const },
    ];

    expect(resolveEntityLinkIds('', entities)).toEqual({ negocio_id: null, proyecto_id: null });
    expect(resolveEntityLinkIds('proj-1', entities)).toEqual({
      proyecto_id: 'proj-1',
      negocio_id: 'deal-1',
    });
    expect(resolveEntityLinkIds('deal-2', entities)).toEqual({
      negocio_id: 'deal-2',
      proyecto_id: null,
    });
    expect(
      resolveEntityLinkIds('legacy-proj', entities, { proyecto_id: 'legacy-proj', negocio_id: 'legacy-deal' })
    ).toEqual({
      proyecto_id: 'legacy-proj',
      negocio_id: 'legacy-deal',
    });
  });

  it('deduplicates converted deals, excludes archived records, and sorts alphabetically', async () => {
    mockFetchProyectos.mockResolvedValue([
      {
        id: 'proj-1',
        nombre: 'Zeta Plataforma',
        negocio_id: 'deal-1',
        etapa: 'desarrollo',
        archivado: false,
      },
      {
        id: 'proj-archived',
        nombre: 'Archivado',
        etapa: 'entrega',
        archivado: true,
      },
    ]);
    mockFetchNegocios.mockResolvedValue([
      {
        id: 'deal-1',
        nombre_proyecto: 'Zeta Oportunidad',
        etapa: 'ganado',
        archivado: false,
      },
      {
        id: 'deal-2',
        nombre_proyecto: 'Alpha Discovery',
        etapa: 'consulta',
        archivado: false,
      },
      {
        id: 'deal-archived',
        nombre_proyecto: 'Deal Archivado',
        etapa: 'perdido',
        archivado: true,
      },
    ]);

    const { result } = renderHook(() => useUnifiedProyectos(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.allProyectosYNegocios.map(item => item.id)).toEqual(['deal-2', 'proj-1']);
    expect(result.current.allProyectosYNegocios[0].pipeline).toBe('ventas');
    expect(result.current.allProyectosYNegocios[1].pipeline).toBe('desarrollo');
  });
});
