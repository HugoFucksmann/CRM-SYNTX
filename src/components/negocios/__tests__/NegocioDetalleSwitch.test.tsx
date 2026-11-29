import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom';
import type { Proyecto } from '../../../types/crm';

const {
  mockNavigate,
  mockIniciarDesarrollo,
  mockVentasChangeEtapa,
  mockDevChangeEtapa,
  mockOpenQuickCreate,
  mockDetalleState,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockIniciarDesarrollo: vi.fn(),
  mockVentasChangeEtapa: vi.fn(),
  mockDevChangeEtapa: vi.fn(),
  mockOpenQuickCreate: vi.fn(),
  mockDetalleState: { current: null as Proyecto | null },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../../hooks/useProyectos', () => ({
  useProyectoDetalle: () => ({ data: mockDetalleState.current, isLoading: false, error: null }),
  useProyectos: () => ({
    allProyectos: [],
    updateProyecto: vi.fn(),
    deleteProyecto: vi.fn(),
    toggleArchivado: vi.fn(),
    changeEtapa: mockDevChangeEtapa,
    convertirPresupuestoEnGanado: vi.fn(),
    iniciarDesarrollo: mockIniciarDesarrollo,
    isUpdating: false,
    isChangingEtapa: false,
    isConvertingPresupuesto: false,
    isIniciandoDesarrollo: false,
    isTogglingArchivado: false,
  }),
}));

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    updateNegocio: vi.fn(),
    deleteNegocio: vi.fn(),
    toggleArchivado: vi.fn(),
    changeEtapa: mockVentasChangeEtapa,
    isUpdating: false,
    isChangingEtapa: false,
    isTogglingArchivado: false,
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ contactos: [] }),
}));
vi.mock('../../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({ documentos: [], saveDocumento: vi.fn(), deleteDocumento: vi.fn(), isSaving: false }),
}));
vi.mock('../../../hooks/useTareas', () => ({
  useTareas: () => ({ tareas: [], toggleComplete: vi.fn() }),
}));
vi.mock('../../../hooks/useNotas', () => ({
  useNotas: () => ({ notas: [], saveNota: vi.fn() }),
}));
vi.mock('../../../hooks/useReuniones', () => ({
  useReuniones: () => ({ reuniones: [] }),
}));
vi.mock('../../../hooks/useHistorial', () => ({
  useHistorial: () => ({ data: [] }),
}));
vi.mock('../../../hooks/usePerfiles', () => ({
  usePerfiles: () => ({ perfiles: [], isLoading: false, isError: false }),
}));
vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: mockOpenQuickCreate }),
  useCRMActions: () => ({ openQuickCreate: mockOpenQuickCreate, setSelectedContacto: vi.fn(), setSelectedDeal: vi.fn() }),
}));
vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'admin@syntx.dev' },
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

import { NegocioDetalle } from '../NegocioDetalle';

describe('NegocioDetalle pipeline switch & navigation safety', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('converts ventas deal via iniciarDesarrollo and navigates to new project ID without invalid changeEtapa call', async () => {
    mockDetalleState.current = {
      id: 'deal-100',
      nombre: 'Portal B2B',
      nombre_proyecto: 'Portal B2B',
      pipeline: 'ventas',
      etapa: 'en_negociacion',
      created_at: '2026-11-01T00:00:00Z',
    };
    mockIniciarDesarrollo.mockResolvedValueOnce({
      id: 'proj-900',
      negocio_id: 'deal-100',
      nombre: 'Portal B2B',
    });

    render(
      <MemoryRouter initialEntries={['/negocios/deal-100']}>
        <Routes>
          <Route path="/negocios/:id" element={<NegocioDetalle />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTitle('Mover a Desarrollo'));
    expect(screen.getByText('¿Mover Proyecto a Desarrollo?')).toBeTruthy();

    const moveButtons = screen.getAllByRole('button', { name: 'Mover a Desarrollo' });
    fireEvent.click(moveButtons[moveButtons.length - 1]);

    await waitFor(() => {
      expect(mockIniciarDesarrollo).toHaveBeenCalledWith(
        expect.objectContaining({ negocioId: 'deal-100' })
      );
    });
    expect(mockVentasChangeEtapa).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/negocios/proj-900');
  });

  it('hides switch pipeline button for standalone development projects and navigates cleanly when negocio_id exists', () => {
    mockDetalleState.current = {
      id: 'proj-solo',
      nombre: 'Proyecto Interno',
      nombre_proyecto: 'Proyecto Interno',
      pipeline: 'desarrollo',
      etapa: 'desarrollo',
      negocio_id: null,
      created_at: '2026-11-01T00:00:00Z',
    };

    const { rerender } = render(
      <MemoryRouter initialEntries={['/negocios/proj-solo']}>
        <Routes>
          <Route path="/negocios/:id" element={<NegocioDetalle />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByTitle(/Ir a Oportunidad de Ventas/i)).toBeNull();
    expect(screen.queryByTitle(/Mover a/i)).toBeNull();

    mockDetalleState.current = {
      id: 'proj-linked',
      negocio_id: 'deal-origin-1',
      nombre: 'Proyecto Vinculado',
      nombre_proyecto: 'Proyecto Vinculado',
      pipeline: 'desarrollo',
      etapa: 'desarrollo',
      created_at: '2026-11-01T00:00:00Z',
    };

    rerender(
      <MemoryRouter initialEntries={['/negocios/proj-linked']}>
        <Routes>
          <Route path="/negocios/:id" element={<NegocioDetalle />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTitle('Ir a Oportunidad de Ventas'));
    fireEvent.click(screen.getByRole('button', { name: 'Ir a Ventas' }));

    expect(mockDevChangeEtapa).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/negocios/deal-origin-1');
  });

  it('pasa dealId y contactId al abrir creación rápida contextual y reinicia la pestaña activa al cambiar de :id', () => {
    mockDetalleState.current = {
      id: 'deal-50',
      contacto_id: 'contact-77',
      nombre: 'CRM Corporativo',
      nombre_proyecto: 'CRM Corporativo',
      pipeline: 'ventas',
      etapa: 'nuevo_lead',
      created_at: '2026-11-01T00:00:00Z',
    };

    render(
      <MemoryRouter initialEntries={['/negocios/deal-50']}>
        <Link to="/negocios/deal-51">Ir a deal-51</Link>
        <Routes>
          <Route path="/negocios/:id" element={<NegocioDetalle />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Tareas \(0\)/i }));
    expect(screen.getByText('Checklist de requerimientos y tareas')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Nueva tarea' }));
    expect(mockOpenQuickCreate).toHaveBeenCalledWith('tarea', {
      dealId: 'deal-50',
      contactId: 'contact-77',
    });

    mockDetalleState.current = {
      id: 'deal-51',
      contacto_id: 'contact-88',
      nombre: 'App Mobile',
      nombre_proyecto: 'App Mobile',
      pipeline: 'ventas',
      etapa: 'nuevo_lead',
      created_at: '2026-11-02T00:00:00Z',
    };

    fireEvent.click(screen.getByRole('link', { name: 'Ir a deal-51' }));

    expect(screen.queryByText('Checklist de requerimientos y tareas')).toBeNull();
  });
});
