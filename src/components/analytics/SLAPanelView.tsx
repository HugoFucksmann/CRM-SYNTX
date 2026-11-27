import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useProyectos } from '../../hooks/useProyectos';
import { useNegocios } from '../../hooks/useNegocios';
import { useContactos } from '../../hooks/useContactos';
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

export function SLAPanelView() {
  const proyectosHook = useProyectos();
  const negociosHook = useNegocios();
  const contactosHook = useContactos();
  const { allProyectos } = proyectosHook;
  const { allNegocios } = negociosHook;
  const { perfiles } = usePerfiles();
  const { openQuickCreate } = useCRM();
  const { canWrite } = useAuth();

  const failedSLAHooks = [proyectosHook, negociosHook, contactosHook].filter(h => h.isError);
  const hasSLAError = failedSLAHooks.length > 0;
  const firstSLAError = failedSLAHooks[0]?.error;
  const handleRetrySLA = () => {
    failedSLAHooks.forEach(h => h.refetch());
  };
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
    const now = new Date().getTime();

    return activeNegocios.map(negocio => {
      const rawRef = getStageReferenceDate(negocio);
      const sla = getStageSLAStatus(negocio.etapa, rawRef);
      const slaDays = sla.slaLimit || 3; // Default 3 days if not defined
      const parsedRef = rawRef ? new Date(rawRef).getTime() : now;
      const referenceDate = isNaN(parsedRef) ? now : parsedRef;
      const elapsedDays = Math.max(0.1, (now - referenceDate) / (1000 * 60 * 60 * 24));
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
  }, [activeNegocios]);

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
  const totalActivos = dealsWithSLA.length;
  const totalVencidos = dealsWithSLA.filter(d => d.status === 'vencido').length;
  const totalAdvertencia = dealsWithSLA.filter(d => d.status === 'advertencia').length;
  const totalATiempo = dealsWithSLA.filter(d => d.status === 'a_tiempo').length;

  const cumplimientoPorcentaje = totalActivos > 0 ? Math.round((totalATiempo / totalActivos) * 100) : 100;
  const valorEnRiesgoText = formatCurrencyTotals(
    dealsWithSLA
      .filter(d => d.status === 'vencido')
      .map(d => ({ amount: d.valor_estimado, currency: d.moneda }))
  );

  // Stage Breakdown & Bottleneck Calculation
  const stageStats = useMemo(() => {
    const stages = pipelineFilter === 'desarrollo' 
      ? ETAPAS_DESARROLLO_ORDEN.filter(s => s !== 'finalizado')
      : pipelineFilter === 'ventas'
      ? ETAPAS_VENTAS_ORDEN.filter(s => s !== 'ganado' && s !== 'perdido')
      : [...ETAPAS_VENTAS_ORDEN.filter(s => s !== 'ganado' && s !== 'perdido'), ...ETAPAS_DESARROLLO_ORDEN.filter(s => s !== 'finalizado')];

    return stages.map(st => {
      const config = getEtapaConfig(st);
      const dealsInStage = dealsWithSLA.filter(d => d.etapa === st);
      const count = dealsInStage.length;
      const targetSLA = config.slaDays || 3;
      const avgDays = count > 0 
        ? Math.round((dealsInStage.reduce((acc, d) => acc + d.elapsedDays, 0) / count) * 10) / 10 
        : 0;
      const overdueCount = dealsInStage.filter(d => d.status === 'vencido').length;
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

  // Bottleneck detection (Stage with highest positive deviation and deals)
  const topBottleneck = useMemo(() => {
    const withDeals = stageStats.filter(s => s.count > 0);
    if (withDeals.length === 0) return null;
    return [...withDeals].sort((a, b) => b.avgDays / b.targetSLA - a.avgDays / a.targetSLA)[0];
  }, [stageStats]);

  // Export to CSV Functionality
  const handleExportCSV = () => {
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
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#111114] p-5 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#ff5500]/10 text-[#ff5500]">
              <Clock className="w-5 h-5" />
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Panel SLA & Velocidad de Procesos
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Monitoreo en tiempo real de estancamientos, tiempos por etapa y salud operativa de ventas y desarrollo
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#14161e] border border-slate-200 dark:border-[#1f1f24] rounded-xl hover:bg-slate-200 dark:hover:bg-surface-hover transition-all cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar SLA (.csv)</span>
          </button>
          <button
            onClick={() => canWrite && openQuickCreate('tarea')}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear tarea de seguimiento'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-xs"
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: SLA Compliance */}
        <div className="bg-white dark:bg-[#111114] p-4 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Cumplimiento SLA
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className={`text-2xl font-bold  ${
                cumplimientoPorcentaje >= 80 ? 'text-emerald-500' : cumplimientoPorcentaje >= 60 ? 'text-amber-500' : 'text-rose-500'
              }`}>
                {cumplimientoPorcentaje}%
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                ({totalATiempo}/{totalActivos})
              </span>
            </div>
            <span className="text-2xs text-slate-400 dark:text-zinc-500 block mt-0.5">
              Proyectos dentro de plazo
            </span>
          </div>
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
            cumplimientoPorcentaje >= 80 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
          }`}>
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 2: Overdue SLA */}
        <div className="bg-white dark:bg-[#111114] p-4 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Estancados / Vencidos
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-rose-500">
                {totalVencidos}
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                + {totalAdvertencia} en riesgo
              </span>
            </div>
            <span className="text-2xs text-slate-400 dark:text-zinc-500 block mt-0.5">
              Superaron el SLA límite
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 3: Pipeline Value at Risk */}
        <div className="bg-white dark:bg-[#111114] p-4 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Valor en Riesgo
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words">
                {valorEnRiesgoText}
              </span>
            </div>
            <span className="text-2xs text-slate-400 dark:text-zinc-500 block mt-0.5">
              En oportunidades vencidas
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <TrendingDown className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 4: Top Bottleneck */}
        <div className="bg-white dark:bg-[#111114] p-4 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs flex items-center justify-between">
          <div className="min-w-0 flex-1 pr-2">
            <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
              Principal Cuello de Botella
            </span>
            <div className="mt-1">
              <span className="text-sm font-bold text-slate-900 dark:text-white block truncate">
                {topBottleneck ? topBottleneck.name : 'Ninguno'}
              </span>
              <span className="text-xs text-rose-500 font-semibold block mt-0.5">
                {topBottleneck ? `Promedio ${topBottleneck.avgDays}d (Meta: ${topBottleneck.targetSLA}d)` : 'Flujo óptimo'}
              </span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
            <Zap className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Stage Velocity Comparison Chart */}
      <div className="bg-white dark:bg-[#111114] p-5 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-[#1f1f24] pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#ff5500]" />
              <span>Velocidad de Etapa: Promedio Real vs SLA Objetivo</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Comparativa de días reales transcurridos frente al tiempo máximo pactado para cada fase
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPipelineFilter('todos')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                pipelineFilter === 'todos'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-surface-hover'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setPipelineFilter('ventas')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                pipelineFilter === 'ventas'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-surface-hover'
              }`}
            >
              Ventas
            </button>
            <button
              onClick={() => setPipelineFilter('desarrollo')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                pipelineFilter === 'desarrollo'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-surface-hover'
              }`}
            >
              Desarrollo
            </button>
          </div>
        </div>

        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageStats} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#64748b', fontSize: CHART_FONT_SIZE }}
                interval={0}
                angle={-15}
                textAnchor="end"
              />
              <YAxis
                tick={{ fill: '#64748b', fontSize: CHART_FONT_SIZE }}
                unit="d"
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1">
                        <span className="font-bold text-sm block text-[#ff5500]">{data.name}</span>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">SLA Objetivo:</span>
                          <span className=" font-semibold">{data.targetSLA} días</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Promedio Real:</span>
                          <span className={` font-semibold ${data.avgDays > data.targetSLA ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {data.avgDays} días
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Proyectos Activos:</span>
                          <span className=" font-semibold">{data.count} ({data.overdueCount} vencidos)</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ fontSize: CHART_FONT_SIZE, paddingBottom: 10 }}
              />
              <Bar dataKey="targetSLA" name="SLA Objetivo (Días)" fill="#64748b" radius={[4, 4, 0, 0]} opacity={0.6} />
              <Bar dataKey="avgDays" name="Promedio Real (Días)" radius={[4, 4, 0, 0]}>
                {stageStats.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.avgDays > entry.targetSLA ? '#f43f5e' : '#10b981'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Active Stagnant & Overdue Matrix */}
      <div className="bg-white dark:bg-[#111114] rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs overflow-hidden space-y-4 p-5">
        {/* Table Filter Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-[#1f1f24] pb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              <span>Matriz de Oportunidades & Alertas de SLA ({filteredDeals.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Listado priorizado con semáforo de riesgo y accesos directos para desbloquear proyectos
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Risk filter */}
            <select
              value={riskFilter}
              onChange={e => setRiskFilter(e.target.value as 'todos' | 'vencidos' | 'advertencia' | 'a_tiempo')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-[#ff5500]"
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
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-[#ff5500]"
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
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-[#ff5500]"
            >
              <option value="mas_demorados">Ordenar: Más Estancados</option>
              <option value="monto_mayor">Ordenar: Mayor Monto</option>
            </select>
          </div>
        </div>

        {/* Table / Cards List */}
        {filteredDeals.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 dark:bg-[#0b0b0d] rounded-xl border border-slate-200 dark:border-[#1f1f24]">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white block">
              ¡Excelente! No hay proyectos en este estado de riesgo
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400 mt-1 block">
              Todos los proyectos seleccionados cumplen con sus plazos operativos
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0b0b0d] text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-[#1f1f24]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Semáforo</th>
                  <th className="px-3.5 py-2.5 font-semibold">Proyecto & Cliente</th>
                  <th className="px-3.5 py-2.5 font-semibold">Etapa Actual</th>
                  <th className="px-3.5 py-2.5 font-semibold">Responsable</th>
                  <th className="px-3.5 py-2.5 font-semibold">Días / SLA Límite</th>
                  <th className="px-3.5 py-2.5 font-semibold">Valor Estimado</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1f1f24]">
                {filteredDeals.map(deal => {
                  const isOverdue = deal.status === 'vencido';
                  const isWarning = deal.status === 'advertencia';

                  return (
                    <tr
                      key={deal.id}
                      className="hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors"
                    >
                      {/* SLA Badge */}
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-2xs font-bold ${
                            isOverdue
                              ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                              : isWarning
                              ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isOverdue ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                          }`} />
                          {isOverdue ? `+${deal.excessDays}d Excedido` : isWarning ? 'En Riesgo' : 'En Tiempo'}
                        </span>
                      </td>

                      {/* Project & Client */}
                      <td className="px-3.5 py-3">
                        <Link
                          to={`/negocios/${deal.id}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-[#ff5500] dark:hover:text-[#ff5500] block truncate max-w-[200px]"
                        >
                          {deal.nombre_proyecto}
                        </Link>
                        <div className="flex items-center gap-1 text-2xs text-slate-500 dark:text-zinc-400 mt-0.5">
                          <span>{deal.contacto?.nombre || 'Sin contacto'}</span>
                          {deal.contacto?.empresa && <span>({deal.contacto.empresa})</span>}
                        </div>
                      </td>

                      {/* Stage */}
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <StageBadge etapa={deal.etapa} size="sm" />
                        <span className="block text-2xs text-slate-400 dark:text-zinc-500 tracking-tight mt-0.5 capitalize">
                          Pipeline: {deal.pipeline || 'ventas'}
                        </span>
                      </td>

                      {/* Owner */}
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span className="text-slate-700 dark:text-zinc-300 font-medium">
                          {deal.responsable_nombre || deal.responsable || 'Sin Asignar'}
                        </span>
                      </td>

                      {/* Time / SLA */}
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="">
                          <span className={`font-bold ${isOverdue ? 'text-rose-500' : isWarning ? 'text-amber-500' : 'text-slate-800 dark:text-zinc-200'}`}>
                            {deal.elapsedDays} días
                          </span>
                          <span className="text-slate-400 dark:text-zinc-500 text-2xs"> / {deal.slaDays}d límite</span>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-24 h-1.5 bg-slate-200 dark:bg-[#18181c] rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${
                              isOverdue ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.round(deal.ratio * 100))}%` }}
                          />
                        </div>
                      </td>

                      {/* Estimated Value */}
                      <td className="px-3.5 py-3 whitespace-nowrap font-semibold text-slate-900 dark:text-white">
                        {deal.valor_estimado ? formatCurrency(deal.valor_estimado, deal.moneda || 'USD') : '-'}
                      </td>

                      {/* Actions */}
                      <td className="px-3.5 py-3 whitespace-nowrap text-right space-x-1">
                        <Link
                          to={`/negocios/${deal.id}`}
                          className="inline-flex items-center px-2.5 py-1 rounded-lg text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#14161e] border border-slate-200 dark:border-[#1f1f24] hover:bg-slate-200 dark:hover:bg-surface-hover transition-colors"
                        >
                          Ver
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
