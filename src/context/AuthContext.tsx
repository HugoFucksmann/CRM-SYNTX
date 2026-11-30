import React, { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';
import { Session, User } from '@supabase/supabase-js';
import { clearPlantillasAutomaticasMemory } from '../hooks/usePlantillasAutomaticas';
import { clearAutomationLogsMemory } from '../lib/automations';
import { soundEffects } from '../lib/audioNotification';
import {
  ACCOUNT_NOT_REGISTERED_MESSAGE,
  PROFILE_VERIFICATION_ERROR_MESSAGE,
  purgeLegacyPiiStorage,
  clearCrmClientStorage,
} from './authStorage';
import type { Perfil } from '../types/crm';

export type UserRole = 'admin' | 'agent' | 'viewer';

function normalizeUserRole(value: unknown): UserRole | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'admin' || normalized === 'agent' || normalized === 'viewer') {
    return normalized;
  }
  return null;
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  perfil: Perfil | null;
  rol: UserRole | null;
  isAdmin: boolean;
  isAgent: boolean;
  isViewer: boolean;
  canWrite: boolean;
  canDeleteRecord: (createdBy?: string | null) => boolean;
  loading: boolean;
  isPasswordRecovery: boolean;
  authBlockError: string | null;
  authBlockDetail: string | null;
  clearAuthBlockError: () => void;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useContext(QueryClientContext);
  const queryClientRef = useRef(queryClient);
  useEffect(() => {
    queryClientRef.current = queryClient;
  }, [queryClient]);

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authBlockError, setAuthBlockError] = useState<string | null>(null);
  const [authBlockDetail, setAuthBlockDetail] = useState<string | null>(null);

  const authRequestIdRef = useRef(0);
  const blockingSignOutRef = useRef(false);

  const clearClientData = useCallback(() => {
    queryClientRef.current?.clear();
    clearCrmClientStorage();
    clearPlantillasAutomaticasMemory();
    clearAutomationLogsMemory();
    soundEffects.close();
  }, []);

  const applySession = useCallback(
    async (nextSession: Session | null, isMountedRef: { current: boolean }) => {
      const requestId = ++authRequestIdRef.current;

      if (!nextSession?.user) {
        if (!isMountedRef.current) return;
        setSession(null);
        setUser(null);
        setPerfil(null);
        setLoading(false);
        return;
      }

      try {
        const { data: perfilData, error: perfilError } = await supabase
          .from('perfiles')
          .select('*')
          .eq('id', nextSession.user.id)
          .maybeSingle();

        if (!isMountedRef.current || requestId !== authRequestIdRef.current) return;

        const validRole = normalizeUserRole(perfilData?.rol);

        // D-02.3: si pasa el login de Auth pero no existe fila válida en perfiles, bloquear acceso
        if (perfilError || !perfilData || !validRole) {
          blockingSignOutRef.current = true;
          clearClientData();
          setIsPasswordRecovery(false);
          setSession(null);
          setUser(null);
          setPerfil(null);
          setAuthBlockError(
            perfilError ? PROFILE_VERIFICATION_ERROR_MESSAGE : ACCOUNT_NOT_REGISTERED_MESSAGE
          );
          if (perfilError) {
            const errCode = (perfilError as { code?: string }).code;
            const errMsg = perfilError.message || 'Error consultando public.perfiles';
            setAuthBlockDetail(errCode ? `${errMsg} (${errCode})` : errMsg);
          } else if (!perfilData) {
            setAuthBlockDetail(
              'El usuario inició sesión en Supabase Auth, pero no tiene una fila con su UUID en public.perfiles. Ejecutá supabase/schema.sql en el SQL Editor de Supabase.'
            );
          } else {
            setAuthBlockDetail(
              'La fila en public.perfiles no tiene un rol válido (admin, agent o viewer).'
            );
          }
          setLoading(false);
          try {
            await supabase.auth.signOut();
          } catch {
            blockingSignOutRef.current = false;
          }
          return;
        }

        setAuthBlockError(null);
        setAuthBlockDetail(null);
        setSession(nextSession);
        setUser(nextSession.user);
        setPerfil({ ...perfilData, rol: validRole });
        setLoading(false);
      } catch (err: unknown) {
        if (!isMountedRef.current || requestId !== authRequestIdRef.current) return;
        blockingSignOutRef.current = true;
        clearClientData();
        setIsPasswordRecovery(false);
        setSession(null);
        setUser(null);
        setPerfil(null);
        setAuthBlockError(PROFILE_VERIFICATION_ERROR_MESSAGE);
        setAuthBlockDetail(err instanceof Error ? err.message : null);
        setLoading(false);
        try {
          await supabase.auth.signOut();
        } catch {
          blockingSignOutRef.current = false;
        }
      }
    },
    [clearClientData]
  );

  useEffect(() => {
    purgeLegacyPiiStorage();
    const isMountedRef = { current: true };

    const timeoutId = setTimeout(() => {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }, 5000);

    supabase.auth
      .getSession()
      .then(async ({ data: { session: initialSession }, error }) => {
        if (!isMountedRef.current) return;
        clearTimeout(timeoutId);
        if (error) {
          console.warn('Supabase session check error:', error.message);
        }
        await applySession(initialSession ?? null, isMountedRef);
      })
      .catch(err => {
        if (!isMountedRef.current) return;
        clearTimeout(timeoutId);
        console.warn('Auth check network error:', err);
        setSession(null);
        setUser(null);
        setPerfil(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMountedRef.current) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        authRequestIdRef.current += 1;
        setIsPasswordRecovery(false);
        clearClientData();
        setSession(null);
        setUser(null);
        setPerfil(null);
        if (blockingSignOutRef.current) {
          blockingSignOutRef.current = false;
        } else {
          setAuthBlockError(null);
          setAuthBlockDetail(null);
        }
        setLoading(false);
        return;
      }

      if (event === 'SIGNED_IN') {
        blockingSignOutRef.current = false;
      }

      void applySession(nextSession ?? null, isMountedRef);
    });

    return () => {
      isMountedRef.current = false;
      clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, [applySession, clearClientData]);

  const signOut = useCallback(async () => {
    authRequestIdRef.current += 1;
    blockingSignOutRef.current = false;
    setIsPasswordRecovery(false);
    setAuthBlockError(null);
    setAuthBlockDetail(null);
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignorar error de red al cerrar sesión localmente
    }
    clearClientData();
    setSession(null);
    setUser(null);
    setPerfil(null);
  }, [clearClientData]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const clearAuthBlockError = useCallback(() => {
    setAuthBlockError(null);
    setAuthBlockDetail(null);
  }, []);

  const rol = normalizeUserRole(perfil?.rol);
  const isAdmin = rol === 'admin';
  const isAgent = rol === 'agent';
  const isViewer = rol === 'viewer';
  const canWrite = isAdmin || isAgent;

  const canDeleteRecord = useCallback(
    (createdBy?: string | null): boolean => {
      if (!user || !rol) return false;
      if (rol === 'admin') return true;
      if (rol === 'agent') {
        return Boolean(createdBy && createdBy === user.id);
      }
      return false;
    },
    [user, rol]
  );

  const value = useMemo<AuthContextType>(
    () => ({
      session,
      user,
      perfil,
      rol,
      isAdmin,
      isAgent,
      isViewer,
      canWrite,
      canDeleteRecord,
      loading,
      isPasswordRecovery,
      authBlockError,
      authBlockDetail,
      clearAuthBlockError,
      clearPasswordRecovery,
      signOut,
    }),
    [
      session,
      user,
      perfil,
      rol,
      isAdmin,
      isAgent,
      isViewer,
      canWrite,
      canDeleteRecord,
      loading,
      isPasswordRecovery,
      authBlockError,
      authBlockDetail,
      clearAuthBlockError,
      clearPasswordRecovery,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
