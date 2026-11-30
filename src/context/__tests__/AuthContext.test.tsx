import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let authStateCallback: ((event: string, session: unknown) => void) | null = null;
const mockSignOut = vi.fn();
const mockGetSession = vi.fn();
const mockPerfilMaybeSingle = vi.fn();

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  missingSupabaseEnvVars: [],
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      signOut: () => mockSignOut(),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        authStateCallback = cb;
        return {
          data: {
            subscription: {
              unsubscribe: vi.fn(),
            },
          },
        };
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => mockPerfilMaybeSingle(),
        }),
      }),
    }),
  },
}));

import {
  ACCOUNT_NOT_REGISTERED_MESSAGE,
  CRM_DATA_STORAGE_KEYS,
} from '../authStorage';
import { AuthProvider, useAuth } from '../AuthContext';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { soundEffects } from '../../lib/audioNotification';

function TestConsumer() {
  const {
    user,
    rol,
    isAdmin,
    isAgent,
    isViewer,
    canWrite,
    canDeleteRecord,
    authBlockError,
    authBlockDetail,
    signOut,
  } = useAuth();
  return (
    <div>
      <span data-testid="user-email">{user?.email || 'anon'}</span>
      <span data-testid="user-rol">{rol || 'none'}</span>
      <span data-testid="flags">
        {`${isAdmin}:${isAgent}:${isViewer}:${canWrite}:${canDeleteRecord('u1')}:${canDeleteRecord('other')}`}
      </span>
      <span data-testid="block-error">{authBlockError || 'ok'}</span>
      <span data-testid="block-detail">{authBlockDetail || 'none'}</span>
      <button onClick={() => signOut()}>Cerrar sesión</button>
    </div>
  );
}

describe('AuthContext (V2-A1, D-02.1, D-02.3)', () => {
  beforeEach(() => {
    localStorage.clear();
    authStateCallback = null;
    mockSignOut.mockReset().mockResolvedValue({ error: null });
    mockGetSession.mockReset().mockResolvedValue({
      data: {
        session: {
          access_token: 'tok',
          user: { id: 'u1', email: 'admin@syntx.io' },
        },
      },
      error: null,
    });
    mockPerfilMaybeSingle.mockReset().mockResolvedValue({
      data: {
        id: 'u1',
        email: 'admin@syntx.io',
        nombre_completo: 'Admin SYNTX',
        rol: 'admin',
      },
      error: null,
    });
  });

  it('clears React Query cache and all CRM data keys from localStorage on signOut while preserving UI preferences', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['contactos'], [{ id: 'c1', nombre: 'Secreto' }]);
    queryClient.setQueryData(['negocios'], [{ id: 'n1', nombre_proyecto: 'Confidencial' }]);

    for (const key of CRM_DATA_STORAGE_KEYS) {
      localStorage.setItem(key, JSON.stringify([{ sensitive: true }]));
    }
    localStorage.setItem('crm_theme', 'light');
    localStorage.setItem('crm_sidebar_collapsed', 'true');

    const closeSoundSpy = vi.spyOn(soundEffects, 'close');

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-email').textContent).toBe('admin@syntx.io');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => {
      expect(screen.getByTestId('user-email').textContent).toBe('anon');
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(closeSoundSpy).toHaveBeenCalled();
    expect(queryClient.getQueryData(['contactos'])).toBeUndefined();
    expect(queryClient.getQueryData(['negocios'])).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

    for (const key of CRM_DATA_STORAGE_KEYS) {
      expect(localStorage.getItem(key)).toBeNull();
    }
    expect(localStorage.getItem('crm_theme')).toBe('light');
    expect(localStorage.getItem('crm_sidebar_collapsed')).toBe('true');
    closeSoundSpy.mockRestore();
  });

  it('clears React Query cache and CRM localStorage keys when SIGNED_OUT auth event fires', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['mensajes'], [{ id: 'm1', contenido: 'Privado' }]);
    localStorage.setItem('crm_mensajes_cache_v1', '[{"id":"m1"}]');
    localStorage.setItem('crm_read_notifications_ids_v1', '["notif-1"]');

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-email').textContent).toBe('admin@syntx.io');
    });

    act(() => {
      authStateCallback?.('SIGNED_OUT', null);
    });

    await waitFor(() => {
      expect(screen.getByTestId('user-email').textContent).toBe('anon');
    });

    expect(queryClient.getQueryData(['mensajes'])).toBeUndefined();
    expect(localStorage.getItem('crm_mensajes_cache_v1')).toBeNull();
    expect(localStorage.getItem('crm_read_notifications_ids_v1')).toBeNull();
  });

  it('exposes role flags and own-only delete helper for admin, agent, and viewer (D-02.1)', async () => {
    const queryClient = new QueryClient();
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-rol').textContent).toBe('admin');
    });
    expect(screen.getByTestId('flags').textContent).toBe('true:false:false:true:true:true');

    mockGetSession.mockResolvedValue({
      data: { session: { access_token: 'tok-ag', user: { id: 'u1', email: 'agent@syntx.io' } } },
      error: null,
    });
    mockPerfilMaybeSingle.mockResolvedValue({
      data: { id: 'u1', email: 'agent@syntx.io', rol: 'agent' },
      error: null,
    });

    act(() => {
      authStateCallback?.('SIGNED_IN', {
        access_token: 'tok-ag',
        user: { id: 'u1', email: 'agent@syntx.io' },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('user-rol').textContent).toBe('agent');
    });
    // agent: canWrite=true, canDeleteRecord('u1')=true, canDeleteRecord('other')=false
    expect(screen.getByTestId('flags').textContent).toBe('false:true:false:true:true:false');

    mockPerfilMaybeSingle.mockResolvedValue({
      data: { id: 'u1', email: 'viewer@syntx.io', rol: 'viewer' },
      error: null,
    });

    act(() => {
      authStateCallback?.('SIGNED_IN', {
        access_token: 'tok-vw',
        user: { id: 'u1', email: 'viewer@syntx.io' },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('user-rol').textContent).toBe('viewer');
    });
    expect(screen.getByTestId('flags').textContent).toBe('false:false:true:false:false:false');

    rerender(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      </QueryClientProvider>
    );
  });

  it('blocks access and signs out immediately when authenticated user has no row in perfiles (D-02.3)', async () => {
    const queryClient = new QueryClient();
    localStorage.setItem('crm_contactos_cache_v1', '[{"id":"c1"}]');
    mockPerfilMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockSignOut.mockImplementation(async () => {
      authStateCallback?.('SIGNED_OUT', null);
      return { error: null };
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <Routes>
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <div data-testid="private-area">Panel Privado</div>
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<TestConsumer />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('block-error').textContent).toBe(ACCOUNT_NOT_REGISTERED_MESSAGE);
    });

    expect(screen.getByTestId('block-detail').textContent).toContain('public.perfiles');
    expect(screen.queryByTestId('private-area')).toBeNull();
    expect(screen.getByTestId('user-email').textContent).toBe('anon');
    expect(screen.getByTestId('user-rol').textContent).toBe('none');
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('crm_contactos_cache_v1')).toBeNull();
  });

  it('exposes exact Supabase query diagnostic in authBlockDetail when perfiles query fails', async () => {
    const queryClient = new QueryClient();
    mockPerfilMaybeSingle.mockResolvedValue({
      data: null,
      error: { code: '42P01', message: 'relation "public.perfiles" does not exist' },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('block-detail').textContent).toContain(
        'relation "public.perfiles" does not exist (42P01)'
      );
    });
  });
});
