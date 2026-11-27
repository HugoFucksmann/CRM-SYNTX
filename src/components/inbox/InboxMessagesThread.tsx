import React, { useEffect, useRef } from 'react';
import { Mail } from 'lucide-react';
import { Contacto, Mensaje } from '../../types/crm';
import { InboxMessageBubble } from './InboxMessageBubble';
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

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Hoy';
  if (d.toDateString() === yesterday.toDateString()) return 'Ayer';
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function InboxMessagesThread({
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

  // Siempre mostrar lo más reciente al abrir un chat o cuando llega/envía un mensaje.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId, activeContact?.id]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto space-y-4 custom-scrollbar"
    >
      {!activeContact && activeMessages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] flex items-center justify-center text-[#ff5500] shadow-sm">
            <Mail className="w-7 h-7" />
          </div>
          <div className="max-w-sm space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Centro de Mensajería
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Selecciona un cliente y proyecto para redactar correos electrónicos. Puedes usar
              atajos escribiendo <code className="text-[#ff5500] ">/nombreatajo</code> (ej:{' '}
              <code className="text-[#ff5500] ">/intro</code>,{' '}
              <code className="text-[#ff5500] ">/calcom</code>,{' '}
              <code className="text-[#ff5500] ">/presupuesto</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={onOpenContactPicker}
              className="px-3.5 py-2 rounded-xl bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>Redactar Email</span>
            </button>
          </div>
        </div>
      ) : activeMessages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 text-xs space-y-2">
          <Mail className="w-8 h-8 text-slate-400 dark:text-zinc-600 mb-1" />
          <div>Sin mensajes previos con {activeContact?.nombre}</div>
          <div className="text-2xs text-slate-500 dark:text-zinc-600">
            Escribe en el cuadro de abajo para enviar el primer mensaje o inserta una plantilla con{' '}
            <code className="text-[#ff5500]">/</code>.
          </div>
        </div>
      ) : (
        activeMessages.map((m, idx) => {
          const prev = idx > 0 ? activeMessages[idx - 1] : null;
          const showDay =
            !prev ||
            new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
          return (
            <React.Fragment key={m.id}>
              {showDay && (
                <div className="flex items-center gap-3 py-1" role="separator">
                  <div className="flex-1 h-px bg-slate-200 dark:bg-[#1f1f24]" />
                  <span className="text-2xs font-semibold capitalize text-slate-400 dark:text-zinc-500">
                    {dayLabel(m.created_at)}
                  </span>
                  <div className="flex-1 h-px bg-slate-200 dark:bg-[#1f1f24]" />
                </div>
              )}
              <InboxMessageBubble
                mensaje={m}
                allProyectosYNegocios={allProyectosYNegocios}
                canWrite={canWrite}
                isRetryingEmail={isRetryingEmail}
                onRetryEmail={onRetryEmail}
                onCreateTask={onCreateTask}
                onCreateNote={onCreateNote}
                onCopy={onCopy}
              />
            </React.Fragment>
          );
        })
      )}
    </div>
  );
}
