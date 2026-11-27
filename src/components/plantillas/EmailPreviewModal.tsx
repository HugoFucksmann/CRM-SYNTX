import { useEffect, useMemo, useState } from 'react';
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

export function EmailPreviewModal({ data, onClose }: EmailPreviewModalProps) {
  const [device, setDevice] = useState<Device>('desktop');
  const [mode, setMode] = useState<Mode>('html');

  useEffect(() => {
    if (!data) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data, onClose]);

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
        className="w-full max-w-3xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#222227] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="p-4 border-b border-slate-200 dark:border-[#222227] flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#0b0b0d]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#ff5500]/15 flex items-center justify-center border border-[#ff5500]/30 text-[#ff5500] shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Vista previa del mail
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                {data.titulo ? `Plantilla: ${data.titulo} · ` : ''}Así lo recibe el destinatario
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c]">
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
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    device === d.id
                      ? 'bg-white dark:bg-[#26262c] text-[#ff5500] shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <d.icon className="w-4 h-4" />
                </button>
              ))}
            </div>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c]">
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
                  className={`px-2.5 py-1.5 rounded-md text-2xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-white dark:bg-[#26262c] text-[#ff5500] shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa"
              className="p-1 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cabecera estilo cliente de correo */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#222227] text-xs space-y-1">
          <div className="flex gap-2">
            <span className="w-12 shrink-0 text-slate-400 dark:text-zinc-500">De</span>
            <span className="text-slate-800 dark:text-zinc-200 font-medium">SYNTX Software</span>
          </div>
          <div className="flex gap-2">
            <span className="w-12 shrink-0 text-slate-400 dark:text-zinc-500">Para</span>
            <span className="text-slate-800 dark:text-zinc-200 truncate">
              {data.recipientName || 'Contacto'}
              {data.recipientEmail ? ` <${data.recipientEmail}>` : ''}
            </span>
          </div>
          <div className="flex gap-2">
            <span className="w-12 shrink-0 text-slate-400 dark:text-zinc-500">Asunto</span>
            <span className="text-slate-900 dark:text-white font-semibold">
              {data.asunto || <em className="font-normal text-slate-400">(sin asunto)</em>}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 dark:bg-[#0b0b0d] p-4 flex justify-center">
          <div
            className={`transition-all duration-200 ${device === 'mobile' ? 'w-[375px]' : 'w-full'} max-w-full`}
          >
            {mode === 'html' ? (
              <iframe
                title="Vista previa del mail"
                // sandbox vacío: sin scripts ni navegación; el contenido está escapado igual que en el servidor.
                sandbox=""
                srcDoc={html}
                className="w-full h-[460px] rounded-lg border border-slate-200 dark:border-[#26262c] bg-white"
              />
            ) : (
              <pre className="w-full min-h-[460px] whitespace-pre-wrap break-words font-sans text-sm leading-relaxed p-4 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#111114] text-slate-800 dark:text-zinc-200">
                {data.cuerpo}
              </pre>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-[#222227] flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#0b0b0d]">
          <p className="text-2xs text-slate-500 dark:text-zinc-500">
            Las variables se muestran con datos del contacto elegido. El diseño es el que envía la
            plataforma.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
