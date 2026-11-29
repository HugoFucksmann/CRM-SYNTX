import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TareasCollection } from '../TareasCollection';
import type { Tarea } from '../../../types/crm';

const tarea: Tarea = {
  id: 't-1',
  titulo: 'Enviar propuesta',
  descripcion: 'Detalle de la tarea',
  estado: 'pendiente',
  prioridad: 'alta',
  created_at: '2026-11-01T00:00:00Z',
};

function setup(overrides: Partial<React.ComponentProps<typeof TareasCollection>> = {}) {
  const props: React.ComponentProps<typeof TareasCollection> = {
    viewMode: 'lista',
    tareas: [tarea],
    contactosMap: new Map(),
    negociosMap: new Map(),
    selectedTaskIds: new Set(),
    canWrite: true,
    canDeleteRecord: () => true,
    canBulkDelete: true,
    isUpdatingMultiple: false,
    onToggleSelect: vi.fn(),
    onToggleComplete: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onBulkPostpone: vi.fn(),
    onBulkComplete: vi.fn(),
    onOpenBulkDelete: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <TareasCollection {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe('TareasCollection: toda la tarea es clickeable', () => {
  it.each(['lista', 'grid'] as const)(
    'alterna completada al hacer click en el texto (%s)',
    (mode) => {
      const props = setup({ viewMode: mode });
      fireEvent.click(screen.getByText('Enviar propuesta'));
      expect(props.onToggleComplete).toHaveBeenCalledTimes(1);
      expect(props.onToggleComplete).toHaveBeenCalledWith('t-1', true);
    },
  );

  it('reabre una tarea completada al hacer click en la fila', () => {
    const props = setup({ tareas: [{ ...tarea, estado: 'completada' }] });
    fireEvent.click(screen.getByText('Enviar propuesta'));
    expect(props.onToggleComplete).toHaveBeenCalledWith('t-1', false);
  });

  it('no duplica la acción al hacer click en controles internos', () => {
    const props = setup();
    fireEvent.click(screen.getByTitle('Editar'));
    fireEvent.click(screen.getByTitle('Eliminar'));
    expect(props.onToggleComplete).not.toHaveBeenCalled();
    expect(props.onEdit).toHaveBeenCalledTimes(1);
    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it('el botón de check completa una sola vez (sin burbujear a la fila)', () => {
    const props = setup();
    fireEvent.click(screen.getByTitle('Marcar como completada'));
    expect(props.onToggleComplete).toHaveBeenCalledTimes(1);
  });

  it('Ctrl/Cmd + click selecciona la tarea para acciones masivas sin completarla', () => {
    const props = setup();
    fireEvent.click(screen.getByText('Enviar propuesta'), { ctrlKey: true });
    fireEvent.click(screen.getByText('Enviar propuesta'), { metaKey: true });
    expect(props.onToggleSelect).toHaveBeenCalledTimes(2);
    expect(props.onToggleSelect).toHaveBeenCalledWith('t-1');
    expect(props.onToggleComplete).not.toHaveBeenCalled();
  });

  it('ya no muestra checkbox de selección', () => {
    setup();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('en modo solo lectura la fila no alterna el estado', () => {
    const props = setup({ canWrite: false });
    fireEvent.click(screen.getByText('Enviar propuesta'));
    expect(props.onToggleComplete).not.toHaveBeenCalled();
  });

  it('muestra la barra de acciones masivas también en modo grid cuando hay tareas seleccionadas', () => {
    const props = setup({
      viewMode: 'grid',
      selectedTaskIds: new Set(['t-1']),
    });
    expect(screen.getByText('1 tarea seleccionada')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Completar' }));
    expect(props.onBulkComplete).toHaveBeenCalledTimes(1);
  });
});
