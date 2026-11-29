import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUseAuth = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
  useCRMActions: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
}));

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
}));

vi.mock('../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    negocios: [],
    allNegocios: [{ id: 'n-arc', nombre_proyecto: 'Archivado', etapa: 'perdido', archivado: true }],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    changeEtapa: vi.fn(),
    deleteNegocio: vi.fn(),
  }),
}));

vi.mock('../../hooks/useProyectos', () => ({
  useProyectos: () => ({
    proyectos: [],
    allProyectos: [],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: [
      { id: 'c-1', nombre: 'Cliente Uno', email: 'uno@test.com', created_at: '2026-11-01T00:00:00Z' },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/usePlantillas', () => ({
  usePlantillas: () => ({
    plantillas: [
      {
        id: 'tpl-own',
        titulo: 'Plantilla Propia',
        categoria: 'email',
        canal: 'email',
        contenido: 'Hola {{nombre}}',
        created_by: 'agent-1',
        created_at: '2026-11-01T00:00:00Z',
      },
      {
        id: 'tpl-other',
        titulo: 'Plantilla de Compañero',
        categoria: 'email',
        canal: 'email',
        contenido: 'Estimado {{nombre}}',
        created_by: 'agent-2',
        created_at: '2026-11-01T00:00:00Z',
      },
    ],
    allPlantillas: [
      {
        id: 'tpl-own',
        titulo: 'Plantilla Propia',
        categoria: 'email',
        canal: 'email',
        contenido: 'Hola {{nombre}}',
        created_by: 'agent-1',
        created_at: '2026-11-01T00:00:00Z',
      },
      {
        id: 'tpl-other',
        titulo: 'Plantilla de Compañero',
        categoria: 'email',
        canal: 'email',
        contenido: 'Estimado {{nombre}}',
        created_by: 'agent-2',
        created_at: '2026-11-01T00:00:00Z',
      },
    ],
    savePlantilla: vi.fn(),
    deletePlantilla: vi.fn(),
    isSaving: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  renderTemplateText: (text: string) => text,
}));

vi.mock('../../hooks/usePlantillasAutomaticas', () => ({
  usePlantillasAutomaticas: () => ({
    plantillas: [],
    allPlantillas: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../negocios/PipelineKanban', () => ({
  PipelineKanban: () => <div data-testid="pipeline-kanban" />,
}));

vi.mock('../negocios/NegociosTableView', () => ({
  NegociosTableView: () => <div data-testid="negocios-table" />,
}));

import { PipelineVentasPage } from '../../pages/PipelineVentasPage';
import { ContactosList } from '../contactos/ContactosList';
import { PlantillasView } from '../plantillas/PlantillasView';

function buildAuth(rol: 'admin' | 'agent' | 'viewer', userId: string = 'user-1') {
  const isAdmin = rol === 'admin';
  const isAgent = rol === 'agent';
  const isViewer = rol === 'viewer';
  return {
    user: { id: userId, email: `${rol}@syntx.io` },
    rol,
    isAdmin,
    isAgent,
    isViewer,
    canWrite: isAdmin || isAgent,
    canDeleteRecord: (createdBy?: string | null) =>
      isAdmin || (isAgent && Boolean(createdBy && createdBy === userId)),
  };
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('RBAC Mixto UI enforcement (D-02.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides admin maintenance button and disables write controls for viewer', () => {
    mockUseAuth.mockReturnValue(buildAuth('viewer', 'viewer-1'));

    renderWithQuery(<PipelineVentasPage />);
    expect(screen.queryByText(/^Archivados$/i)).toBeNull();
    const newDealBtn = screen.getByRole('button', { name: /Nuevo Proyecto/i }) as HTMLButtonElement;
    expect(newDealBtn.disabled).toBe(true);

    renderWithQuery(<ContactosList />);
    const newContactBtn = screen.getByRole('button', { name: /Crear Contacto/i }) as HTMLButtonElement;
    expect(newContactBtn.disabled).toBe(true);
  });

  it('allows agent to edit and delete own templates while disabling delete on teammate templates', () => {
    mockUseAuth.mockReturnValue(buildAuth('agent', 'agent-1'));
    renderWithQuery(<PlantillasView />);

    const newTplBtn = screen.getByRole('button', { name: /Nueva Plantilla/i }) as HTMLButtonElement;
    expect(newTplBtn.disabled).toBe(false);

    const enabledDeleteBtns = screen.getAllByTitle('Eliminar plantilla') as HTMLButtonElement[];
    const disabledDeleteBtns = screen.getAllByTitle(
      'Solo el administrador o el creador puede eliminar este registro'
    ) as HTMLButtonElement[];

    expect(enabledDeleteBtns).toHaveLength(1);
    expect(enabledDeleteBtns[0].disabled).toBe(false);
    expect(disabledDeleteBtns).toHaveLength(1);
    expect(disabledDeleteBtns[0].disabled).toBe(true);
  });

  it('allows admin to see maintenance controls and delete any record regardless of creator', () => {
    mockUseAuth.mockReturnValue(buildAuth('admin', 'admin-1'));
    renderWithQuery(<PipelineVentasPage />);
    expect(screen.getByText(/^Archivados$/i)).toBeTruthy();
    const newDealBtn = screen.getByRole('button', { name: /Nuevo Proyecto/i }) as HTMLButtonElement;
    expect(newDealBtn.disabled).toBe(false);

    renderWithQuery(<PlantillasView />);
    const deleteBtns = screen.getAllByTitle('Eliminar plantilla') as HTMLButtonElement[];
    expect(deleteBtns).toHaveLength(2);
    expect(deleteBtns.every(b => !b.disabled)).toBe(true);
  });
});
