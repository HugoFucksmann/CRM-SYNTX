import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useProyectos } from '../../hooks/useProyectos';
import { useNegocios } from '../../hooks/useNegocios';
import { usePerfiles } from '../../hooks/usePerfiles';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import {
  ETAPAS_VENTAS_ORDEN,
  ETAPAS_DESARROLLO_ORDEN,
  getEtapaConfig,
  getStageReferenceDate,
  getStageSLAStatus,
} from '../../constants/pipelines';
import { formatCurrency, formatCurrencyTotals, escapeCsvCell } from '../../lib/utils';
import { StageBadge } from '../shared/StageBadge';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { renderMetricValueSegments, useIsMetricMultiLine } from '../shared/metricValueUtils';
import { useCardHover } from '../../hooks/useCardHover';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import {
  Clock,
  CheckCircle2,
  TrendingDown,
  Activity,
  Download,
  ShieldAlert,
  Zap,
  Plus,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  Cell,
} from 'recharts';
import { CHART_FONT_SIZE } from '../../constants/typography';

const SLA_CHART_MARGIN = { top: 10, right: 10, left: -20, bottom: 20 } as const;
const SLA_AXIS_TICK = { fill: '#64748b', fontSize: CHART_FONT_SIZE } as const;
const SLA_LEGEND_STYLE = { fontSize: CHART_FONT_SIZE, paddingBottom: 10 } as const;
const SLA_TOOLTIP_CURSOR = { fill: 'transparent' } as const;
const SLA_BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

interface StageStatItem {
  stageId: string;
  name: string;
  targetSLA: number;
  avgDays: number;
  count: number;
  overdueCount: number;
  deviation: number;
  color: string;
}

interface SLATooltipProps {
  active?: boolean;
  payload?: Array<{ payload: StageStatItem }>;
}

function SLAVelocityTooltip({ active, payload }: SLATooltipProps) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900 text-white p-2.5 rounded-md border border-line-strong shadow-lg text-xs space-y-1">
        <span className="font-semibold text-xs block text-accent">{data.name}</span>
        <div className="flex justify-between gap-4 tabular-nums">
          <span className="text-slate-400">SLA Objetivo:</span>
          <span className="font-semibold">{data.targetSLA} días</span>
        </div>
        <div className="flex justify-between gap-4 tabular-nums">
          <span className="text-slate-400">Promedio Real:</span>
          <span className={`font-semibold ${data.avgDays > data.targetSLA ? 'text-rose-400' : 'text-emerald-400'}`}>
            {data.avgDays} días
          </span>
        </div>
        <div className="flex justify-between gap-4 tabular-nums">
          <span className="text-slate-400">Proyectos Activos:</span>
          <span className="font-semibold">{data.count} ({data.overdueCount} vencidos)</span>
        </div>
      </div>
    );
  }
  return null;
}

const SLA_TOOLTIP_ELEMENT = <SLAVelocityTooltip />;

const SLAVelocityChart = React.memo(function SLAVelocityChart({
  stageStats,
  pipelineFilter,
  onPipelineFilterChange,
}: {
  stageStats: StageStatItem[];
  pipelineFilter: 'todos' | 'ventas' | 'desarrollo';
  onPipelineFilterChange: (filter: 'todos' | 'ventas' | 'desarrollo') => void;
}) {
  return (
    <div className="bg-surface p-3 rounded-lg border border-line space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-2.5">
        <div>
          <h3 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-accent" />
            <span>Velocidad de Etapa: Promedio Real vs SLA Objetivo</span>
          </h3>
          <p className="text-2xs text-muted mt-0.5">
            Comparativa de días reales transcurridos frente al tiempo máximo pactado para cada fase
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-inset border border-line">
          <button
            onClick={() => onPipelineFilterChange('todos')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              pipelineFilter === 'todos'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            Todos
          </button>
          <button
            onClick={() => onPipelineFilterChange('ventas')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              pipelineFilter === 'ventas'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            Ventas
          </button>
          <button
            onClick={() => onPipelineFilterChange('desarrollo')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              pipelineFilter === 'desarrollo'
                ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                : 'text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            Desarrollo
          </button>
        </div>
      </div>

      <div className="h-68 w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={stageStats} margin={SLA_CHART_MARGIN}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
            <XAxis
              dataKey="name"
              tick={SLA_AXIS_TICK}
              interval={0}
              angle={-15}
              textAnchor="end"
            />
            <YAxis
              tick={SLA_AXIS_TICK}
              unit="d"
            />
            <Tooltip
              cursor={SLA_TOOLTIP_CURSOR}
              content={SLA_TOOLTIP_ELEMENT}
            />
            <Legend
              verticalAlign="top"
              align="right"
              wrapperStyle={SLA_LEGEND_STYLE}
            />
            <Bar dataKey="targetSLA" name="SLA Objetivo (Días)" fill="#64748b" radius={SLA_BAR_RADIUS} opacity={0.6} />
            <Bar dataKey="avgDays" name="Promedio Real (Días)" radius={SLA_BAR_RADIUS}>
              {stageStats.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.avgDays > entry.targetSLA ? '#f43f5e' : '#e3a672'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

interface DealWithSLA {
  id: string;
  nombre_proyecto?: string;
  etapa: string;
  pipeline?: string;
  responsable_nombre?: string | null;
  responsable?: string | null;
  valor_estimado?: number | null;
  moneda?: string | null;
  contacto?: { nombre?: string | null; empresa?: string | null } | null;
  slaDays: number;
  elapsedDays: number;
  daysInStage: number;
  ratio: number;
  status: 'a_tiempo' | 'advertencia' | 'vencido';
  excessDays: number;
}

const SLADealRow = React.memo(function SLADealRow({ deal }: { deal: DealWithSLA }) {
  const isOverdue = deal.status === 'vencido';
  const isWarning = deal.status === 'advertencia';

  return (
    <tr className="hover:bg-inset dark:hover:bg-surface-hover transition-colors">
      {/* SLA Badge */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        <span
          className={`inline-flex items-center gap-1.5 text-2xs font-semibold tabular-nums ${
            isOverdue
              ? 'text-rose-600 dark:text-rose-400'
              : isWarning
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${
            isOverdue ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
          }`} />
          {isOverdue ? `+${deal.excessDays}d Excedido` : isWarning ? 'En Riesgo' : 'En Tiempo'}
        </span>
      </td>

      {/* Project & Client */}
      <td className="px-3 py-2.5">
        <Link
          to={`/negocios/${deal.id}`}
          className="font-semibold text-slate-900 dark:text-white hover:text-accent block truncate max-w-[200px]"
        >
          {deal.nombre_proyecto}
        </Link>
        <div className="flex items-center gap-1 text-2xs text-muted mt-0.5">
          <span>{deal.contacto?.nombre || 'Sin contacto'}</span>
          {deal.contacto?.empresa && <span>({deal.contacto.empresa})</span>}
        </div>
      </td>

      {/* Stage */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        <StageBadge etapa={deal.etapa} size="sm" />
        <span className="block text-2xs text-faint tracking-tight mt-0.5 capitalize">
          Pipeline: {deal.pipeline || 'ventas'}
        </span>
      </td>

      {/* Owner */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        <span className="text-slate-700 dark:text-zinc-300 font-medium">
          {deal.responsable_nombre || deal.responsable || 'Sin Asignar'}
        </span>
      </td>

      {/* Time / SLA */}
      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
        <div>
          <span className={`font-semibold ${isOverdue ? 'text-rose-600 dark:text-rose-400' : isWarning ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-zinc-200'}`}>
            {deal.elapsedDays} días
          </span>
          <span className="text-faint text-2xs"> / {deal.slaDays}d límite</span>
        </div>
        {/* Progress Bar */}
        <div className="w-24 h-1.5 bg-inset rounded-full overflow-hidden mt-1">
          <div
            className={`h-full rounded-full ${
              isOverdue ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, Math.round(deal.ratio * 100))}%` }}
          />
        </div>
      </td>

      {/* Estimated Value */}
      <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-slate-900 dark:text-white tabular-nums">
        {deal.valor_estimado ? formatCurrency(deal.valor_estimado, deal.moneda || 'USD') : '-'}
      </td>

      {/* Actions */}
      <td className="px-3 py-2.5 whitespace-nowrap text-right space-x-1">
        <Link
          to={`/negocios/${deal.id}`}
          className="inline-flex items-center px-2 py-1 rounded-md text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset border border-line hover:bg-surface-hover transition-colors"
        >
          Ver
        </Link>
      </td>
    </tr>
  );
});

export function SLAPanelView() {
  const cardHover = useCardHover();
  const proyectosHook = useProyectos();
  const negociosHook = useNegocios();
  const { allProyectos } = proyectosHook;
  const { allNegocios } = negociosHook;
  const { perfiles } = usePerfiles();
  const { openQuickCreate } = useCRM();
  const { canWrite } = useAuth();
  const revokeTimersRef = useRef<Set<{ timerId: ReturnType<typeof setTimeout>; url: string }>>(new Set());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    const timers = revokeTimersRef.current;
    return () => {
      clearInterval(intervalId);
      timers.forEach(entry => {
        clearTimeout(entry.timerId);
        URL.revokeObjectURL(entry.url);
      });
      timers.clear();
    };
  }, []);

  const {
    isError: isProyectosError,
    error: proyectosError,
    refetch: refetchProyectos,
  } = proyectosHook;
  const {
    isError: isNegociosError,
    error: negociosError,
    refetch: refetchNegocios,
  } = negociosHook;

  const failedSLAHooks = useMemo(
    () =>
      [
        { isError: isProyectosError, error: proyectosError, refetch: refetchProyectos },
        { isError: isNegociosError, error: negociosError, refetch: refetchNegocios },
      ].filter(h => h.isError),
    [
      isProyectosError,
      proyectosError,
      refetchProyectos,
      isNegociosError,
      negociosError,
      refetchNegocios,
    ]
  );
  const hasSLAError = failedSLAHooks.length > 0;
  const firstSLAError = failedSLAHooks[0]?.error;
  const handleRetrySLA = useCallback(() => {
    failedSLAHooks.forEach(h => h.refetch());
  }, [failedSLAHooks]);

  const mergedNegocios = useMemo(() => {
    const activeProjs = allProyectos.filter(p => !p.archivado);
    const activeNegs = allNegocios.filter(n => !n.archivado);
    const projIds = new Set(activeProjs.map(p => p.id));
    const linkedNegocioIds = new Set(
      activeProjs.map(p => p.negocio_id).filter((id): id is string => Boolean(id))
    );
    const uniqueNegs = activeNegs.filter(
      n => !projIds.has(n.id) && !linkedNegocioIds.has(n.id)
    );
    return [...activeProjs, ...uniqueNegs];
  }, [allNegocios, allProyectos]);

  const ownerOptions = useMemo(() => {
    const map = new Map<string, string>();
    perfiles.forEach(p => {
      const name = p.nombre_completo || p.email;
      if (name) map.set(name, name);
    });
    mergedNegocios.forEach(n => {
      const ownerName = n.responsable_nombre || n.responsable;
      if (ownerName && !map.has(ownerName)) map.set(ownerName, ownerName);
    });
    return Array.from(map.values());
  }, [perfiles, mergedNegocios]);

  const [pipelineFilter, setPipelineFilter] = useState<'todos' | 'ventas' | 'desarrollo'>('todos');
  const [ownerFilter, setOwnerFilter] = useState<string>('todos');
  const [riskFilter, setRiskFilter] = useState<'todos' | 'vencidos' | 'advertencia' | 'a_tiempo'>('todos');
  const [sortOrder, setSortOrder] = useState<'mas_demorados' | 'monto_mayor'>('mas_demorados');

  // Active Deals calculation (Exclude final stages: ganado, perdido, finalizado)
  const activeNegocios = useMemo(() => {
    return mergedNegocios.filter(n => {
      const isFinished = n.etapa === 'ganado' || n.etapa === 'perdido' || n.etapa === 'finalizado';
      if (isFinished) return false;
      if (pipelineFilter !== 'todos' && (n.pipeline || 'ventas') !== pipelineFilter) return false;
      const ownerName = n.responsable_nombre || n.responsable || '';
      if (ownerFilter !== 'todos' && ownerName !== ownerFilter) return false;
      return true;
    });
  }, [mergedNegocios, pipelineFilter, ownerFilter]);

  // SLA Calculation per deal (aligned with getStageSLAStatus across Kanban, Detalle y Dashboard)
  const dealsWithSLA = useMemo(() => {
    return activeNegocios.map(negocio => {
      const rawRef = getStageReferenceDate(negocio);
      const sla = getStageSLAStatus(negocio.etapa, rawRef);
      const slaDays = sla.slaLimit || 3; // Default 3 days if not defined
      const parsedRef = rawRef ? Date.parse(rawRef) : nowMs;
      const referenceDate = isNaN(parsedRef) ? nowMs : parsedRef;
      const elapsedDays = Math.max(0.1, (nowMs - referenceDate) / (1000 * 60 * 60 * 24));
      const roundedDays = Math.round(elapsedDays * 10) / 10;

      const status: 'a_tiempo' | 'advertencia' | 'vencido' = sla.isExceeded
        ? 'vencido'
        : sla.isWarning
        ? 'advertencia'
        : 'a_tiempo';
      const ratio = sla.daysInStage / slaDays;
      const excessDays = sla.isExceeded ? Math.max(0, sla.daysInStage - slaDays) : 0;

      return {
        ...negocio,
        slaDays,
        elapsedDays: roundedDays,
        daysInStage: sla.daysInStage,
        ratio,
        status,
        excessDays,
      };
    });
  }, [activeNegocios, nowMs]);

  // Filter by risk
  const filteredDeals = useMemo(() => {
    const result = dealsWithSLA.filter(d => {
      if (riskFilter === 'vencidos') return d.status === 'vencido';
      if (riskFilter === 'advertencia') return d.status === 'advertencia';
      if (riskFilter === 'a_tiempo') return d.status === 'a_tiempo';
      return true;
    });

    result.sort((a, b) => {
      if (sortOrder === 'mas_demorados') {
        return b.ratio - a.ratio;
      }
      return (b.valor_estimado || 0) - (a.valor_estimado || 0);
    });

    return result;
  }, [dealsWithSLA, riskFilter, sortOrder]);

  // Summary Metrics
  const {
    totalActivos,
    totalVencidos,
    totalAdvertencia,
    totalATiempo,
    cumplimientoPorcentaje,
    valorEnRiesgoText,
  } = useMemo(() => {
    let vencidos = 0;
    let advertencia = 0;
    let aTiempo = 0;
    const riskEntries: Array<{ amount: number | null | undefined; currency?: string | null }> = [];
    for (const d of dealsWithSLA) {
      if (d.status === 'vencido') {
        vencidos += 1;
        riskEntries.push({ amount: d.valor_estimado, currency: d.moneda });
      } else if (d.status === 'advertencia') {
        advertencia += 1;
      } else {
        aTiempo += 1;
      }
    }
    const activos = dealsWithSLA.length;
    return {
      totalActivos: activos,
      totalVencidos: vencidos,
      totalAdvertencia: advertencia,
      totalATiempo: aTiempo,
      cumplimientoPorcentaje: activos > 0 ? Math.round((aTiempo / activos) * 100) : 100,
      valorEnRiesgoText: formatCurrencyTotals(riskEntries),
    };
  }, [dealsWithSLA]);

  // Stage Breakdown & Bottleneck Calculation (single-pass grouping O(N + S))
  const stageStats = useMemo<StageStatItem[]>(() => {
    const stages = pipelineFilter === 'desarrollo'
      ? ETAPAS_DESARROLLO_ORDEN.filter(s => s !== 'finalizado')
      : pipelineFilter === 'ventas'
      ? ETAPAS_VENTAS_ORDEN.filter(s => s !== 'ganado' && s !== 'perdido')
      : [...ETAPAS_VENTAS_ORDEN.filter(s => s !== 'ganado' && s !== 'perdido'), ...ETAPAS_DESARROLLO_ORDEN.filter(s => s !== 'finalizado')];

    const statsByStage = new Map<string, { sumDays: number; count: number; overdueCount: number }>();
    for (const d of dealsWithSLA) {
      let acc = statsByStage.get(d.etapa);
      if (!acc) {
        acc = { sumDays: 0, count: 0, overdueCount: 0 };
        statsByStage.set(d.etapa, acc);
      }
      acc.sumDays += d.elapsedDays;
      acc.count += 1;
      if (d.status === 'vencido') acc.overdueCount += 1;
    }

    return stages.map(st => {
      const config = getEtapaConfig(st);
      const acc = statsByStage.get(st);
      const count = acc?.count || 0;
      const targetSLA = config.slaDays || 3;
      const avgDays = count > 0 ? Math.round((acc!.sumDays / count) * 10) / 10 : 0;
      const overdueCount = acc?.overdueCount || 0;
      const deviation = targetSLA > 0 ? Math.round(((avgDays - targetSLA) / targetSLA) * 100) : 0;

      return {
        stageId: st,
        name: config.label,
        targetSLA,
        avgDays,
        count,
        overdueCount,
        deviation,
        color: config.color,
      };
    }).filter(s => s.count > 0 || pipelineFilter !== 'todos');
  }, [dealsWithSLA, pipelineFilter]);

  // Bottleneck detection (Stage with highest ratio and deals)
  const topBottleneck = useMemo(() => {
    let best: StageStatItem | null = null;
    let bestRatio = -Infinity;
    for (const s of stageStats) {
      if (s.count <= 0) continue;
      const r = s.avgDays / s.targetSLA;
      if (r > bestRatio) {
        bestRatio = r;
        best = s;
      }
    }
    return best;
  }, [stageStats]);

  // Export to CSV Functionality
  const handleExportCSV = useCallback(() => {
    const headers = [
      'Proyecto',
      'Cliente',
      'Empresa',
      'Pipeline',
      'Etapa',
      'Responsable',
      'Valor Estimado',
      'Dias en Etapa',
      'SLA Objetivo (Dias)',
      'Estado SLA',
    ];

    const rows = filteredDeals.map(d => [
      escapeCsvCell(d.nombre_proyecto),
      escapeCsvCell(d.contacto?.nombre || ''),
      escapeCsvCell(d.contacto?.empresa || ''),
      escapeCsvCell(d.pipeline || 'ventas'),
      escapeCsvCell(getEtapaConfig(d.etapa).label),
      escapeCsvCell(d.responsable_nombre || d.responsable || 'Sin Asignar'),
      escapeCsvCell(d.valor_estimado || 0),
      escapeCsvCell(d.elapsedDays),
      escapeCsvCell(d.slaDays),
      escapeCsvCell(d.status.toUpperCase()),
    ]);

    const csvBody = [headers.map(h => escapeCsvCell(h)).join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `CRM_SLA_Reporte_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      document.body.removeChild(link);
      const entry = {
        url,
        timerId: setTimeout(() => {
          URL.revokeObjectURL(url);
          revokeTimersRef.current.delete(entry);
        }, 1000),
      };
      revokeTimersRef.current.add(entry);
    }
  }, [filteredDeals]);

  const {
    isMultiLine: isRiskMultiLine,
    containerRef: riskContainerRef,
    valueRef: riskValueRef,
  } = useIsMetricMultiLine(valorEnRiesgoText);
  const formattedValorEnRiesgo = renderMetricValueSegments(valorEnRiesgoText);

  const {
    visibleItems: visibleDeals,
    totalCount: visibleDealsTotal,
    hasMore: hasMoreDeals,
    showMore: showMoreDeals,
  } = useProgressiveList(filteredDeals, {
    initialLimit: 50,
    step: 50,
    resetKey: `${pipelineFilter}:${ownerFilter}:${riskFilter}:${sortOrder}`,
  });

  const handleNewTask = useCallback(() => {
    if (canWrite) openQuickCreate('tarea');
  }, [canWrite, openQuickCreate]);

  return (
    <div className="space-y-3">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-surface p-3 rounded-lg border border-line">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-accent/10 text-accent">
              <Clock className="w-4 h-4" />
            </span>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              Panel SLA & Velocidad de Procesos
            </h2>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Monitoreo en tiempo real de estancamientos, tiempos por etapa y salud operativa de ventas y desarrollo
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset border border-line rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar SLA (.csv)</span>
          </button>
          <button
            onClick={handleNewTask}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear tarea de seguimiento'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Tarea de Seguimiento</span>
          </button>
        </div>
      </div>

      {hasSLAError && (
        <QueryErrorBanner
          title="No se pudieron cargar los datos de SLA desde Supabase."
          error={firstSLAError}
          onRetry={handleRetrySLA}
        />
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Metric 1: SLA Compliance */}
        <div className={`${cardHover} bg-surface p-3 rounded-lg border border-line hover:border-line-strong flex items-center justify-between`}>
          <div>
            <span className="text-2xs font-medium text-muted">
              Cumplimiento SLA
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className={`text-xl font-semibold tabular-nums ${
                cumplimientoPorcentaje >= 80 ? 'text-emerald-600 dark:text-emerald-400' : cumplimientoPorcentaje >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {cumplimientoPorcentaje}%
              </span>
              <span className="text-xs text-muted tabular-nums">
                ({totalATiempo}/{totalActivos})
              </span>
            </div>
            <span className="text-2xs text-faint block mt-0.5">
              Proyectos dentro de plazo
            </span>
          </div>
          <div className={`w-9 h-9 rounded-md flex items-center justify-center ${
            cumplimientoPorcentaje >= 80 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
          }`}>
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 2: Overdue SLA */}
        <div className={`${cardHover} bg-surface p-3 rounded-lg border border-line hover:border-line-strong flex items-center justify-between`}>
          <div>
            <span className="text-2xs font-medium text-muted">
              Estancados / Vencidos
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                {totalVencidos}
              </span>
              <span className="text-xs text-muted tabular-nums">
                + {totalAdvertencia} en riesgo
              </span>
            </div>
            <span className="text-2xs text-faint block mt-0.5">
              Superaron el SLA límite
            </span>
          </div>
          <div className="w-9 h-9 rounded-md bg-rose-500/10 text-rose-500 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 3: Pipeline Value at Risk */}
        <div className={`${cardHover} bg-surface p-3 rounded-lg border border-line hover:border-line-strong flex items-center justify-between gap-2`}>
          <div className="min-w-0 flex-1">
            <span className="text-2xs font-medium text-muted">
              Valor en Riesgo
            </span>
            <div ref={riskContainerRef} className="flex items-baseline gap-2 mt-1 min-w-0">
              <span
                ref={riskValueRef}
                className={`${
                  isRiskMultiLine ? 'text-xs' : 'text-lg'
                } font-semibold text-slate-900 dark:text-white leading-tight break-words tabular-nums`}
              >
                {formattedValorEnRiesgo}
              </span>
            </div>
            <span className="text-2xs text-faint block mt-0.5">
              En oportunidades vencidas
            </span>
          </div>
          <div className="w-9 h-9 rounded-md bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 4: Top Bottleneck */}
        <div className={`${cardHover} bg-surface p-3 rounded-lg border border-line hover:border-line-strong flex items-center justify-between`}>
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-2xs font-medium text-muted">
              Principal Cuello de Botella
            </span>
            <div className="mt-1">
              <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                {topBottleneck ? topBottleneck.name : 'Ninguno'}
              </span>
              <span className="text-xs text-rose-600 dark:text-rose-400 font-medium block mt-0.5 tabular-nums">
                {topBottleneck ? `Promedio ${topBottleneck.avgDays}d (Meta: ${topBottleneck.targetSLA}d)` : 'Flujo óptimo'}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-md bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Stage Velocity Comparison Chart (memoized so table filters don't re-render Recharts) */}
      <SLAVelocityChart
        stageStats={stageStats}
        pipelineFilter={pipelineFilter}
        onPipelineFilterChange={setPipelineFilter}
      />

      {/* Active Stagnant & Overdue Matrix */}
      <div className="bg-surface rounded-lg border border-line overflow-hidden space-y-3 p-3">
        {/* Table Filter Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 border-b border-line pb-2.5">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 tabular-nums">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
              <span>Matriz de Oportunidades & Alertas de SLA ({filteredDeals.length})</span>
            </h3>
            <p className="text-2xs text-muted mt-0.5">
              Listado priorizado con semáforo de riesgo y accesos directos para desbloquear proyectos
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Risk filter */}
            <select
              value={riskFilter}
              onChange={e => setRiskFilter(e.target.value as 'todos' | 'vencidos' | 'advertencia' | 'a_tiempo')}
              className="px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-accent/70"
            >
              <option value="todos">Todos los Estados ({dealsWithSLA.length})</option>
              <option value="vencidos">🔴 Solo Vencidos ({totalVencidos})</option>
              <option value="advertencia">🟡 En Advertencia ({totalAdvertencia})</option>
              <option value="a_tiempo">🟢 En Tiempo ({totalATiempo})</option>
            </select>

            {/* Owner Filter */}
            <select
              value={ownerFilter}
              onChange={e => setOwnerFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-accent/70"
            >
              <option value="todos">Todos los Responsables</option>
              {ownerOptions.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            {/* Sort order */}
            <select
              value={sortOrder}
              onChange={e => setSortOrder(e.target.value as 'mas_demorados' | 'monto_mayor')}
              className="px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-accent/70"
            >
              <option value="mas_demorados">Ordenar: Más Estancados</option>
              <option value="monto_mayor">Ordenar: Mayor Monto</option>
            </select>
          </div>
        </div>

        {/* Table / Cards List */}
        {filteredDeals.length === 0 ? (
          <div className="p-4 text-center bg-inset dark:bg-page rounded-lg border border-line">
            <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-1.5" />
            <span className="text-xs font-semibold text-slate-900 dark:text-white block">
              No hay proyectos en este estado de riesgo
            </span>
            <span className="text-xs text-muted mt-0.5 block">
              Todos los proyectos seleccionados cumplen con sus plazos operativos
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-inset dark:bg-page text-muted border-b border-line">
                  <tr>
                    <th className="px-3 py-2 font-medium">Semáforo</th>
                    <th className="px-3 py-2 font-medium">Proyecto & Cliente</th>
                    <th className="px-3 py-2 font-medium">Etapa Actual</th>
                    <th className="px-3 py-2 font-medium">Responsable</th>
                    <th className="px-3 py-2 font-medium">Días / SLA Límite</th>
                    <th className="px-3 py-2 font-medium">Valor Estimado</th>
                    <th className="px-3 py-2 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleDeals.map(deal => (
                    <SLADealRow key={deal.id} deal={deal} />
                  ))}
                </tbody>
              </table>
            </div>
            <LoadMoreBar
              compact
              onlyWhenHasMore
              loadedCount={visibleDeals.length}
              totalCount={visibleDealsTotal}
              hasMore={hasMoreDeals}
              onLoadMore={showMoreDeals}
              itemLabel="oportunidades"
            />
          </div>
        )}
      </div>
    </div>
  );
}
