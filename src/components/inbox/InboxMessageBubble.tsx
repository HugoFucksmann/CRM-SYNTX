import React from 'react';
import {
  Code2,
  AlertTriangle,
  RotateCcw,
  CheckCheck,
  Check,
  CheckSquare,
  StickyNote,
  Copy,
} from 'lucide-react';
import { Mensaje, Negocio, Proyecto } from '../../types/crm';
import { formatDateTime } from '../../lib/utils';
import { ChannelBadge } from '../shared/ChannelBadge';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

type InboxEntity = UnifiedProyectoNegocio | Negocio | Proyecto;

interface InboxMessageBubbleProps {
  mensaje: Mensaje;
  allProyectosYNegocios: InboxEntity[];
  canWrite: boolean;
  isRetryingEmail: boolean;
  onRetryEmail: (mensaje: Mensaje) => void;
  onCreateTask: (mensaje: Mensaje) => void;
  onCreateNote: (mensaje: Mensaje) => void;
  onCopy: (text: string) => void;
}

export function InboxMessageBubble({
  mensaje: m,
  allProyectosYNegocios,
  canWrite,
  isRetryingEmail,
  onRetryEmail,
  onCreateTask,
  onCreateNote,
  onCopy,
}: InboxMessageBubbleProps) {
  const isOutbound = m.direccion === 'outbound' || m.direccion === 'saliente';
  const msgRefId = m.proyecto_id || m.negocio_id || m.metadata?.proyecto_id || m.metadata?.negocio_id;
  const msgProj =
    m.proyecto ||
    (msgRefId
      ? allProyectosYNegocios.find(p => p.id === msgRefId || ('negocio_id' in p && p.negocio_id === msgRefId))
      : null);
  const msgStatus = m.status || (isOutbound ? 'enviado' : undefined);
  const isDeliveryFailed = isOutbound && m.canal === 'email' && m.metadata?.envio_real === false;

  return (
    <div className={`flex flex-col group/msg ${isOutbound ? 'items-end' : 'items-start'}`}>
      <div className="flex items-center gap-1.5 mb-1 text-2xs text-slate-400 dark:text-zinc-500">
        <ChannelBadge canal={m.canal} direccion={m.direccion} size="sm" />
        <span>{formatDateTime(m.created_at)}</span>
        {msgProj && (
          <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-slate-100 dark:bg-[#181b24] text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-[#26262c]">
            <Code2 className="w-2.5 h-2.5 text-[#ff5500]" />
            <span>{msgProj.nombre_proyecto}</span>
          </span>
        )}
      </div>

      <div className="relative max-w-[90%] sm:max-w-[75%] xl:max-w-2xl">
        <div
          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed space-y-1.5 shadow-sm transition-all ${
            isDeliveryFailed
              ? 'bg-rose-950/90 text-rose-50 border border-rose-500/60 rounded-br-xs'
              : isOutbound
              ? 'bg-[#ff5500] text-white rounded-br-xs'
              : 'bg-white dark:bg-[#18181c] text-slate-800 dark:text-zinc-200 border border-slate-200 dark:border-[#26262c] rounded-bl-xs'
          }`}
        >
          {m.metadata?.asunto && (
            <div className="font-bold border-b border-current/15 pb-1.5 mb-1 text-xs">
              {m.metadata.asunto}
            </div>
          )}
          <p className="whitespace-pre-wrap break-words">{m.contenido}</p>
          {m.metadata?.duracion_minutos && (
            <div className="text-2xs opacity-80 pt-0.5">
              Duración llamada: {m.metadata.duracion_minutos} min
            </div>
          )}

          {isOutbound && (
            <div className="flex items-center justify-end gap-2 pt-1 text-2xs ">
              {isDeliveryFailed ? (
                <div className="flex items-center flex-wrap justify-end gap-2 w-full pt-1 border-t border-rose-400/30">
                  <span
                    className="flex items-center gap-1 text-rose-200 font-semibold"
                    title={m.metadata?.error_entrega || 'No se pudo entregar el correo'}
                  >
                    <AlertTriangle className="w-3 h-3 text-rose-300 shrink-0" />
                    <span>No enviado (fallo de entrega)</span>
                  </span>
                  <button
                    type="button"
                    disabled={isRetryingEmail || !canWrite}
                    title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                    onClick={() => canWrite && onRetryEmail(m)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>{isRetryingEmail ? 'Reintentando...' : 'Reintentar envío'}</span>
                  </button>
                </div>
              ) : msgStatus === 'leido' ? (
                <span className="flex items-center gap-0.5 text-sky-100 opacity-85" title="Mensaje leído por el cliente">
                  <CheckCheck className="w-3 h-3 text-sky-200" />
                  <span>Leído</span>
                </span>
              ) : msgStatus === 'entregado' ? (
                <span className="flex items-center gap-0.5 text-white/80 opacity-85" title="Mensaje entregado">
                  <CheckCheck className="w-3 h-3 text-white/80" />
                  <span>Entregado</span>
                </span>
              ) : (
                <span className="flex items-center gap-0.5 text-white/70 opacity-85" title="Mensaje enviado">
                  <Check className="w-3 h-3 text-white/70" />
                  <span>Enviado</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Quick action bar on message hover */}
        <div
          className={`opacity-0 group-hover/msg:opacity-100 focus-within:opacity-100 transition-opacity absolute -bottom-3 ${
            isOutbound ? 'right-2' : 'left-2'
          } z-10 flex items-center gap-1 bg-white dark:bg-[#1a1d29] border border-slate-200 dark:border-[#2d3246] px-1.5 py-0.5 rounded-md shadow-md text-2xs `}
        >
          <button
            type="button"
            disabled={!canWrite}
            onClick={() => onCreateTask(m)}
            className="flex items-center gap-1 text-slate-600 dark:text-zinc-300 hover:text-[#ff5500] dark:hover:text-[#ff5500] px-1 py-0.5 rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canWrite ? 'Crear tarea a partir de este mensaje' : 'Solo lectura: tu rol no permite modificar datos'}
          >
            <CheckSquare className="w-2.5 h-2.5" />
            <span>Tarea</span>
          </button>
          <span className="text-slate-300 dark:text-zinc-700">|</span>
          <button
            type="button"
            disabled={!canWrite}
            onClick={() => onCreateNote(m)}
            className="flex items-center gap-1 text-slate-600 dark:text-zinc-300 hover:text-amber-500 px-1 py-0.5 rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canWrite ? 'Guardar como nota de actividad' : 'Solo lectura: tu rol no permite modificar datos'}
          >
            <StickyNote className="w-2.5 h-2.5" />
            <span>Nota</span>
          </button>
          <span className="text-slate-300 dark:text-zinc-700">|</span>
          <button
            type="button"
            onClick={() => onCopy(m.contenido)}
            className="flex items-center gap-1 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white px-1 py-0.5 rounded cursor-pointer"
            title="Copiar contenido"
          >
            <Copy className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
