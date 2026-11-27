import React, { useState, useMemo } from 'react';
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

  const ventasHook = useNegocios({ archivado: archivadoParam });
  const desarrolloHook = useProyectos({ archivado: archivadoParam });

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
  const { contactos } = useContactos();
  const { perfiles } = usePerfiles();
  const { canWrite } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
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

  const stages = pipeline === 'ventas' ? ETAPAS_VENTAS_ORDEN : ETAPAS_DESARROLLO_ORDEN;

  const filtered = useMemo(() => {
    return negocios.filter(n => {
      if (stageFilter !== 'todas' && n.etapa !== stageFilter) return false;
      const ownerName = n.responsable_nombre || n.responsable || '';
      if (ownerFilter !== 'todos') {
        if (ownerFilter === 'sin_asignar' && ownerName) return false;
        if (ownerFilter !== 'sin_asignar' && ownerName !== ownerFilter) return false;
      }
      if (!searchTerm) return true;
      const term = normalizeString(searchTerm);
      return (
        normalizeString(n.nombre_proyecto).includes(term) ||
        normalizeString(n.contacto?.nombre).includes(term) ||
        normalizeString(n.contacto?.empresa).includes(term) ||
        normalizeString(ownerName).includes(term)
      );
    });
  }, [negocios, stageFilter, ownerFilter, searchTerm]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const aVal = a[sortField] || '';
      const bVal = b[sortField] || '';
      if (sortField === 'created_at') {
        const ta = new Date(aVal).getTime();
        const tb = new Date(bVal).getTime();
        const safeA = isNaN(ta) ? 0 : ta;
        const safeB = isNaN(tb) ? 0 : tb;
        return sortOrder === 'asc' ? safeA - safeB : safeB - safeA;
      }
      return sortOrder === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [filtered, sortField, sortOrder]);

  const handleSort = (field: 'nombre_proyecto' | 'created_at' | 'etapa') => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleStageSelectChange = (negocio: Negocio, newEtapa: EtapaNegocio) => {
    if (!canWrite || newEtapa === negocio.etapa) return;
    setPendingTransition({ negocio, targetEtapa: newEtapa });
  };

  const handleConfirmStageGate = async (payload: StageGateConfirmPayload) => {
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
    if (payload.valorEstimado !== undefined) {
      updates.valor_estimado = payload.valorEstimado;
    }
    if (payload.moneda) {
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

    setPendingTransition(null);
  };

  return (
    <div className="space-y-3">
      {isError && (
        <QueryErrorBanner
          title={isVentas ? 'No se pudieron cargar las oportunidades.' : 'No se pudieron cargar los proyectos.'}
          error={error}
          onRetry={() => refetch()}
        />
      )}

      {/* Filters bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por proyecto, cliente o responsable..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter (Activos / Archivados / Todos) */}
          <select
            value={archivadoFilter}
            onChange={e => setArchivadoFilter(e.target.value as 'activos' | 'archivados' | 'todos')}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
          >
            <option value="activos">Proyectos Activos</option>
            <option value="archivados">🗄️ Solo Archivados</option>
            <option value="todos">Todos los registros</option>
          </select>

          {/* Stage Filter */}
          <select
            value={stageFilter}
            onChange={e => setStageFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
          >
            <option value="todas">Todas las etapas ({negocios.length})</option>
            {stages.map(st => (
              <option key={st} value={st}>
                {getEtapaConfig(st).label}
              </option>
            ))}
          </select>

          {/* Owner Filter */}
          <select
            value={ownerFilter}
            onChange={e => setOwnerFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 focus:outline-hidden focus:border-[#ff5500]"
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
        <div className="p-8 rounded-xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center text-xs text-slate-500 dark:text-zinc-500 ">
          No se encontraron proyectos
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-zinc-300">
              <thead className="text-2xs bg-slate-50 dark:bg-[#0b0b0d] border-b border-slate-200 dark:border-[#1f1f24] text-slate-500 dark:text-zinc-400">
                <tr>
                  <th
                    onClick={() => handleSort('nombre_proyecto')}
                    className="px-3.5 py-2.5 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Proyecto</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </th>
                  <th className="px-3.5 py-2.5">Contacto</th>
                  <th className="px-3.5 py-2.5">Responsable</th>
                  <th className="px-3.5 py-2.5">Etapa Actual & Validación</th>
                  <th className="px-3.5 py-2.5">SLA / Alerta</th>
                  <th className="px-3.5 py-2.5">Reunión</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="px-3.5 py-2.5 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Fecha</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </th>
                  <th className="px-3.5 py-2.5 text-right">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1f1f24]">
                {sorted.map(n => {
                  const sla = getStageSLAStatus(n.etapa, getStageReferenceDate(n));
                  const ownerLabel = n.responsable_nombre || n.responsable;

                  return (
                    <tr key={n.id} className="hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                        <Link to={`/negocios/${n.id}`} className="hover:text-[#ff5500] transition-colors">
                          {n.nombre_proyecto}
                        </Link>
                      </td>
                      <td className="px-3.5 py-2.5">
                        {n.contacto ? (
                          <Link to={`/contactos/${n.contacto.id}`} className="text-slate-600 dark:text-zinc-300 hover:text-[#ff5500] truncate block">
                            {n.contacto.nombre}
                            {n.contacto.empresa && (
                              <span className="text-slate-400 dark:text-zinc-500 text-2xs block ">({n.contacto.empresa})</span>
                            )}
                          </Link>
                        ) : (
                          <span className="text-amber-500 dark:text-amber-400 text-2xs flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Sin contacto
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {ownerLabel ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-[#ff5500]/20 text-[#ff5500] flex items-center justify-center text-2xs font-bold">
                              {getInitials(ownerLabel)}
                            </div>
                            <span className="font-medium text-slate-700 dark:text-zinc-300 text-xs">
                              {ownerLabel}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-zinc-600 text-2xs">Sin asignar</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <select
                          value={n.etapa}
                          disabled={!canWrite}
                          title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                          onChange={e => handleStageSelectChange(n, e.target.value as EtapaNegocio)}
                          className="text-xs rounded-md bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] px-2 py-1 text-slate-700 dark:text-zinc-200 focus:border-[#ff5500] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {stages.map(st => (
                            <option key={st} value={st}>
                              {getEtapaConfig(st).label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3.5 py-2.5">
                        {sla.slaLimit ? (
                          sla.isExceeded ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30 animate-pulse">
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                              <span>SLA Excedido ({sla.daysInStage}d/{sla.slaLimit}d)</span>
                            </span>
                          ) : sla.isWarning ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{sla.daysInStage}d en etapa</span>
                            </span>
                          ) : (
                            <span className="text-2xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>{sla.daysInStage}d (SLA {sla.slaLimit}d)</span>
                            </span>
                          )
                        ) : (
                          <span
                            className="text-slate-500 dark:text-zinc-500 text-2xs inline-flex items-center gap-1"
                            title={`Tiempo transcurrido en etapa: ${sla.timeLabel}`}
                          >
                            <Clock className="w-2.5 h-2.5 text-slate-400 dark:text-zinc-600" />
                            <span>{sla.timeLabel}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {n.link_reunion ? (
                          <SafeExternalLink
                            href={n.link_reunion}
                            className="inline-flex items-center gap-1 text-2xs text-[#ff5500] hover:underline font-medium"
                          >
                            <Video className="w-3 h-3" />
                            <span>Meet</span>
                          </SafeExternalLink>
                        ) : (
                          <span className="text-slate-400 dark:text-zinc-600 text-2xs">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-2xs text-slate-500 dark:text-zinc-500">{formatDate(n.created_at)}</td>
                      <td className="px-3.5 py-2.5 text-right">
                        <Link
                          to={`/negocios/${n.id}`}
                          className="inline-flex items-center gap-1 text-2xs font-medium text-slate-500 dark:text-zinc-400 hover:text-[#ff5500]"
                        >
                          <span>Ver</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stage-Gate Modal on table transitions */}
      {pendingTransition && (
        <StageGateModal
          isOpen={true}
          onClose={() => setPendingTransition(null)}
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
