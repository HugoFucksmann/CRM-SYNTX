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

export const InboxComposer = React.memo(function InboxComposer({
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
    <div className="p-2.5 sm:p-3 border-t border-line bg-surface dark:bg-page shrink-0 relative">
      <form
        onSubmit={onSubmit}
        className="relative rounded-lg border border-line dark:border-line-strong bg-inset dark:bg-surface focus-within:border-accent/60 transition-colors"
      >
        {!activeContact && (
          <div className="flex items-center justify-between gap-2 text-xs px-3 py-2 bg-raised dark:bg-inset border-b border-line rounded-t-lg">
            <span className="text-slate-700 dark:text-zinc-300 font-medium flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-accent" />
              <span>Selecciona un cliente para habilitar el envío</span>
            </span>
            <button
              type="button"
              onClick={onOpenContactPicker}
              className="px-2.5 py-1 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold cursor-pointer"
            >
              Elegir contacto
            </button>
          </div>
        )}

        {/* Para */}
        {activeContact && (
          <div className="flex items-center gap-2 px-3 py-2 border-b border-line text-xs min-w-0">
            <span className="w-12 shrink-0 text-2xs font-medium text-muted">
              Para
            </span>
            <span className="inline-flex items-center gap-1.5 min-w-0 px-2 py-0.5 rounded-md bg-surface dark:bg-inset border border-line text-slate-800 dark:text-zinc-200 text-xs font-medium">
              <span className="truncate">{activeContact.nombre}</span>
              {activeContact.email && (
                <span className="hidden sm:inline truncate font-normal text-muted">
                  &lt;{activeContact.email}&gt;
                </span>
              )}
            </span>
            {activeProyectoName && (
              <span
                className="hidden md:inline-flex items-center gap-1 min-w-0 px-2 py-0.5 rounded-md bg-raised text-slate-700 dark:text-zinc-300 border border-line text-2xs font-medium"
                title="El mensaje se vincula a este proyecto"
              >
                <Code2 className="w-3 h-3 shrink-0 text-accent" />
                <span className="truncate max-w-[180px]">{activeProyectoName}</span>
              </span>
            )}
          </div>
        )}

        {/* Asunto */}
        <div className="flex items-center gap-2 px-3 border-b border-line">
          <label
            htmlFor="inbox-asunto"
            className="w-12 shrink-0 text-2xs font-medium text-muted"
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
            className="flex-1 min-w-0 py-2 bg-transparent border-0 text-slate-900 dark:text-white text-xs font-medium placeholder:font-normal placeholder:text-faint focus:outline-hidden disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>

        {/* Cuerpo */}
        <div className="relative">
          {slashQuery !== null && matchingSlashTemplates.length > 0 && (
            <div className="absolute bottom-full left-3 mb-1 w-[min(22rem,calc(100%-1.5rem))] bg-surface border border-line-strong rounded-lg shadow-xl z-50 p-1.5 space-y-1 max-h-64 overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between px-1.5 pb-1 border-b border-line text-2xs text-muted">
                <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                  <Terminal className="w-3 h-3 text-accent" />
                  <span>Atajos de Plantillas ({matchingSlashTemplates.length})</span>
                </span>
                <span className="text-faint">↑↓ • Enter</span>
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
                      className={`p-2 rounded-md cursor-pointer transition-colors text-left flex flex-col gap-0.5 ${
                        isHighlighted
                          ? 'bg-raised border border-accent/50 text-slate-900 dark:text-white'
                          : 'hover:bg-raised dark:hover:bg-surface-hover border border-transparent text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {tpl.titulo}
                        </span>
                        {shortcutLabel && (
                          <span className="text-2xs text-accent font-semibold bg-inset px-1.5 py-0.5 rounded border border-line shrink-0">
                            {shortcutLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-2xs text-muted line-clamp-1">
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
            className="block w-full px-3 py-2.5 bg-transparent border-0 text-slate-900 dark:text-white text-xs sm:text-sm placeholder:text-faint focus:outline-hidden resize-none custom-scrollbar leading-relaxed font-sans min-h-[104px] disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>

        {/* Barra de acciones */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-line">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative">
              <button
                type="button"
                disabled={!canWrite}
                onClick={onToggleTemplatePicker}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isTemplatePickerOpen
                    ? 'bg-raised text-slate-900 dark:text-white border-accent/50'
                    : 'bg-surface dark:bg-inset text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised border-line dark:border-line-strong'
                }`}
                title={
                  canWrite
                    ? 'Insertar plantilla prediseñada'
                    : 'Solo lectura: tu rol no permite modificar datos'
                }
              >
                <Wand2 className="w-3.5 h-3.5 text-accent" />
                <span className="hidden sm:inline">Plantillas</span>
              </button>

              {isTemplatePickerOpen && (
                <div className="absolute bottom-full left-0 mb-2 w-[min(22rem,80vw)] bg-surface border border-line-strong rounded-lg shadow-xl z-50 p-2 space-y-1.5 max-h-80 overflow-y-auto custom-scrollbar">
                  <div className="flex items-center justify-between pb-1 border-b border-line px-1">
                    <span className="text-2xs font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-accent" />
                      <span>Insertar Plantilla</span>
                    </span>
                    <button
                      type="button"
                      onClick={onCloseTemplatePicker}
                      aria-label="Cerrar selector de plantillas"
                      className="text-muted hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {plantillas.length === 0 && (
                      <p className="p-2 text-xs text-muted">
                        Todavía no hay plantillas creadas.
                      </p>
                    )}
                    {plantillas.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onApplyTemplate(p)}
                        className="w-full text-left p-2 rounded-md hover:bg-raised dark:hover:bg-surface-hover border border-transparent hover:border-line transition-colors group cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-accent truncate">
                            {p.titulo}
                          </span>
                          {p.atajo && (
                            <span className="text-2xs text-accent bg-inset px-1.5 py-0.5 rounded border border-line font-semibold shrink-0">
                              {p.atajo.startsWith('/') ? p.atajo : `/${p.atajo}`}
                            </span>
                          )}
                        </div>
                        <p className="text-2xs text-muted line-clamp-1 mt-0.5">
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
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border bg-surface dark:bg-inset text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised border-line dark:border-line-strong transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Ver cómo le llegará el mail al destinatario"
              >
                <Eye className="w-3.5 h-3.5 text-muted" />
                <span className="hidden sm:inline">Vista previa</span>
              </button>
            )}

            <span className="hidden md:inline text-2xs text-faint pl-1 truncate tabular-nums">
              {contenido.length} caracteres • {wordCount} palabras
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden lg:inline text-2xs text-faint">
              <kbd className="px-1.5 py-0.5 rounded bg-raised text-slate-600 dark:text-zinc-300 font-sans font-medium border border-line">
                Ctrl
              </kbd>{' '}
              +{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-raised text-slate-600 dark:text-zinc-300 font-sans font-medium border border-line">
                Enter
              </kbd>
            </span>
            <button
              type="submit"
              disabled={!canSend}
              className="px-3 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-md font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title={
                !canWrite
                  ? 'Solo lectura: tu rol no permite modificar datos'
                  : !activeContact
                    ? 'Selecciona un contacto'
                    : 'Enviar mensaje (Ctrl + Enter)'
              }
            >
              {isSendingEmail ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isSendingEmail ? 'Enviando...' : 'Enviar'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
});
