import React, { useMemo, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import { useCRMSidebar, useCRMTheme, useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { useMensajes } from '../../hooks/useMensajes';
import { useTareas } from '../../hooks/useTareas';
import { isTaskOpen } from '../../lib/utils';
import { RealtimeIndicator } from './RealtimeIndicator';
import {
  LayoutDashboard,
  Users,
  Building2,
  Target,
  Code2,
  Inbox,
  CalendarDays,
  CheckSquare,
  Activity,
  BarChart3,
  Wand2,
  FileText,
  StickyNote,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sun,
  Moon,
} from 'lucide-react';

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
};

const STATIC_NAV_SECTIONS: ReadonlyArray<{ label: string | null; items: ReadonlyArray<NavItem> }> = [
  {
    label: null,
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true }],
  },
  {
    label: 'Clientes',
    items: [
      { to: '/empresas', label: 'Empresas', icon: Building2 },
      { to: '/contactos', label: 'Contactos', icon: Users },
    ],
  },
  {
    label: 'Pipelines',
    items: [
      { to: '/pipeline-ventas', label: 'Ventas', icon: Target },
      { to: '/pipeline-desarrollo', label: 'Desarrollo', icon: Code2 },
    ],
  },
  {
    label: 'Trabajo',
    items: [
      { to: '/inbox', label: 'Inbox', icon: Inbox },
      { to: '/agenda', label: 'Agenda', icon: CalendarDays },
      { to: '/tareas', label: 'Tareas', icon: CheckSquare },
      { to: '/notas', label: 'Notas y llamadas', icon: StickyNote },
    ],
  },
  {
    label: 'Más',
    items: [
      { to: '/plantillas', label: 'Plantillas', icon: Wand2 },
      { to: '/documentos', label: 'Cotizaciones', icon: FileText },
      { to: '/actividades', label: 'Timeline', icon: Activity },
      { to: '/analiticas', label: 'Analíticas', icon: BarChart3 },
    ],
  },
];

export const Sidebar = React.memo(function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useCRMSidebar();
  const { theme, toggleTheme } = useCRMTheme();
  const { openQuickCreate } = useCRMActions();
  const { canWrite } = useAuth();
  const { conversaciones, pendingReplyCount } = useMensajes(undefined, { onlyPendingCount: true });
  const { tareas, openCount } = useTareas({ onlyOpenCount: true });

  const unreadCount = useMemo(
    () =>
      typeof pendingReplyCount === 'number'
        ? pendingReplyCount
        : conversaciones.reduce((acc, c) => (c.pendienteRespuesta ? acc + 1 : acc), 0),
    [pendingReplyCount, conversaciones]
  );
  const pendingTasksCount = useMemo(
    () =>
      typeof openCount === 'number'
        ? openCount
        : tareas.reduce((acc, t) => (isTaskOpen(t) ? acc + 1 : acc), 0),
    [openCount, tareas]
  );

  const handleQuickCreateContacto = useCallback(() => {
    openQuickCreate('contacto');
  }, [openQuickCreate]);

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-40 flex flex-col bg-surface dark:bg-page border-r border-line transition-all duration-200 ${
        sidebarCollapsed ? 'w-14' : 'w-52'
      }`}
    >
      {/* Brand */}
      <div className="h-12 flex items-center justify-between px-3">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="grid grid-cols-2 gap-[2px] w-3.5 h-3.5 shrink-0" aria-hidden="true">
            <div className="w-[6px] h-[6px] bg-accent rounded-[1.5px]" />
            <div className="w-[6px] h-[6px] bg-accent rounded-[1.5px] opacity-55" />
            <div className="w-[6px] h-[6px] bg-accent rounded-[1.5px] opacity-55" />
            <div className="w-[6px] h-[6px] bg-accent rounded-[1.5px]" />
          </div>
          {!sidebarCollapsed && (
            <span className="font-semibold text-xs tracking-tight text-slate-900 dark:text-white">SYNTX</span>
          )}
        </div>

        <button
          onClick={toggleSidebar}
          className="p-1 rounded-md text-slate-400 dark:text-faint hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover shrink-0 cursor-pointer"
          title={sidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          aria-label={sidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
        >
          {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Quick action */}
      <div className="px-2.5 pb-1.5">
        <button
          onClick={handleQuickCreateContacto}
          disabled={!canWrite}
          className="w-full flex items-center justify-center gap-1.5 h-7 rounded-md bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-slate-800 dark:hover:bg-white font-medium text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title={canWrite ? 'Crear nuevo registro' : 'Solo lectura: tu rol no permite modificar datos'}
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          {!sidebarCollapsed && <span>Nuevo</span>}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-2 custom-scrollbar">
        {STATIC_NAV_SECTIONS.map((section, i) => (
          <div key={section.label ?? 'root'} className={i === 0 ? 'mt-1' : 'mt-3'}>
            {section.label && !sidebarCollapsed && (
              <div className="px-2 pb-1 text-2xs font-medium text-slate-400 dark:text-faint">
                {section.label}
              </div>
            )}
            {section.label && sidebarCollapsed && i > 0 && (
              <div className="mx-1.5 mb-1.5 h-px bg-line" />
            )}
            <div className="space-y-0.5">
              {section.items.map(item => {
                const Icon = item.icon;
                const badge =
                  item.to === '/inbox'
                    ? unreadCount
                    : item.to === '/tareas'
                    ? pendingTasksCount
                    : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    className={({ isActive }) =>
                      `flex items-center gap-2 h-7 px-2 rounded-md text-xs relative ${
                        isActive
                          ? 'bg-raised dark:bg-inset text-slate-900 dark:text-white font-medium'
                          : 'text-slate-600 dark:text-muted hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-inset dark:hover:bg-surface-hover'
                      } ${sidebarCollapsed ? 'justify-center px-0' : ''}`
                    }
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-accent-500 dark:text-accent-400' : ''}`} />
                        {!sidebarCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {badge > 0 &&
                          (sidebarCollapsed ? (
                            <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-accent" />
                          ) : (
                            <span className="min-w-[18px] px-1 text-center text-2xs font-medium rounded bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-300 tabular-nums">
                              {badge}
                            </span>
                          ))}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: keep RealtimeIndicator mounted across collapse transitions */}
      <div className="px-2.5 py-2 border-t border-line">
        <div
          className={
            sidebarCollapsed
              ? 'flex flex-col items-center gap-1.5'
              : 'flex items-center justify-between gap-1.5'
          }
        >
          <div className={sidebarCollapsed ? '' : 'min-w-0 flex-1'}>
            <RealtimeIndicator placement="sidebar" collapsed={sidebarCollapsed} />
          </div>
          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            className="p-1.5 rounded-md text-slate-500 dark:text-muted hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover cursor-pointer flex items-center justify-center shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
});
