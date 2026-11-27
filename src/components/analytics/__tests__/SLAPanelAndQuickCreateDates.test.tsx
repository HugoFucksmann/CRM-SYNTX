import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockSaveReunion = vi.fn();
const mockSaveTarea = vi.fn();

const hoursAgoIso = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const mockNegocios = [
  {
    id: 'neg-warn',
    nombre_proyecto: 'Proyecto Fractional Warning',
    etapa: 'consulta', // slaDays = 2; 55h => Math.floor(2.29) = 2 days => advertencia (NOT vencido)
    pipeline: 'ventas',
    valor_estimado: 1500,
    moneda: 'USD',
    fecha_cambio_etapa: hoursAgoIso(55),
    created_at: hoursAgoIso(55),
    archivado: false,
  },
  {
    id: 'neg-over',
    nombre_proyecto: 'Proyecto Excedido Real',
    etapa: 'consulta', // slaDays = 2; 75h => Math.floor(3.125) = 3 days => vencido (+1d Excedido)
    pipeline: 'ventas',
    valor_estimado: 3000,
    moneda: 'USD',
    fecha_cambio_etapa: hoursAgoIso(75),
    created_at: hoursAgoIso(75),
    archivado: false,
  },
];

vi.mock('../../../hooks/useProyectos', () => ({
  useProyectos: () => ({
    allProyectos: [],
    changeEtapa: vi.fn(),
    isChangingEtapa: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    allNegocios: mockNegocios,
    changeEtapa: vi.fn(),
    isChangingEtapa: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: [{ id: 'c-1', nombre: 'Ana Demo', email: 'ana@demo.com' }],
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/usePerfiles', () => ({
  usePerfiles: () => ({
    perfiles: [],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('../../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({
    allProyectosYNegocios: [],
  }),
  resolveEntityLinkIds: () => ({ negocio_id: null, proyecto_id: null }),
}));

vi.mock('../../../hooks/useReuniones', () => ({
  useReuniones: () => ({
    saveReunion: mockSaveReunion,
    isSaving: false,
  }),
}));

vi.mock('../../../hooks/useTareas', () => ({
  useTareas: () => ({
    saveTarea: mockSaveTarea,
    isSaving: false,
  }),
}));

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({
    openQuickCreate: vi.fn(),
  }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '11111111-1111-4111-8111-111111111111', email: 'agent@syntx.com' },
    rol: 'admin',
    isAdmin: true,
    isAgent: false,
    isViewer: false,
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

import { SLAPanelView } from '../SLAPanelView';
import { QuickCreateMeetingForm } from '../../shared/quick-create/QuickCreateMeetingForm';
import { QuickCreateTaskForm } from '../../shared/quick-create/QuickCreateTaskForm';
import { parseLocalDate } from '../../../lib/utils';

describe('V2-A10 UI Consistency (SLA calculation & QuickCreate dates)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveReunion.mockResolvedValue({ id: 'reu-1' });
    mockSaveTarea.mockResolvedValue({ id: 'tar-1' });
  });

  it('SLAPanelView aligns SLA status and excess days with integer getStageSLAStatus thresholds', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SLAPanelView />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // 55h in 'consulta' (slaDays=2) is day 2 -> Advertencia ("En Riesgo"), NOT vencido
    const warnRow = screen.getByText('Proyecto Fractional Warning').closest('tr');
    expect(warnRow).not.toBeNull();
    expect(warnRow!.textContent).toContain('En Riesgo');
    expect(warnRow!.textContent).not.toContain('Excedido');

    // 75h in 'consulta' (slaDays=2) is day 3 -> Vencido (+1d Excedido)
    const overRow = screen.getByText('Proyecto Excedido Real').closest('tr');
    expect(overRow).not.toBeNull();
    expect(overRow!.textContent).toContain('+1d Excedido');

    // Filter counts confirm 1 overdue, 1 warning, 0 on-time
    expect(screen.getByText('🔴 Solo Vencidos (1)')).toBeTruthy();
    expect(screen.getByText('🟡 En Advertencia (1)')).toBeTruthy();
  });

  it('QuickCreateMeetingForm converts datetime-local input into ISO UTC timestamp', async () => {
    const onClose = vi.fn();
    const { container } = render(<QuickCreateMeetingForm onClose={onClose} />);

    const titleInput = screen.getByPlaceholderText('Ej. Demo técnica de la plataforma');
    const dateInput = container.querySelector('input[type="datetime-local"]') as HTMLInputElement;
    expect(dateInput).not.toBeNull();

    fireEvent.change(titleInput, { target: { value: 'Discovery Demo' } });
    fireEvent.change(dateInput, { target: { value: '2026-11-18T14:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agendar Reunión' }));

    const expectedIso = new Date('2026-11-18T14:30').toISOString();
    await waitFor(() => expect(mockSaveReunion).toHaveBeenCalledTimes(1));
    expect(mockSaveReunion).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Discovery Demo',
        fecha_inicio: expectedIso,
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('QuickCreateTaskForm normalizes YYYY-MM-DD due date to local noon ISO matching TareaModal', async () => {
    const onClose = vi.fn();
    const { container } = render(<QuickCreateTaskForm onClose={onClose} />);

    const titleInput = screen.getByPlaceholderText('Ej. Enviar propuesta presupuestaria revisada');
    const dateInput = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(dateInput).not.toBeNull();

    fireEvent.change(titleInput, { target: { value: 'Enviar presupuesto' } });
    fireEvent.change(dateInput, { target: { value: '2026-11-18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear Tarea' }));

    const expectedNoon = parseLocalDate('2026-11-18')!;
    expectedNoon.setHours(12, 0, 0, 0);

    await waitFor(() => expect(mockSaveTarea).toHaveBeenCalledTimes(1));
    expect(mockSaveTarea).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Enviar presupuesto',
        fecha_vencimiento: expectedNoon.toISOString(),
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
