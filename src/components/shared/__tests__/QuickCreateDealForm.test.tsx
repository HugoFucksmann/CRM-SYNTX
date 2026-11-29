import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockCreateNegocio = vi.fn().mockResolvedValue({ id: 'neg-1' });
const mockCreateProyecto = vi.fn().mockResolvedValue({ id: 'proj-1' });
const mockOpenQuickCreate = vi.fn();

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    negocios: [],
    allNegocios: [],
    createNegocio: mockCreateNegocio,
    isCreating: false,
  }),
}));

vi.mock('../../../hooks/useProyectos', () => ({
  useProyectos: () => ({
    proyectos: [],
    allProyectos: [],
    createProyecto: mockCreateProyecto,
    isCreating: false,
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ contactos: [], allContactos: [] }),
}));

vi.mock('../../../hooks/useEmpresas', () => ({
  useEmpresas: () => ({ allEmpresas: [] }),
}));

vi.mock('../../../hooks/usePerfiles', () => ({
  usePerfiles: () => ({ perfiles: [], isLoading: false, isError: false }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'dev@syntx.io' },
    rol: 'admin',
    isAdmin: true,
    isAgent: false,
    isViewer: false,
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: mockOpenQuickCreate }),
  useCRMActions: () => ({ openQuickCreate: mockOpenQuickCreate }),
}));

import { QuickCreateDealForm } from '../quick-create/QuickCreateDealForm';
import { PipelineDesarrolloPage } from '../../../pages/PipelineDesarrolloPage';

describe('QuickCreateDealForm & PipelineDesarrolloPage (BUG-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens PipelineDesarrolloPage quick-create button in proyecto mode', () => {
    render(
      <MemoryRouter>
        <PipelineDesarrolloPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Nuevo Proyecto/i }));
    expect(mockOpenQuickCreate).toHaveBeenCalledWith('proyecto');
  });

  it('initializes QuickCreateDealForm in desarrollo pipeline and creates a proyecto when initialPipeline=desarrollo', async () => {
    const onClose = vi.fn();
    render(<QuickCreateDealForm onClose={onClose} initialPipeline="desarrollo" />);

    expect(screen.getByText(/Nuevo Proyecto de Desarrollo/i)).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Rediseño App Móvil/i), {
      target: { value: 'Portal Delivery B2B' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /Crear Proyecto/i }).closest('form')!);

    await waitFor(() => {
      expect(mockCreateProyecto).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Portal Delivery B2B',
          etapa: 'inicio_proyecto',
        })
      );
    });
    expect(mockCreateNegocio).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
