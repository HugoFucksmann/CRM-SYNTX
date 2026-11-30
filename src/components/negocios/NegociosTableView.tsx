import React, { useState, useMemo, useCallback, useDeferredValue, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Negocio, PipelineTipo, EtapaNegocio, StageGateConfirmPayload } from '../../types/crm';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useContactos } from '../../hooks/useContactos';
import { usePerfiles } from '../../hooks/usePerfiles';
import { useAuth } from '../../context/AuthContext';
import { StageGateModal } from './StageGateModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import { formatDate, normalizeString, getInitials } from '../../lib/utils';
import { ETAPAS_VENTAS_ORDEN, ETAPAS_DESARROLLO_ORDEN, getEtapaConfig, getStageSLAStatus, getStageReferenceDate } from '../../constants/pipelines';
import { Search, ArrowUpDown, ChevronRight, Video, AlertTriangle, Clock, ShieldAlert } from 'lucide-react';

interface NegociosTableViewProps {
  pipeline: PipelineTipo;
}

export function NegociosTableView({ pipeline }: NegociosTableViewProps) {
  const [archivadoFilter, setArchivadoFilter] = useState<'activos' | 'archivados' | 'todos'>('activos');
  const isVentas = pipeline === 'ventas';
  const archivadoParam = archivadoFilter === 'activos' ? false : archivadoFilter === 'archivados' ? true : 'todas';

  const ventasHook = useNegocios({ archivado: archivadoParam, enabled: isVentas });
  const desarrolloHook = useProyectos({ archivado: archivadoParam, enabled: !isVentas });

  const rawNegociosList = isVentas
    ? (archivadoFilter === 'activos' ? ventasHook.negocios : archivadoFilter === 'archivados' ? ventasHook.negociosArchivados : ventasHook.allNegocios)
    : (archivadoFilter === 'activos' ? desarrolloHook.proyectos : archivadoFilter === 'archivados' ? desarrolloHook.proyectosArchivados : desarrolloHook.allProyectos);

  const negocios = useMemo(() => (rawNegociosList || []) as Negocio[], [rawNegociosList]);
  const changeEtapa = isVentas ? ventasHook.changeEtapa : desarrolloHook.changeEtapa;
  const updateNegocio = isVentas ? ventasHook.updateNegocio : desarrolloHook.updateProyecto;
  const isChangingEtapa = isVentas ? ventasHook.isChangingEtapa : desarrolloHook.isChangingEtapa;
  const isError = isVentas ? ventasHook.isError : desarrolloHook.isError;
  const error = isVentas ? ventasHook.error : desarrolloHook.error;
  const refetch = isVentas ? ventasHook.refetch : desarrolloHook.refetch;
  const { perfiles } = usePerfiles();
  const { canWrite } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [stageFilter, setStageFilter] = useState<string>('todas');
  const [ownerFilter, setOwnerFilter] = useState<string>('todos');
  const [sortField, setSortField] = useState<'nombre_proyecto' | 'created_at' | 'etapa'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const ownerOptions = useMemo(() => {
    const map = new Map<string, string>();
    perfiles.forEach(p => {
      const name = p.nombre_completo || p.email;
      if (name) map.set(name, `${name} (${p.rol || 'agent'})`);
    });
    negocios.forEach(n => {
      const ownerName = n.responsable_nombre || n.responsable;
      if (ownerName && !map.has(ownerName)) map.set(ownerName, ownerName);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [perfiles, negocios]);

  // Stage-Gate modal state
  const [pendingTransition, setPendingTransition] = useState<{
    negocio: Negocio;
    targetEtapa: EtapaNegocio;
  } | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const { allContactos: contactos } = useContactos('', { enabled: Boolean(pendingTransition) });

  const stages = pipeline === 'ventas' ? ETAPAS_VENTAS_ORDEN : ETAPAS_DESARROLLO_ORDEN;
  const stageOptions = useMemo(
    () => stages.map(st => ({ id: st, label: getEtapaConfig(st).label })),
    [stages]
  );

  const filtered = useMemo(() => {
    const term = deferredSearchTerm ? normalizeString(deferredSearchTerm) : '';
    return negocios.filter(n => {
      if (stageFilter !== 'todas' && n.etapa !== stageFilter) return false;
      const ownerName = n.responsable_nombre || n.responsable || '';
      if (ownerFilter !== 'todos') {
        if (ownerFilter === 'sin_asignar' && ownerName) return false;
        if (ownerFilter !== 'sin_asignar' && ownerName !== ownerFilter) return false;
      }
      if (!term) return true;
      return (
        normalizeString(n.nombre_proyecto).includes(term) ||
        normalizeString(n.contacto?.nombre).includes(term) ||
        normalizeString(n.contacto?.empresa).includes(term) ||
        normalizeString(ownerName).includes(term)
      );
    });
  }, [negocios, stageFilter, ownerFilter, deferredSearchTerm]);

  const sorted = useMemo(() => {
    if (sortField === 'created_at') {
      const timeMap = new Map<string, number>();
      for (const item of filtered) {
        const ts = item.created_at ? new Date(item.created_at).getTime() : 0;
        timeMap.set(item.id, Number.isNaN(ts) ? 0 : ts);
      }
      return [...filtered].sort((a, b) => {
        const safeA = timeMap.get(a.id) ?? 0;
        const safeB = timeMap.get(b.id) ?? 0;
        return sortOrder === 'asc' ? safeA - safeB : safeB - safeA;
      });
    }
    return [...filtered].sort((a, b) => {
      const aVal = a[sortField] || '';
      const bVal = b[sortField] || '';
      return sortOrder === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [filtered, sortField, sortOrder]);

  const {
    visibleItems: visibleSorted,
    totalCount: visibleSortedTotal,
    hasMore: hasMoreRows,
    showMore: showMoreRows,
  } = useProgressiveList(sorted, {
    initialLimit: 50,
    step: 50,
    resetKey: `${pipeline}:${archivadoFilter}:${stageFilter}:${ownerFilter}:${sortField}:${sortOrder}:${deferredSearchTerm}`,
  });

  const handleSort = useCallback(
    (field: 'nombre_proyecto' | 'created_at' | 'etapa') => {
      setSortField(prevField => {
        if (prevField === field) {
          setSortOrder(prevOrder => (prevOrder === 'asc' ? 'desc' : 'asc'));
          return prevField;
        }
        setSortOrder('asc');
        return field;
      });
    },
    []
  );

  const handleStageSelectChange = useCallback(
    (negocio: Negocio, newEtapa: EtapaNegocio) => {
      if (!canWrite || newEtapa === negocio.etapa) return;
      setPendingTransition({ negocio, targetEtapa: newEtapa });
    },
    [canWrite]
  );

  const handleCloseStageGate = useCallback(() => {
    setPendingTransition(null);
  }, []);

  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const handleConfirmStageGate = useCallback(
    async (payload: StageGateConfirmPayload) => {
      if (!pendingTransition) return;
      const targetId = payload.negocioId || payload.proyectoId || pendingTransition.negocio.id;

      // 1. Update deal metadata if needed
      const updates: Partial<Negocio> = {};
      if (payload.contactoId && payload.contactoId !== pendingTransition.negocio.contacto_id) {
        updates.contacto_id = payload.contactoId;
      }
      if (payload.nombreProyectoNuevo && payload.nombreProyectoNuevo !== pendingTransition.negocio.nombre_proyecto) {
        updates.nombre_proyecto = payload.nombreProyectoNuevo;
      }
      if (
        payload.valorEstimado !== undefined &&
        payload.valorEstimado !== Number(pendingTransition.negocio.valor_estimado ?? 0)
      ) {
        updates.valor_estimado = payload.valorEstimado;
      }
      if (payload.moneda && payload.moneda !== (pendingTransition.negocio.moneda || 'USD')) {
        updates.moneda = payload.moneda;
      }
      if (payload.fechaInicio) {
        updates.fecha_inicio = payload.fechaInicio;
      }
      if (payload.motivoPerdida) {
        updates.motivo_perdida = payload.motivoPerdida;
      }

      if (Object.keys(updates).length > 0) {
        await updateNegocio({ id: targetId, ...updates });
      }

      // 2. Change stage with automation rules
      await changeEtapa({
        negocioId: targetId,
        nuevaEtapa: payload.nuevaEtapa,
        etapaAnterior: payload.etapaAnterior,
        motivo: payload.motivoPerdida || payload.motivoTransicion || 'Cambio desde vista tabla con validación Stage-Gate',
        contactoId: payload.contactoId,
        valorEstimado: payload.valorEstimado,
        moneda: payload.moneda,
        fechaInicio: payload.fechaInicio,
        motivoPerdida: payload.motivoPerdida,
        documentoId: payload.documentoId,
        presupuestoId: payload.presupuestoId,
        nombreProyectoNuevo: payload.nombreProyectoNuevo,
        crearDocumentoPresupuesto: payload.crearDocumentoPresupuesto,
        customEmailOptions: payload.customEmailOptions,
      });

      if (isMountedRef.current) {
        setPendingTransition(null);
      }
    },
    [pendingTransition, updateNegocio, changeEtapa]
  );

  return (
    <div className="space-y-2.5">
      {isError && (
        <QueryErrorBanner
          title={isVentas ? 'No se pudieron cargar las oportunidades.' : 'No se pudieron cargar los proyectos.'}
          error={error}
          onRetry={handleRetry}
        />
      )}

      {/* Filters bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por proyecto, cliente o responsable..."
            className="w-full pl-8 pr-3 py-1 rounded-md bg-surface border border-line text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Status Filter (Activos / Archivados / Todos) */}
          <select
            value={archivadoFilter}
            onChange={e => setArchivadoFilter(e.target.value as 'activos' | 'archivados' | 'todos')}
            className="px-2.5 py-1 rounded-md bg-surface border border-line text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
          >
            <option value="activos">Proyectos activos</option>
            <option value="archivados">Solo archivados</option>
            <option value="todos">Todos los registros</option>
          </select>

          {/* Stage Filter */}
          <select
            value={stageFilter}
            onChange={e => setStageFilter(e.target.value)}
            className="px-2.5 py-1 rounded-md bg-surface border border-line text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
          >
            <option value="todas">Todas las etapas ({negocios.length})</option>
            {stageOptions.map(opt => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Owner Filter */}
          <select
            value={ownerFilter}
            onChange={e => setOwnerFilter(e.target.value)}
            className="px-2.5 py-1 rounded-md bg-surface border border-line text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-accent/70"
          >
            <option value="todos">Todos los responsables</option>
            <option value="sin_asignar">Sin asignar</option>
            {ownerOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      {sorted.length === 0 ? (
        <div className="p-4 rounded-lg bg-surface border border-dashed border-line text-center text-xs text-slate-500 dark:text-muted">
          No se encontraron proyectos
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-zinc-300">
              <thead className="text-2xs bg-inset dark:bg-page border-b border-line text-slate-500 dark:text-zinc-400">
                <tr>
                  <th
                    onClick={() => handleSort('nombre_proyecto')}
                    className="px-3 py-2 font-medium cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Proyecto</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-muted" />
                    </div>
                  </th>
                  <th className="px-3 py-2 font-medium">Contacto</th>
                  <th className="px-3 py-2 font-medium">Responsable</th>
                  <th className="px-3 py-2 font-medium">Etapa</th>
                  <th className="px-3 py-2 font-medium">SLA</th>
                  <th className="px-3 py-2 font-medium">Reunión</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="px-3 py-2 font-medium cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Fecha</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-muted" />
                    </div>
                  </th>
                  <th className="px-3 py-2 font-medium text-right">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleSorted.map(n => (
                  <NegocioTableRow
                    key={n.id}
                    negocio={n}
                    stageOptions={stageOptions}
                    canWrite={canWrite}
                    onStageSelectChange={handleStageSelectChange}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-inset dark:bg-page border-t border-line">
            <LoadMoreBar
              compact
              loadedCount={visibleSorted.length}
              totalCount={visibleSortedTotal}
              hasMore={hasMoreRows}
              onLoadMore={showMoreRows}
              itemLabel={isVentas ? 'oportunidades' : 'proyectos'}
            />
          </div>
        </div>
      )}

      {/* Stage-Gate Modal on table transitions */}
      {pendingTransition && (
        <StageGateModal
          isOpen={true}
          onClose={handleCloseStageGate}
          negocio={pendingTransition.negocio}
          targetEtapa={pendingTransition.targetEtapa}
          sourceEtapa={pendingTransition.negocio.etapa}
          allContactos={contactos}
          onConfirm={handleConfirmStageGate}
          isSubmitting={isChangingEtapa}
        />
      )}
    </div>
  );
}

interface NegocioTableRowProps {
  negocio: Negocio;
  stageOptions: Array<{ id: EtapaNegocio; label: string }>;
  canWrite: boolean;
  onStageSelectChange: (negocio: Negocio, newEtapa: EtapaNegocio) => void;
}

const NegocioTableRow = React.memo(function NegocioTableRow({
  negocio: n,
  stageOptions,
  canWrite,
  onStageSelectChange,
}: NegocioTableRowProps) {
  const sla = getStageSLAStatus(n.etapa, getStageReferenceDate(n));
  const ownerLabel = n.responsable_nombre || n.responsable;

  return (
    <tr className="hover:bg-inset/70 dark:hover:bg-surface-hover transition-colors">
      <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
        <Link to={`/negocios/${n.id}`} className="hover:text-accent transition-colors">
          {n.nombre_proyecto}
        </Link>
      </td>
      <td className="px-3 py-2">
        {n.contacto ? (
          <Link to={`/contactos/${n.contacto.id}`} className="text-slate-600 dark:text-zinc-300 hover:text-accent truncate block">
            {n.contacto.nombre}
            {n.contacto.empresa && (
              <span className="text-slate-400 dark:text-muted text-2xs block">({n.contacto.empresa})</span>
            )}
          </Link>
        ) : (
          <span className="text-amber-500 dark:text-amber-400 text-2xs flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Sin contacto
          </span>
        )}
      </td>
      <td className="px-3 py-2">
        {ownerLabel ? (
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-full bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-300 flex items-center justify-center text-3xs font-medium">
              {getInitials(ownerLabel)}
            </div>
            <span className="text-slate-700 dark:text-zinc-300 text-xs">
              {ownerLabel}
            </span>
          </div>
        ) : (
          <span className="text-slate-400 dark:text-faint text-2xs">Sin asignar</span>
        )}
      </td>
      <td className="px-3 py-2">
        <select
          value={n.etapa}
          disabled={!canWrite}
          title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
          onChange={e => onStageSelectChange(n, e.target.value as EtapaNegocio)}
          className="text-xs rounded-md bg-inset dark:bg-page border border-line px-2 py-0.5 text-slate-700 dark:text-zinc-200 focus:border-accent/70 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {stageOptions.map(opt => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-2 tabular-nums">
        {sla.slaLimit ? (
          sla.isExceeded ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-3xs font-medium text-rose-600 dark:text-rose-400 border border-rose-500/25">
              <ShieldAlert className="w-3 h-3 shrink-0" />
              <span>{sla.daysInStage}d / {sla.slaLimit}d</span>
            </span>
          ) : sla.isWarning ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-3xs font-medium text-amber-600 dark:text-amber-400 border border-amber-500/25">
              <Clock className="w-3 h-3 shrink-0" />
              <span>{sla.daysInStage}d</span>
            </span>
          ) : (
            <span className="text-2xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{sla.daysInStage}d / {sla.slaLimit}d</span>
            </span>
          )
        ) : (
          <span
            className="text-slate-500 dark:text-muted text-2xs inline-flex items-center gap-1"
            title={`Tiempo transcurrido en etapa: ${sla.timeLabel}`}
          >
            <Clock className="w-2.5 h-2.5 text-slate-400 dark:text-faint" />
            <span>{sla.timeLabel}</span>
          </span>
        )}
      </td>
      <td className="px-3 py-2">
        {n.link_reunion ? (
          <SafeExternalLink
            href={n.link_reunion}
            className="inline-flex items-center gap-1 text-2xs text-accent hover:underline font-medium"
          >
            <Video className="w-3 h-3" />
            <span>Meet</span>
          </SafeExternalLink>
        ) : (
          <span className="text-slate-400 dark:text-faint text-2xs">—</span>
        )}
      </td>
      <td className="px-3 py-2 text-2xs text-slate-500 dark:text-muted tabular-nums">{formatDate(n.created_at)}</td>
      <td className="px-3 py-2 text-right">
        <Link
          to={`/negocios/${n.id}`}
          className="inline-flex items-center gap-1 text-2xs font-medium text-slate-500 dark:text-zinc-400 hover:text-accent"
        >
          <span>Ver</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </td>
    </tr>
  );
});
