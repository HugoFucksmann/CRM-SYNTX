import React from 'react';
import { Wand2, Sparkles, X, UserPlus, Terminal, Send, Eye, Code2, Loader2 } from 'lucide-react';
import { Contacto, Plantilla } from '../../types/crm';

interface InboxComposerProps {
  canWrite: boolean;
  activeContact: Contacto | null;
  /** Nombre del proyecto/negocio al que se vincula el mensaje (si hay uno elegido). */
  activeProyectoName?: string | null;
  asunto: string;
  contenido: string;
  isSendingEmail: boolean;
  isTemplatePickerOpen: boolean;
  plantillas: Plantilla[];
  slashQuery: string | null;
  slashMenuIndex: number;
  cursorPosition: number;
  matchingSlashTemplates: Plantilla[];
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onChangeAsunto: (val: string) => void;
  onTextareaChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onTextareaKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onToggleTemplatePicker: () => void;
  onCloseTemplatePicker: () => void;
  onApplyTemplate: (p: Plantilla, slashMatchLength?: number, slashStartIndex?: number) => void;
  onOpenContactPicker: () => void;
  onPreview?: () => void;
  onSubmit: (e?: React.FormEvent) => void;
}

export function InboxComposer({
  canWrite,
  activeContact,
  activeProyectoName,
  asunto,
  contenido,
  isSendingEmail,
  isTemplatePickerOpen,
  plantillas,
  slashQuery,
  slashMenuIndex,
  cursorPosition,
  matchingSlashTemplates,
  textareaRef,
  onChangeAsunto,
  onTextareaChange,
  onTextareaKeyDown,
  onToggleTemplatePicker,
  onCloseTemplatePicker,
  onApplyTemplate,
  onOpenContactPicker,
  onPreview,
  onSubmit,
}: InboxComposerProps) {
  const canSend =
    !isSendingEmail && canWrite && Boolean(contenido.trim()) && Boolean(activeContact);
  const wordCount = contenido.split(/\s+/).filter(Boolean).length;

  return (
    <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-[#1f1f24] bg-white dark:bg-[#0b0b0d] shrink-0 relative">
      <form
        onSubmit={onSubmit}
        className="relative rounded-2xl border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#111114] focus-within:border-[#ff5500]/60 focus-within:ring-2 focus-within:ring-[#ff5500]/15 transition-all"
      >
        {!activeContact && (
          <div className="flex items-center justify-between gap-2 text-xs px-4 py-2.5 bg-orange-500/10 dark:bg-[#1a1512] border-b border-[#ff5500]/30 rounded-t-2xl">
            <span className="text-[#ff5500] font-semibold flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" />
              <span>Selecciona un cliente para habilitar el envío</span>
            </span>
            <button
              type="button"
              onClick={onOpenContactPicker}
              className="px-2.5 py-1 rounded-md bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-bold cursor-pointer"
            >
              Elegir contacto
            </button>
          </div>
        )}

        {/* Para */}
        {activeContact && (
          <div className="flex items-center gap-2 px-4 pt-3 pb-2 border-b border-slate-200 dark:border-[#1f1f24] text-sm min-w-0">
            <span className="w-14 shrink-0 text-xs font-semibold text-slate-400 dark:text-zinc-500">
              Para
            </span>
            <span className="inline-flex items-center gap-1.5 min-w-0 px-2.5 py-1 rounded-full bg-white dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-800 dark:text-zinc-200 text-xs font-semibold">
              <span className="truncate">{activeContact.nombre}</span>
              {activeContact.email && (
                <span className="hidden sm:inline truncate font-normal text-slate-500 dark:text-zinc-400">
                  &lt;{activeContact.email}&gt;
                </span>
              )}
            </span>
            {activeProyectoName && (
              <span
                className="hidden md:inline-flex items-center gap-1 min-w-0 px-2 py-1 rounded-full bg-[#ff5500]/10 text-[#ff5500] border border-[#ff5500]/25 text-2xs font-semibold"
                title="El mensaje se vincula a este proyecto"
              >
                <Code2 className="w-3 h-3 shrink-0" />
                <span className="truncate max-w-[180px]">{activeProyectoName}</span>
              </span>
            )}
          </div>
        )}

        {/* Asunto */}
        <div className="flex items-center gap-2 px-4 border-b border-slate-200 dark:border-[#1f1f24]">
          <label
            htmlFor="inbox-asunto"
            className="w-14 shrink-0 text-xs font-semibold text-slate-400 dark:text-zinc-500"
          >
            Asunto
          </label>
          <input
            id="inbox-asunto"
            type="text"
            disabled={!canWrite}
            value={asunto}
            onChange={(e) => onChangeAsunto(e.target.value)}
            placeholder="Asunto del correo electrónico (ej: Propuesta técnica y comercial)..."
            className="flex-1 min-w-0 py-2.5 bg-transparent border-0 text-slate-900 dark:text-white text-sm font-medium placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>

        {/* Cuerpo */}
        <div className="relative">
          {slashQuery !== null && matchingSlashTemplates.length > 0 && (
            <div className="absolute bottom-full left-3 mb-1 w-[min(22rem,calc(100%-1.5rem))] bg-white dark:bg-[#0e1017] border border-[#ff5500]/50 rounded-xl shadow-2xl z-50 p-2 space-y-1 max-h-64 overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200 dark:border-[#1f1f24] text-2xs text-[#ff5500]">
                <span className="font-bold flex items-center gap-1">
                  <Terminal className="w-3 h-3" />
                  <span>Atajos de Plantillas ({matchingSlashTemplates.length})</span>
                </span>
                <span className="text-slate-400 dark:text-zinc-500">↑↓ navegar • Enter elegir</span>
              </div>

              <div className="space-y-0.5">
                {matchingSlashTemplates.map((tpl, idx) => {
                  const isHighlighted = idx === slashMenuIndex;
                  const shortcutLabel = tpl.atajo
                    ? tpl.atajo.startsWith('/')
                      ? tpl.atajo
                      : `/${tpl.atajo}`
                    : '';
                  return (
                    <div
                      key={tpl.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const textBeforeCursor = contenido.slice(0, cursorPosition);
                        const lastSlashIndex = textBeforeCursor.lastIndexOf('/');
                        const matchLength = slashQuery.length + 1;
                        onApplyTemplate(tpl, matchLength, lastSlashIndex);
                      }}
                      className={`p-2 rounded-lg cursor-pointer transition-colors text-left flex flex-col gap-0.5 ${
                        isHighlighted
                          ? 'bg-[#ff5500]/15 border border-[#ff5500]/40 text-slate-900 dark:text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-surface-hover border border-transparent text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {tpl.titulo}
                        </span>
                        {shortcutLabel && (
                          <span className="text-2xs text-[#ff5500] font-bold bg-[#ff5500]/10 px-1 py-0.5 rounded shrink-0">
                            {shortcutLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-2xs text-slate-500 dark:text-zinc-400 line-clamp-1">
                        {tpl.contenido}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            ref={textareaRef}
            required
            disabled={!canWrite}
            value={contenido}
            onChange={onTextareaChange}
            onKeyDown={onTextareaKeyDown}
            placeholder={
              !canWrite
                ? 'Modo solo lectura: tu rol no permite enviar mensajes.'
                : !activeContact
                  ? 'Selecciona un cliente arriba o haz clic en [Elegir contacto]...'
                  : `Escribe el cuerpo del correo o escribe /atajo para insertar una plantilla (ej: /intro, /calcom)...`
            }
            className="block w-full px-4 py-3 bg-transparent border-0 text-slate-900 dark:text-white text-sm sm:text-base placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden resize-none custom-scrollbar leading-relaxed font-sans min-h-[120px] disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>

        {/* Barra de acciones */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-slate-200 dark:border-[#1f1f24]">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative">
              <button
                type="button"
                disabled={!canWrite}
                onClick={onToggleTemplatePicker}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isTemplatePickerOpen
                    ? 'bg-[#ff5500]/20 text-[#ff5500] border-[#ff5500]/40'
                    : 'bg-white dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover border-slate-200 dark:border-[#26262c]'
                }`}
                title={
                  canWrite
                    ? 'Insertar plantilla prediseñada'
                    : 'Solo lectura: tu rol no permite modificar datos'
                }
              >
                <Wand2 className="w-4 h-4 text-[#ff5500]" />
                <span className="hidden sm:inline">Plantillas</span>
              </button>

              {isTemplatePickerOpen && (
                <div className="absolute bottom-full left-0 mb-2 w-[min(22rem,80vw)] bg-white dark:bg-[#0e1017] border border-slate-200 dark:border-[#26262c] rounded-xl shadow-2xl z-50 p-2 space-y-1.5 max-h-80 overflow-y-auto custom-scrollbar">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-[#1f1f24] px-1">
                    <span className="text-2xs font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#ff5500]" />
                      <span>Insertar Plantilla</span>
                    </span>
                    <button
                      type="button"
                      onClick={onCloseTemplatePicker}
                      aria-label="Cerrar selector de plantillas"
                      className="text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {plantillas.length === 0 && (
                      <p className="p-2 text-xs text-slate-500 dark:text-zinc-400">
                        Todavía no hay plantillas creadas.
                      </p>
                    )}
                    {plantillas.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onApplyTemplate(p)}
                        className="w-full text-left p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover border border-transparent hover:border-slate-200 dark:hover:border-[#2a2f42] transition-colors group cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#ff5500] truncate">
                            {p.titulo}
                          </span>
                          {p.atajo && (
                            <span className="text-2xs text-[#ff5500] bg-[#ff5500]/10 px-1 py-0.5 rounded font-bold shrink-0">
                              {p.atajo.startsWith('/') ? p.atajo : `/${p.atajo}`}
                            </span>
                          )}
                        </div>
                        <p className="text-2xs text-slate-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                          {p.contenido}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {onPreview && (
              <button
                type="button"
                onClick={onPreview}
                disabled={!contenido.trim()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-white dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover border-slate-200 dark:border-[#26262c] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Ver cómo le llegará el mail al destinatario"
              >
                <Eye className="w-4 h-4 text-[#ff5500]" />
                <span className="hidden sm:inline">Vista previa</span>
              </button>
            )}

            <span className="hidden md:inline text-2xs text-slate-400 dark:text-zinc-500 pl-1 truncate">
              {contenido.length} caracteres • {wordCount} palabras
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline text-2xs text-slate-400 dark:text-zinc-500">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-[#1f1f24] text-slate-600 dark:text-zinc-300 font-sans font-semibold">
                Ctrl
              </kbd>{' '}
              +{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-[#1f1f24] text-slate-600 dark:text-zinc-300 font-sans font-semibold">
                Enter
              </kbd>{' '}
              para enviar
            </span>
            <button
              type="submit"
              disabled={!canSend}
              className="px-5 py-2 bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              title={
                !canWrite
                  ? 'Solo lectura: tu rol no permite modificar datos'
                  : !activeContact
                    ? 'Selecciona un contacto'
                    : 'Enviar mensaje (Ctrl + Enter)'
              }
            >
              {isSendingEmail ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{isSendingEmail ? 'Enviando...' : 'Enviar'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
