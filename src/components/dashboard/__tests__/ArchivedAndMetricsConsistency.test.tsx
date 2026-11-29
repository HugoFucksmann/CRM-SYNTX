import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockContactos = [
  { id: 'c-act', nombre: 'Cliente Activo', email: 'activo@test.com', fuente: 'Web', created_at: new Date().toISOString(), archivado: false },
  { id: 'c-arc', nombre: 'Cliente Archivado', email: 'arch@test.com', fuente: 'Web', created_at: new Date().toISOString(), archivado: true },
];

const staleDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(); // 20 days ago -> SLA exceeded
const freshDate = new Date().toISOString();

const mockNegociosActivos = [
  {
    id: 'neg-act',
    nombre_proyecto: 'Deal Activo Consulta',
    etapa: 'consulta',
    pipeline: 'ventas',
    valor: 1000,
    contacto_id: 'c-act',
    fecha_cambio_etapa: freshDate,
    created_at: freshDate,
    archivado: false,
  },
  {
    id: 'neg-converted',
    nombre_proyecto: 'Deal Convertido Ganado',
    etapa: 'ganado',
    pipeline: 'ventas',
    valor: 5000,
    contacto_id: 'c-act',
    fecha_cambio_etapa: freshDate,
    created_at: freshDate,
    archivado: false,
  },
];

const mockNegociosArchivados = [
  {
    id: 'neg-arc',
    nombre_proyecto: 'Deal Archivado Vencido',
    etapa: 'consulta',
    pipeline: 'ventas',
    valor: 9999,
    contacto_id: 'c-act',
    link_reunion: 'https://meet.google.com/archived-deal',
    fecha_cambio_etapa: staleDate,
    created_at: staleDate,
    archivado: true,
  },
];

const mockProyectosActivos = [
  {
    id: 'proj-act',
    negocio_id: 'neg-converted',
    nombre: 'Proyecto Dev Estancado',
    nombre_proyecto: 'Proyecto Dev Estancado',
    etapa: 'desarrollo',
    pipeline: 'desarrollo',
    presupuesto_total: 5000,
    contacto_id: 'c-act',
    fecha_cambio_etapa: staleDate, // Exceeds SLA!
    created_at: freshDate,
    archivado: false,
  },
];

const mockProyectosArchivados = [
  {
    id: 'proj-arc',
    nombre: 'Proyecto Dev Archivado',
    nombre_proyecto: 'Proyecto Dev Archivado',
    etapa: 'desarrollo',
    pipeline: 'desarrollo',
    presupuesto_total: 2500,
    contacto_id: 'c-act',
    link_reunion: 'https://meet.google.com/archived-proj',
    fecha_cambio_etapa: staleDate,
    created_at: staleDate,
    archivado: true,
  },
];

const mockTareasActivas = [
  {
    id: 't-act',
    titulo: 'Tarea Activa',
    estado: 'pendiente',
    prioridad: 'alta',
    created_at: freshDate,
    archivado: false,
  },
];

const mockTareasArchivadas = [
  {
    id: 't-arc',
    titulo: 'Tarea Archivada',
    estado: 'pendiente',
    prioridad: 'urgente',
    created_at: freshDate,
    archivado: true,
  },
];

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: mockContactos,
    allContactos: mockContactos,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    negocios: mockNegociosActivos,
    allNegocios: [...mockNegociosActivos, ...mockNegociosArchivados],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useProyectos', () => ({
  useProyectos: () => ({
    proyectos: mockProyectosActivos,
    allProyectos: [...mockProyectosActivos, ...mockProyectosArchivados],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useTareas', () => ({
  useTareas: () => ({
    tareas: mockTareasActivas,
    allTareas: [...mockTareasActivas, ...mockTareasArchivadas],
    toggleComplete: vi.fn(),
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useMensajes', () => ({
  useMensajes: () => ({
    conversaciones: [],
    allMensajes: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useNotas', () => ({
  useNotas: () => ({
    allNotas: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({
    documentos: [],
    allDocumentos: [],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
  useCRMActions: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-admin', email: 'admin@syntx.dev' },
    rol: 'admin',
    isAdmin: true,
    isAgent: false,
    isViewer: false,
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

vi.mock('../../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
}));

vi.mock('../../../services/reunionesService', async () => {
  const actual = await vi.importActual<typeof import('../../../services/reunionesService')>(
    '../../../services/reunionesService'
  );
  return {
    ...actual,
    getReunionesStorage: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('recharts', () => {
  const Dummy = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Dummy,
    BarChart: Dummy,
    Bar: Dummy,
    PieChart: Dummy,
    Pie: Dummy,
    Cell: Dummy,
    XAxis: Dummy,
    YAxis: Dummy,
    Tooltip: Dummy,
    Legend: Dummy,
    CartesianGrid: Dummy,
    AreaChart: Dummy,
    Area: Dummy,
  };
});

import { DashboardView } from '../DashboardView';
import { ChartsView } from '../../charts/ChartsView';
import { useReuniones } from '../../../hooks/useReuniones';
import { renderHook, waitFor } from '@testing-library/react';

describe('V2-A5: Archived record filtering & unified metrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('DashboardView counts active projects in SLA overdue banner and excludes archived entities', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardView />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Active project is overdue, archived deal is NOT counted
    expect(screen.getByText(/1 proyecto ha superado el tiempo límite de SLA/i)).toBeTruthy();
    // Archived task must not render
    expect(screen.queryByText('Tarea Archivada')).toBeNull();
    expect(screen.getByText('Tarea Activa')).toBeTruthy();
    // Archived deal must not appear in latest deals
    expect(screen.queryByText('Deal Archivado Vencido')).toBeNull();
    expect(screen.getByText('Deal Activo Consulta')).toBeTruthy();
  });

  it('ChartsView deduplicates converted deals in both KPI card and funnel widget and excludes archived tasks/contacts', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ChartsView />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // KPI card shows 1 unique sales deal / 1 dev project (neg-converted is deduplicated)
    expect(screen.getByText('1 ventas / 1 dev')).toBeTruthy();
    // Funnel widget matches KPI count (1 oportunidades instead of 2)
    expect(screen.getByText('1 oportunidades')).toBeTruthy();
    // Task rate denominator is 1 active task, not 2
    expect(screen.getByText(/0\/1 \(0 vencidas\)/)).toBeTruthy();
    // Active contact count excludes archived contact
    expect(screen.getByText('1 contactos')).toBeTruthy();
  });

  it('useReuniones does not synthesize Cal.com meetings from archived deals or archived projects', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useReuniones(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const ids = result.current.allReuniones.map(r => r.id);
    expect(ids).not.toContain('calcom_deal_neg-arc');
    expect(ids).not.toContain('calcom_proj_proj-arc');
  });
});
