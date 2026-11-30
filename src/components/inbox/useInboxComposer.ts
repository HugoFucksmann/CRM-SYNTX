import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Contacto, Plantilla } from '../../types/crm';
import { normalizeString } from '../../lib/utils';
import { filterSlashTemplates, InboxEntityLink, renderInboxTemplate } from './inboxHelpers';

const MAX_INBOX_DRAFTS = 30;
const UNASSIGNED_DRAFT_KEY = '__unassigned__';

interface ComposerDraft {
  asunto?: string;
  contenido: string;
}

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

function pruneDraftEntries(
  next: Record<string, ComposerDraft>,
  preserveKey?: string
): Record<string, ComposerDraft> {
  const keys = Object.keys(next);
  for (const k of keys) {
    if (k === preserveKey) continue;
    const d = next[k];
    if (!d.contenido.trim() && !(d.asunto || '').trim()) {
      delete next[k];
    }
  }
  const remainingKeys = Object.keys(next);
  while (remainingKeys.length > MAX_INBOX_DRAFTS) {
    const oldest = remainingKeys.shift();
    if (oldest && oldest !== preserveKey) {
      delete next[oldest];
    }
  }
  return next;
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
  const activeDraftKey = selectedContactoId ?? UNASSIGNED_DRAFT_KEY;
  const [draftsByKey, setDraftsByKey] = useState<Record<string, ComposerDraft>>({});
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [slashMenuIndex, setSlashMenuIndex] = useState(0);
  const [cursorPosition, setCursorPosition] = useState<number>(0);

  const prevContactoIdRef = useRef<string | null>(selectedContactoId);

  const currentDraft = draftsByKey[activeDraftKey];
  const asunto =
    currentDraft?.asunto !== undefined ? currentDraft.asunto : (replySubject ?? '');
  const contenido = currentDraft?.contenido ?? '';

  useEffect(() => {
    const prevContactoId = prevContactoIdRef.current;
    if (prevContactoId === selectedContactoId) return;
    prevContactoIdRef.current = selectedContactoId;

    setSlashQuery(null);
    setIsTemplatePickerOpen(false);
    setDraftsByKey((prev) => {
      const next = { ...prev };
      // Si el usuario redactó antes de elegir destinatario, migrar el borrador al primer contacto elegido.
      if (prevContactoId === null && selectedContactoId) {
        const unassigned = next[UNASSIGNED_DRAFT_KEY];
        if (unassigned && (unassigned.contenido.trim() || (unassigned.asunto || '').trim())) {
          if (!next[selectedContactoId]) {
            next[selectedContactoId] = unassigned;
          }
          delete next[UNASSIGNED_DRAFT_KEY];
        }
      }
      return pruneDraftEntries(next, activeDraftKey);
    });
  }, [selectedContactoId, activeDraftKey]);

  const setAsunto = useCallback(
    (value: React.SetStateAction<string>) => {
      setDraftsByKey((prev) => {
        const existing = prev[activeDraftKey];
        const prevAsunto =
          existing?.asunto !== undefined ? existing.asunto : (replySubject ?? '');
        const nextAsunto = typeof value === 'function' ? value(prevAsunto) : value;
        const next = {
          ...prev,
          [activeDraftKey]: {
            contenido: existing?.contenido ?? '',
            asunto: nextAsunto,
          },
        };
        return pruneDraftEntries(next, activeDraftKey);
      });
    },
    [activeDraftKey, replySubject]
  );

  const setContenidoForActiveKey = useCallback(
    (nextContenido: string, overrideAsunto?: string) => {
      setDraftsByKey((prev) => {
        const existing = prev[activeDraftKey];
        const nextDraft: ComposerDraft = {
          contenido: nextContenido,
          ...(overrideAsunto !== undefined
            ? { asunto: overrideAsunto }
            : existing?.asunto !== undefined
              ? { asunto: existing.asunto }
              : {}),
        };
        const next = { ...prev, [activeDraftKey]: nextDraft };
        return pruneDraftEntries(next, activeDraftKey);
      });
    },
    [activeDraftKey]
  );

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

      setContenidoForActiveKey(newContent, subject || undefined);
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
    [activeContact, fallbackProyecto, contenido, setContenidoForActiveKey, scheduleTimeout, adjustTextareaHeight]
  );

  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      const cursorPos = e.target.selectionStart || 0;
      setContenidoForActiveKey(value);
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
    [templatesPool, applyTemplate, setContenidoForActiveKey]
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
        setDraftsByKey((prev) => ({
          ...prev,
          [selectedContactoId]: { asunto: '', contenido: '' },
        }));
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
      setAsunto,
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
