import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom';
import type { Contacto, Tarea } from '../../../types/crm';

const { mockContactosById, mockTareasByContacto } = vi.hoisted(() => ({
  mockContactosById: { current: {} as Record<string, Contacto> },
  mockTareasByContacto: { current: {} as Record<string, Tarea[]> },
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactoDetalle: (id?: string) => ({
    data: id ? mockContactosById.current[id] ?? null : null,
    isLoading: false,
    error: null,
  }),
  useContactos: () => ({
    updateContacto: vi.fn(),
    deleteContacto: vi.fn(),
    isUpdating: false,
  }),
}));

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({ allNegocios: [] }),
}));

vi.mock('../../../hooks/useProyectos', () => ({
  useProyectos: () => ({ allProyectos: [] }),
}));

vi.mock('../../../hooks/useMensajes', () => ({
  useMensajes: () => ({ mensajes: [] }),
}));

vi.mock('../../../hooks/useTareas', () => ({
  useTareas: (filters?: { contactoId?: string }) => ({
    tareas: filters?.contactoId ? mockTareasByContacto.current[filters.contactoId] ?? [] : [],
    toggleComplete: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useNotas', () => ({
  useNotas: () => ({ notas: [] }),
}));

vi.mock('../../../hooks/useReuniones', () => ({
  useReuniones: () => ({ reuniones: [] }),
}));

vi.mock('../../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({ documentos: [], saveDocumento: vi.fn(), isSaving: false }),
}));

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
  useCRMActions: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

vi.mock('../../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

vi.mock('../../documentos/DocumentoModal', () => ({
  DocumentoModal: () => null,
}));

vi.mock('../../documentos/PDFPreviewModal', () => ({
  PDFPreviewModal: () => null,
}));

import { ContactoDetalle } from '../ContactoDetalle';

describe('ContactoDetalle tasks tab consistency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockContactosById.current = {
      'c-1': {
        id: 'c-1',
        nombre: 'Ana García',
        email: 'ana@empresa.com',
        created_at: '2026-11-01T00:00:00Z',
      },
      'c-2': {
        id: 'c-2',
        nombre: 'Luis Pérez',
        email: 'luis@empresa.com',
        created_at: '2026-11-02T00:00:00Z',
      },
    };
    mockTareasByContacto.current = {
      'c-1': [
        {
          id: 't-completed',
          contacto_id: 'c-1',
          titulo: 'Enviar minuta inicial',
          estado: 'completada',
          prioridad: 'media',
          created_at: '2026-11-01T10:00:00Z',
        },
      ],
      'c-2': [
        {
          id: 't-open',
          contacto_id: 'c-2',
          titulo: 'Preparar cotización ERP',
          estado: 'pendiente',
          prioridad: 'alta',
          created_at: '2026-11-02T10:00:00Z',
        },
      ],
    };
  });

  it('shows completed task card when Tareas (1) tab is opened and offers Ver todas shortcut from empty filtered state', () => {
    render(
      <MemoryRouter initialEntries={['/contactos/c-1']}>
        <Routes>
          <Route path="/contactos/:id" element={<ContactoDetalle />} />
        </Routes>
      </MemoryRouter>
    );

    const tareasTab = screen.getByRole('button', { name: /Tareas/i });
    expect(tareasTab.textContent).toContain('(1)');
    fireEvent.click(tareasTab);

    expect(screen.getByText('Enviar minuta inicial')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'pendientes' }));
    expect(screen.getByText('No hay tareas pendientes.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver todas (1)' }));
    expect(screen.getByText('Enviar minuta inicial')).toBeTruthy();
  });

  it('resets tab and filter state when navigating directly from one contact to another', () => {
    render(
      <MemoryRouter initialEntries={['/contactos/c-1']}>
        <Link to="/contactos/c-2">Ir a Luis</Link>
        <Routes>
          <Route path="/contactos/:id" element={<ContactoDetalle />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Tareas/i }));
    fireEvent.click(screen.getByRole('button', { name: 'completadas' }));
    expect(screen.getByText('Enviar minuta inicial')).toBeTruthy();

    fireEvent.click(screen.getByText('Ir a Luis'));

    expect(screen.getByRole('heading', { level: 1, name: 'Luis Pérez' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tareas/i }));
    expect(screen.getByText('Preparar cotización ERP')).toBeTruthy();
  });
});
