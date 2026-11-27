import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { ToastContainer } from '../shared/ToastContainer';
import { QuickCreateModal } from '../shared/QuickCreateModal';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../hooks/useRealtime';
import { ensurePlantillasAutomaticasLoaded } from '../../hooks/usePlantillasAutomaticas';

export function Layout() {
  const location = useLocation();
  const { sidebarCollapsed } = useCRM();
  const { session } = useAuth();
  // Enable Supabase Realtime subscriptions only when an authenticated session is active
  useRealtime(Boolean(session));

  useEffect(() => {
    if (session) {
      void ensurePlantillasAutomaticasLoaded();
    }
  }, [session]);

  const isInbox = location.pathname.startsWith('/inbox');

  return (
    <div className="h-screen overflow-hidden bg-slate-50 dark:bg-[#0b0b0d] text-slate-900 dark:text-zinc-100 flex font-sans antialiased selection:bg-[#ff5500] selection:text-white transition-colors">
      <Sidebar />
      <div
        className={`flex-1 flex flex-col min-w-0 h-full overflow-hidden transition-all duration-200 ${
          sidebarCollapsed ? 'ml-16' : 'ml-56'
        }`}
      >
        <TopHeader />
        <main
          className={`flex-1 min-w-0 min-h-0 flex flex-col ${
            isInbox ? 'p-0 overflow-hidden' : 'p-4 sm:p-6 lg:p-8 overflow-y-auto'
          }`}
        >
          <div className={`w-full min-w-0 flex-1 flex flex-col ${isInbox ? 'h-full min-h-0' : ''}`}>
            <Outlet />
          </div>
        </main>
      </div>

      <ToastContainer />
      <QuickCreateModal />
    </div>
  );
}
