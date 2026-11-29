import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Contacto, Plantilla } from '../../types/crm';
import { normalizeString } from '../../lib/utils';
import { filterSlashTemplates, InboxEntityLink, renderInboxTemplate } from './inboxHelpers';

const MAX_INBOX_DRAFTS = 30;

interface UseInboxComposerOptions {
  templatesPool: Plantilla[];
  activeContact: Contacto | null;
  fallbackProyecto: InboxEntityLink | null;
  canWrite: boolean;
  selectedContactoId: string | null;
  selectedProyectoId: string | null;
  /** Asunto sugerido ("Re: …") al abrir una conversación sin borrador guardado. */
  replySubject?: string | null;
  onRequireContactPicker: () => void;
  sendEmail: (payload: {
    contacto_id: string;
    proyecto_id: string | null;
    asunto: string;
    contenido: string;
  }) => Promise<unknown>;
}

export function useInboxComposer({
  templatesPool,
  activeContact,
  fallbackProyecto,
  canWrite,
  selectedContactoId,
  selectedProyectoId,
  replySubject,
  onRequireContactPicker,
  sendEmail,
}: UseInboxComposerOptions) {
  const [asunto, setAsunto] = useState('');
  const [contenido, setContenido] = useState('');
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [slashMenuIndex, setSlashMenuIndex] = useState(0);
  const [cursorPosition, setCursorPosition] = useState<number>(0);

  // Borrador por contacto: lo escrito para una persona no viaja a otra al cambiar de chat.
  // Lo escrito sin contacto elegido se conserva al elegir uno (redactar primero, destinatario después).
  const [draftKey, setDraftKey] = useState<string | null>(selectedContactoId);
  const [drafts, setDrafts] = useState<Record<string, { asunto: string; contenido: string }>>({});
  if (draftKey !== selectedContactoId) {
    const restored = selectedContactoId ? drafts[selectedContactoId] : undefined;
    if (draftKey) {
      const hasContent = Boolean(asunto.trim() || contenido.trim());
      setDrafts((prev) => {
        if (!hasContent) {
          if (!(draftKey in prev)) return prev;
          const next = { ...prev };
          delete next[draftKey];
          return next;
        }
        const next = { ...prev };
        delete next[draftKey];
        next[draftKey] = { asunto, contenido };
        const keys = Object.keys(next);
        while (keys.length > MAX_INBOX_DRAFTS) {
          const oldest = keys.shift();
          if (oldest) delete next[oldest];
        }
        return next;
      });
    }
    setDraftKey(selectedContactoId);
    setSlashQuery(null);
    setIsTemplatePickerOpen(false);
    if (restored) {
      setAsunto(restored.asunto);
      setContenido(restored.contenido);
    } else if (draftKey !== null) {
      setAsunto(replySubject ?? '');
      setContenido('');
    }
  }

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const resizeRafRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  const scheduleTimeout = useCallback((cb: () => void, ms: number) => {
    const timer = setTimeout(() => {
      pendingTimersRef.current.delete(timer);
      cb();
    }, ms);
    pendingTimersRef.current.add(timer);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const timers = pendingTimersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      if (resizeRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
    };
  }, []);

  const adjustTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = Math.max(240, Math.round(window.innerHeight * 0.45));
    const newHeight = Math.max(120, Math.min(el.scrollHeight, maxHeight));
    const targetPx = `${newHeight}px`;
    if (el.style.height !== targetPx) {
      el.style.height = targetPx;
    }
  }, []);

  useEffect(() => {
    if (typeof requestAnimationFrame === 'function') {
      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
      }
      resizeRafRef.current = requestAnimationFrame(() => {
        resizeRafRef.current = null;
        adjustTextareaHeight();
      });
    } else {
      adjustTextareaHeight();
    }
  }, [contenido, adjustTextareaHeight]);

  const matchingSlashTemplates = useMemo(
    () => filterSlashTemplates(templatesPool, slashQuery),
    [templatesPool, slashQuery]
  );

  const applyTemplate = useCallback(
    (p: Plantilla, slashMatchLength?: number, slashStartIndex?: number) => {
      const { body: replacedBody, subject } = renderInboxTemplate(p, activeContact, fallbackProyecto);
      const currentText = textareaRef.current?.value ?? contenido;
      let newContent = replacedBody;

      if (slashStartIndex !== undefined && slashMatchLength !== undefined && slashStartIndex >= 0) {
        newContent =
          currentText.slice(0, slashStartIndex) +
          replacedBody +
          currentText.slice(slashStartIndex + slashMatchLength);
      }

      setContenido(newContent);
      if (subject) setAsunto(subject);
      setSlashQuery(null);
      setIsTemplatePickerOpen(false);

      scheduleTimeout(() => {
        adjustTextareaHeight();
        if (textareaRef.current) {
          textareaRef.current.focus();
          const cursor =
            (slashStartIndex !== undefined && slashStartIndex >= 0 ? slashStartIndex : 0) +
            replacedBody.length;
          textareaRef.current.setSelectionRange(cursor, cursor);
        }
      }, 50);
    },
    [activeContact, fallbackProyecto, contenido, scheduleTimeout, adjustTextareaHeight]
  );

  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      const cursorPos = e.target.selectionStart || 0;
      setContenido(value);
      setCursorPosition(cursorPos);

      const textBeforeCursor = value.slice(0, cursorPos);
      const lastSlashIndex = textBeforeCursor.lastIndexOf('/');
      if (lastSlashIndex !== -1) {
        const textAfterSlash = textBeforeCursor.slice(lastSlashIndex + 1);
        const charBeforeSlash = lastSlashIndex > 0 ? textBeforeCursor[lastSlashIndex - 1] : ' ';
        if (/[\s\n]/.test(charBeforeSlash) || lastSlashIndex === 0) {
          if (textAfterSlash.endsWith(' ') || textAfterSlash.endsWith('\t')) {
            const shortcutTyped = textAfterSlash.trim();
            if (shortcutTyped) {
              const cleanTyped = normalizeString(shortcutTyped.replace(/^\//, ''));
              const matchedTpl = templatesPool.find((p) => {
                const cleanAtajo = normalizeString((p.atajo || '').replace(/^\//, ''));
                return cleanAtajo === cleanTyped && cleanAtajo.length > 0;
              });
              if (matchedTpl) {
                applyTemplate(matchedTpl, textAfterSlash.length + 1, lastSlashIndex);
                return;
              }
            }
          }
          if (!/[\s\n]/.test(textAfterSlash)) {
            setSlashQuery(textAfterSlash);
            setSlashMenuIndex(0);
            return;
          }
        }
      }
      setSlashQuery(null);
    },
    [templatesPool, applyTemplate]
  );

  const handleSendMessage = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!canWrite || !contenido.trim()) return;
      if (!selectedContactoId) {
        onRequireContactPicker();
        return;
      }
      try {
        await sendEmail({
          contacto_id: selectedContactoId,
          proyecto_id: selectedProyectoId || null,
          asunto: asunto.trim() || 'Mensaje de seguimiento',
          contenido: contenido.trim(),
        });
        if (!isMountedRef.current) return;
        setAsunto('');
        setContenido('');
        setDrafts((prev) => {
          if (!(selectedContactoId in prev)) return prev;
          const next = { ...prev };
          delete next[selectedContactoId];
          return next;
        });
        scheduleTimeout(() => adjustTextareaHeight(), 50);
      } catch {
        // Error toast handled in useMensajes
      }
    },
    [
      canWrite,
      contenido,
      selectedContactoId,
      onRequireContactPicker,
      sendEmail,
      selectedProyectoId,
      asunto,
      scheduleTimeout,
      adjustTextareaHeight,
    ]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (slashQuery !== null && matchingSlashTemplates.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSlashMenuIndex((prev) => (prev + 1) % matchingSlashTemplates.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSlashMenuIndex(
            (prev) => (prev - 1 + matchingSlashTemplates.length) % matchingSlashTemplates.length,
          );
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          const selectedTpl = matchingSlashTemplates[slashMenuIndex] || matchingSlashTemplates[0];
          if (selectedTpl) {
            const currentText = textareaRef.current?.value ?? contenido;
            const currentPos = textareaRef.current?.selectionStart ?? cursorPosition;
            const lastSlashIndex = currentText.slice(0, currentPos).lastIndexOf('/');
            applyTemplate(selectedTpl, slashQuery.length + 1, lastSlashIndex);
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setSlashQuery(null);
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSendMessage();
      }
    },
    [
      slashQuery,
      matchingSlashTemplates,
      slashMenuIndex,
      contenido,
      cursorPosition,
      applyTemplate,
      handleSendMessage,
    ]
  );

  return useMemo(
    () => ({
      asunto,
      setAsunto,
      contenido,
      isTemplatePickerOpen,
      setIsTemplatePickerOpen,
      slashQuery,
      slashMenuIndex,
      cursorPosition,
      matchingSlashTemplates,
      textareaRef,
      scheduleTimeout,
      applyTemplate,
      handleTextareaChange,
      handleSendMessage,
      handleKeyDown,
    }),
    [
      asunto,
      contenido,
      isTemplatePickerOpen,
      slashQuery,
      slashMenuIndex,
      cursorPosition,
      matchingSlashTemplates,
      scheduleTimeout,
      applyTemplate,
      handleTextareaChange,
      handleSendMessage,
      handleKeyDown,
    ]
  );
}
