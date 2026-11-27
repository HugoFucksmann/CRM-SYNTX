import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CRMProvider } from './context/CRMContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/layout/Layout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { isSupabaseConfigured, missingSupabaseEnvVars } from './lib/supabaseClient';
import { AlertTriangle, KeyRound } from 'lucide-react';

// Lazy-loaded Pages
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const EmpresasPage = lazy(() => import('./pages/EmpresasPage').then(m => ({ default: m.EmpresasPage })));
const ContactosPage = lazy(() => import('./pages/ContactosPage').then(m => ({ default: m.ContactosPage })));
const ContactoDetallePage = lazy(() => import('./pages/ContactoDetallePage').then(m => ({ default: m.ContactoDetallePage })));
const PipelineVentasPage = lazy(() => import('./pages/PipelineVentasPage').then(m => ({ default: m.PipelineVentasPage })));
const PipelineDesarrolloPage = lazy(() => import('./pages/PipelineDesarrolloPage').then(m => ({ default: m.PipelineDesarrolloPage })));
const NegocioDetallePage = lazy(() => import('./pages/NegocioDetallePage').then(m => ({ default: m.NegocioDetallePage })));
const InboxPage = lazy(() => import('./pages/InboxPage').then(m => ({ default: m.InboxPage })));
const AgendaPage = lazy(() => import('./pages/AgendaPage').then(m => ({ default: m.AgendaPage })));
const TareasPage = lazy(() => import('./pages/TareasPage').then(m => ({ default: m.TareasPage })));
const PlantillasPage = lazy(() => import('./pages/PlantillasPage').then(m => ({ default: m.PlantillasPage })));
const DocumentosPage = lazy(() => import('./pages/DocumentosPage').then(m => ({ default: m.DocumentosPage })));
const NotasPage = lazy(() => import('./pages/NotasPage').then(m => ({ default: m.NotasPage })));
const ActividadesPage = lazy(() => import('./pages/ActividadesPage').then(m => ({ default: m.ActividadesPage })));
const AnaliticasPage = lazy(() => import('./pages/AnaliticasPage').then(m => ({ default: m.AnaliticasPage })));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <div className="w-7 h-7 rounded-full border-2 border-[#ff5500] border-t-transparent animate-spin" />
        <span className="text-xs text-slate-500 dark:text-zinc-400">Cargando módulo...</span>
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      staleTime: 1000 * 5, // 5 seconds
      gcTime: 1000 * 60 * 10, // 10 minutes garbage collection
      retry: 1,
    },
  },
});

function SupabaseConfigRequiredScreen() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0b0d] text-slate-900 dark:text-white flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white dark:bg-[#111114] border border-amber-500/30 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight">Configuración de Supabase requerida</h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
              No se detectaron credenciales válidas de Supabase en las variables de entorno del cliente. Por seguridad, no se usan credenciales por defecto.
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-[#141417] border border-slate-200 dark:border-[#1f222c] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200">
            <KeyRound className="w-3.5 h-3.5 text-[#ff5500]" />
            <span>Variables faltantes o inválidas:</span>
          </div>
          <ul className="text-xs text-rose-600 dark:text-rose-400 space-y-1 pl-1">
            {missingSupabaseEnvVars.map(v => (
              <li key={v}>• {v}</li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
          Define estas variables en tu archivo <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#18181c] text-2xs">.env</code> (tomando como base <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#18181c] text-2xs">.env.example</code>) o en las variables de entorno de tu plataforma de despliegue y recarga la aplicación.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  if (!isSupabaseConfigured) {
    return (
      <ErrorBoundary>
        <SupabaseConfigRequiredScreen />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <CRMProvider>
              <BrowserRouter>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/" element={
                      <ProtectedRoute>
                        <Layout />
                      </ProtectedRoute>
                    }>
                      <Route index element={<DashboardPage />} />
                      <Route path="empresas" element={<EmpresasPage />} />
                      <Route path="contactos" element={<ContactosPage />} />
                      <Route path="contactos/:id" element={<ContactoDetallePage />} />
                      <Route path="pipeline-ventas" element={<PipelineVentasPage />} />
                      <Route path="pipeline-desarrollo" element={<PipelineDesarrolloPage />} />
                      <Route path="negocios/:id" element={<NegocioDetallePage />} />
                      <Route path="proyectos/:id" element={<NegocioDetallePage />} />
                      <Route path="inbox" element={<InboxPage />} />
                      <Route path="agenda" element={<AgendaPage />} />
                      <Route path="tareas" element={<TareasPage />} />
                      <Route path="notas" element={<NotasPage />} />
                      <Route path="plantillas" element={<PlantillasPage />} />
                      <Route path="documentos" element={<DocumentosPage />} />
                      <Route path="actividades" element={<ActividadesPage />} />
                      <Route path="timeline" element={<Navigate to="/actividades" replace />} />
                      <Route path="analiticas" element={<AnaliticasPage />} />
                      <Route path="sla" element={<Navigate to="/analiticas?tab=sla" replace />} />
                      <Route path="charts" element={<Navigate to="/analiticas" replace />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </CRMProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
