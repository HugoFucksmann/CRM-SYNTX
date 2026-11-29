import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SLAPanelView } from '../analytics/SLAPanelView';
import { MantenimientoArchivadosModal } from '../mantenimiento/MantenimientoArchivadosModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';
import { useProyectos } from '../../hooks/useProyectos';
import { useNegocios } from '../../hooks/useNegocios';
import { useContactos } from '../../hooks/useContactos';
import { useMensajes } from '../../hooks/useMensajes';
import { useTareas } from '../../hooks/useTareas';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useReuniones } from '../../hooks/useReuniones';
import { ETAPAS_VENTAS_ORDEN, ETAPAS_DESARROLLO_ORDEN, getEtapaConfig } from '../../constants/pipelines';
import { formatCurrencyTotals, isTaskOpen } from '../../lib/utils';
import {
  normalizeDocumentoEstado,
  calculateDocumentMetrics,
  isCotizacionDocument,
  calculateTaskCompletionRate,
  filterActiveTasks,
} from '../../lib/documentMetrics';
import { useAuth } from '../../context/AuthContext';
import { useCardHover } from '../../hooks/useCardHover';
import {
  BarChart3,
  MessageCircle,
  Briefcase,
  CheckCircle2,
  Layers,
  Award,
  DollarSign,
  TrendingUp,
  Users,
  Clock,
  Archive,
} from 'lucide-react';
import { CHART_FONT_SIZE } from '../../constants/typography';

type PeriodFilter = '7d' | '30d' | '90d' | 'todo';
type PipelineFilter = 'todos' | 'ventas' | 'desarrollo';

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | string;
  fill?: string;
  color?: string;
  payload?: {
    formattedTotal?: string;
  };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-surface dark:bg-page border border-line dark:border-line-strong p-2 rounded-md shadow-lg text-xs space-y-1 z-50 tabular-nums">
        <p className="font-semibold text-slate-900 dark:text-white text-2xs border-b border-line pb-1">
          {label || payload[0]?.name}
        </p>
        {payload.map((entry, index) => (
          <div key={`tip-${index}`} className="flex items-center justify-between gap-3 text-2xs">
            <span className="text-slate-500 dark:text-zinc-400 capitalize">{entry.name || 'Cantidad'}:</span>
            <span className="font-semibold text-slate-900 dark:text-white" style={{ color: entry.fill || entry.color }}>
              {entry.value} {entry.payload?.formattedTotal ? `(${entry.payload.formattedTotal})` : ''}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

export function ChartsView() {
  const cardHover = useCardHover();
  const { isAdmin } = useAuth();
  const proyectosHook = useProyectos();
  const negociosHook = useNegocios();
  const { allProyectos } = proyectosHook;
  const { allNegocios: rawNegocios } = negociosHook;
  const activeNegociosRaw = useMemo(
    () => rawNegocios.filter(n => !n.archivado),
    [rawNegocios]
  );
  const activeProyectos = useMemo(
    () => allProyectos.filter(p => !p.archivado),
    [allProyectos]
  );
  const allNegocios = useMemo(() => {
    const projIds = new Set(activeProyectos.map(p => p.id));
    const linkedNegocioIds = new Set(
      activeProyectos.map(p => p.negocio_id).filter((id): id is string => Boolean(id))
    );
    const uniqueVentas = activeNegociosRaw.filter(
      n => !projIds.has(n.id) && !linkedNegocioIds.has(n.id)
    );
    return [...uniqueVentas, ...activeProyectos];
  }, [activeNegociosRaw, activeProyectos]);
  const contactosHook = useContactos();
  const mensajesHook = useMensajes();
  const tareasHook = useTareas();
  const documentosHook = useDocumentos();
  const reunionesHook = useReuniones();
  const { contactos } = contactosHook;
  const activeContactos = useMemo(
    () => contactos.filter(c => !c.archivado),
    [contactos]
  );
  const { allMensajes } = mensajesHook;
  const { tareas } = tareasHook;
  const { allDocumentos } = documentosHook;
  const [searchParams] = useSearchParams();
  const [isMantenimientoOpen, setIsMantenimientoOpen] = useState(false);

  const failedChartsHooks = useMemo(
    () =>
      [
        proyectosHook,
        negociosHook,
        contactosHook,
        mensajesHook,
        tareasHook,
        documentosHook,
        reunionesHook,
      ].filter(h => h.isError),
    [
      proyectosHook,
      negociosHook,
      contactosHook,
      mensajesHook,
      tareasHook,
      documentosHook,
      reunionesHook,
    ]
  );
  const hasChartsError = failedChartsHooks.length > 0;
  const firstChartsError = failedChartsHooks[0]?.error;
  const handleRetryCharts = useCallback(() => {
    failedChartsHooks.forEach(h => h.refetch());
  }, [failedChartsHooks]);

  // Top Tab State: 'metricas' | 'sla'
  const tabParam = searchParams.get('tab');
  const [prevTabParam, setPrevTabParam] = useState<string | null>(tabParam);
  const [activeTab, setActiveTab] = useState<'metricas' | 'sla'>(
    tabParam === 'sla' ? 'sla' : 'metricas'
  );

  if (prevTabParam !== tabParam) {
    setPrevTabParam(tabParam);
    if (tabParam === 'sla' || tabParam === 'metricas') {
      setActiveTab(tabParam);
    }
  }

  // Filters State
  const [periodo, setPeriodo] = useState<PeriodFilter>('30d');
  const [pipelineFilter, setPipelineFilter] = useState<PipelineFilter>('todos');
  const [selectedContactoId, setSelectedContactoId] = useState<string>('todos');

  // Filter Date Calculation
  const filterDateLimit = useMemo(() => {
    if (periodo === 'todo') return null;
    const now = new Date();
    const days = periodo === '7d' ? 7 : periodo === '30d' ? 30 : 90;
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }, [periodo]);

  const isWithinPeriod = useCallback(
    (dateStr?: string | null) => {
      if (!filterDateLimit || !dateStr) return true;
      const d = new Date(dateStr);
      return !isNaN(d.getTime()) && d >= filterDateLimit;
    },
    [filterDateLimit]
  );

  // Filtered Datasets based on Period and Selected Contact
  const filteredNegocios = useMemo(() => {
    return allNegocios.filter(n => {
      if (selectedContactoId !== 'todos' && n.contacto_id !== selectedContactoId) return false;
      if (pipelineFilter !== 'todos' && (n.pipeline || 'ventas') !== pipelineFilter) return false;
      return isWithinPeriod(n.created_at || n.fecha_inicio);
    });
  }, [allNegocios, selectedContactoId, pipelineFilter, isWithinPeriod]);

  const filteredDocumentos = useMemo(() => {
    return allDocumentos.filter(d => {
      if (selectedContactoId !== 'todos' && d.contacto_id !== selectedContactoId) return false;
      return isWithinPeriod(d.created_at || d.fecha_emision);
    });
  }, [allDocumentos, selectedContactoId, isWithinPeriod]);

  const filteredMensajes = useMemo(() => {
    return allMensajes.filter(m => {
      if (selectedContactoId !== 'todos' && m.contacto_id !== selectedContactoId) return false;
      return isWithinPeriod(m.created_at);
    });
  }, [allMensajes, selectedContactoId, isWithinPeriod]);

  const filteredTareas = useMemo(() => {
    return tareas.filter(t => {
      if (selectedContactoId !== 'todos' && t.contacto_id !== selectedContactoId) return false;
      return isWithinPeriod(t.created_at);
    });
  }, [tareas, selectedContactoId, isWithinPeriod]);

  const filteredContactos = useMemo(() => {
    return activeContactos.filter(c => isWithinPeriod(c.created_at));
  }, [activeContactos, isWithinPeriod]);

  // 1. Financial / Document Metrics (grouped by currency, D-04.2: presupuesto + propuesta)
  const docMetrics = useMemo(
    () => calculateDocumentMetrics(filteredDocumentos),
    [filteredDocumentos]
  );
  const {
    cotizacionesCount,
    aprobadosCount,
    totalCotizadoText,
    totalAprobadoText,
    totalPendienteText: totalEnNegociacionText,
    approvalRate,
  } = docMetrics;

  // 2. Sales Funnel (deduplicated against converted projects) & Win / Loss Metrics
  const ventasFunnelFiltered = useMemo(() => {
    if (pipelineFilter === 'desarrollo') return [];
    return filteredNegocios.filter(n => (n.pipeline || 'ventas') === 'ventas');
  }, [filteredNegocios, pipelineFilter]);
  const ventasOutcomesFiltered = useMemo(() => {
    if (pipelineFilter === 'desarrollo') return [];
    return activeNegociosRaw.filter(n => {
      if (selectedContactoId !== 'todos' && n.contacto_id !== selectedContactoId) return false;
      return isWithinPeriod(n.created_at || n.fecha_inicio);
    });
  }, [activeNegociosRaw, pipelineFilter, selectedContactoId, isWithinPeriod]);
  const ventasUnicasCount = ventasFunnelFiltered.length;
  const { devUnicosCount, devActiveCount } = useMemo(() => {
    let total = 0;
    let active = 0;
    for (const n of filteredNegocios) {
      if (n.pipeline === 'desarrollo') {
        total += 1;
        if (n.etapa !== 'finalizado') active += 1;
      }
    }
    return { devUnicosCount: total, devActiveCount: active };
  }, [filteredNegocios]);

  const { ganados, perdidos, winRate } = useMemo(() => {
    let won = 0;
    let lost = 0;
    for (const n of ventasOutcomesFiltered) {
      if (n.etapa === 'ganado') won += 1;
      else if (n.etapa === 'perdido') lost += 1;
    }
    const closed = won + lost;
    return {
      ganados: won,
      perdidos: lost,
      winRate: closed > 0 ? Math.round((won / closed) * 100) : 0,
    };
  }, [ventasOutcomesFiltered]);

  // 3. Task Health (canceladas excluidas de pendientes y del denominador)
  const [nowTime] = useState(() => Date.now());
  const { activeTasks, tareasCompletadas, tareasVencidas, taskRate } = useMemo(() => {
    const active = filterActiveTasks(filteredTareas);
    let completed = 0;
    let overdue = 0;
    for (const t of active) {
      if (t.estado === 'completada') {
        completed += 1;
      } else if (isTaskOpen(t) && t.fecha_vencimiento) {
        const dueMs = new Date(t.fecha_vencimiento).getTime();
        if (!isNaN(dueMs) && dueMs < nowTime) {
          overdue += 1;
        }
      }
    }
    return {
      activeTasks: active,
      tareasCompletadas: completed,
      tareasVencidas: overdue,
      taskRate: calculateTaskCompletionRate(filteredTareas),
    };
  }, [filteredTareas, nowTime]);

  const { inboundMensajesCount, outboundMensajesCount } = useMemo(() => {
    let inbound = 0;
    let outbound = 0;
    for (const m of filteredMensajes) {
      if (m.direccion === 'inbound') inbound += 1;
      else if (m.direccion === 'outbound') outbound += 1;
    }
    return { inboundMensajesCount: inbound, outboundMensajesCount: outbound };
  }, [filteredMensajes]);

  // 4. Funnel Data for Sales Pipeline (matches ventasUnicasCount)
  const funnelData = useMemo(() => {
    return ETAPAS_VENTAS_ORDEN.map(stage => {
      const config = getEtapaConfig(stage);
      const itemsInStage = ventasFunnelFiltered.filter(n => n.etapa === stage);
      return {
        name: config.label,
        stage,
        count: itemsInStage.length,
        color: config.color,
      };
    });
  }, [ventasFunnelFiltered]);

  // 5. Development Pipeline Stages Data
  const devData = useMemo(() => {
    const devFiltered = filteredNegocios.filter(n => n.pipeline === 'desarrollo');
    return ETAPAS_DESARROLLO_ORDEN.map(stage => {
      const config = getEtapaConfig(stage);
      const count = devFiltered.filter(n => n.etapa === stage).length;
      return {
        name: config.label,
        stage,
        count,
        color: config.color,
      };
    });
  }, [filteredNegocios]);

  // 6. Quotation Status Breakdown
  const quotationStatusData = useMemo(() => {
    const statusCounts: Record<string, { count: number; entries: Array<{ amount: number; currency: string }>; color: string }> = {
      aprobado: { count: 0, entries: [], color: '#e3a672' },
      enviado: { count: 0, entries: [], color: '#3b82f6' },
      borrador: { count: 0, entries: [], color: '#f59e0b' },
      rechazado: { count: 0, entries: [], color: '#ef4444' },
    };

    filteredDocumentos.filter(isCotizacionDocument).forEach(doc => {
      const st = normalizeDocumentoEstado(doc.estado);
      if (!statusCounts[st]) {
        statusCounts[st] = { count: 0, entries: [], color: '#6b7280' };
      }
      statusCounts[st].count += 1;
      statusCounts[st].entries.push({ amount: doc.total || 0, currency: doc.moneda || 'USD' });
    });

    const formatEntries = (entries: Array<{ amount: number; currency: string }>) =>
      entries.some(e => e.amount !== 0) ? formatCurrencyTotals(entries) : '';

    return [
      { name: 'Aprobadas', value: statusCounts.aprobado.count, formattedTotal: formatEntries(statusCounts.aprobado.entries), color: '#e3a672' },
      { name: 'Enviadas', value: statusCounts.enviado.count, formattedTotal: formatEntries(statusCounts.enviado.entries), color: '#3b82f6' },
      { name: 'Borradores', value: statusCounts.borrador.count, formattedTotal: formatEntries(statusCounts.borrador.entries), color: '#f59e0b' },
      { name: 'Rechazadas', value: statusCounts.rechazado.count, formattedTotal: formatEntries(statusCounts.rechazado.entries), color: '#ef4444' },
    ].filter(d => d.value > 0);
  }, [filteredDocumentos]);

  // 7. Lead Sources Data (Fuentes de adquisición)
  const leadSourceData = useMemo(() => {
    const sources: Record<string, number> = {};
    const scopedContactos =
      selectedContactoId === 'todos'
        ? filteredContactos
        : filteredContactos.filter(c => c.id === selectedContactoId);

    scopedContactos.forEach(c => {
      const src = c.fuente?.trim() || 'Directo / No especificado';
      sources[src] = (sources[src] || 0) + 1;
    });

    const palette = ['#d97736', '#e3a672', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4'];
    return Object.entries(sources)
      .map(([name, value], idx) => ({
        name,
        value,
        color: palette[idx % palette.length],
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [filteredContactos, selectedContactoId]);

  // 8. Communication Channel & Direction Data
  const channelData = useMemo(() => {
    const mail = filteredMensajes.filter(m => m.canal === 'email');
    const call = filteredMensajes.filter(m => m.canal === 'llamada');

    return [
      {
        channel: 'Email',
        inbound: mail.filter(m => m.direccion === 'inbound').length,
        outbound: mail.filter(m => m.direccion === 'outbound').length,
        total: mail.length,
        color: '#d97736',
      },
      {
        channel: 'Llamadas',
        inbound: call.filter(m => m.direccion === 'inbound' || (m.direccion as string) === 'entrante').length,
        outbound: call.filter(m => m.direccion === 'outbound' || (m.direccion as string) === 'saliente' || !m.direccion).length,
        total: call.length,
        color: '#8b5cf6',
      },
    ];
  }, [filteredMensajes]);

  // 9. Task Priority Breakdown (excluye tareas 'cancelada')
  const taskPriorityData = useMemo(() => {
    const urgentes = activeTasks.filter(t => t.prioridad === 'urgente');
    const altas = activeTasks.filter(t => t.prioridad === 'alta');
    const medias = activeTasks.filter(t => t.prioridad === 'media');
    const bajas = activeTasks.filter(t => t.prioridad === 'baja');

    return [
      { name: 'Urgente', completadas: urgentes.filter(t => t.estado === 'completada').length, pendientes: urgentes.filter(t => isTaskOpen(t)).length },
      { name: 'Alta', completadas: altas.filter(t => t.estado === 'completada').length, pendientes: altas.filter(t => isTaskOpen(t)).length },
      { name: 'Media', completadas: medias.filter(t => t.estado === 'completada').length, pendientes: medias.filter(t => isTaskOpen(t)).length },
      { name: 'Baja', completadas: bajas.filter(t => t.estado === 'completada').length, pendientes: bajas.filter(t => isTaskOpen(t)).length },
    ];
  }, [activeTasks]);

  return (
    <div className="space-y-3">
      {/* Top Tab Switcher: Métricas vs SLA + Maintenance / Archive */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-0.5 p-0.5 bg-inset border border-line rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('metricas')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'metricas'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-accent" />
            <span>Métricas & Embudo General</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sla')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'sla'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-accent" />
            <span>Panel SLA & Cuellos de Botella</span>
          </button>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setIsMantenimientoOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-amber-500/10 hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 transition-colors cursor-pointer"
            title="Gestión de archivados y purga de base de datos"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Archivado & Purga BD</span>
          </button>
        )}
      </div>

      {activeTab === 'sla' ? (
        <SLAPanelView />
      ) : (
        <>
          {hasChartsError && (
            <QueryErrorBanner
              title="No se pudieron cargar algunos datos de analíticas desde Supabase."
              error={firstChartsError}
              onRetry={handleRetryCharts}
            />
          )}

          {/* 1. Header with Compact Control Ribbon & Filters */}
          <div className="bg-surface border border-line rounded-lg p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {/* Controls Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Contact Filter */}
                <div className="relative">
                  <select
                    id="analytics-contact-filter"
                    value={selectedContactoId}
                    onChange={e => setSelectedContactoId(e.target.value)}
                    className="text-xs bg-inset border border-line rounded-md px-2.5 py-1 text-slate-700 dark:text-zinc-300 font-medium focus:outline-none focus:border-accent/70"
                  >
                    <option value="todos">Todos los Clientes ({activeContactos.length})</option>
                    {activeContactos.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pipeline Filter */}
                <div className="flex items-center p-0.5 bg-inset border border-line rounded-md text-xs font-medium">
                  <button
                    id="pipeline-filter-todos"
                    onClick={() => setPipelineFilter('todos')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      pipelineFilter === 'todos'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    Todos
                  </button>
                  <button
                    id="pipeline-filter-ventas"
                    onClick={() => setPipelineFilter('ventas')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      pipelineFilter === 'ventas'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    Ventas
                  </button>
                  <button
                    id="pipeline-filter-desarrollo"
                    onClick={() => setPipelineFilter('desarrollo')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      pipelineFilter === 'desarrollo'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    Desarrollo
                  </button>
                </div>

                {/* Time Period Filter */}
                <div className="flex items-center p-0.5 bg-inset border border-line rounded-md text-xs font-medium tabular-nums">
                  <button
                    id="period-filter-7d"
                    onClick={() => setPeriodo('7d')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      periodo === '7d'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong font-semibold'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    7D
                  </button>
                  <button
                    id="period-filter-30d"
                    onClick={() => setPeriodo('30d')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      periodo === '30d'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong font-semibold'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    30D
                  </button>
                  <button
                    id="period-filter-90d"
                    onClick={() => setPeriodo('90d')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      periodo === '90d'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong font-semibold'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    90D
                  </button>
                  <button
                    id="period-filter-todo"
                    onClick={() => setPeriodo('todo')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      periodo === 'todo'
                        ? 'bg-surface text-slate-900 dark:text-white border border-line-strong font-semibold'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    Todo
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Compact High-Signal Metric Cards (6 KPI Grid) */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {/* Total Cotizado */}
            <div className={`${cardHover} p-2.5 rounded-lg bg-surface border border-line hover:border-line-strong space-y-0.5 tabular-nums`}>
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
                <span className="text-2xs text-slate-400 dark:text-muted">
                  Cotizado
                </span>
                <DollarSign className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate" title={totalCotizadoText}>
                {totalCotizadoText}
              </div>
              <div className="text-2xs text-blue-600 dark:text-blue-400 font-medium truncate">
                {cotizacionesCount} cotiz. ({approvalRate}% aprob)
              </div>
            </div>

            {/* Total Aprobado */}
            <div className={`${cardHover} p-2.5 rounded-lg bg-surface border border-line hover:border-line-strong space-y-0.5 tabular-nums`}>
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
                <span className="text-2xs text-slate-400 dark:text-muted">
                  Aprobado
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-sm sm:text-base font-semibold text-emerald-600 dark:text-emerald-400 truncate" title={totalAprobadoText}>
                {totalAprobadoText}
              </div>
              <div className="text-2xs text-slate-500 dark:text-zinc-400 truncate">
                {aprobadosCount} cotizaciones
              </div>
            </div>

            {/* Win Rate */}
            <div className={`${cardHover} p-2.5 rounded-lg bg-surface border border-line hover:border-line-strong space-y-0.5 tabular-nums`}>
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
                <span className="text-2xs text-slate-400 dark:text-muted">
                  Win rate
                </span>
                <Award className="w-3.5 h-3.5 text-accent" />
              </div>
              <div className="text-base font-semibold text-slate-900 dark:text-white">
                {winRate}%
              </div>
              <div className="text-2xs text-emerald-600 dark:text-emerald-400 font-medium truncate">
                {ganados} ganados / {perdidos} perdidos
              </div>
            </div>

            {/* Proyectos Activos */}
            <div className={`${cardHover} p-2.5 rounded-lg bg-surface border border-line hover:border-line-strong space-y-0.5 tabular-nums`}>
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
                <span className="text-2xs text-slate-400 dark:text-muted">
                  Proyectos
                </span>
                <Briefcase className="w-3.5 h-3.5 text-purple-500" />
              </div>
              <div className="text-base font-semibold text-slate-900 dark:text-white">
                {filteredNegocios.length}
              </div>
              <div className="text-2xs text-slate-500 dark:text-zinc-400 truncate">
                {ventasUnicasCount} ventas / {devUnicosCount} dev
              </div>
            </div>

            {/* Tareas y Compromisos */}
            <div className={`${cardHover} p-2.5 rounded-lg bg-surface border border-line hover:border-line-strong space-y-0.5 tabular-nums`}>
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
                <span className="text-2xs text-slate-400 dark:text-muted">
                  Tareas
                </span>
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-base font-semibold text-slate-900 dark:text-white">
                {taskRate}%
              </div>
              <div className={`text-2xs font-medium truncate ${tareasVencidas > 0 ? 'text-rose-500 font-semibold' : 'text-slate-500 dark:text-zinc-400'}`}>
                {tareasCompletadas}/{activeTasks.length} ({tareasVencidas} vencidas)
              </div>
            </div>

            {/* Comunicaciones Totales */}
            <div className={`${cardHover} p-2.5 rounded-lg bg-surface border border-line hover:border-line-strong space-y-0.5 tabular-nums`}>
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
                <span className="text-2xs text-slate-400 dark:text-muted">
                  Mensajes
                </span>
                <MessageCircle className="w-3.5 h-3.5 text-cyan-500" />
              </div>
              <div className="text-base font-semibold text-slate-900 dark:text-white">
                {filteredMensajes.length}
              </div>
              <div className="text-2xs text-cyan-600 dark:text-cyan-400 font-medium truncate">
                {inboundMensajesCount} in / {outboundMensajesCount} out
              </div>
            </div>
          </div>

          {/* 3. Modular Bento Grid: Compact, High-Density 2 & 3 Column Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {/* Widget 1: Embudo de Conversión de Ventas */}
            <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-accent" />
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                    Embudo Comercial
                  </h3>
                </div>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {ventasFunnelFiltered.length} oportunidades
                </span>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={funnelData} layout="vertical" margin={{ top: 5, right: 10, left: 15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" className="dark:stroke-[#191b22]" horizontal={false} />
                    <XAxis type="number" stroke="#94a3b8" fontSize={CHART_FONT_SIZE} allowDecimals={false} />
                    <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={CHART_FONT_SIZE} width={75} tickLine={false} />
                    <Tooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip />} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {funnelData.map((entry, index) => (
                        <Cell key={`funnel-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-2xs text-slate-500 dark:text-zinc-400 tabular-nums">
                <span>Conversión Cierre:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{winRate}%</span>
              </div>
            </div>

            {/* Widget 2: Estado y Distribución de Cotizaciones */}
            <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-blue-500" />
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                    Estado Cotizaciones
                  </h3>
                </div>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {filteredDocumentos.length} emitidas
                </span>
              </div>

              <div className="h-44 w-full flex items-center justify-center">
                {quotationStatusData.length === 0 ? (
                  <div className="text-xs text-slate-400 dark:text-muted py-4">Sin cotizaciones en período</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={quotationStatusData}
                        cx="50%"
                        cy="46%"
                        innerRadius={42}
                        outerRadius={65}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {quotationStatusData.map((entry, index) => (
                          <Cell key={`quota-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip />} />
                      <Legend
                        verticalAlign="bottom"
                        height={26}
                        formatter={value => (
                          <span className="text-2xs text-slate-700 dark:text-zinc-300">{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-2xs text-slate-500 dark:text-zinc-400 tabular-nums">
                <span>En Negociación:</span>
                <span className="font-semibold text-blue-600 dark:text-blue-400">{totalEnNegociacionText}</span>
              </div>
            </div>

            {/* Widget 3: Fuentes de Captación (Lead Source) */}
            <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-500" />
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                    Fuentes de Clientes
                  </h3>
                </div>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {activeContactos.length} contactos
                </span>
              </div>

              <div className="h-44 w-full flex items-center justify-center">
                {leadSourceData.length === 0 ? (
                  <div className="text-xs text-slate-400 dark:text-muted py-4">Sin datos de fuente</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={leadSourceData}
                        cx="50%"
                        cy="46%"
                        innerRadius={42}
                        outerRadius={65}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {leadSourceData.map((entry, index) => (
                          <Cell key={`src-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip />} />
                      <Legend
                        verticalAlign="bottom"
                        height={26}
                        formatter={value => (
                          <span className="text-2xs text-slate-700 dark:text-zinc-300 truncate">{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-2xs text-slate-500 dark:text-zinc-400">
                <span>Principal canal:</span>
                <span className="font-semibold text-accent truncate max-w-[140px]">{leadSourceData[0]?.name || 'N/A'}</span>
              </div>
            </div>

            {/* Widget 4: Pipeline de Desarrollo & Proyectos */}
            <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-500" />
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                    Fases de Desarrollo
                  </h3>
                </div>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {devUnicosCount} proyectos
                </span>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={devData} margin={{ top: 10, right: 5, left: -25, bottom: 15 }}>
                    <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" className="dark:stroke-[#191b22]" vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke="#94a3b8"
                      fontSize={CHART_FONT_SIZE}
                      tickLine={false}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                    />
                    <YAxis stroke="#94a3b8" fontSize={CHART_FONT_SIZE} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip />} />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                      {devData.map((entry, index) => (
                        <Cell key={`dev-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-2xs text-slate-500 dark:text-zinc-400 tabular-nums">
                <span>En ejecución activa:</span>
                <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                  {devActiveCount}
                </span>
              </div>
            </div>

            {/* Widget 5: Canales de Comunicación (Inbound vs Outbound) */}
            <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                    Canales & Dirección
                  </h3>
                </div>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {filteredMensajes.length} mensajes
                </span>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channelData} margin={{ top: 10, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" className="dark:stroke-[#191b22]" vertical={false} />
                    <XAxis dataKey="channel" stroke="#94a3b8" fontSize={CHART_FONT_SIZE} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={CHART_FONT_SIZE} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip />} />
                    <Legend
                      verticalAlign="top"
                      height={22}
                      formatter={value => (
                        <span className="text-2xs text-slate-700 dark:text-zinc-300 capitalize">{value}</span>
                      )}
                    />
                    <Bar dataKey="inbound" name="Entrante (In)" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="outbound" name="Saliente (Out)" fill="#d97736" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-2xs text-slate-500 dark:text-zinc-400 tabular-nums">
                <span>Volumen Total Registrado:</span>
                <span className="font-semibold text-accent">
                  {channelData[0]?.total || 0} Emails / {channelData[1]?.total || 0} Llamadas
                </span>
              </div>
            </div>

            {/* Widget 6: Tareas por Prioridad & Salud Operativa */}
            <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 flex flex-col justify-between`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-500" />
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                    Resolución de Tareas
                  </h3>
                </div>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {activeTasks.length} tareas
                </span>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={taskPriorityData} margin={{ top: 10, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" className="dark:stroke-[#191b22]" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={CHART_FONT_SIZE} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={CHART_FONT_SIZE} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'transparent' }} content={<CustomTooltip />} />
                    <Legend
                      verticalAlign="top"
                      height={22}
                      formatter={value => (
                        <span className="text-2xs text-slate-700 dark:text-zinc-300 capitalize">{value}</span>
                      )}
                    />
                    <Bar dataKey="completadas" name="Completadas" fill="#e3a672" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="pendientes" name="Pendientes" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-2xs tabular-nums">
                <span className="text-slate-500 dark:text-zinc-400">Tareas Vencidas:</span>
                <span className={`font-semibold ${tareasVencidas > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                  {tareasVencidas} {tareasVencidas > 0 ? 'requieren atención' : 'al día'}
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Maintenance and Archiving Modal */}
      {isAdmin && (
        <MantenimientoArchivadosModal
          isOpen={isMantenimientoOpen}
          onClose={() => setIsMantenimientoOpen(false)}
          defaultTab="purga"
        />
      )}
    </div>
  );
}
