import React, { useState, useEffect, useRef, useMemo, useDeferredValue, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContactos } from '../../hooks/useContactos';
import { useEmpresas } from '../../hooks/useEmpresas';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useTareas } from '../../hooks/useTareas';
import { useNotas } from '../../hooks/useNotas';
import { useMensajes } from '../../hooks/useMensajes';
import { useReuniones } from '../../hooks/useReuniones';
import { usePlantillas } from '../../hooks/usePlantillas';
import { formatCurrency, formatDate } from '../../lib/utils';
import {
  Search,
  User,
  Building2,
  DollarSign,
  FileText,
  CheckCircle2,
  Calendar,
  Layers,
  BarChart3,
  Mail,
  Zap,
  ArrowRight,
  X,
  Phone,
  LayoutDashboard,
  Clock,
  Send,
} from 'lucide-react';

const MAX_SEARCH_RESULTS = 18;

interface SearchResultItem {
  id: string;
  category: 'pagina' | 'empresa' | 'contacto' | 'negocio' | 'documento' | 'tarea' | 'nota' | 'mensaje' | 'reunion' | 'plantilla';
  categoryLabel: string;
  title: string;
  subtitle?: string;
  badge?: string;
  link: string;
  Icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  keywords?: readonly string[];
}

const SYSTEM_PAGES: readonly SearchResultItem[] = [
  {
    id: 'page-dashboard',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Dashboard General',
    subtitle: 'Métricas clave, embudo comercial, SLAs y resumen operativo',
    badge: 'Inicio',
    link: '/',
    Icon: LayoutDashboard,
    iconColor: 'text-accent',
    keywords: ['dashboard', 'inicio', 'home', 'resumen', 'kpis', 'metricas', 'ingresos', 'panel'],
  },
  {
    id: 'page-pipeline-ventas',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Pipeline de Ventas',
    subtitle: 'Embudo comercial, oportunidades, leads y cotizaciones',
    badge: 'Ventas',
    link: '/pipeline-ventas',
    Icon: DollarSign,
    iconColor: 'text-emerald-500',
    keywords: ['ventas', 'pipeline', 'deals', 'leads', 'prospectos', 'cotizaciones', 'comercial', 'oportunidades', 'etapas'],
  },
  {
    id: 'page-pipeline-desarrollo',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Pipeline de Desarrollo',
    subtitle: 'Gestión técnica de proyectos, sprints, QA y entregas',
    badge: 'Desarrollo',
    link: '/pipeline-desarrollo',
    Icon: Layers,
    iconColor: 'text-accent',
    keywords: ['desarrollo', 'dev', 'proyectos', 'sprints', 'entregas', 'qa', 'soporte', 'tech', 'software'],
  },
  {
    id: 'page-empresas',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Cuentas & Empresas',
    subtitle: 'Directorio corporativo B2B, cuentas y pipelines vinculados',
    badge: 'Empresas',
    link: '/empresas',
    Icon: Building2,
    iconColor: 'text-accent',
    keywords: ['empresas', 'cuentas', 'b2b', 'companias', 'organizaciones', 'industrias', 'clientes'],
  },
  {
    id: 'page-contactos',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Directorio de Contactos',
    subtitle: 'Base unificada de clientes, prospectos, cargos y empresas',
    badge: 'Clientes',
    link: '/contactos',
    Icon: User,
    iconColor: 'text-blue-500',
    keywords: ['contactos', 'clientes', 'empresas', 'directorio', 'agenda', 'personas', 'emails'],
  },
  {
    id: 'page-inbox',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Inbox & Comunicaciones',
    subtitle: 'Email (Resend) y registro de llamadas',
    badge: 'Inbox',
    link: '/inbox',
    Icon: Mail,
    iconColor: 'text-purple-500',
    keywords: ['inbox', 'mensajes', 'chat', 'email', 'correo', 'resend', 'llamadas', 'conversaciones', 'buzon'],
  },
  {
    id: 'page-documentos',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Presupuestos & Documentos PDF',
    subtitle: 'Generador de presupuestos, cotizaciones, descargas e historial',
    badge: 'Documentos',
    link: '/documentos',
    Icon: FileText,
    iconColor: 'text-amber-500',
    keywords: ['documentos', 'presupuestos', 'cotizaciones', 'pdf', 'propuestas', 'facturas', 'descargas'],
  },
  {
    id: 'page-agenda',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Agenda de Reuniones',
    subtitle: 'Calendario, Google Meet, Cal.com y llamadas programadas',
    badge: 'Agenda',
    link: '/agenda',
    Icon: Calendar,
    iconColor: 'text-indigo-500',
    keywords: ['agenda', 'calendario', 'reuniones', 'meet', 'google meet', 'cal.com', 'citas', 'eventos', 'llamadas'],
  },
  {
    id: 'page-tareas',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Gestor de Tareas',
    subtitle: 'Tareas de hoy, comerciales, técnicas, prioridades y plazos',
    badge: 'Tareas',
    link: '/tareas',
    Icon: CheckCircle2,
    iconColor: 'text-emerald-500',
    keywords: ['tareas', 'pendientes', 'todos', 'actividades', 'compromisos', 'entregables', 'hoy', 'vencidas'],
  },
  {
    id: 'page-notas',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Notas & Llamadas',
    subtitle: 'Bitácora interna, notas de reuniones y acuerdos telefónicos',
    badge: 'Bitácora',
    link: '/notas',
    Icon: Phone,
    iconColor: 'text-accent',
    keywords: ['notas', 'llamadas', 'bitacora', 'acuerdos', 'minutas', 'apuntes', 'registro'],
  },
  {
    id: 'page-actividades',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Timeline 360° de Actividades',
    subtitle: 'Línea de tiempo consolidada y auditoría de eventos del CRM',
    badge: 'Timeline',
    link: '/actividades',
    Icon: Clock,
    iconColor: 'text-sky-500',
    keywords: ['actividades', 'timeline', 'historial', 'auditoria', 'feed', 'eventos', 'cambios'],
  },
  {
    id: 'page-plantillas',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Plantillas de Mensajes',
    subtitle: 'Respuestas predefinidas, atajos "/" y variables dinámicas',
    badge: 'Plantillas',
    link: '/plantillas',
    Icon: Zap,
    iconColor: 'text-accent',
    keywords: ['plantillas', 'templates', 'atajos', 'respuestas', 'mensajes rapidos', 'variables'],
  },
  {
    id: 'page-analiticas',
    category: 'pagina',
    categoryLabel: 'Sección',
    title: 'Analíticas & Métricas',
    subtitle: 'Rendimiento de embudos, distribución de ingresos y SLA operativo',
    badge: 'Métricas',
    link: '/analiticas',
    Icon: BarChart3,
    iconColor: 'text-cyan-500',
    keywords: ['analiticas', 'metricas', 'sla', 'reportes', 'graficos', 'conversion', 'estadisticas', 'rendimiento'],
  },
];

const DEFAULT_PAGES = SYSTEM_PAGES.slice(0, 6);
const EMPTY_RESULTS: SearchResultItem[] = [];

export const GlobalSearch = React.memo(function GlobalSearch() {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const { contactos } = useContactos('', { enabled: isOpen });
  const { allEmpresas } = useEmpresas('', { enabled: isOpen });
  const { negocios } = useNegocios({ enabled: isOpen });
  const { proyectos } = useProyectos({ enabled: isOpen });
  const { documentos } = useDocumentos({ enabled: isOpen, includeRelations: false });
  const { tareas } = useTareas({ enabled: isOpen });
  const { allNotas } = useNotas({ enabled: isOpen });
  const { allMensajes } = useMensajes(undefined, { enabled: isOpen });
  const { reuniones } = useReuniones({ enabled: isOpen });
  const { plantillas } = usePlantillas({ enabled: isOpen });

  const isOpenRef = useRef(isOpen);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Keyboard shortcut Cmd+K or Ctrl+K
  useEffect(() => {
    let focusTimer: ReturnType<typeof setTimeout> | undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen(true);
        if (focusTimer) clearTimeout(focusTimer);
        focusTimer = setTimeout(() => {
          focusTimer = undefined;
          inputRef.current?.focus();
        }, 50);
      }
      if (e.key === 'Escape' && isOpenRef.current) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (focusTimer) clearTimeout(focusTimer);
    };
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Compute Search Results across both App Sections and Live Data (capped early at MAX_SEARCH_RESULTS)
  const searchResults: readonly SearchResultItem[] = useMemo(() => {
    if (!isOpen) return EMPTY_RESULTS;

    const q = deferredQuery.trim().toLowerCase();
    if (!q) {
      return DEFAULT_PAGES;
    }

    const items: SearchResultItem[] = [];

    // 1. Pages matching (title, subtitle or keywords)
    for (const page of SYSTEM_PAGES) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        page.title.toLowerCase().includes(q) ||
        (page.subtitle && page.subtitle.toLowerCase().includes(q)) ||
        (page.keywords && page.keywords.some(k => k.includes(q)))
      ) {
        items.push(page);
      }
    }

    // 2. Empresas (by name, industry, domain, phone)
    for (const emp of allEmpresas) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        emp.nombre.toLowerCase().includes(q) ||
        (emp.industria && emp.industria.toLowerCase().includes(q)) ||
        (emp.dominio && emp.dominio.toLowerCase().includes(q)) ||
        (emp.telefono && emp.telefono.toLowerCase().includes(q))
      ) {
        items.push({
          id: `empresa-${emp.id}`,
          category: 'empresa',
          categoryLabel: 'Empresa / Cuenta',
          title: emp.nombre,
          subtitle: [emp.industria, emp.dominio, emp.telefono].filter(Boolean).join(' • ') || 'Cuenta B2B en CRM',
          badge: emp.industria || 'Empresa',
          link: `/empresas?empresaId=${encodeURIComponent(emp.id)}`,
          Icon: Building2,
          iconColor: 'text-accent',
        });
      }
    }

    // 3. Contactos (by name, company, email, role)
    for (const c of contactos) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (c.archivado) continue;
      if (
        c.nombre.toLowerCase().includes(q) ||
        (c.empresa && c.empresa.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.cargo && c.cargo.toLowerCase().includes(q))
      ) {
        items.push({
          id: `contact-${c.id}`,
          category: 'contacto',
          categoryLabel: 'Cliente / Contacto',
          title: c.nombre,
          subtitle: c.empresa
            ? `${c.empresa} • ${c.email || ''}`
            : c.email || 'Contacto en CRM',
          badge: c.fuente || 'Contacto',
          link: `/contactos/${c.id}`,
          Icon: User,
          iconColor: 'text-blue-500',
        });
      }
    }

    // 4. Negocios Comerciales (Ventas activos)
    const canMatchPipeline = q.length >= 3;
    for (const n of negocios) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        n.nombre_proyecto.toLowerCase().includes(q) ||
        (n.contacto?.nombre && n.contacto.nombre.toLowerCase().includes(q)) ||
        n.etapa.toLowerCase().includes(q) ||
        (canMatchPipeline && n.pipeline && n.pipeline.toLowerCase().includes(q))
      ) {
        items.push({
          id: `deal-${n.id}`,
          category: 'negocio',
          categoryLabel: 'Oportunidad Comercial',
          title: n.nombre_proyecto,
          subtitle: `Cliente: ${n.contacto?.nombre || 'General'} • Etapa: ${n.etapa} • ${formatCurrency(n.valor_estimado || n.valor || 0, n.moneda || 'USD')}`,
          badge: 'Ventas',
          link: `/negocios/${n.id}`,
          Icon: DollarSign,
          iconColor: 'text-emerald-500',
        });
      }
    }

    // 4b. Proyectos de Desarrollo (activos)
    const matchDevPipeline = canMatchPipeline && 'desarrollo'.includes(q);
    for (const p of proyectos) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      const title = p.nombre || p.nombre_proyecto || 'Proyecto';
      if (
        title.toLowerCase().includes(q) ||
        (p.contacto?.nombre && p.contacto.nombre.toLowerCase().includes(q)) ||
        p.etapa.toLowerCase().includes(q) ||
        matchDevPipeline
      ) {
        items.push({
          id: `project-${p.id}`,
          category: 'negocio',
          categoryLabel: 'Proyecto Dev',
          title,
          subtitle: `Cliente: ${p.contacto?.nombre || 'General'} • Etapa: ${p.etapa} • ${formatCurrency(p.presupuesto_total || p.valor_estimado || 0, p.moneda || 'USD')}`,
          badge: 'Desarrollo',
          link: `/proyectos/${p.id}`,
          Icon: Layers,
          iconColor: 'text-accent',
        });
      }
    }

    // 5. Documentos & Presupuestos PDF
    for (const d of documentos) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        d.titulo.toLowerCase().includes(q) ||
        d.numero_documento.toLowerCase().includes(q) ||
        (d.notas && d.notas.toLowerCase().includes(q))
      ) {
        items.push({
          id: `doc-${d.id}`,
          category: 'documento',
          categoryLabel: 'Presupuesto PDF',
          title: `${d.numero_documento}: ${d.titulo}`,
          subtitle: `Total: ${formatCurrency(d.total || 0, d.moneda)} • Estado: ${d.estado || 'borrador'}`,
          badge: d.tipo.toUpperCase(),
          link: '/documentos',
          Icon: FileText,
          iconColor: 'text-amber-500',
        });
      }
    }

    // 6. Tareas
    for (const t of tareas) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        t.titulo.toLowerCase().includes(q) ||
        (t.descripcion && t.descripcion.toLowerCase().includes(q))
      ) {
        items.push({
          id: `task-${t.id}`,
          category: 'tarea',
          categoryLabel: 'Tarea',
          title: t.titulo,
          subtitle: `Prioridad: ${t.prioridad} • Estado: ${t.estado.replace('_', ' ')} ${t.tipo_tarea ? `• [${t.tipo_tarea}]` : ''}`,
          badge: t.estado === 'completada' ? 'Completada' : 'Pendiente',
          link: '/tareas',
          Icon: CheckCircle2,
          iconColor: 'text-emerald-500',
        });
      }
    }

    // 7. Notas & Llamadas
    for (const nota of allNotas) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        nota.titulo.toLowerCase().includes(q) ||
        (nota.descripcion && nota.descripcion.toLowerCase().includes(q))
      ) {
        items.push({
          id: `nota-${nota.id}`,
          category: 'nota',
          categoryLabel: 'Nota / Bitácora',
          title: nota.titulo,
          subtitle: nota.descripcion ? nota.descripcion.slice(0, 70) + (nota.descripcion.length > 70 ? '...' : '') : 'Sin descripción',
          badge: nota.tipo.toUpperCase(),
          link: '/notas',
          Icon: Phone,
          iconColor: 'text-accent',
        });
      }
    }

    // 8. Reuniones / Agenda
    for (const r of reuniones) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        r.titulo.toLowerCase().includes(q) ||
        (r.notas && r.notas.toLowerCase().includes(q))
      ) {
        items.push({
          id: `meet-${r.id}`,
          category: 'reunion',
          categoryLabel: 'Reunión',
          title: r.titulo,
          subtitle: `Fecha: ${formatDate(r.fecha_inicio)} ${r.link ? `• ${r.link}` : ''}`,
          badge: 'Agenda',
          link: '/agenda',
          Icon: Calendar,
          iconColor: 'text-indigo-500',
        });
      }
    }

    // 9. Mensajes de Inbox (Chat / Emails)
    for (const msg of allMensajes) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        (msg.contenido && msg.contenido.toLowerCase().includes(q)) ||
        (msg.contacto?.nombre && msg.contacto.nombre.toLowerCase().includes(q))
      ) {
        items.push({
          id: `msg-${msg.id}`,
          category: 'mensaje',
          categoryLabel: `Mensaje Inbox (${msg.canal})`,
          title: msg.contacto?.nombre ? `${msg.contacto.nombre}: ${msg.canal}` : `Mensaje ${msg.canal}`,
          subtitle: msg.contenido ? msg.contenido.slice(0, 80) + (msg.contenido.length > 80 ? '...' : '') : '',
          badge: msg.canal.toUpperCase(),
          link: msg.contacto_id ? `/inbox?contactoId=${msg.contacto_id}` : '/inbox',
          Icon: Send,
          iconColor: 'text-purple-500',
        });
      }
    }

    // 10. Plantillas
    for (const p of plantillas) {
      if (items.length >= MAX_SEARCH_RESULTS) return items;
      if (
        p.titulo.toLowerCase().includes(q) ||
        (p.atajo && p.atajo.toLowerCase().includes(q)) ||
        (p.contenido && p.contenido.toLowerCase().includes(q))
      ) {
        items.push({
          id: `template-${p.id}`,
          category: 'plantilla',
          categoryLabel: 'Plantilla',
          title: p.titulo,
          subtitle: p.atajo ? `Atajo: /${p.atajo.replace(/^\//, '')} • Canal: ${p.canal}` : `Canal: ${p.canal}`,
          badge: 'Plantilla',
          link: '/plantillas',
          Icon: Zap,
          iconColor: 'text-accent',
        });
      }
    }

    return items;
  }, [isOpen, deferredQuery, allEmpresas, contactos, negocios, proyectos, documentos, tareas, allNotas, allMensajes, reuniones, plantillas]);

  const safeSelectedIndex = searchResults.length > 0 ? Math.min(selectedIndex, searchResults.length - 1) : 0;

  const handleSelectResult = useCallback(
    (item: SearchResultItem) => {
      navigate(item.link);
      setIsOpen(false);
      setQuery('');
      setSelectedIndex(0);
    },
    [navigate]
  );

  // Handle arrow navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev < searchResults.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev > 0 ? prev - 1 : 0));
      } else if (e.key === 'Enter' && searchResults[safeSelectedIndex]) {
        e.preventDefault();
        handleSelectResult(searchResults[safeSelectedIndex]);
      }
    },
    [searchResults, safeSelectedIndex, handleSelectResult]
  );

  const handleClearQuery = useCallback(() => {
    setQuery('');
    setSelectedIndex(0);
  }, []);

  return (
    <div className="relative flex-1 max-w-xs sm:max-w-md lg:max-w-lg" ref={containerRef}>
      {/* Permanent Search Input on Top Header */}
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 absolute left-2.5 text-slate-400 dark:text-zinc-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          id="global-search-input"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={e => {
            setQuery(e.target.value);
            setIsOpen(true);
            setSelectedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Buscar sección, contacto, proyecto..."
          className="w-full pl-8 pr-12 py-1 rounded-md bg-inset dark:bg-surface border border-line hover:border-line-strong focus:border-accent/70 text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 text-xs outline-none transition-colors"
        />

        <div className="absolute right-2 flex items-center gap-1 pointer-events-none">
          <kbd className="hidden sm:inline-flex items-center px-1 py-0.5 rounded bg-raised dark:bg-inset border border-line text-3xs text-slate-500 dark:text-zinc-400 font-medium">
            ⌘K
          </kbd>
        </div>

        {query && (
          <button
            onClick={handleClearQuery}
            className="absolute right-8 text-slate-400 dark:text-muted hover:text-slate-900 dark:hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Floating Spotlight Results Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 bg-surface dark:bg-page border border-line rounded-lg shadow-xl z-50 overflow-hidden max-h-[460px] flex flex-col">
          {/* Top category / info label */}
          <div className="px-2.5 py-2 bg-inset dark:bg-surface border-b border-line flex items-center justify-between text-2xs text-slate-500 dark:text-zinc-400">
            <span>
              {query
                ? `Resultados para "${query}" (${searchResults.length})`
                : 'Navegación rápida'}
            </span>
            <span className="text-3xs text-slate-400 dark:text-muted hidden sm:inline">↑ ↓ para navegar · Enter para abrir</span>
          </div>

          {/* Results List */}
          <div className="overflow-y-auto p-1 divide-y divide-line/50 custom-scrollbar">
            {searchResults.length === 0 ? (
              <div className="p-4 text-center space-y-1.5">
                <Search className="w-5 h-5 text-slate-400 dark:text-faint mx-auto" />
                <p className="text-xs text-slate-600 dark:text-zinc-400">No se encontraron resultados para "{query}"</p>
                <p className="text-2xs text-slate-400 dark:text-muted">
                  Prueba con nombres de clientes, proyectos, tareas o documentos.
                </p>
              </div>
            ) : (
              searchResults.map((item, idx) => {
                const isSelected = idx === safeSelectedIndex;
                const ResultIcon = item.Icon;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectResult(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`flex items-center justify-between p-2 rounded-md text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-raised dark:bg-inset text-slate-900 dark:text-white'
                        : 'hover:bg-inset dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-1.5 rounded-md shrink-0 ${
                          isSelected ? 'bg-surface dark:bg-raised' : 'bg-raised dark:bg-inset'
                        }`}
                      >
                        <ResultIcon className={`w-4 h-4 ${item.iconColor}`} />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium truncate text-slate-900 dark:text-white">{item.title}</span>
                          {item.badge && (
                            <span className="px-1.5 py-0.5 rounded text-3xs bg-inset dark:bg-surface border border-line text-slate-600 dark:text-zinc-300 font-medium shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <p className="text-2xs text-slate-500 dark:text-zinc-400 truncate leading-snug">{item.subtitle}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className="text-3xs text-slate-400 dark:text-muted hidden sm:inline">
                        {item.categoryLabel}
                      </span>
                      <ArrowRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          isSelected ? 'text-accent translate-x-0.5' : 'text-slate-400 dark:text-faint'
                        }`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Shortcuts hint */}
          <div className="px-2.5 py-1.5 bg-inset dark:bg-page border-t border-line flex items-center justify-between text-3xs text-slate-500 dark:text-muted">
            <div className="flex items-center gap-2.5">
              <span>
                <kbd className="px-1 py-0.5 rounded bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-400">Esc</kbd> cerrar
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-400">↵</kbd> abrir
              </span>
            </div>
            <span className="text-slate-400 dark:text-faint font-medium">Búsqueda global</span>
          </div>
        </div>
      )}
    </div>
  );
});

