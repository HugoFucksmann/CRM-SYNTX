import React, { useEffect, useRef, useMemo } from 'react';
import { Mail } from 'lucide-react';
import { Contacto, Mensaje } from '../../types/crm';
import { InboxMessageBubble } from './InboxMessageBubble';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import type { InboxEntityLink } from './inboxHelpers';

interface InboxMessagesThreadProps {
  activeContact: Contacto | null;
  activeMessages: Mensaje[];
  allProyectosYNegocios: InboxEntityLink[];
  canWrite: boolean;
  isRetryingEmail: boolean;
  onOpenContactPicker: () => void;
  onRetryEmail: (msg: Mensaje) => void;
  onCreateTask: (msg: Mensaje) => void;
  onCreateNote: (msg: Mensaje) => void;
  onCopy: (text: string) => void;
}

function formatDayLabel(date: Date, todayStr: string, yesterdayStr: string): string {
  const ds = date.toDateString();
  if (ds === todayStr) return 'Hoy';
  if (ds === yesterdayStr) return 'Ayer';
  return date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export const InboxMessagesThread = React.memo(function InboxMessagesThread({
  activeContact,
  activeMessages,
  allProyectosYNegocios,
  canWrite,
  isRetryingEmail,
  onOpenContactPicker,
  onRetryEmail,
  onCreateTask,
  onCreateNote,
  onCopy,
}: InboxMessagesThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastId = activeMessages.length > 0 ? activeMessages[activeMessages.length - 1].id : null;

  const proyectosByRefId = useMemo(() => {
    const map = new Map<string, InboxEntityLink>();
    for (const p of allProyectosYNegocios) {
      map.set(p.id, p);
      if ('negocio_id' in p && p.negocio_id && !map.has(p.negocio_id)) {
        map.set(p.negocio_id, p);
      }
    }
    return map;
  }, [allProyectosYNegocios]);

  const renderedMessages = useMemo(() => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const todayStr = today.toDateString();
    const yesterdayStr = yesterday.toDateString();

    let prevDayStr = '';
    return activeMessages.map((m) => {
      const d = new Date(m.created_at);
      const dayStr = d.toDateString();
      const showDay = dayStr !== prevDayStr;
      prevDayStr = dayStr;
      return {
        mensaje: m,
        showDay,
        label: showDay ? formatDayLabel(d, todayStr, yesterdayStr) : '',
      };
    });
  }, [activeMessages]);

  const {
    visibleItems: visibleMessages,
    visibleCount,
    totalCount,
    hasMore,
    showMore,
  } = useProgressiveList(renderedMessages, {
    initialLimit: 50,
    step: 50,
    resetKey: activeContact?.id ?? '__none__',
    fromEnd: true,
  });

  // Siempre mostrar lo más reciente al abrir un chat o cuando llega/envía un mensaje.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId, activeContact?.id]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 min-h-0 p-3.5 overflow-y-auto space-y-3 custom-scrollbar"
    >
      {!activeContact && activeMessages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-3">
          <div className="w-11 h-11 rounded-lg bg-surface dark:bg-inset border border-line flex items-center justify-center text-accent">
            <Mail className="w-5 h-5" />
          </div>
          <div className="max-w-sm space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Centro de Mensajería
            </h3>
            <p className="text-xs text-muted">
              Selecciona un cliente y proyecto para redactar correos electrónicos. Puedes usar
              atajos escribiendo <code className="text-accent">/nombreatajo</code> (ej:{' '}
              <code className="text-accent">/intro</code>,{' '}
              <code className="text-accent">/calcom</code>,{' '}
              <code className="text-accent">/presupuesto</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenContactPicker}
              className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Redactar Email</span>
            </button>
          </div>
        </div>
      ) : activeMessages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-muted text-xs space-y-1.5">
          <Mail className="w-6 h-6 text-faint mb-1" />
          <div>Sin mensajes previos con {activeContact?.nombre}</div>
          <div className="text-2xs text-faint">
            Escribe en el cuadro de abajo para enviar el primer mensaje o inserta una plantilla con{' '}
            <code className="text-accent">/</code>.
          </div>
        </div>
      ) : (
        <>
          <LoadMoreBar
            compact
            onlyWhenHasMore
            loadedCount={visibleCount}
            totalCount={totalCount}
            hasMore={hasMore}
            onLoadMore={showMore}
            buttonLabel="Ver anteriores"
            itemLabel="mensajes"
          />
          {visibleMessages.map(({ mensaje: m, showDay, label }) => (
            <React.Fragment key={m.id}>
              {showDay && (
                <div className="flex items-center gap-3 py-1" role="separator">
                  <div className="flex-1 h-px bg-line" />
                  <span className="text-2xs font-medium capitalize text-muted">
                    {label}
                  </span>
                  <div className="flex-1 h-px bg-line" />
                </div>
              )}
              <InboxMessageBubble
                mensaje={m}
                allProyectosYNegocios={allProyectosYNegocios}
                proyectosByRefId={proyectosByRefId}
                canWrite={canWrite}
                isRetryingEmail={isRetryingEmail}
                onRetryEmail={onRetryEmail}
                onCreateTask={onCreateTask}
                onCreateNote={onCreateNote}
                onCopy={onCopy}
              />
            </React.Fragment>
          ))}
        </>
      )}
    </div>
  );
});
