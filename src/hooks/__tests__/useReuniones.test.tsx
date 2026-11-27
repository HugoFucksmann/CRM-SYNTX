import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useReuniones } from '../useReuniones';
import type { Contacto, Negocio, Proyecto, Reunion } from '../../types/crm';

const mockContactos: Contacto[] = [
  {
    id: 'c-1',
    nombre: 'Ana Pérez',
    email: 'ana@acme.com',
    created_at: '2026-01-01T00:00:00Z',
  },
];

const mockNegocios: Negocio[] = [
  {
    id: 'n-1',
    nombre_proyecto: 'Deal Comercial Acme',
    etapa: 'reunion_agendada',
    contacto_id: 'c-1',
    link_reunion: 'https://cal.com/syntx/n1',
    created_at: '2026-02-01T00:00:00Z',
  },
  {
    id: 'n-2',
    nombre_proyecto: 'Deal Agenda Cal.com',
    etapa: 'reunion_agendada',
    contacto_id: 'c-1',
    link_reunion: 'https://cal.com/syntx/n2',
    fecha_inicio: '2026-04-10T10:00:00Z',
    created_at: '2026-02-02T00:00:00Z',
  },
];

const mockProyectos: Proyecto[] = [
  {
    id: 'p-1',
    nombre: 'Proyecto Delivery Acme',
    nombre_proyecto: 'Proyecto Delivery Acme',
    etapa: 'desarrollo',
    contacto_id: 'c-1',
    link_reunion: 'https://cal.com/syntx/should-be-ignored',
    created_at: '2026-03-01T00:00:00Z',
  },
];

const mockManualReuniones: Reunion[] = [
  {
    id: 'r-deal-only',
    titulo: 'Reunión solo negocio',
    fecha_inicio: '2026-04-01T10:00:00Z',
    contacto_id: 'c-1',
    negocio_id: 'n-1',
    proyecto_id: null,
    created_at: '2026-03-10T00:00:00Z',
  },
  {
    id: 'r-proj-only',
    titulo: 'Reunión solo proyecto',
    fecha_inicio: '2026-04-02T10:00:00Z',
    contacto_id: 'c-1',
    negocio_id: null,
    proyecto_id: 'p-1',
    created_at: '2026-03-10T00:00:00Z',
  },
];

vi.mock('../../services/reunionesService', () => ({
  getReunionesStorage: vi.fn(async () => mockManualReuniones),
  saveReunionStorage: vi.fn(),
  deleteReunionStorage: vi.fn(),
}));

vi.mock('../useContactos', () => ({
  useContactos: () => ({ allContactos: mockContactos }),
}));

vi.mock('../useNegocios', () => ({
  useNegocios: () => ({ negocios: mockNegocios, allNegocios: mockNegocios }),
}));

vi.mock('../useProyectos', () => ({
  useProyectos: () => ({ proyectos: mockProyectos, allProyectos: mockProyectos }),
}));

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }),
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

describe('useReuniones — BUG-02 negocio vs proyecto separation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves negocio and proyecto separately without assigning a negocio to proyecto or creating phantom projectMeetings', async () => {
    const { result } = renderHook(() => useReuniones(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const ids = result.current.allReuniones.map(r => r.id);
    expect(ids).toContain('r-deal-only');
    expect(ids).toContain('r-proj-only');
    expect(ids).toContain('calcom_deal_n-2');
    expect(ids).not.toContain('calcom_proj_p-1');

    const dealOnly = result.current.allReuniones.find(r => r.id === 'r-deal-only');
    expect(dealOnly?.negocio?.id).toBe('n-1');
    expect(dealOnly?.proyecto).toBeNull();
    expect(dealOnly?.proyecto_id).toBeNull();

    const projOnly = result.current.allReuniones.find(r => r.id === 'r-proj-only');
    expect(projOnly?.proyecto?.id).toBe('p-1');
    expect(projOnly?.negocio).toBeNull();
    expect(projOnly?.negocio_id).toBeNull();

    const calcomDeal = result.current.allReuniones.find(r => r.id === 'calcom_deal_n-2');
    expect(calcomDeal?.negocio?.id).toBe('n-2');
    expect(calcomDeal?.proyecto).toBeNull();
  });
});
