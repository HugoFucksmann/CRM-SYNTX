import React, { useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { GlobalSearch } from '../search/GlobalSearch';
import { NotificationCenter } from '../notifications/NotificationCenter';
import { LogOut, User } from 'lucide-react';

function getPageTitle(path: string) {
  if (path === '/') return { tag: '01', title: 'Dashboard General', subtitle: 'Métricas clave y flujo operativo' };
  if (path.startsWith('/empresas')) return { tag: '02', title: 'Empresas', subtitle: 'Directorio corporativo B2B y cuentas vinculadas' };
  if (path.startsWith('/contactos/')) return { tag: '03', title: 'Detalle de Contacto', subtitle: 'Ficha 360° e historial del cliente' };
  if (path.startsWith('/contactos')) return { tag: '03', title: 'Contactos', subtitle: 'Directorio unificado de prospectos y clientes' };
  if (path.startsWith('/pipeline-ventas')) return { tag: '04', title: 'Pipeline Ventas', subtitle: 'Oportunidades comerciales y cotizaciones' };
  if (path.startsWith('/negocios/')) return { tag: '04', title: 'Detalle de Oportunidad', subtitle: 'Ficha comercial, documentos y seguimiento' };
  if (path.startsWith('/pipeline-desarrollo')) return { tag: '05', title: 'Pipeline Desarrollo', subtitle: 'Proyectos activos, entregas y soporte' };
  if (path.startsWith('/proyectos/')) return { tag: '05', title: 'Detalle de Proyecto', subtitle: 'Ficha técnica, entregables y evolución' };
  if (path.startsWith('/inbox')) return { tag: '06', title: 'Inbox & Comunicaciones', subtitle: 'Email (Resend) y registro de llamadas' };
  if (path.startsWith('/agenda')) return { tag: '07', title: 'Agenda', subtitle: 'Reuniones y videollamadas' };
  if (path.startsWith('/tareas')) return { tag: '08', title: 'Tareas', subtitle: 'Seguimiento de compromisos y entregas' };
  if (path.startsWith('/notas')) return { tag: '09', title: 'Notas & Llamadas', subtitle: 'Bitácora interna y acuerdos telefónicos' };
  if (path.startsWith('/plantillas')) return { tag: '10', title: 'Plantillas', subtitle: 'Mensajes predefinidos y automatizaciones' };
  if (path.startsWith('/documentos')) return { tag: '11', title: 'Cotizaciones & Docs', subtitle: 'Presupuestos, contratos y PDFs' };
  if (path.startsWith('/actividades')) return { tag: '12', title: 'Timeline 360°', subtitle: 'Línea de tiempo unificada y auditoría de eventos' };
  if (path.startsWith('/analiticas') || path.startsWith('/charts')) return { tag: '13', title: 'Analíticas', subtitle: 'Embudos de conversión y panel SLA' };
  return { tag: '00', title: 'SYNTX CRM', subtitle: 'Workspace' };
}

export const TopHeader = React.memo(function TopHeader() {
  const location = useLocation();
  const { user, signOut } = useAuth();

  const { title, subtitle } = useMemo(() => getPageTitle(location.pathname), [location.pathname]);
  const handleSignOut = useCallback(() => {
    void signOut();
  }, [signOut]);

  return (
    <header className="h-12 border-b border-line bg-surface/90 dark:bg-page/90 backdrop-blur-md sticky top-0 z-30 px-3 sm:px-4 flex items-center justify-between gap-3">
      {/* Title */}
      <div className="min-w-0 shrink-0">
        <h1 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight leading-none truncate max-w-[160px] sm:max-w-[240px]">
          {title}
        </h1>
        <p className="text-3xs text-slate-500 dark:text-muted hidden xl:block leading-tight mt-0.5 truncate max-w-[260px]">
          {subtitle}
        </p>
      </div>

      {/* Global Search */}
      <div className="flex-1 max-w-sm md:max-w-md lg:max-w-lg mx-1 sm:mx-2">
        <GlobalSearch />
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <NotificationCenter />

        <div className="hidden md:flex items-center gap-2 pl-2 ml-1 border-l border-line">
          <div className="w-6 h-6 rounded-full bg-raised dark:bg-inset flex items-center justify-center text-slate-500 dark:text-zinc-400">
            <User className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs text-slate-600 dark:text-zinc-400 truncate max-w-[140px]">{user?.email}</span>
        </div>

        <button
          onClick={handleSignOut}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="flex items-center justify-center w-7 h-7 text-slate-400 dark:text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised dark:hover:bg-surface-hover rounded-md cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
});
