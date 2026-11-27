import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ contactos: [] }),
}));

vi.mock('../../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({ allProyectosYNegocios: [] }),
  resolveEntityLinkIds: () => ({ negocio_id: null, proyecto_id: null }),
}));

import { DocumentoModal } from '../DocumentoModal';

describe('DocumentoModal isSaving guard (V2-M5)', () => {
  it('disables submit button and renders saving state when isSaving is true', () => {
    render(
      <MemoryRouter>
        <DocumentoModal
          isOpen={true}
          onClose={vi.fn()}
          onSave={vi.fn().mockResolvedValue(undefined)}
          isSaving={true}
        />
      </MemoryRouter>
    );

    const submitBtn = screen.getByRole('button', { name: 'Guardando...' }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);
  });
});
