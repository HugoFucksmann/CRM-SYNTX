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
      icon: <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
      bg: 'bg-amber-100 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/30 text-amber-800 dark:text-amber-400',
      badge: 'Trigger Pipeline',
      nodeBorder: 'border-amber-500/40',
      nodeBg: 'bg-amber-500',
    };
  }

  switch (tipo) {
    case 'llamada':
      return {
        icon: <Phone className="w-4 h-4 text-purple-700 dark:text-purple-400" />,
        bg: 'bg-purple-100 dark:bg-purple-500/15 border-purple-300 dark:border-purple-500/30 text-purple-800 dark:text-purple-400',
        badge: 'Llamada',
        nodeBorder: 'border-purple-500/40',
        nodeBg: 'bg-purple-500',
      };
    case 'reunion':
      return {
        icon: <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        bg: 'bg-indigo-100 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/30 text-indigo-800 dark:text-indigo-400',
        badge: 'Reunión',
        nodeBorder: 'border-indigo-500/40',
        nodeBg: 'bg-indigo-500',
      };
    case 'email':
      return {
        icon: <Mail className="w-4 h-4 text-sky-700 dark:text-sky-400" />,
        bg: 'bg-sky-100 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/30 text-sky-800 dark:text-sky-400',
        badge: 'Email',
        nodeBorder: 'border-sky-500/40',
        nodeBg: 'bg-sky-500',
      };
    case 'documento':
      return {
        icon: <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400" />,
        bg: 'bg-teal-100 dark:bg-teal-500/15 border-teal-300 dark:border-teal-500/30 text-teal-800 dark:text-teal-400',
        badge: 'Presupuesto / Doc',
        nodeBorder: 'border-teal-500/40',
        nodeBg: 'bg-teal-500',
      };
    case 'tarea':
      return {
        icon: <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400" />,
        bg: 'bg-blue-100 dark:bg-blue-500/15 border-blue-300 dark:border-blue-500/30 text-blue-800 dark:text-blue-400',
        badge: 'Tarea',
        nodeBorder: 'border-blue-500/40',
        nodeBg: 'bg-blue-500',
      };
    case 'seguimiento':
      return {
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
        bg: 'bg-emerald-100 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-400',
        badge: 'Seguimiento',
        nodeBorder: 'border-emerald-500/40',
        nodeBg: 'bg-emerald-500',
      };
    case 'nota':
    default:
      return {
        icon: <FileText className="w-4 h-4 text-[#ff5500]" />,
        bg: 'bg-orange-100 dark:bg-[#ff5500]/15 border-orange-300 dark:border-[#ff5500]/30 text-orange-900 dark:text-[#ff7733]',
        badge: 'Nota Interna',
        nodeBorder: 'border-[#ff5500]/40',
        nodeBg: 'bg-[#ff5500]',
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
    <div className="relative group transition-all">
      <div
        className={`absolute -left-6 sm:-left-8 top-3.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white dark:bg-[#0b0b0d] border-2 ${config.nodeBorder} flex items-center justify-center shadow-xs z-10`}
      >
        <div className={`w-2.5 h-2.5 rounded-full ${config.nodeBg}`} />
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-[#111114] border border-slate-200/90 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#262936] shadow-xs space-y-2.5 transition-all">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className={`p-1.5 rounded-lg border flex items-center gap-1.5 text-xs font-semibold ${config.bg}`}>
              {config.icon}
              <span>{config.badge}</span>
            </div>

            {a.tipo === 'llamada' && rawRecord?.direccion && (
              <span className="px-2 py-0.5 rounded-md text-2xs font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/30">
                {rawRecord.direccion === 'entrante' || rawRecord.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
              </span>
            )}

            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              {a.titulo}
            </h3>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <div className="flex items-center gap-1.5 text-2xs text-slate-400 dark:text-zinc-500">
              <Clock className="w-3 h-3" />
              <span>{timeAgo ? `${timeAgo} (${formattedDate})` : formattedDate}</span>
            </div>

            {a.editable && a.rawItem && a.source === 'nota' && (
              <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => onEditNota(a.rawItem as Nota)}
                  disabled={!canWrite}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-surface-hover rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={canWrite ? 'Editar nota o llamada' : 'Solo lectura: tu rol no permite modificar datos'}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDeleteNota(a.rawId)}
                  disabled={!canDeleteRecord(rawRecord?.created_by)}
                  className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200/80 dark:border-[#1f1f24] text-xs text-slate-700 dark:text-zinc-300 leading-relaxed font-sans">
            <p className="whitespace-pre-line break-words">{a.descripcion}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-2xs text-slate-500 dark:text-zinc-400">
          {(contact || deal) ? (
            <div className="flex flex-wrap items-center gap-3">
              {contact && (
                <Link
                  to={`/contactos/${contact.id}`}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#1e212d] hover:text-[#ff5500] hover:border-[#ff5500]/40 transition-colors"
                >
                  <User className="w-3 h-3 text-[#ff5500]" />
                  <span className="font-semibold text-slate-800 dark:text-zinc-200">{contact.nombre}</span>
                  {contact.empresa && (
                    <span className="text-slate-400 dark:text-zinc-500">({contact.empresa})</span>
                  )}
                </Link>
              )}

              {deal && (
                <Link
                  to={`/negocios/${deal.id}`}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#1e212d] hover:text-[#ff5500] hover:border-[#ff5500]/40 transition-colors"
                >
                  <Target className="w-3 h-3 text-[#ff5500]" />
                  <span className="font-semibold text-slate-800 dark:text-zinc-200">{deal.nombre_proyecto}</span>
                  <span className="text-2xs text-slate-400 dark:text-zinc-500">
                    [{deal.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'}]
                  </span>
                </Link>
              )}
            </div>
          ) : (
            <div />
          )}

          {(rawRecord?.responsable || rawRecord?.responsable_nombre) && (
            <span className="text-2xs text-slate-400 dark:text-zinc-500 flex items-center gap-1">
              <User className="w-3 h-3 text-slate-400" />
              {rawRecord.responsable || rawRecord.responsable_nombre}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
