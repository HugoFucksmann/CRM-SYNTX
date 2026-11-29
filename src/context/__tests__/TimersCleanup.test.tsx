import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUpdateUser = vi.fn();
const mockClearPasswordRecovery = vi.fn();
const mockToastSuccess = vi.fn();

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    auth: {
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      resetPasswordForEmail: vi.fn(),
      signInWithPassword: vi.fn(),
    },
  },
}));

vi.mock('../AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'admin@syntx.io' },
    loading: false,
    isPasswordRecovery: true,
    clearPasswordRecovery: mockClearPasswordRecovery,
  }),
}));

vi.mock('../../hooks/useRealtime', () => ({
  useRealtimeStatus: () => ({
    status: 'SUBSCRIBED',
    lastEventTime: null,
    lastEventTable: null,
    eventsCount: 0,
  }),
}));

vi.mock('../../hooks/usePlantillasAutomaticas', () => ({
  usePlantillasAutomaticas: () => ({
    plantillas: [
      {
        id: 'tpl-1',
        pipeline: 'ventas',
        etapa: 'consulta',
        nombreEtapa: 'Consulta',
        disparador: 'Al ingresar',
        asunto: 'Hola {{nombre}}',
        contenido: 'Contenido de prueba',
        activa: true,
        tarea_activa: true,
        tarea_titulo: 'Contactar',
        tarea_prioridad: 'alta',
        tarea_dias_vencimiento: 2,
      },
    ],
    allPlantillas: [
      {
        id: 'tpl-1',
        pipeline: 'ventas',
        etapa: 'consulta',
        nombreEtapa: 'Consulta',
        disparador: 'Al ingresar',
        asunto: 'Hola {{nombre}}',
        contenido: 'Contenido de prueba',
        activa: true,
        tarea_activa: true,
      },
    ],
    savePlantillaAutomatica: vi.fn(),
    isSaving: false,
    resetPlantillasAutomaticas: vi.fn(),
    isResetting: false,
    toggleActiva: vi.fn(),
    toggleTareaActiva: vi.fn(),
  }),
}));

vi.mock('../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: [],
  }),
}));

import { ToastProvider, useToast, useToastState } from '../ToastContext';
import { RealtimeIndicator } from '../../components/layout/RealtimeIndicator';
import { LoginPage } from '../../pages/LoginPage';
import { PlantillasAutomaticasTab } from '../../components/plantillas/PlantillasAutomaticasTab';

function ToastHarness() {
  const toasts = useToastState();
  const { showToast, removeToast } = useToast();
  return (
    <div>
      <span data-testid="toast-count">{toasts.length}</span>
      <button onClick={() => showToast('Hola', 'info', undefined, 3000)}>Add</button>
      {toasts[0] && <button onClick={() => removeToast(toasts[0].id)}>Dismiss</button>}
    </div>
  );
}

describe('Timers cleanup on unmount (V2-M2)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ToastProvider clears pending auto-dismiss timers on unmount and on manual removeToast', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { unmount } = render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
    expect(vi.getTimerCount()).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByTestId('toast-count').textContent).toBe('0');
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('PlantillasAutomaticasTab clears copy reset timer on consecutive clicks and unmount', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <PlantillasAutomaticasTab />
        </ToastProvider>
      </QueryClientProvider>
    );

    const copyBtn = screen.getByRole('button', { name: /Copiar Email/i });
    fireEvent.click(copyBtn);
    const clearCallsBeforeSecondClick = clearSpy.mock.calls.length;

    // Clicking again clears the previous copy timer before scheduling a new one
    fireEvent.click(screen.getByRole('button', { name: /Copiado/i }));
    expect(clearSpy.mock.calls.length).toBeGreaterThan(clearCallsBeforeSecondClick);

    const clearCallsBeforeUnmount = clearSpy.mock.calls.length;
    unmount();
    // Unmount clears the active copy timer + active toast timers
    expect(clearSpy.mock.calls.length).toBeGreaterThanOrEqual(clearCallsBeforeUnmount + 3);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('RealtimeIndicator clears sync timer on unmount before 500ms expires', async () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <RealtimeIndicator />
        </ToastProvider>
      </QueryClientProvider>
    );

    fireEvent.click(document.getElementById('realtime-status-badge')!);
    const syncBtn = screen.getByRole('button', { name: /Refrescar Caché General/i });
    await act(async () => {
      fireEvent.click(syncBtn);
    });

    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it('LoginPage clears password recovery redirect timer if unmounted early', async () => {
    mockUpdateUser.mockResolvedValue({ error: null });

    const { unmount } = render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'secret123' } });

    await act(async () => {
      fireEvent.submit(screen.getByRole('button', { name: 'Guardar nueva contraseña' }).closest('form')!);
    });

    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'secret123' });
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(mockClearPasswordRecovery).not.toHaveBeenCalled();
  });
});
