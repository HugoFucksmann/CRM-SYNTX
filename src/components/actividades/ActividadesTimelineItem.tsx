import React from 'react';
import { Link } from 'react-router-dom';
import {
  Phone,
  Calendar,
  FileText,
  CheckCircle2,
  User,
  Target,
  Edit2,
  Trash2,
  Zap,
  Mail,
  Clock,
} from 'lucide-react';
import { Contacto, Nota } from '../../types/crm';
import { formatDateTime, formatTimeAgo } from '../../lib/utils';
import { TimelineEntity, UnifiedTimelineEvent } from './timelineBuilder';
import { useCardHover } from '../../hooks/useCardHover';

interface ActividadesTimelineItemProps {
  event: UnifiedTimelineEvent;
  contactosMap: Map<string, Contacto>;
  negociosMap: Map<string, TimelineEntity>;
  canWrite: boolean;
  canDeleteRecord: (createdBy?: string | null) => boolean;
  onEditNota: (nota: Nota) => void;
  onDeleteNota: (id: string) => void;
}

function getTipoDetails(tipo: string, titulo: string) {
  const isTrigger = tipo === 'cambio_etapa' || titulo.toLowerCase().includes('trigger') || titulo.toLowerCase().includes('automático');

  if (isTrigger) {
    return {
      icon: <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
      bg: 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-400',
      badge: 'Trigger Pipeline',
      nodeBorder: 'border-amber-500/40',
      nodeBg: 'bg-amber-500',
    };
  }

  switch (tipo) {
    case 'llamada':
      return {
        icon: <Phone className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />,
        bg: 'bg-purple-500/10 border-purple-500/25 text-purple-700 dark:text-purple-400',
        badge: 'Llamada',
        nodeBorder: 'border-purple-500/40',
        nodeBg: 'bg-purple-500',
      };
    case 'reunion':
      return {
        icon: <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />,
        bg: 'bg-indigo-500/10 border-indigo-500/25 text-indigo-700 dark:text-indigo-400',
        badge: 'Reunión',
        nodeBorder: 'border-indigo-500/40',
        nodeBg: 'bg-indigo-500',
      };
    case 'email':
      return {
        icon: <Mail className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
        bg: 'bg-sky-500/10 border-sky-500/25 text-sky-700 dark:text-sky-400',
        badge: 'Email',
        nodeBorder: 'border-sky-500/40',
        nodeBg: 'bg-sky-500',
      };
    case 'documento':
      return {
        icon: <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />,
        bg: 'bg-teal-500/10 border-teal-500/25 text-teal-700 dark:text-teal-400',
        badge: 'Presupuesto / Doc',
        nodeBorder: 'border-teal-500/40',
        nodeBg: 'bg-teal-500',
      };
    case 'tarea':
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />,
        bg: 'bg-blue-500/10 border-blue-500/25 text-blue-700 dark:text-blue-400',
        badge: 'Tarea',
        nodeBorder: 'border-blue-500/40',
        nodeBg: 'bg-blue-500',
      };
    case 'seguimiento':
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
        bg: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-400',
        badge: 'Seguimiento',
        nodeBorder: 'border-emerald-500/40',
        nodeBg: 'bg-emerald-500',
      };
    case 'nota':
    default:
      return {
        icon: <FileText className="w-3.5 h-3.5 text-accent" />,
        bg: 'bg-accent/10 border-accent/25 text-accent',
        badge: 'Nota Interna',
        nodeBorder: 'border-accent/40',
        nodeBg: 'bg-accent',
      };
  }
}

export function ActividadesTimelineItem({
  event: a,
  contactosMap,
  negociosMap,
  canWrite,
  canDeleteRecord,
  onEditNota,
  onDeleteNota,
}: ActividadesTimelineItemProps) {
  const cardHover = useCardHover();
  const config = getTipoDetails(a.tipo, a.titulo);
  const formattedDate = formatDateTime(a.fecha);
  const timeAgo = formatTimeAgo(a.fecha);
  const contact = a.contacto || (a.contacto_id ? contactosMap.get(a.contacto_id) : null);
  const deal = a.negocio || (a.negocio_id ? negociosMap.get(a.negocio_id) : null);
  const rawRecord = a.rawItem as {
    direccion?: string | null;
    created_by?: string | null;
    responsable?: string | null;
    responsable_nombre?: string | null;
  } | null;

  return (
    <div className="relative group transition-colors">
      <div
        className={`absolute -left-5 sm:-left-7 top-3 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-surface dark:bg-page border ${config.nodeBorder} flex items-center justify-center z-10`}
      >
        <div className={`w-2 h-2 rounded-full ${config.nodeBg}`} />
      </div>

      <div className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong space-y-2 transition-colors`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className={`px-2 py-0.5 rounded-md border flex items-center gap-1.5 text-2xs font-medium ${config.bg}`}>
              {config.icon}
              <span>{config.badge}</span>
            </div>

            {a.tipo === 'llamada' && rawRecord?.direccion && (
              <span className="px-1.5 py-0.5 rounded text-2xs font-medium text-purple-600 dark:text-purple-300 bg-purple-500/10 border border-purple-500/25">
                {rawRecord.direccion === 'entrante' || rawRecord.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
              </span>
            )}

            <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
              {a.titulo}
            </h3>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <div className="flex items-center gap-1 text-2xs text-faint tabular-nums">
              <Clock className="w-3 h-3" />
              <span>{timeAgo ? `${timeAgo} (${formattedDate})` : formattedDate}</span>
            </div>

            {a.editable && a.rawItem && a.source === 'nota' && (
              <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => onEditNota(a.rawItem as Nota)}
                  disabled={!canWrite}
                  className="p-1 text-faint hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={canWrite ? 'Editar nota o llamada' : 'Solo lectura: tu rol no permite modificar datos'}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDeleteNota(a.rawId)}
                  disabled={!canDeleteRecord(rawRecord?.created_by)}
                  className="p-1 text-faint hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={
                    canDeleteRecord(rawRecord?.created_by)
                      ? 'Eliminar nota'
                      : 'Solo el administrador o el creador puede eliminar este registro'
                  }
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {a.descripcion && (
          <div className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed font-sans">
            <p className="whitespace-pre-line break-words">{a.descripcion}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-2xs text-muted">
          {(contact || deal) ? (
            <div className="flex flex-wrap items-center gap-2">
              {contact && (
                <Link
                  to={`/contactos/${contact.id}`}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-inset border border-line hover:text-accent hover:border-line-strong transition-colors"
                >
                  <User className="w-3 h-3 text-faint" />
                  <span className="font-medium text-slate-800 dark:text-zinc-200">{contact.nombre}</span>
                  {contact.empresa && (
                    <span className="text-faint">({contact.empresa})</span>
                  )}
                </Link>
              )}

              {deal && (
                <Link
                  to={`/negocios/${deal.id}`}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-inset border border-line hover:text-accent hover:border-line-strong transition-colors"
                >
                  <Target className="w-3 h-3 text-faint" />
                  <span className="font-medium text-slate-800 dark:text-zinc-200">{deal.nombre_proyecto}</span>
                  <span className="text-2xs text-faint">
                    [{deal.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'}]
                  </span>
                </Link>
              )}
            </div>
          ) : (
            <div />
          )}

          {(rawRecord?.responsable || rawRecord?.responsable_nombre) && (
            <span className="text-2xs text-faint flex items-center gap-1">
              <User className="w-3 h-3" />
              {rawRecord.responsable || rawRecord.responsable_nombre}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
