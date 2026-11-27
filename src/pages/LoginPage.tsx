import React, { useState, useRef, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Lock, Mail, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LoginPage = () => {
  const {
    user,
    perfil,
    loading: authLoading,
    isPasswordRecovery,
    clearPasswordRecovery,
    authBlockError,
    authBlockDetail,
    clearAuthBlockError,
  } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isResetMode, setIsResetMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const recoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (recoveryTimerRef.current) {
        clearTimeout(recoveryTimerRef.current);
      }
    };
  }, []);

  // Define where to redirect after login (default to dashboard, strictly prevent /login loop)
  const rawFrom = location.state?.from?.pathname || (typeof location.state?.from === 'string' ? location.state.from : null);
  const from = rawFrom && rawFrom !== '/login' && !rawFrom.startsWith('/login') ? rawFrom : "/";

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0b0b0d] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#ff5500] animate-spin" />
      </div>
    );
  }

  if (user && perfil && !isPasswordRecovery) {
    return <Navigate to={from} replace />;
  }

  const activeError = error || authBlockError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    clearAuthBlockError?.();
    setSuccessMsg(null);

    try {
      if (isPasswordRecovery) {
        if (newPassword.length < 6) {
          throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
        }
        if (newPassword !== confirmPassword) {
          throw new Error('Las contraseñas no coinciden.');
        }
        const { error: updateError } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updateError) {
          throw updateError;
        }
        setSuccessMsg('Contraseña actualizada correctamente. Redirigiendo...');
        setNewPassword('');
        setConfirmPassword('');
        if (recoveryTimerRef.current) {
          clearTimeout(recoveryTimerRef.current);
        }
        recoveryTimerRef.current = setTimeout(() => {
          recoveryTimerRef.current = null;
          clearPasswordRecovery();
        }, 1200);
      } else if (isResetMode) {
        const cleanEmail = email.trim();
        if (!cleanEmail) {
          throw new Error('Ingresa tu correo electrónico para enviarte el enlace de recuperación.');
        }
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/login`,
        });
        if (resetError) {
          throw resetError;
        }
        setSuccessMsg('Si tu correo está registrado, recibirás un enlace para restablecer tu contraseña.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          throw error;
        }
      }
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : '';
      const lowerMsg = rawMsg.toLowerCase();
      let friendlyMsg = rawMsg;

      if (lowerMsg.includes('email not confirmed')) {
        friendlyMsg =
          'Tu correo aún no está confirmado en Supabase Auth. Confirmalo en Authentication → Users (o habilitá Auto Confirm) e intentá de nuevo.';
      } else if (lowerMsg.includes('invalid login credentials')) {
        friendlyMsg =
          'Credenciales inválidas. Verificá tu correo y contraseña, y que el usuario pertenezca al mismo proyecto Supabase configurado en .env.';
      }

      setError(
        friendlyMsg ||
          (isPasswordRecovery
            ? 'No se pudo actualizar la contraseña.'
            : isResetMode
              ? 'No se pudo enviar el correo de recuperación.'
              : 'Error al iniciar sesión. Verifica tu correo y contraseña.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0b0d] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="grid grid-cols-2 gap-[3px] w-6 h-6" aria-hidden="true">
            <div className="bg-[#ff5500] rounded-[2px]" />
            <div className="bg-[#ff5500] rounded-[2px] opacity-60" />
            <div className="bg-[#ff5500] rounded-[2px] opacity-60" />
            <div className="bg-[#ff5500] rounded-[2px]" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
          SYNTX CRM
        </h2>
        <p className="mt-2 text-center text-sm text-slate-500 dark:text-zinc-500">
          {isPasswordRecovery
            ? 'Establece una nueva contraseña para tu cuenta'
            : isResetMode
              ? 'Recupera el acceso a tu cuenta con tu correo electrónico'
              : 'Inicia sesión para acceder a tu panel de control'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-[#111114] py-8 px-4 sm:rounded-2xl sm:px-8 border border-slate-200 dark:border-[#26262c]">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {activeError && (
              <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 p-3 rounded-lg">
                <div className="flex items-start">
                  <div className="flex-shrink-0 mt-0.5">
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  </div>
                  <div className="ml-3 space-y-1">
                    <p className="text-sm text-red-700 dark:text-red-400">{activeError}</p>
                    {!error && authBlockDetail && (
                      <p className="text-xs text-red-600/90 dark:text-red-300/80 break-words">
                        {authBlockDetail}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 p-3 rounded-lg">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-emerald-700 dark:text-emerald-400">{successMsg}</p>
                  </div>
                </div>
              </div>
            )}

            {isPasswordRecovery ? (
              <>
                <div>
                  <label htmlFor="new-password" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                    Nueva contraseña
                  </label>
                  <div className="mt-1.5 relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-4 w-4 text-slate-400 dark:text-zinc-600" />
                    </div>
                    <input
                      id="new-password"
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="focus:ring-1 focus:ring-[#ff5500]/60 focus:border-[#ff5500]/60 block w-full pl-10 sm:text-sm border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 rounded-lg py-2.5 border"
                      placeholder="Mínimo 6 caracteres"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="confirm-password" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                    Confirmar nueva contraseña
                  </label>
                  <div className="mt-1.5 relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-4 w-4 text-slate-400 dark:text-zinc-600" />
                    </div>
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="focus:ring-1 focus:ring-[#ff5500]/60 focus:border-[#ff5500]/60 block w-full pl-10 sm:text-sm border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 rounded-lg py-2.5 border"
                      placeholder="Repite tu nueva contraseña"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="email" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                    Correo electrónico
                  </label>
                  <div className="mt-1.5 relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-4 w-4 text-slate-400 dark:text-zinc-600" />
                    </div>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="focus:ring-1 focus:ring-[#ff5500]/60 focus:border-[#ff5500]/60 block w-full pl-10 sm:text-sm border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 rounded-lg py-2.5 border"
                      placeholder="tu@email.com"
                    />
                  </div>
                </div>

                {!isResetMode && (
                  <div>
                    <label htmlFor="password" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                      Contraseña
                    </label>
                    <div className="mt-1.5 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-4 w-4 text-slate-400 dark:text-zinc-600" />
                      </div>
                      <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="focus:ring-1 focus:ring-[#ff5500]/60 focus:border-[#ff5500]/60 block w-full pl-10 sm:text-sm border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#0b0b0d] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 rounded-lg py-2.5 border"
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="text-sm">
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(prev => !prev);
                        setError(null);
                        clearAuthBlockError?.();
                        setSuccessMsg(null);
                      }}
                      className="text-xs text-slate-500 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      {isResetMode ? '← Volver al inicio de sesión' : '¿Olvidaste tu contraseña?'}
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="space-y-3">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2.5 px-4 rounded-lg text-sm font-medium text-white bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isPasswordRecovery ? (
                  'Guardar nueva contraseña'
                ) : isResetMode ? (
                  'Enviar enlace de recuperación'
                ) : (
                  'Ingresar al sistema'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
