import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FolderOpen } from 'lucide-react';
import { ConfirmationModal } from '../ConfirmationModal';
import { EmptyState, LoadingSkeleton } from '../EmptyState';
import { StageGateModal } from '../../negocios/StageGateModal';
import { PlantillasAutomaticasTab } from '../../plantillas/PlantillasAutomaticasTab';
import { NotificationCenter } from '../../notifications/NotificationCenter';
import { PDFPreviewModal } from '../../documentos/PDFPreviewModal';

vi.mock('../../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({
    documentos: [],
    allDocumentos: [],
    isLoading: false,
  }),
}));

vi.mock('../../../hooks/usePlantillasAutomaticas', () => ({
  usePlantillasAutomaticas: () => ({
    plantillas: [],
    allPlantillas: [],
    savePlantillaAutomatica: vi.fn(),
    isSaving: false,
    resetPlantillasAutomaticas: vi.fn(),
    isResetting: false,
    toggleActiva: vi.fn(),
    toggleTareaActiva: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: [],
    allContactos: [],
    isLoading: false,
  }),
}));

vi.mock('../../../hooks/useNegocios', () => ({
  useNegocios: () => ({
    negocios: [],
    allNegocios: [],
    isLoading: false,
  }),
}));

vi.mock('../../../hooks/useNotifications', () => ({
  useNotifications: () => ({
    alertas: [
      {
        id: 'alert-1',
        tipo: 'tarea_hoy',
        prioridad: 'alta',
        titulo: 'Llamar cliente',
        descripcion: 'Seguimiento comercial',
        fecha: '2026-11-19T12:00:00.000Z',
        leida: false,
        link: '/tareas',
        metadata: {
          tareaId: 't-1',
          linkVideollamada: 'https://meet.google.com/abc-defg-hij',
        },
      },
    ],
    unreadCount: 1,
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    clearAllNotifications: vi.fn(),
    toggleComplete: vi.fn(),
  }),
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

vi.mock('../../../context/ToastContext', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}));

describe('Light/dark theme Tailwind variants (V2-B1)', () => {
  it('renders ConfirmationModal with light background and dark: variant', () => {
    const { container } = render(
      <ConfirmationModal
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        title="Confirmar acción"
        message="Detalle de prueba"
      />
    );
    const html = container.innerHTML;
    // Superficie y borde salen de los tokens de paleta (index.css), que cambian solos con el tema
    expect(html).toContain('bg-surface');
    expect(html).toContain('border-line');
    expect(html).not.toContain('bg-white');
    expect(html).toContain('text-slate-900');
    expect(html).toContain('dark:text-white');
  });

  it('renders EmptyState and LoadingSkeleton with light/dark pairs', () => {
    const { container: emptyContainer } = render(
      <EmptyState icon={FolderOpen} title="Sin datos" description="Nada por aquí" />
    );
    expect(emptyContainer.innerHTML).toContain('bg-inset/80');
    expect(emptyContainer.innerHTML).toContain('dark:bg-surface/40');

    const { container: skeletonContainer } = render(<LoadingSkeleton count={1} type="card" />);
    expect(skeletonContainer.innerHTML).toContain('bg-surface');
    expect(skeletonContainer.innerHTML).toContain('dark:bg-surface/60');
  });

  it('renders StageGateModal with light-mode surface classes paired with dark: variants', () => {
    const { container } = render(
      <StageGateModal
        isOpen={true}
        onClose={vi.fn()}
        negocio={{
          id: 'n-1',
          nombre_proyecto: 'CRM Web',
          etapa: 'consulta',
          valor: 1000,
          valor_estimado: 1000,
          moneda: 'USD',
          created_at: '2026-11-18T10:00:00.000Z',
        }}
        targetEtapa="propuesta_presupuesto"
        sourceEtapa="consulta"
        allContactos={[]}
        onConfirm={vi.fn()}
      />
    );
    const html = container.innerHTML;
    expect(html).toContain('bg-surface dark:bg-page');
    expect(html).toContain('border-line');
    expect(html).not.toMatch(/dark:bg-\[#/);
    expect(html).toContain('text-slate-900 dark:text-white');
  });

  it('renders PlantillasAutomaticasTab banner and NotificationCenter action badges with light/dark classes', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { container: tabContainer } = render(
      <QueryClientProvider client={queryClient}>
        <PlantillasAutomaticasTab />
      </QueryClientProvider>
    );
    expect(tabContainer.innerHTML).toContain('bg-surface');
    expect(tabContainer.innerHTML).toContain('border-line');
    expect(tabContainer.innerHTML).toContain('text-slate-900 dark:text-white');

    const { container: notifContainer, getByTitle } = render(
      <MemoryRouter>
        <NotificationCenter />
      </MemoryRouter>
    );
    fireEvent.click(getByTitle('Centro de notificaciones y recordatorios'));
    expect(notifContainer.innerHTML).toContain('bg-emerald-50 dark:bg-emerald-950/60');
    expect(notifContainer.innerHTML).toContain('bg-purple-50 dark:bg-purple-950/60');
  });

  it('renders PDFPreviewModal sheet with bg-zinc-50 and text-zinc-900 rather than bg-surface', () => {
    const { container } = render(
      <PDFPreviewModal
        isOpen={true}
        onClose={vi.fn()}
        documento={{
          id: 'doc-1',
          numero_documento: 'COT-001',
          titulo: 'Propuesta CRM',
          tipo: 'cotizacion',
          moneda: 'USD',
          subtotal: 300,
          total: 300,
          descuento_porcentaje: 0,
          estado: 'enviado',
          fecha_emision: '2026-11-20',
          created_at: '2026-11-20T00:00:00Z',
          items: [
            { id: 'it-1', descripcion: 'Diseño', cantidad: 1, precio_unitario: 100, total: 100 },
            { id: 'it-2', descripcion: 'Backend', cantidad: 1, precio_unitario: 200, total: 200 },
          ],
        }}
      />
    );
    const sheet = container.querySelector('.max-w-2xl');
    expect(sheet).not.toBeNull();
    expect(sheet?.className).toContain('bg-zinc-50');
    expect(sheet?.className).toContain('text-zinc-900');
    expect(sheet?.className).not.toContain('bg-surface');
    expect(container.innerHTML).toContain('bg-zinc-100/80');
  });
});
