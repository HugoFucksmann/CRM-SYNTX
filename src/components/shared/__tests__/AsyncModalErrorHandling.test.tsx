import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockCreateEmpresa = vi.fn();
const mockUpdateEmpresa = vi.fn();
const mockSaveReunion = vi.fn();
const mockDeleteReunion = vi.fn();
const mockSaveNota = vi.fn();
const mockDeleteNota = vi.fn();

vi.mock('../../../hooks/useEmpresas', () => ({
  useEmpresas: () => ({
    createEmpresa: mockCreateEmpresa,
    updateEmpresa: mockUpdateEmpresa,
    isCreating: false,
    isUpdating: false,
  }),
}));

vi.mock('../../../hooks/useReuniones', () => ({
  useReuniones: () => ({
    allReuniones: [
      {
        id: 'reu-1',
        titulo: 'Demo Cliente',
        fecha_inicio: '2026-12-01T15:00:00.000Z',
        tipo: 'manual',
        link: 'https://meet.example.com/1',
        notas: 'Original notes',
      },
    ],
    isError: false,
    error: null,
    refetch: vi.fn(),
    saveReunion: mockSaveReunion,
    deleteReunion: mockDeleteReunion,
    isSaving: false,
    isDeleting: false,
  }),
}));

vi.mock('../../../hooks/useNotas', () => ({
  useNotas: () => ({
    allNotas: [
      {
        id: 'nota-1',
        tipo: 'nota',
        titulo: 'Seguimiento inicial',
        descripcion: 'Detalle original',
        fecha: '2026-11-10T10:00:00.000Z',
        created_at: '2026-11-10T10:00:00.000Z',
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    saveNota: mockSaveNota,
    deleteNota: mockDeleteNota,
    isSaving: false,
    isDeleting: false,
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ contactos: [], allContactos: [] }),
}));

vi.mock('../../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({ allProyectosYNegocios: [] }),
  resolveEntityLinkIds: () => ({ negocio_id: null, proyecto_id: null }),
}));

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
  useCRMActions: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'agent@syntx.io' },
    rol: 'admin',
    isAdmin: true,
    isAgent: false,
    isViewer: false,
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

import { EmpresaModal } from '../../empresas/EmpresaModal';
import { AgendaView } from '../../agenda/AgendaView';
import { NotasView } from '../../notas/NotasView';

describe('Async modal handlers keep dialogs open on failure (V2-M3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('EmpresaModal does not call onClose when createEmpresa rejects', async () => {
    mockCreateEmpresa.mockRejectedValueOnce(new Error('RLS denied'));
    const onClose = vi.fn();

    render(<EmpresaModal isOpen={true} onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText(/Ej\. Acme Global Corp/i), {
      target: { value: 'Empresa Fallida' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /Crear Empresa/i }).closest('form')!);

    await waitFor(() => {
      expect(mockCreateEmpresa).toHaveBeenCalledTimes(1);
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('AgendaView keeps edit and delete modals open when saveReunion or deleteReunion rejects', async () => {
    mockSaveReunion.mockRejectedValueOnce(new Error('Save failed'));
    mockDeleteReunion.mockRejectedValueOnce(new Error('Delete failed'));

    render(
      <MemoryRouter>
        <AgendaView />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTitle('Vista de Lista'));
    const editBtn = screen.getAllByTitle('Editar reunión')[0];
    fireEvent.click(editBtn);

    expect(screen.getByText('Editar Reunión')).toBeTruthy();
    fireEvent.submit(screen.getByRole('button', { name: /Guardar Cambios/i }).closest('form')!);

    await waitFor(() => {
      expect(mockSaveReunion).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Editar Reunión')).toBeTruthy();

    // Close edit modal manually and test delete rejection
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    const deleteBtn = screen.getAllByTitle('Eliminar reunión')[0];
    fireEvent.click(deleteBtn);

    expect(screen.getByText('¿Eliminar reunión?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Reunión' }));

    await waitFor(() => {
      expect(mockDeleteReunion).toHaveBeenCalledWith('reu-1');
    });
    expect(screen.getByText('¿Eliminar reunión?')).toBeTruthy();
  });

  it('NotasView keeps note and delete modals open when saveNota or deleteNota rejects', async () => {
    mockSaveNota.mockRejectedValueOnce(new Error('Save note error'));
    mockDeleteNota.mockRejectedValueOnce(new Error('Delete note error'));

    render(
      <MemoryRouter>
        <NotasView />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Nueva Nota o Minuta/i }));
    fireEvent.change(screen.getByPlaceholderText(/Ej\. Resumen de reunión o minuta de acuerdos/i), {
      target: { value: 'Nota Persistente' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /Guardar Nota/i }).closest('form')!);

    await waitFor(() => {
      expect(mockSaveNota).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('button', { name: /Guardar Nota/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByTitle('Eliminar nota'));

    expect(screen.getByText('Eliminar Nota')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Registro' }));

    await waitFor(() => {
      expect(mockDeleteNota).toHaveBeenCalledWith('nota-1');
    });
    expect(screen.getByText('Eliminar Nota')).toBeTruthy();
  });
});
