import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Mensaje } from '../../../types/crm';

const mockRetryEmail = vi.fn().mockResolvedValue({});

const failedMessage: Mensaje = {
  id: 'msg-err-1',
  contacto_id: 'contact-1',
  contacto: {
    id: 'contact-1',
    nombre: 'Sofia Vega',
    email: 'sofia@cliente.com',
    created_at: '2026-11-01T09:00:00Z',
  },
  canal: 'email',
  direccion: 'outbound',
  asunto: 'Presupuesto inicial',
  contenido: 'Hola Sofia, te envío el presupuesto.',
  metadata: {
    asunto: 'Presupuesto inicial',
    to: 'sofia@cliente.com',
    envio_real: false,
    error_entrega: 'RESEND_API_KEY missing',
  },
  created_at: '2026-11-15T12:00:00Z',
};

vi.mock('../../../hooks/useMensajes', () => ({
  useMensajes: () => ({
    conversaciones: [
      {
        contactoId: 'contact-1',
        contacto: failedMessage.contacto,
        proyectoId: null,
        proyecto: null,
        ultimoMensaje: failedMessage,
        totalMensajes: 1,
        pendienteRespuesta: false,
        canales: ['email'],
      },
    ],
    allMensajes: [failedMessage],
    sendEmail: vi.fn(),
    isSendingEmail: false,
    retryEmail: mockRetryEmail,
    isRetryingEmail: false,
    vincularProyecto: vi.fn(),
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({ contactos: [failedMessage.contacto] }),
}));

vi.mock('../../../hooks/usePlantillas', () => ({
  usePlantillas: () => ({ plantillas: [], allPlantillas: [] }),
  renderTemplateText: (text: string) => text,
}));

vi.mock('../../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({ allProyectosYNegocios: [] }),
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

describe('InboxView failed delivery indicator & retry (V2-A3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows failed delivery warning and retry button instead of "Enviado" when envio_real === false', () => {
    render(
      <MemoryRouter>
        <InboxView />
      </MemoryRouter>
    );

    expect(screen.getByText('No enviado')).toBeTruthy();
    expect(screen.getByText('No enviado (fallo de entrega)')).toBeTruthy();
    expect(screen.queryByText('Enviado')).toBeNull();

    const retryBtn = screen.getByRole('button', { name: /Reintentar envío/i });
    fireEvent.click(retryBtn);

    expect(mockRetryEmail).toHaveBeenCalledTimes(1);
    expect(mockRetryEmail).toHaveBeenCalledWith(failedMessage);
  });
});
