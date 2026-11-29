import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EmpresasList } from '../EmpresasList';

vi.mock('../../../hooks/useEmpresas', () => ({
  useEmpresas: () => ({
    allEmpresas: [
      {
        id: 'emp-1',
        nombre: 'Acme Corp',
        industria: 'Tecnología',
        dominio: 'https://acme.example.com',
        telefono: '+54 11 4000-1234',
        created_at: '2026-11-01T00:00:00Z',
        created_by: 'user-1',
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    deleteEmpresa: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ allContactos: [] }),
}));

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({ negocios: [] }),
}));

vi.mock('../../../hooks/useProyectos', () => ({
  useProyectos: () => ({ proyectos: [] }),
}));

vi.mock('../../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({ allDocumentos: [] }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    canWrite: true,
    canDeleteRecord: () => true,
  }),
}));

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({
    openQuickCreate: vi.fn(),
    setSelectedEmpresa: vi.fn(),
  }),
  useCRMActions: () => ({
    openQuickCreate: vi.fn(),
    setSelectedEmpresa: vi.fn(),
  }),
}));

vi.mock('../EmpresaModal', () => ({
  EmpresaModal: () => null,
}));

vi.mock('../EmpresaDetalleModal', () => ({
  EmpresaDetalleModal: ({ isOpen, empresa }: { isOpen: boolean; empresa: { nombre: string } | null }) =>
    isOpen && empresa ? <div data-testid="ficha-360-modal">Ficha 360: {empresa.nombre}</div> : null,
}));

describe('EmpresasList: hover y clic en cards de empresas', () => {
  it('restringe los enlaces de web y teléfono a su contenido (inline-flex) y no al renglón completo', () => {
    render(
      <MemoryRouter>
        <EmpresasList />
      </MemoryRouter>,
    );

    const webLink = screen.getByRole('link', { name: /acme\.example\.com/i });
    const phoneLink = screen.getByRole('link', { name: /\+54 11 4000-1234/i });

    expect(webLink.className).toContain('inline-flex');
    expect(webLink.className).not.toMatch(/(?:^|\s)flex(?:\s|$)/);
    expect(phoneLink.className).toContain('inline-flex');
    expect(phoneLink.className).not.toMatch(/(?:^|\s)flex(?:\s|$)/);
  });

  it('abre Ficha 360 al apretar en el espacio del renglón fuera del link, pero no al apretar el link o teléfono', () => {
    render(
      <MemoryRouter>
        <EmpresasList />
      </MemoryRouter>,
    );

    const webLink = screen.getByRole('link', { name: /acme\.example\.com/i });
    const phoneLink = screen.getByRole('link', { name: /\+54 11 4000-1234/i });

    // Prevent jsdom navigation errors while verifying stopPropagation
    webLink.addEventListener('click', e => e.preventDefault());
    phoneLink.addEventListener('click', e => e.preventDefault());

    fireEvent.click(webLink);
    expect(screen.queryByTestId('ficha-360-modal')).toBeNull();

    fireEvent.click(phoneLink);
    expect(screen.queryByTestId('ficha-360-modal')).toBeNull();

    // Clicking the row container outside the <a> links bubbles to the card and opens Ficha 360
    fireEvent.click(webLink.parentElement!);
    expect(screen.getByTestId('ficha-360-modal').textContent).toContain('Ficha 360: Acme Corp');
  });

  it('abre Ficha 360 automáticamente cuando llega ?empresaId=emp-1 en la URL', () => {
    render(
      <MemoryRouter initialEntries={['/empresas?empresaId=emp-1']}>
        <EmpresasList />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('ficha-360-modal').textContent).toContain('Ficha 360: Acme Corp');
  });
});
