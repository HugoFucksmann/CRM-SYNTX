import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockFrom = vi.fn();
const mockGetDocumentosStorage = vi.fn().mockResolvedValue([]);
const mockGetTareasStorage = vi.fn().mockResolvedValue([]);
const mockGetNotasStorage = vi.fn().mockResolvedValue([]);
const mockGetReunionesStorage = vi.fn().mockResolvedValue([]);
const mockGetPlantillasStorage = vi.fn().mockResolvedValue([]);

vi.mock('../../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

vi.mock('../../../context/ToastContext', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  }),
}));

vi.mock('../../../services/documentosService', () => ({
  getDocumentosStorage: (...args: unknown[]) => mockGetDocumentosStorage(...args),
  saveDocumentoStorage: vi.fn(),
  deleteDocumentoStorage: vi.fn(),
}));

vi.mock('../../../services/tareasService', () => ({
  getTareasStorage: (...args: unknown[]) => mockGetTareasStorage(...args),
  saveTareaStorage: vi.fn(),
  deleteTareaStorage: vi.fn(),
  setTareaArchivadoStorage: vi.fn(),
  setMultiplesTareasArchivadoStorage: vi.fn(),
  updateMultiplesTareasStorage: vi.fn(),
  deleteMultiplesTareasStorage: vi.fn(),
}));

vi.mock('../../../services/actividadesService', () => ({
  getNotasStorage: (...args: unknown[]) => mockGetNotasStorage(...args),
  saveNotaStorage: vi.fn(),
  deleteNotaStorage: vi.fn(),
}));

vi.mock('../../../services/reunionesService', () => ({
  getReunionesStorage: (...args: unknown[]) => mockGetReunionesStorage(...args),
  saveReunionStorage: vi.fn(),
  deleteReunionStorage: vi.fn(),
}));

vi.mock('../../../services/plantillasService', () => ({
  getPlantillasStorage: (...args: unknown[]) => mockGetPlantillasStorage(...args),
  savePlantillaStorage: vi.fn(),
  deletePlantillaStorage: vi.fn(),
}));

vi.mock('../../../services/mantenimientoService', () => ({
  archivarProyectoEnCascadaStorage: vi.fn(),
  deleteMultiplesProyectosStorage: vi.fn(),
  setMultiplesProyectosArchivadoStorage: vi.fn(),
  purgarRegistrosArchivadosStorage: vi.fn(),
}));

vi.mock('../../../services/proyectosService', () => ({
  tryIniciarDesarrolloRpc: vi.fn().mockResolvedValue(null),
  convertirNegocioAProyectoStorage: vi.fn(),
}));

import { GlobalSearch } from '../GlobalSearch';

function makeEmptyChain() {
  const chain: Record<string, unknown> = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    eq: () => chain,
    then: (resolve: (val: { data: []; error: null }) => void) => resolve({ data: [], error: null }),
  };
  return chain;
}

describe('GlobalSearch — lazy queries until focused/opened (MEM-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockImplementation(() => makeEmptyChain());
  });

  it('does not fetch any CRM collections on initial mount and activates queries on focus', async () => {
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    const { getByPlaceholderText } = render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <GlobalSearch />
        </QueryClientProvider>
      </MemoryRouter>
    );

    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockGetDocumentosStorage).not.toHaveBeenCalled();
    expect(mockGetTareasStorage).not.toHaveBeenCalled();
    expect(mockGetNotasStorage).not.toHaveBeenCalled();
    expect(mockGetReunionesStorage).not.toHaveBeenCalled();
    expect(mockGetPlantillasStorage).not.toHaveBeenCalled();

    const input = getByPlaceholderText(/Buscar sección/i);
    fireEvent.focus(input);

    await waitFor(() => {
      expect(mockFrom).toHaveBeenCalledWith('contactos');
      expect(mockFrom).toHaveBeenCalledWith('empresas');
      expect(mockFrom).toHaveBeenCalledWith('negocios');
      expect(mockFrom).toHaveBeenCalledWith('proyectos');
      expect(mockFrom).toHaveBeenCalledWith('mensajes');
      expect(mockGetDocumentosStorage).toHaveBeenCalledTimes(1);
      expect(mockGetTareasStorage).toHaveBeenCalledTimes(1);
      expect(mockGetNotasStorage).toHaveBeenCalledTimes(1);
      expect(mockGetReunionesStorage).toHaveBeenCalledTimes(1);
      expect(mockGetPlantillasStorage).toHaveBeenCalledTimes(1);
    });
  });
});
