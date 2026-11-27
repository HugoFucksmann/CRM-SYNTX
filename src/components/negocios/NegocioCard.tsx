import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Negocio, Proyecto } from '../../types/crm';
import { formatDate, formatDateTime, formatCurrency, cleanProjectName } from '../../lib/utils';
import { getStageSLAStatus, getStageReferenceDate } from '../../constants/pipelines';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import {
  Building,
  User,
  Calendar,
  Video,
  ArrowRight,
  CheckSquare,
  Clock,
  AlertTriangle,
  ExternalLink,
  GitBranch,
  Globe,
  Figma,
  ShieldCheck,
} from 'lucide-react';

interface NegocioCardProps {
  negocio: Negocio | Proyecto;
  isDragging?: boolean;
  compact?: boolean;
}

export function NegocioCard({ negocio, isDragging, compact = false }: NegocioCardProps) {
  const navigate = useNavigate();
  const stageTimestamp = getStageReferenceDate(negocio);
  const sla = getStageSLAStatus(negocio.etapa, stageTimestamp);

  const projectName = cleanProjectName(negocio.nombre_proyecto, negocio.contacto);

  return (
    <div
      onClick={() => navigate(`/negocios/${negocio.id}`)}
      className={`rounded-lg cursor-pointer bg-white dark:bg-[#111114] border text-slate-900 dark:text-zinc-100 transition-all duration-150 shadow-xs flex flex-col justify-between ${
        compact ? 'p-2 min-h-[92px]' : 'p-3'
      } ${
        isDragging
          ? 'border-[#ff5500] ring-2 ring-[#ff5500]/30 shadow-xl scale-102 bg-orange-50/80 dark:bg-[#18181c]'
          : sla.isExceeded
          ? 'border-rose-300 dark:border-rose-900/60 hover:border-rose-400 bg-rose-50/30 dark:bg-rose-950/10'
          : 'border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 hover:bg-slate-50 dark:hover:bg-surface-hover'
      }`}
    >
      <div>
        {/* SLA and Time Inactive / In Stage Header bar */}
        <div className="flex items-center justify-between gap-1 mb-1.5">
          {sla.isExceeded ? (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-2xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 animate-pulse"
              title={`SLA Excedido: Lleva ${sla.daysInStage} días en esta etapa (Límite: ${sla.slaLimit}d). Última actividad: ${formatDateTime(stageTimestamp)}`}
            >
              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
              <span>SLA {sla.daysInStage}d/{sla.slaLimit}d</span>
            </span>
          ) : sla.isWarning ? (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-2xs font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25"
              title={`Atención SLA: Lleva ${sla.daysInStage} días de ${sla.slaLimit}d permitidos. En etapa desde: ${formatDateTime(stageTimestamp)}`}
            >
              <Clock className="w-2.5 h-2.5 shrink-0" />
              <span>{sla.daysInStage}d en etapa</span>
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 text-2xs text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 transition-colors"
              title={`Tiempo en esta etapa: ${sla.timeLabel}. Fecha de ingreso: ${formatDateTime(stageTimestamp)}`}
            >
              <Clock className="w-2.5 h-2.5 shrink-0 text-slate-400 dark:text-zinc-600" />
              <span>{sla.timeLabel}</span>
            </span>
          )}

          {/* Owner / Responsable tag */}
          {(negocio.responsable_nombre || negocio.responsable) && (
            <span className="text-2xs text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-[#18181c] px-1.5 py-0.5 rounded truncate max-w-[80px]">
              {negocio.responsable_nombre || negocio.responsable}
            </span>
          )}
        </div>

        <div className="flex items-start justify-between gap-1.5 mb-1">
          <Link
            to={`/negocios/${negocio.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`font-bold text-slate-900 dark:text-white hover:text-[#ff5500] dark:hover:text-[#ff5500] transition-colors leading-snug ${
              compact ? 'text-2xs line-clamp-1' : 'text-xs line-clamp-2'
            }`}
            title={projectName}
          >
            {projectName}
          </Link>
        </div>

        {/* Contact & Company */}
        <div className={`space-y-0.5 text-slate-600 dark:text-zinc-400 ${compact ? 'text-2xs mb-1.5' : 'text-2xs mb-2'}`}>
          {negocio.contacto ? (
            negocio.contacto.nombre && negocio.contacto.nombre.toLowerCase() !== projectName.toLowerCase() && (
              <div className="flex items-center gap-1 truncate">
                <User className="w-2.5 h-2.5 text-slate-400 dark:text-zinc-500 shrink-0" />
                <span className="truncate text-slate-700 dark:text-zinc-300 font-medium">{negocio.contacto.nombre}</span>
              </div>
            )
          ) : (
            <div className="text-amber-600 dark:text-amber-400 text-2xs flex items-center gap-0.5">
              <span>⚠️ Sin contacto asignado</span>
            </div>
          )}

          {negocio.contacto?.empresa && (
            <div className="flex items-center gap-1 truncate text-2xs text-slate-500 dark:text-zinc-400">
              <Building className="w-2.5 h-2.5 text-slate-400 dark:text-zinc-500 shrink-0" />
              <span className="truncate">{negocio.contacto.empresa}</span>
            </div>
          )}

          {/* Cal.com / Deal Description or Notes */}
          {(negocio.descripcion || negocio.notas) && (
            <p className="text-2xs text-slate-500 dark:text-zinc-400 line-clamp-2 italic pt-0.5">
              {negocio.descripcion || negocio.notas}
            </p>
          )}
        </div>

        {/* Technical environments direct pills (Repo, Staging, Figma, Production) */}
        {(negocio.repositorio_url || negocio.staging_url || negocio.figma_url || negocio.produccion_url) && (
          <div className="flex flex-wrap items-center gap-1 mb-2 pt-1 border-t border-slate-100 dark:border-[#161822]">
            {negocio.repositorio_url && (
              <SafeExternalLink
                href={negocio.repositorio_url}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs bg-slate-100 dark:bg-[#161922] text-slate-700 dark:text-zinc-300 hover:text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-[#222736]"
                title={`Repositorio Git: ${negocio.repositorio_url}`}
              >
                <GitBranch className="w-2.5 h-2.5 text-[#ff5500]" />
                <span>Repo</span>
              </SafeExternalLink>
            )}
            {negocio.staging_url && (
              <SafeExternalLink
                href={negocio.staging_url}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white transition-colors border border-emerald-500/20"
                title={`Entorno Staging / Demo: ${negocio.staging_url}`}
              >
                <Globe className="w-2.5 h-2.5" />
                <span>Staging</span>
              </SafeExternalLink>
            )}
            {negocio.figma_url && (
              <SafeExternalLink
                href={negocio.figma_url}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-600 hover:text-white transition-colors border border-purple-500/20"
                title={`Diseño Figma: ${negocio.figma_url}`}
              >
                <Figma className="w-2.5 h-2.5" />
                <span>Figma</span>
              </SafeExternalLink>
            )}
            {negocio.produccion_url && (
              <SafeExternalLink
                href={negocio.produccion_url}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white transition-colors border border-blue-500/20"
                title={`Producción: ${negocio.produccion_url}`}
              >
                <ShieldCheck className="w-2.5 h-2.5" />
                <span>Prod</span>
              </SafeExternalLink>
            )}
          </div>
        )}
      </div>

      <div>
        {/* Value/Amount, Deposit & Dates */}
        <div className="pt-1.5 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-between text-2xs text-slate-400 dark:text-zinc-500 ">
          <div className="flex items-center gap-1">
            <Calendar className="w-2.5 h-2.5" />
            <span>{formatDate(negocio.fecha_inicio || negocio.created_at)}</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {negocio.valor_estimado ? (
              <span className="font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1 py-0.5 rounded">
                {formatCurrency(negocio.valor_estimado, negocio.moneda || 'USD')}
              </span>
            ) : null}

            {negocio.anticipo_porcentaje ? (
              <span className="text-3xs font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-1 py-0.5 rounded" title={`Seña acordada: ${negocio.anticipo_porcentaje}%`}>
                Seña {negocio.anticipo_porcentaje}%
              </span>
            ) : null}

            {negocio.link_reunion ? (
              <SafeExternalLink
                href={negocio.link_reunion}
                assumeHttpsIfMissingProtocol
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-0.5 text-[#ff5500] hover:text-white hover:bg-[#ff5500] bg-[#ff5500]/10 border border-[#ff5500]/25 px-1.5 py-0.5 rounded font-bold transition-all cursor-pointer group/meet z-10 shadow-2xs"
                title={`Unirse a la reunión Meet: ${negocio.link_reunion}`}
              >
                <Video className="w-2.5 h-2.5 shrink-0" />
                <span>Meet</span>
                <ExternalLink className="w-2 h-2 opacity-70 group-hover/meet:opacity-100" />
              </SafeExternalLink>
            ) : null}
            {Boolean(negocio.tareas_pendientes_count) && (
              <span
                className="flex items-center gap-0.5 text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1 py-0.5 rounded font-bold"
                title="Tareas pendientes"
              >
                <CheckSquare className="w-2.5 h-2.5" />
                <span>{negocio.tareas_pendientes_count}</span>
              </span>
            )}
          </div>
        </div>

        <div className="mt-1 pt-1 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-end">
          <Link
            to={`/negocios/${negocio.id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-2xs font-bold text-[#ff5500] hover:underline flex items-center gap-0.5"
          >
            <span>Ver Ficha</span>
            <ArrowRight className="w-2 h-2" />
          </Link>
        </div>
      </div>
    </div>
  );
}

