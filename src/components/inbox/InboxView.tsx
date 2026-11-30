import React, { useState, useEffect, useRef, useMemo, useCallback, useDeferredValue } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMensajes } from '../../hooks/useMensajes';
import { useContactos } from '../../hooks/useContactos';
import { usePlantillas } from '../../hooks/usePlantillas';
import { useUnifiedProyectos } from '../../hooks/useUnifiedProyectos';
import { useReuniones } from '../../hooks/useReuniones';
import { useTareas } from '../../hooks/useTareas';
import { useNotas } from '../../hooks/useNotas';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useToast } from '../../context/ToastContext';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { CanalMensaje, Contacto, Mensaje, PrioridadTarea, TipoNota } from '../../types/crm';
import { ETAPAS_DESARROLLO_ORDEN } from '../../constants/pipelines';
import { InboxConversationList } from './InboxConversationList';
import { InboxThreadHeader } from './InboxThreadHeader';
import { InboxMessagesThread } from './InboxMessagesThread';
import { InboxComposer } from './InboxComposer';
import { InboxModals } from './InboxModals';
import { useInboxComposer } from './useInboxComposer';
import { EmailPreviewModal, type EmailPreviewData } from '../plantillas/EmailPreviewModal';
import {
  buildInboxProjectLinkIds,
  filterContactsForPicker,
  filterInboxConversations,
  findOtherMatchingContacts,
} from './inboxHelpers';

const EMPTY_CONTACTOS: Contacto[] = [];

export function InboxView() {
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 250);
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [channelFilter, setChannelFilter] = useState<CanalMensaje | 'todos'>('todos');

  const {
    conversaciones,
    allMensajes,
    totalCount,
    hasMore,
    isLoadingMore,
    loadMore,
    sendEmail,
    isSendingEmail,
    retryEmail,
    isRetryingEmail,
    vincularProyecto,
    isError: isMensajesError,
    error: mensajesError,
    refetch: refetchMensajes,
  } = useMensajes(undefined, { paginated: true, pageSize: 50, searchTerm: debouncedSearchTerm });

  const { contactos } = useContactos();
  const { plantillas, allPlantillas } = usePlantillas();
  const { allProyectosYNegocios } = useUnifiedProyectos();
  const { openQuickCreate, setSelectedContacto } = useCRMActions();
  const { canWrite } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const { saveTarea, isSaving: isSavingTarea } = useTareas({ enabled: false });
  const { saveNota, isSaving: isSavingNota } = useNotas({ enabled: false });

  const paramContactoId = searchParams.get('contactoId');
  const paramProyectoId = searchParams.get('proyectoId');
  const urlSelectionKey = `${paramContactoId ?? ''}:${paramProyectoId ?? ''}`;

  const [contactSelection, setContactSelection] = useState<{
    urlKey: string;
    contactoId: string | null;
  }>(() => ({
    urlKey: urlSelectionKey,
    contactoId: paramContactoId ?? (conversaciones.length > 0 ? conversaciones[0].contactoId : null),
  }));

  const selectedContactoId =
    contactSelection.urlKey === urlSelectionKey ? contactSelection.contactoId : paramContactoId;

  const { allReuniones } = useReuniones({ enabled: Boolean(selectedContactoId) });

  const setSelectedContactoId = useCallback(
    (nextContactoId: string | null) => {
      setContactSelection({ urlKey: urlSelectionKey, contactoId: nextContactoId });
    },
    [urlSelectionKey]
  );

  const [manualProjectByContact, setManualProjectByContact] = useState<
    Record<string, string | null>
  >(() => (paramProyectoId && paramContactoId ? { [paramContactoId]: paramProyectoId } : {}));

  // En pantallas chicas se muestra o la lista o el hilo (en md+ conviven).
  const [mobileThreadState, setMobileThreadState] = useState<{
    urlKey: string;
    open: boolean;
  }>(() => ({
    urlKey: urlSelectionKey,
    open: Boolean(paramContactoId),
  }));

  const mobileThreadOpen =
    mobileThreadState.urlKey === urlSelectionKey ? mobileThreadState.open : Boolean(paramContactoId);

  const setMobileThreadOpen = useCallback(
    (open: boolean) => {
      setMobileThreadState({ urlKey: urlSelectionKey, open });
    },
    [urlSelectionKey]
  );

  const needsDedicatedThreadFetch = Boolean(selectedContactoId) && Boolean(hasMore);
  const { mensajes: threadMensajes } = useMensajes(selectedContactoId, {
    enabled: needsDedicatedThreadFetch,
  });
  const [emailPreview, setEmailPreview] = useState<EmailPreviewData | null>(null);

  const [isContactPickerOpen, setIsContactPickerOpen] = useState(false);
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);
  const [showAllCompanyProjects, setShowAllCompanyProjects] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalData, setTaskModalData] = useState<{
    titulo: string;
    descripcion: string;
    prioridad: PrioridadTarea;
    fecha_vencimiento: string;
    mensajeId?: string;
  }>({
    titulo: '',
    descripcion: '',
    prioridad: 'media',
    fecha_vencimiento: '',
  });

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteModalData, setNoteModalData] = useState<{
    titulo: string;
    contenido: string;
    tipo: TipoNota;
    mensajeId?: string;
  }>({
    titulo: '',
    contenido: '',
    tipo: 'nota',
  });

  const projectDropdownRef = useRef<HTMLDivElement>(null);

  const activeConversation = useMemo(
    () => conversaciones.find((c) => c.contactoId === selectedContactoId),
    [conversaciones, selectedContactoId]
  );
  const activeContact = useMemo(
    () => activeConversation?.contacto || contactos.find((c) => c.id === selectedContactoId) || null,
    [activeConversation, contactos, selectedContactoId]
  );

  const clientProyectos = useMemo(
    () =>
      selectedContactoId
        ? allProyectosYNegocios.filter((p) => p.contacto_id === selectedContactoId)
        : [],
    [allProyectosYNegocios, selectedContactoId]
  );
  const clientDevProyectos = useMemo(
    () =>
      clientProyectos.filter(
        (p) =>
          p.pipeline === 'desarrollo' ||
          (ETAPAS_DESARROLLO_ORDEN as readonly string[]).includes(p.etapa || ''),
      ),
    [clientProyectos]
  );
  const clientSalesProyectos = useMemo(
    () =>
      clientProyectos.filter(
        (p) =>
          p.pipeline !== 'desarrollo' &&
          !(ETAPAS_DESARROLLO_ORDEN as readonly string[]).includes(p.etapa || ''),
      ),
    [clientProyectos]
  );
  const clientReuniones = useMemo(
    () =>
      selectedContactoId
        ? allReuniones.filter(
            (r) => r.contacto_id === selectedContactoId || r.contacto?.id === selectedContactoId,
          )
        : [],
    [allReuniones, selectedContactoId]
  );
  const nextClientReunion = clientReuniones.length > 0 ? clientReuniones[0] : null;
  const otherCompanyProyectos = useMemo(
    () =>
      selectedContactoId
        ? allProyectosYNegocios.filter((p) => p.contacto_id !== selectedContactoId)
        : allProyectosYNegocios,
    [allProyectosYNegocios, selectedContactoId]
  );

  const explicitlyCleared =
    activeConversation?.ultimoMensaje?.metadata &&
    'proyecto_id' in activeConversation.ultimoMensaje.metadata &&
    activeConversation.ultimoMensaje.metadata.proyecto_id === null;

  const selectedProyectoId = useMemo(() => {
    if (
      selectedContactoId &&
      Object.prototype.hasOwnProperty.call(manualProjectByContact, selectedContactoId)
    ) {
      return manualProjectByContact[selectedContactoId];
    }
    if (paramProyectoId && (!selectedContactoId || selectedContactoId === paramContactoId)) {
      return paramProyectoId;
    }
    if (activeConversation?.proyectoId) {
      return activeConversation.proyectoId;
    }
    if (explicitlyCleared) {
      return null;
    }
    if (clientDevProyectos.length === 1) {
      return clientDevProyectos[0].id;
    }
    if (clientSalesProyectos.length === 1) {
      return clientSalesProyectos[0].id;
    }
    return null;
  }, [
    selectedContactoId,
    manualProjectByContact,
    paramProyectoId,
    paramContactoId,
    activeConversation?.proyectoId,
    explicitlyCleared,
    clientDevProyectos,
    clientSalesProyectos,
  ]);

  const activeProyecto = useMemo(
    () => allProyectosYNegocios.find((p) => p.id === selectedProyectoId) || null,
    [allProyectosYNegocios, selectedProyectoId]
  );

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isProjectDropdownOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        projectDropdownRef.current &&
        !projectDropdownRef.current.contains(event.target as Node)
      ) {
        setIsProjectDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isProjectDropdownOpen]);

  const activeMessages = useMemo(() => {
    const sourceMessages =
      needsDedicatedThreadFetch && Array.isArray(threadMensajes) && threadMensajes.length > 0
        ? threadMensajes
        : allMensajes;
    const filtered = sourceMessages.filter((m) =>
      selectedContactoId === null ? m.contacto_id === null : m.contacto_id === selectedContactoId
    );
    if (filtered.length <= 1) return filtered;
    return filtered
      .map((m) => ({ m, ts: new Date(m.created_at).getTime() }))
      .sort((a, b) => a.ts - b.ts)
      .map((entry) => entry.m);
  }, [needsDedicatedThreadFetch, threadMensajes, allMensajes, selectedContactoId]);

  // Asunto sugerido al abrir un chat: "Re: <último asunto de la conversación>".
  const replySubject = useMemo(() => {
    if (!selectedContactoId) return null;
    for (let i = activeMessages.length - 1; i >= 0; i--) {
      const m = activeMessages[i];
      const subj = typeof m.metadata?.asunto === 'string' ? m.metadata.asunto.trim() : '';
      if (subj) {
        return /^(re|rv):/i.test(subj) ? subj : `Re: ${subj}`;
      }
    }
    return null;
  }, [activeMessages, selectedContactoId]);

  const templatesPool = useMemo(
    () => (allPlantillas?.length ? allPlantillas : plantillas),
    [allPlantillas, plantillas]
  );
  const handleRequireContactPicker = useCallback(() => setIsContactPickerOpen(true), []);
  const composer = useInboxComposer({
    templatesPool,
    activeContact,
    fallbackProyecto: activeProyecto || clientProyectos[0] || null,
    canWrite,
    selectedContactoId,
    selectedProyectoId,
    replySubject,
    onRequireContactPicker: handleRequireContactPicker,
    sendEmail,
  });
  const {
    scheduleTimeout: scheduleComposerTimeout,
    textareaRef: composerTextareaRef,
    setIsTemplatePickerOpen,
    asunto: composerAsunto,
    contenido: composerContenido,
  } = composer;

  const handleOpenCreateTaskFromMessage = useCallback(
    (msg: Mensaje) => {
      if (!canWrite) return;
      const shortText = msg.contenido.slice(0, 50).replace(/\n/g, ' ');
      const isClientMsg = msg.direccion === 'inbound' || msg.direccion === 'entrante';
      setTaskModalData({
        titulo: `Seguimiento: ${shortText}${msg.contenido.length > 50 ? '...' : ''}`,
        descripcion: `Origen: Mensaje de ${isClientMsg ? activeContact?.nombre || 'Cliente' : 'Nosotros'} (${msg.canal}) - "${msg.contenido}"`,
        prioridad: 'media',
        fecha_vencimiento: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        mensajeId: msg.id,
      });
      setTaskModalOpen(true);
    },
    [canWrite, activeContact?.nombre]
  );

  const handleOpenCreateNoteFromMessage = useCallback(
    (msg: Mensaje) => {
      if (!canWrite) return;
      const shortText = msg.contenido.slice(0, 40).replace(/\n/g, ' ');
      setNoteModalData({
        titulo: `Nota de mensaje (${msg.canal}): ${shortText}`,
        contenido: msg.contenido,
        tipo: 'nota',
        mensajeId: msg.id,
      });
      setNoteModalOpen(true);
    },
    [canWrite]
  );

  const activeProjectLinkIds = useMemo(
    () => buildInboxProjectLinkIds(selectedProyectoId, activeProyecto),
    [selectedProyectoId, activeProyecto]
  );

  const handleSaveTaskFromMessage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canWrite || !taskModalData.titulo.trim()) return;
      try {
        await saveTarea({
          titulo: taskModalData.titulo,
          descripcion: taskModalData.descripcion,
          prioridad: taskModalData.prioridad,
          fecha_vencimiento: taskModalData.fecha_vencimiento || null,
          contacto_id: selectedContactoId,
          ...activeProjectLinkIds,
          estado: 'pendiente',
        });
        if (!isMountedRef.current) return;
        setTaskModalOpen(false);
      } catch {
        if (!isMountedRef.current) return;
        toastError('Error al crear tarea desde mensaje');
      }
    },
    [canWrite, taskModalData, saveTarea, selectedContactoId, activeProjectLinkIds, toastError]
  );

  const handleSaveNoteFromMessage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canWrite || !noteModalData.titulo.trim() || !noteModalData.contenido.trim()) return;
      try {
        await saveNota({
          titulo: noteModalData.titulo,
          descripcion: noteModalData.contenido,
          tipo: noteModalData.tipo,
          contacto_id: selectedContactoId,
          ...activeProjectLinkIds,
        });
        if (!isMountedRef.current) return;
        setNoteModalOpen(false);
      } catch {
        if (!isMountedRef.current) return;
        toastError('Error al guardar nota desde mensaje');
      }
    },
    [canWrite, noteModalData, saveNota, selectedContactoId, activeProjectLinkIds, toastError]
  );

  const handleSelectConversationProject = useCallback(
    async (proyectoId: string | null, nombreProyecto?: string) => {
      if (!canWrite) return;
      const contactKey = selectedContactoId;
      const previousHasOverride = Boolean(
        contactKey && Object.prototype.hasOwnProperty.call(manualProjectByContact, contactKey),
      );
      const previousOverride = contactKey ? manualProjectByContact[contactKey] : null;
      if (contactKey) {
        setManualProjectByContact((prev) => ({ ...prev, [contactKey]: proyectoId }));
      }
      setIsProjectDropdownOpen(false);
      if (activeConversation?.ultimoMensaje?.id) {
        try {
          await vincularProyecto({
            mensajeId: activeConversation.ultimoMensaje.id,
            proyectoId,
            nombreProyecto,
          });
        } catch {
          if (contactKey && isMountedRef.current) {
            setManualProjectByContact((prev) => {
              const next = { ...prev };
              if (previousHasOverride) {
                next[contactKey] = previousOverride ?? null;
              } else {
                delete next[contactKey];
              }
              return next;
            });
          }
        }
      }
    },
    [canWrite, selectedContactoId, manualProjectByContact, activeConversation, vincularProyecto]
  );

  const deferredContactSearchQuery = useDeferredValue(contactSearchQuery);

  const filteredConversations = useMemo(
    () => filterInboxConversations(conversaciones, channelFilter, deferredSearchTerm),
    [conversaciones, channelFilter, deferredSearchTerm]
  );
  const otherMatchingContacts = useMemo(
    () => findOtherMatchingContacts(conversaciones, contactos, deferredSearchTerm),
    [conversaciones, contactos, deferredSearchTerm]
  );
  const filteredContactsForPicker = useMemo(
    () =>
      isContactPickerOpen
        ? filterContactsForPicker(contactos, deferredContactSearchQuery)
        : EMPTY_CONTACTOS,
    [isContactPickerOpen, contactos, deferredContactSearchQuery]
  );

  const selectContact = useCallback(
    (contact: Contacto) => {
      setSelectedContactoId(contact.id);
      const relatedProjects = allProyectosYNegocios.filter((p) => p.contacto_id === contact.id);
      setManualProjectByContact((prev) => ({
        ...prev,
        [contact.id]: relatedProjects.length > 0 ? relatedProjects[0].id : null,
      }));
      setIsContactPickerOpen(false);
      setSearchTerm('');
      setMobileThreadOpen(true);
      scheduleComposerTimeout(() => {
        composerTextareaRef.current?.focus();
      }, 100);
    },
    [
      allProyectosYNegocios,
      scheduleComposerTimeout,
      composerTextareaRef,
      setSelectedContactoId,
      setMobileThreadOpen,
    ]
  );

  const handleRefetchMensajes = useCallback(() => {
    void refetchMensajes();
  }, [refetchMensajes]);

  const handleOpenContactPicker = useCallback(() => {
    setContactSearchQuery('');
    setIsContactPickerOpen(true);
  }, []);

  const handleSelectConversation = useCallback(
    (cid: string | null, pid?: string | null) => {
      setSelectedContactoId(cid);
      setMobileThreadOpen(true);
      if (cid && pid) {
        setManualProjectByContact((prev) => ({ ...prev, [cid]: pid }));
      }
    },
    [setSelectedContactoId, setMobileThreadOpen]
  );

  const handleToggleProjectDropdown = useCallback(
    () => setIsProjectDropdownOpen((prev) => !prev),
    []
  );

  const handleToggleShowAllCompanyProjects = useCallback(
    () => setShowAllCompanyProjects((prev) => !prev),
    []
  );

  const handleBack = useCallback(() => setMobileThreadOpen(false), [setMobileThreadOpen]);

  const handleOpenCreateProjectForClient = useCallback(
    (contactId: string) => {
      setIsProjectDropdownOpen(false);
      if (setSelectedContacto) setSelectedContacto(contactId);
      openQuickCreate('proyecto');
    },
    [setSelectedContacto, openQuickCreate]
  );

  const handleRetryEmail = useCallback(
    (msg: Mensaje) => {
      void retryEmail(msg).catch(() => {});
    },
    [retryEmail]
  );

  const handleCopy = useCallback(
    (text: string) => {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => toastSuccess('Texto copiado al portapapeles'))
          .catch(() => toastError('No se pudo copiar al portapapeles'));
      } else {
        toastError('Portapapeles no disponible en este navegador');
      }
    },
    [toastSuccess, toastError]
  );

  const handleOpenPreview = useCallback(() => {
    setEmailPreview({
      asunto: composerAsunto.trim() || 'Mensaje de seguimiento',
      cuerpo: composerContenido,
      recipientName: activeContact?.nombre,
      recipientEmail: activeContact?.email,
      projectRef: activeProyecto?.nombre_proyecto ?? '',
    });
  }, [composerAsunto, composerContenido, activeContact, activeProyecto]);

  const handleClosePreview = useCallback(() => setEmailPreview(null), []);
  const handleToggleTemplatePicker = useCallback(
    () => setIsTemplatePickerOpen((prev) => !prev),
    [setIsTemplatePickerOpen]
  );
  const handleCloseTemplatePicker = useCallback(
    () => setIsTemplatePickerOpen(false),
    [setIsTemplatePickerOpen]
  );
  const handleCloseContactPicker = useCallback(() => setIsContactPickerOpen(false), []);
  const handleCreateContactFromPicker = useCallback(() => {
    setIsContactPickerOpen(false);
    openQuickCreate('contacto');
  }, [openQuickCreate]);
  const handleCloseTaskModal = useCallback(() => setTaskModalOpen(false), []);
  const handleCloseNoteModal = useCallback(() => setNoteModalOpen(false), []);

  return (
    <div className="h-full flex-1 flex flex-col md:flex-row bg-surface overflow-hidden relative min-h-0">
      <div
        className={`${mobileThreadOpen ? 'hidden md:flex' : 'flex'} w-full md:w-auto shrink-0 min-h-0 h-full`}
      >
        <InboxConversationList
          conversaciones={conversaciones}
          filteredConversations={filteredConversations}
          otherMatchingContacts={otherMatchingContacts}
          allProyectosYNegocios={allProyectosYNegocios}
          selectedContactoId={selectedContactoId}
          searchTerm={searchTerm}
          channelFilter={channelFilter}
          isMensajesError={isMensajesError}
          mensajesError={mensajesError}
          totalMessagesCount={totalCount ?? allMensajes.length}
          loadedMessagesCount={allMensajes.length}
          hasMoreMessages={hasMore ?? false}
          isLoadingMoreMessages={isLoadingMore ?? false}
          onLoadMoreMessages={loadMore}
          onRefetchMensajes={handleRefetchMensajes}
          onSearchTermChange={setSearchTerm}
          onChannelFilterChange={setChannelFilter}
          onOpenContactPicker={handleOpenContactPicker}
          onSelectConversation={handleSelectConversation}
          onSelectContact={selectContact}
        />
      </div>

      <div
        className={`${mobileThreadOpen ? 'flex' : 'hidden md:flex'} flex-1 flex-col bg-inset/50 dark:bg-surface min-w-0 min-h-0 h-full relative`}
      >
        <InboxThreadHeader
          activeContact={activeContact}
          activeConversation={activeConversation}
          activeProyecto={activeProyecto}
          selectedProyectoId={selectedProyectoId}
          clientDevProyectos={clientDevProyectos}
          clientSalesProyectos={clientSalesProyectos}
          otherCompanyProyectos={otherCompanyProyectos}
          clientReuniones={clientReuniones}
          nextClientReunion={nextClientReunion}
          isProjectDropdownOpen={isProjectDropdownOpen}
          showAllCompanyProjects={showAllCompanyProjects}
          projectDropdownRef={projectDropdownRef}
          canWrite={canWrite}
          onToggleProjectDropdown={handleToggleProjectDropdown}
          onToggleShowAllCompanyProjects={handleToggleShowAllCompanyProjects}
          onSelectConversationProject={handleSelectConversationProject}
          onBack={handleBack}
          onOpenCreateProjectForClient={handleOpenCreateProjectForClient}
        />

        <InboxMessagesThread
          activeContact={activeContact}
          activeMessages={activeMessages}
          allProyectosYNegocios={allProyectosYNegocios}
          canWrite={canWrite}
          isRetryingEmail={isRetryingEmail}
          onOpenContactPicker={handleRequireContactPicker}
          onRetryEmail={handleRetryEmail}
          onCreateTask={handleOpenCreateTaskFromMessage}
          onCreateNote={handleOpenCreateNoteFromMessage}
          onCopy={handleCopy}
        />

        <InboxComposer
          canWrite={canWrite}
          activeContact={activeContact}
          activeProyectoName={activeProyecto?.nombre_proyecto ?? null}
          onPreview={handleOpenPreview}
          asunto={composer.asunto}
          contenido={composer.contenido}
          isSendingEmail={isSendingEmail}
          isTemplatePickerOpen={composer.isTemplatePickerOpen}
          plantillas={plantillas}
          slashQuery={composer.slashQuery}
          slashMenuIndex={composer.slashMenuIndex}
          cursorPosition={composer.cursorPosition}
          matchingSlashTemplates={composer.matchingSlashTemplates}
          textareaRef={composer.textareaRef}
          onChangeAsunto={composer.setAsunto}
          onTextareaChange={composer.handleTextareaChange}
          onTextareaKeyDown={composer.handleKeyDown}
          onToggleTemplatePicker={handleToggleTemplatePicker}
          onCloseTemplatePicker={handleCloseTemplatePicker}
          onApplyTemplate={composer.applyTemplate}
          onOpenContactPicker={handleRequireContactPicker}
          onSubmit={composer.handleSendMessage}
        />
      </div>

      <EmailPreviewModal data={emailPreview} onClose={handleClosePreview} />

      <InboxModals
        isContactPickerOpen={isContactPickerOpen}
        contactSearchQuery={contactSearchQuery}
        filteredContactsForPicker={filteredContactsForPicker}
        selectedContactoId={selectedContactoId}
        allProyectosYNegocios={allProyectosYNegocios}
        canWrite={canWrite}
        onCloseContactPicker={handleCloseContactPicker}
        onChangeContactSearchQuery={setContactSearchQuery}
        onSelectContact={selectContact}
        onCreateContactFromPicker={handleCreateContactFromPicker}
        taskModalOpen={taskModalOpen}
        taskModalData={taskModalData}
        isSavingTarea={isSavingTarea}
        activeContact={activeContact}
        activeProyecto={activeProyecto}
        onCloseTaskModal={handleCloseTaskModal}
        onChangeTaskModalData={setTaskModalData}
        onSaveTaskFromMessage={handleSaveTaskFromMessage}
        noteModalOpen={noteModalOpen}
        noteModalData={noteModalData}
        isSavingNota={isSavingNota}
        onCloseNoteModal={handleCloseNoteModal}
        onChangeNoteModalData={setNoteModalData}
        onSaveNoteFromMessage={handleSaveNoteFromMessage}
      />
    </div>
  );
}
