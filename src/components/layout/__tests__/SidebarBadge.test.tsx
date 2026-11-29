import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Tarea } from '../../../types/crm';

const mockTareas: Tarea[] = [
  { id: 't1', titulo: 'Pendiente', estado: 'pendiente', prioridad: 'alta', created_at: '2026-11-01' },
  { id: 't2', titulo: 'En curso', estado: 'en_progreso', prioridad: 'media', created_at: '2026-11-01' },
  { id: 't3', titulo: 'Cancelada', estado: 'cancelada', prioridad: 'alta', created_at: '2026-11-01' },
  { id: 't4', titulo: 'Completada', estado: 'completada', prioridad: 'baja', created_at: '2026-11-01' },
];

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

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({
    sidebarCollapsed: false,
    toggleSidebar: vi.fn(),
    openQuickCreate: vi.fn(),
    theme: 'dark',
    toggleTheme: vi.fn(),
  }),
  useCRMSidebar: () => ({
    sidebarCollapsed: false,
    toggleSidebar: vi.fn(),
  }),
  useCRMTheme: () => ({
    theme: 'dark',
    toggleTheme: vi.fn(),
  }),
  useCRMActions: () => ({
    openQuickCreate: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useMensajes', () => ({
  useMensajes: () => ({ conversaciones: [] }),
}));

vi.mock('../../../hooks/useTareas', () => ({
  useTareas: () => ({ tareas: mockTareas }),
}));

vi.mock('../RealtimeIndicator', () => ({
  RealtimeIndicator: () => null,
}));

import { Sidebar } from '../Sidebar';

describe('Sidebar badge consistency (INC-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('counts pendiente and en_progreso tasks while excluding completada and cancelada', () => {
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>
    );

    const tareasLink = screen.getByRole('link', { name: /Tareas/i });
    expect(tareasLink.textContent).toContain('2');
  });
});
