import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ConversacionInbox, Empresa, Tarea } from '../../types/crm';

const {
  mockNavigate,
  mockDashboardConversaciones,
  mockEmpresasData,
  mockTareasData,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockDashboardConversaciones: { current: [] as ConversacionInbox[] },
  mockEmpresasData: { current: [] as Empresa[] },
  mockTareasData: { current: [] as Tarea[] },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'admin@syntx.dev' },
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

vi.mock('../../context/CRMContext', () => ({
  useCRM: () => ({
    openQuickCreate: vi.fn(),
    setSelectedContacto: vi.fn(),
    setSelectedDeal: vi.fn(),
    setSelectedEmpresa: vi.fn(),
  }),
  useCRMActions: () => ({
    openQuickCreate: vi.fn(),
    setSelectedContacto: vi.fn(),
    setSelectedDeal: vi.fn(),
    setSelectedEmpresa: vi.fn(),
  }),
}));

vi.mock('../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: [],
    allContactos: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useEmpresas', () => ({
  useEmpresas: () => ({
    allEmpresas: mockEmpresasData.current,
    empresas: mockEmpresasData.current,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    negocios: [],
    allNegocios: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useProyectos', () => ({
  useProyectos: () => ({
    proyectos: [],
    allProyectos: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({
    allProyectosYNegocios: [],
  }),
}));

vi.mock('../../hooks/useMensajes', () => ({
  useMensajes: () => ({
    conversaciones: mockDashboardConversaciones.current,
    allMensajes: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useReuniones', () => ({
  useReuniones: () => ({
    reuniones: [],
    allReuniones: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useTareas', () => ({
  useTareas: () => ({
    tareas: mockTareasData.current,
    totalCount: mockTareasData.current.length,
    hasMore: false,
    isLoadingMore: false,
    loadMore: vi.fn(),
    isError: false,
    error: null,
    refetch: vi.fn(),
    toggleComplete: vi.fn(),
    deleteTarea: vi.fn(),
    deleteMultipleTareas: vi.fn(),
    updateMultipleTareas: vi.fn(),
    saveTarea: vi.fn(),
    isSaving: false,
    isDeleting: false,
    isDeletingMultiple: false,
    isUpdatingMultiple: false,
  }),
}));

vi.mock('../../hooks/useNotas', () => ({
  useNotas: () => ({
    allNotas: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({
    documentos: [],
    allDocumentos: [],
  }),
}));

vi.mock('../../hooks/usePlantillas', () => ({
  usePlantillas: () => ({
    plantillas: [],
  }),
}));

import { DashboardView } from '../dashboard/DashboardView';
import { TareasView } from '../tareas/TareasView';
import { GlobalSearch } from '../search/GlobalSearch';

describe('Auditoría de relaciones entre componentes y consistencia de vistas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDashboardConversaciones.current = [];
    mockEmpresasData.current = [];
    mockTareasData.current = [];
  });

  it('DashboardView: Responder navega directo a /inbox?contactoId=<id>', () => {
    mockDashboardConversaciones.current = [
      {
        contactoId: 'c-99',
        contacto: {
          id: 'c-99',
          nombre: 'Lucía Fernández',
          email: 'lucia@acme.com',
          empresa: 'Acme',
          created_at: '2026-11-10T10:00:00Z',
        },
        totalMensajes: 1,
        canales: ['email'],
        ultimoMensaje: {
          id: 'm-1',
          contacto_id: 'c-99',
          canal: 'email',
          direccion: 'inbound',
          contenido: '¿Me envían el presupuesto?',
          created_at: '2026-11-10T10:00:00Z',
        },
        pendienteRespuesta: true,
      },
    ];

    render(
      <MemoryRouter>
        <DashboardView />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Responder' }));
    expect(mockNavigate).toHaveBeenCalledWith('/inbox?contactoId=c-99');
  });

  it('TareasView: el contador de "Mis tareas de hoy" coincide con las tareas mostradas al activar el filtro', () => {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    mockTareasData.current = [
      {
        id: 't-today',
        titulo: 'Llamar hoy',
        estado: 'pendiente',
        prioridad: 'media',
        fecha_vencimiento: todayIso,
        created_at: '2026-11-01T00:00:00Z',
      },
      {
        id: 't-urgent',
        titulo: 'Urgente sin fecha',
        estado: 'en_progreso',
        prioridad: 'urgente',
        created_at: '2026-11-02T00:00:00Z',
      },
      {
        id: 't-future',
        titulo: 'Planificar Q4',
        estado: 'pendiente',
        prioridad: 'baja',
        fecha_vencimiento: '2099-12-31',
        created_at: '2026-11-03T00:00:00Z',
      },
      {
        id: 't-done-urgent',
        titulo: 'Urgente cerrada',
        estado: 'completada',
        prioridad: 'urgente',
        created_at: '2026-11-04T00:00:00Z',
      },
    ];

    render(
      <MemoryRouter>
        <TareasView />
      </MemoryRouter>
    );

    const hoyBtn = screen.getByRole('button', { name: /Mis tareas de hoy/i });
    expect(hoyBtn.textContent).toContain('2');

    fireEvent.click(hoyBtn);
    expect(screen.getByText('Llamar hoy')).toBeTruthy();
    expect(screen.getByText('Urgente sin fecha')).toBeTruthy();
    expect(screen.queryByText('Planificar Q4')).toBeNull();
    expect(screen.queryByText('Urgente cerrada')).toBeNull();
  });

  it('GlobalSearch: enlaza empresas a ?empresaId= y ajusta el índice seleccionado si los resultados se reducen', () => {
    mockEmpresasData.current = [
      {
        id: 'emp-42',
        nombre: 'NovaTech Labs',
        industria: 'Software',
        created_at: '2026-11-01T00:00:00Z',
      },
    ];

    render(
      <MemoryRouter>
        <GlobalSearch />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/Buscar sección/i);
    fireEvent.focus(input);

    // Move selection down to index 3 while 6 default pages are shown
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    // Narrow search to a single company result; Enter should clamp safely and navigate
    fireEvent.change(input, { target: { value: 'NovaTech' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(mockNavigate).toHaveBeenCalledWith('/empresas?empresaId=emp-42');
  });
});
