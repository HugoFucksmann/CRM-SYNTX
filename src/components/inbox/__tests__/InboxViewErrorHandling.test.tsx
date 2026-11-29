import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Mensaje } from '../../../types/crm';

const mockSendEmail = vi.fn();
const mockVincularProyecto = vi.fn();

const sampleMessage: Mensaje = {
  id: 'msg-1',
  contacto_id: 'contact-1',
  proyecto_id: 'proj-1',
  contacto: {
    id: 'contact-1',
    nombre: 'Carlos Mendez',
    email: 'carlos@cliente.com',
    created_at: '2026-11-01T09:00:00Z',
  },
  canal: 'email',
  direccion: 'outbound',
  asunto: 'Avance Sprint',
  contenido: 'Hola Carlos',
  metadata: {
    asunto: 'Avance Sprint',
    to: 'carlos@cliente.com',
    envio_real: true,
    proyecto_id: 'proj-1',
  },
  created_at: '2026-11-15T12:00:00Z',
};

const sampleProjects = [
  {
    id: 'proj-1',
    nombre_proyecto: 'Portal Clientes',
    contacto_id: 'contact-1',
    pipeline: 'desarrollo',
    etapa: 'en_desarrollo',
  },
  {
    id: 'proj-2',
    nombre_proyecto: 'App Interna',
    contacto_id: 'contact-1',
    pipeline: 'desarrollo',
    etapa: 'inicio_proyecto',
  },
];

vi.mock('../../../hooks/useMensajes', () => ({
  useMensajes: () => ({
    conversaciones: [
      {
        contactoId: 'contact-1',
        contacto: sampleMessage.contacto,
        proyectoId: 'proj-1',
        proyecto: sampleProjects[0],
        ultimoMensaje: sampleMessage,
        totalMensajes: 1,
        pendienteRespuesta: false,
        canales: ['email'],
      },
    ],
    allMensajes: [sampleMessage],
    sendEmail: mockSendEmail,
    isSendingEmail: false,
    retryEmail: vi.fn(),
    isRetryingEmail: false,
    vincularProyecto: mockVincularProyecto,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ contactos: [sampleMessage.contacto] }),
}));

vi.mock('../../../hooks/usePlantillas', () => ({
  usePlantillas: () => ({ plantillas: [], allPlantillas: [] }),
  renderTemplateText: (text: string) => text,
}));

vi.mock('../../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({ allProyectosYNegocios: sampleProjects }),
}));

vi.mock('../../../hooks/useReuniones', () => ({
  useReuniones: () => ({ allReuniones: [] }),
}));

vi.mock('../../../hooks/useTareas', () => ({
  useTareas: () => ({ saveTarea: vi.fn(), isSaving: false }),
}));

vi.mock('../../../hooks/useNotas', () => ({
  useNotas: () => ({ saveNota: vi.fn(), isSaving: false }),
}));

vi.mock('../../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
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

vi.mock('../../../context/CRMContext', () => ({
  useCRM: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
  useCRMActions: () => ({ openQuickCreate: vi.fn(), setSelectedContacto: vi.fn() }),
}));

import { InboxView } from '../InboxView';

describe('InboxView async error handling & rollback (V2-M3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rolls back selectedProyectoId when vincularProyecto rejects', async () => {
    mockVincularProyecto.mockRejectedValueOnce(new Error('DB error'));

    render(
      <MemoryRouter>
        <InboxView />
      </MemoryRouter>
    );

    const selectorBtn = document.getElementById('inbox-proyecto-selector-btn')!;
    expect(selectorBtn.textContent).toContain('Portal Clientes');

    fireEvent.click(selectorBtn);
    const secondProjBtn = screen.getByRole('button', { name: /App Interna/i });
    fireEvent.click(secondProjBtn);

    await waitFor(() => {
      expect(mockVincularProyecto).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(document.getElementById('inbox-proyecto-selector-btn')?.textContent).toContain('Portal Clientes');
    });
  });

  it('preserves composer subject and body without unhandled rejection when sendEmail fails via Ctrl+Enter', async () => {
    mockSendEmail.mockRejectedValueOnce(new Error('Send failed'));

    render(
      <MemoryRouter>
        <InboxView />
      </MemoryRouter>
    );

    const subjectInput = screen.getByPlaceholderText(/Asunto del correo/i) as HTMLInputElement;
    const textarea = screen.getByPlaceholderText(/Escribe el cuerpo del correo/i) as HTMLTextAreaElement;

    fireEvent.change(subjectInput, { target: { value: 'Propuesta Q4' } });
    fireEvent.change(textarea, { target: { value: 'Mensaje importante que no debe perderse' } });

    fireEvent.keyDown(textarea, { key: 'Enter', ctrlKey: true });

    await waitFor(() => {
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
    });

    expect(subjectInput.value).toBe('Propuesta Q4');
    expect(textarea.value).toBe('Mensaje importante que no debe perderse');
  });
});
