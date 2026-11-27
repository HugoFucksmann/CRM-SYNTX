import React from 'react';
import { NavLink } from 'react-router-dom';
import { useCRM } from '../../context/CRMContext';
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
  badge?: number;
};

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, openQuickCreate, theme, toggleTheme } = useCRM();
  const { canWrite } = useAuth();
  const { conversaciones } = useMensajes();
  const { tareas } = useTareas();

  const unreadCount = conversaciones.filter(c => c.pendienteRespuesta).length;
  const pendingTasksCount = tareas.filter(isTaskOpen).length;

  const sections: { label: string | null; items: NavItem[] }[] = [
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
        { to: '/inbox', label: 'Inbox', icon: Inbox, badge: unreadCount },
        { to: '/agenda', label: 'Agenda', icon: CalendarDays },
        { to: '/tareas', label: 'Tareas', icon: CheckSquare, badge: pendingTasksCount },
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

  const themeButton = (
    <button
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
      className="p-1.5 rounded-md text-slate-500 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-surface-hover cursor-pointer flex items-center justify-center shrink-0"
    >
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-40 flex flex-col bg-white dark:bg-[#0b0b0d] border-r border-slate-200 dark:border-[#1f1f24] transition-all duration-200 ${
        sidebarCollapsed ? 'w-16' : 'w-56'
      }`}
    >
      {/* Brand */}
      <div className="h-14 flex items-center justify-between px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="grid grid-cols-2 gap-[2px] w-4 h-4 shrink-0" aria-hidden="true">
            <div className="w-[7px] h-[7px] bg-[#ff5500] rounded-[1.5px]" />
            <div className="w-[7px] h-[7px] bg-[#ff5500] rounded-[1.5px] opacity-60" />
            <div className="w-[7px] h-[7px] bg-[#ff5500] rounded-[1.5px] opacity-60" />
            <div className="w-[7px] h-[7px] bg-[#ff5500] rounded-[1.5px]" />
          </div>
          {!sidebarCollapsed && (
            <span className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white">SYNTX</span>
          )}
        </div>

        <button
          onClick={toggleSidebar}
          className="p-1 rounded-md text-slate-400 dark:text-zinc-600 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-surface-hover shrink-0 cursor-pointer"
          title={sidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          aria-label={sidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
        >
          {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick action */}
      <div className="px-3 pb-2">
        <button
          onClick={() => openQuickCreate('contacto')}
          disabled={!canWrite}
          className="w-full flex items-center justify-center gap-1.5 h-8 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-slate-700 dark:hover:bg-white font-medium text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title={canWrite ? 'Crear nuevo registro' : 'Solo lectura: tu rol no permite modificar datos'}
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          {!sidebarCollapsed && <span>Nuevo</span>}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 pb-2 custom-scrollbar">
        {sections.map((section, i) => (
          <div key={section.label ?? 'root'} className={i === 0 ? 'mt-1' : 'mt-4'}>
            {section.label && !sidebarCollapsed && (
              <div className="px-2.5 pb-1 text-2xs font-medium text-slate-400 dark:text-zinc-600">
                {section.label}
              </div>
            )}
            {section.label && sidebarCollapsed && i > 0 && (
              <div className="mx-2 mb-2 h-px bg-slate-200 dark:bg-[#1f1f24]" />
            )}
            <div className="space-y-0.5">
              {section.items.map(item => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 h-8 px-2.5 rounded-lg text-xs relative ${
                        isActive
                          ? 'bg-slate-100 dark:bg-[#18181c] text-slate-900 dark:text-white font-medium'
                          : 'text-slate-500 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-50 dark:hover:bg-surface-hover'
                      } ${sidebarCollapsed ? 'justify-center px-0' : ''}`
                    }
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#ff5500]' : ''}`} />
                        {!sidebarCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {Boolean(item.badge && item.badge > 0) &&
                          (sidebarCollapsed ? (
                            <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-[#ff5500]" />
                          ) : (
                            <span className="min-w-[18px] px-1 text-center text-2xs font-medium rounded-full bg-[#ff5500]/10 text-[#ff5500]">
                              {item.badge}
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

      {/* Footer */}
      <div className="px-3 py-2.5 border-t border-slate-200 dark:border-[#1f1f24]">
        {sidebarCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <RealtimeIndicator placement="sidebar" collapsed={true} />
            {themeButton}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-1.5">
            <div className="min-w-0 flex-1">
              <RealtimeIndicator placement="sidebar" collapsed={false} />
            </div>
            {themeButton}
          </div>
        )}
      </div>
    </aside>
  );
}
