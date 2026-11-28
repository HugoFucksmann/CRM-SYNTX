import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Negocio, Proyecto } from '../../types/crm';
import { formatDate, formatDateTime, formatCurrency, cleanProjectName } from '../../lib/utils';
import { getStageSLAStatus, getStageReferenceDate } from '../../constants/pipelines';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { useCardHover } from '../../hooks/useCardHover';
import {
  Building,
  User,
  Calendar,
  Video,
  CheckSquare,
  Clock,
  AlertTriangle,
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
  const cardHover = useCardHover({ disabled: Boolean(isDragging) });
  const stageTimestamp = getStageReferenceDate(negocio);
  const sla = getStageSLAStatus(negocio.etapa, stageTimestamp);

  const projectName = cleanProjectName(negocio.nombre_proyecto, negocio.contacto);

  return (
    <div
      onClick={() => navigate(`/negocios/${negocio.id}`)}
      className={`${cardHover} rounded-lg cursor-pointer bg-surface border text-slate-900 dark:text-zinc-100 transition-colors flex flex-col justify-between ${
        compact ? 'p-2 min-h-[80px]' : 'p-2.5'
      } ${
        isDragging
          ? 'border-accent ring-1 ring-accent/30 shadow-lg bg-inset dark:bg-inset'
          : sla.isExceeded
          ? 'border-rose-400/50 dark:border-rose-800/60 hover:border-rose-400'
          : 'border-line hover:border-line-strong hover:bg-inset/50 dark:hover:bg-surface-hover'
      }`}
    >
      <div>
        {/* SLA and Time Inactive / In Stage Header bar */}
        <div className="flex items-center justify-between gap-1 mb-1">
          {sla.isExceeded ? (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-3xs font-medium text-rose-600 dark:text-rose-400 border border-rose-500/25 tabular-nums"
              title={`SLA Excedido: Lleva ${sla.daysInStage} días en esta etapa (Límite: ${sla.slaLimit}d). Última actividad: ${formatDateTime(stageTimestamp)}`}
            >
              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
              <span>SLA {sla.daysInStage}d/{sla.slaLimit}d</span>
            </span>
          ) : sla.isWarning ? (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-3xs font-medium text-amber-600 dark:text-amber-400 border border-amber-500/25 tabular-nums"
              title={`Atención SLA: Lleva ${sla.daysInStage} días de ${sla.slaLimit}d permitidos. En etapa desde: ${formatDateTime(stageTimestamp)}`}
            >
              <Clock className="w-2.5 h-2.5 shrink-0" />
              <span>{sla.daysInStage}d en etapa</span>
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 text-3xs text-slate-500 dark:text-muted tabular-nums"
              title={`Tiempo en esta etapa: ${sla.timeLabel}. Fecha de ingreso: ${formatDateTime(stageTimestamp)}`}
            >
              <Clock className="w-2.5 h-2.5 shrink-0 text-slate-400 dark:text-faint" />
              <span>{sla.timeLabel}</span>
            </span>
          )}

          {/* Owner / Responsable tag */}
          {(negocio.responsable_nombre || negocio.responsable) && (
            <span className="text-3xs text-slate-500 dark:text-zinc-400 bg-raised dark:bg-inset px-1.5 py-0.5 rounded truncate max-w-[80px]">
              {negocio.responsable_nombre || negocio.responsable}
            </span>
          )}
        </div>

        <div className="flex items-start justify-between gap-1.5 mb-1">
          <Link
            to={`/negocios/${negocio.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`font-semibold text-slate-900 dark:text-white hover:text-accent transition-colors leading-snug ${
              compact ? 'text-2xs line-clamp-1' : 'text-xs line-clamp-2'
            }`}
            title={projectName}
          >
            {projectName}
          </Link>
        </div>

        {/* Contact & Company */}
        <div className={`space-y-0.5 text-slate-600 dark:text-zinc-400 ${compact ? 'text-2xs mb-1' : 'text-2xs mb-1.5'}`}>
          {negocio.contacto ? (
            negocio.contacto.nombre && negocio.contacto.nombre.toLowerCase() !== projectName.toLowerCase() && (
              <div className="flex items-center gap-1 truncate">
                <User className="w-2.5 h-2.5 text-slate-400 dark:text-muted shrink-0" />
                <span className="truncate text-slate-700 dark:text-zinc-300 font-medium">{negocio.contacto.nombre}</span>
              </div>
            )
          ) : (
            <div className="text-amber-600 dark:text-amber-400 text-2xs flex items-center gap-1">
              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
              <span>Sin contacto asignado</span>
            </div>
          )}

          {negocio.contacto?.empresa && (
            <div className="flex items-center gap-1 truncate text-2xs text-slate-500 dark:text-zinc-400">
              <Building className="w-2.5 h-2.5 text-slate-400 dark:text-muted shrink-0" />
              <span className="truncate">{negocio.contacto.empresa}</span>
            </div>
          )}

          {/* Deal Description or Notes */}
          {(negocio.descripcion || negocio.notas) && (
            <p className="text-2xs text-slate-500 dark:text-zinc-400 line-clamp-2 pt-0.5">
              {negocio.descripcion || negocio.notas}
            </p>
          )}
        </div>

        {/* Technical environments direct links */}
        {(negocio.repositorio_url || negocio.staging_url || negocio.figma_url || negocio.produccion_url) && (
          <div className="flex flex-wrap items-center gap-1 mb-1.5 pt-1 border-t border-line/60">
            {negocio.repositorio_url && (
              <SafeExternalLink
                href={negocio.repositorio_url}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-3xs bg-inset text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors border border-line"
                title={`Repositorio Git: ${negocio.repositorio_url}`}
              >
                <GitBranch className="w-2.5 h-2.5" />
                <span>Repo</span>
              </SafeExternalLink>
            )}
            {negocio.staging_url && (
              <SafeExternalLink
                href={negocio.staging_url}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-3xs bg-inset text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15 transition-colors border border-line"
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
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-3xs bg-inset text-purple-700 dark:text-purple-400 hover:bg-purple-500/15 transition-colors border border-line"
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
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-3xs bg-inset text-blue-700 dark:text-blue-400 hover:bg-blue-500/15 transition-colors border border-line"
                title={`Producción: ${negocio.produccion_url}`}
              >
                <ShieldCheck className="w-2.5 h-2.5" />
                <span>Prod</span>
              </SafeExternalLink>
            )}
          </div>
        )}
      </div>

      {/* Value/Amount, Deposit & Dates */}
      <div className="pt-1.5 border-t border-line/60 flex items-center justify-between text-3xs text-slate-400 dark:text-muted tabular-nums">
        <div className="flex items-center gap-1">
          <Calendar className="w-2.5 h-2.5" />
          <span>{formatDate(negocio.fecha_inicio || negocio.created_at)}</span>
        </div>

        <div className="flex items-center gap-1 flex-wrap justify-end">
          {negocio.valor_estimado ? (
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
              {formatCurrency(negocio.valor_estimado, negocio.moneda || 'USD')}
            </span>
          ) : null}

          {negocio.anticipo_porcentaje ? (
            <span className="text-3xs font-medium text-blue-700 dark:text-blue-400 bg-blue-500/10 px-1 py-0.5 rounded" title={`Seña acordada: ${negocio.anticipo_porcentaje}%`}>
              {negocio.anticipo_porcentaje}%
            </span>
          ) : null}

          {negocio.link_reunion ? (
            <SafeExternalLink
              href={negocio.link_reunion}
              assumeHttpsIfMissingProtocol
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-0.5 text-slate-600 dark:text-zinc-300 hover:text-accent bg-inset border border-line px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer z-10"
              title={`Unirse a la reunión Meet: ${negocio.link_reunion}`}
            >
              <Video className="w-2.5 h-2.5 shrink-0" />
              <span>Meet</span>
            </SafeExternalLink>
          ) : null}
          {Boolean(negocio.tareas_pendientes_count) && (
            <span
              className="flex items-center gap-0.5 text-amber-700 dark:text-amber-400 bg-amber-500/10 px-1 py-0.5 rounded font-medium"
              title="Tareas pendientes"
            >
              <CheckSquare className="w-2.5 h-2.5" />
              <span>{negocio.tareas_pendientes_count}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

