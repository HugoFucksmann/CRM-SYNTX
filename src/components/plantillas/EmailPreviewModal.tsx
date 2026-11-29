import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Monitor, Smartphone, Mail, FileText } from 'lucide-react';
import { buildEmailPreviewHtml } from '../../lib/emailPreview';

export interface EmailPreviewData {
  titulo?: string;
  asunto: string;
  cuerpo: string;
  recipientName?: string;
  recipientEmail?: string;
  projectRef?: string;
}

interface EmailPreviewModalProps {
  data: EmailPreviewData | null;
  onClose: () => void;
}

type Device = 'desktop' | 'mobile';
type Mode = 'html' | 'texto';

export const EmailPreviewModal = React.memo(function EmailPreviewModal({ data, onClose }: EmailPreviewModalProps) {
  const [device, setDevice] = useState<Device>('desktop');
  const [mode, setMode] = useState<Mode>('html');
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isOpen = Boolean(data);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const html = useMemo(
    () =>
      data
        ? buildEmailPreviewHtml({
            subject: data.asunto || '(sin asunto)',
            body: data.cuerpo,
            projectRef: data.projectRef,
            recipientName: data.recipientName,
          })
        : '',
    [data],
  );

  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vista previa del mail"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-3 bg-inset">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-accent/10 flex items-center justify-center border border-accent/25 text-accent shrink-0">
              <Mail className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                Vista previa del mail
              </h2>
              <p className="text-2xs text-slate-500 dark:text-zinc-400 truncate">
                {data.titulo ? `Plantilla: ${data.titulo} · ` : ''}Así lo recibe el destinatario
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center p-0.5 rounded-md bg-surface border border-line">
              {(
                [
                  { id: 'desktop', icon: Monitor, label: 'Escritorio' },
                  { id: 'mobile', icon: Smartphone, label: 'Móvil' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDevice(d.id)}
                  title={d.label}
                  aria-pressed={device === d.id}
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    device === d.id
                      ? 'bg-raised text-accent border border-line-strong'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <d.icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
            <div className="flex items-center p-0.5 rounded-md bg-surface border border-line">
              {(
                [
                  { id: 'html', icon: Mail, label: 'Diseño' },
                  { id: 'texto', icon: FileText, label: 'Texto plano' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  aria-pressed={mode === m.id}
                  className={`px-2 py-1 rounded text-2xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-raised text-accent border border-line-strong'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <m.icon className="w-3 h-3" />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa"
              className="p-1 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cabecera estilo cliente de correo */}
        <div className="px-4 py-2.5 border-b border-line text-xs space-y-1">
          <div className="flex gap-2">
            <span className="w-12 shrink-0 text-slate-400 dark:text-muted">De</span>
            <span className="text-slate-800 dark:text-zinc-200 font-medium">SYNTX Software</span>
          </div>
          <div className="flex gap-2">
            <span className="w-12 shrink-0 text-slate-400 dark:text-muted">Para</span>
            <span className="text-slate-800 dark:text-zinc-200 truncate">
              {data.recipientName || 'Contacto'}
              {data.recipientEmail ? ` <${data.recipientEmail}>` : ''}
            </span>
          </div>
          <div className="flex gap-2">
            <span className="w-12 shrink-0 text-slate-400 dark:text-muted">Asunto</span>
            <span className="text-slate-900 dark:text-white font-semibold">
              {data.asunto || <em className="font-normal text-slate-400">(sin asunto)</em>}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-page p-3 flex justify-center">
          <div
            className={`transition-all duration-200 ${device === 'mobile' ? 'w-[375px]' : 'w-full'} max-w-full`}
          >
            {mode === 'html' ? (
              <iframe
                title="Vista previa del mail"
                // sandbox vacío: sin scripts ni navegación; el contenido está escapado igual que en el servidor.
                sandbox=""
                srcDoc={html}
                className="w-full h-[460px] rounded-md border border-line bg-surface"
              />
            ) : (
              <pre className="w-full min-h-[460px] whitespace-pre-wrap break-words font-sans text-xs leading-relaxed p-3 rounded-md border border-line bg-surface text-slate-800 dark:text-zinc-200">
                {data.cuerpo}
              </pre>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-line flex items-center justify-between gap-3 bg-inset">
          <p className="text-2xs text-slate-500 dark:text-muted">
            Las variables se muestran con datos del contacto elegido. El diseño es el que envía la
            plataforma.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md bg-surface hover:bg-surface-hover border border-line text-slate-700 dark:text-zinc-300 text-xs font-medium transition-colors cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
});
