import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Calendar,
  Trash2,
  Clock,
  FileText,
  DollarSign,
  FolderKanban,
  StickyNote,
  CheckSquare,
} from 'lucide-react';
import { useContactoDetalle, useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useMensajes } from '../../hooks/useMensajes';
import { useTareas } from '../../hooks/useTareas';
import { useNotas } from '../../hooks/useNotas';
import { useReuniones } from '../../hooks/useReuniones';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Documento } from '../../types/crm';
import { DocumentoModal } from '../documentos/DocumentoModal';
import { PDFPreviewModal } from '../documentos/PDFPreviewModal';
import { downloadDocumentoPDF } from '../../lib/pdfGenerator';
import { calculateDocumentMetrics } from '../../lib/documentMetrics';
import { formatCurrencyTotals, isTaskOpen } from '../../lib/utils';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { KpiGrid, KpiCard } from '../shared/KpiCard';
import { ContactoSidebar, ContactoEditFormState } from './ContactoSidebar';
import { ContactoHubTabs, ContactoTimelineItem } from './ContactoHubTabs';

export function ContactoDetalle() {
  const { id } = useParams<{ id: string }>();
  return <ContactoDetalleContent key={id || 'none'} id={id} />;
}

function ContactoDetalleContent({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { openQuickCreate, setSelectedContacto } = useCRMActions();
  const { canWrite, canDeleteRecord } = useAuth();
  const { success, error: toastError } = useToast();

  const { data: contacto, isLoading, error } = useContactoDetalle(id);
  const { updateContacto, deleteContacto, isUpdating } = useContactos('', { enabled: false });
  const { allNegocios } = useNegocios();
  const { allProyectos } = useProyectos();
  const { mensajes } = useMensajes(id);
  const { tareas, toggleComplete } = useTareas({ contactoId: id });
  const { notas } = useNotas({ contactoId: id });
  const { reuniones } = useReuniones({ contactoId: id });
  const { documentos, saveDocumento, isSaving: isSavingDoc } = useDocumentos({ contactoId: id });

  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Documento | null>(null);
  const [previewDoc, setPreviewDoc] = useState<Documento | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);

  const [activeHubTab, setActiveHubTab] = useState<'timeline' | 'tareas' | 'reuniones'>('timeline');
  const [taskFilter, setTaskFilter] = useState<'todas' | 'pendientes' | 'completadas'>('todas');
  const [timelineFilter, setTimelineFilter] = useState<'todos' | 'mensajes' | 'actividades' | 'reuniones'>('todos');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const canDeleteContact = canDeleteRecord(contacto?.created_by);

  const handleSaveContact = useCallback(
    async (editState: ContactoEditFormState) => {
      if (!canWrite || !contacto || !editState.nombre || !editState.email) return;
      await updateContacto({
        id: contacto.id,
        nombre: editState.nombre,
        email: editState.email,
        empresa: editState.empresa || null,
        fuente: editState.fuente || null,
        recibir_emails_etapas: editState.recibirEmailsEtapas,
      });
    },
    [canWrite, contacto, updateContacto]
  );

  const handleToggleEmailNotifications = useCallback(async () => {
    if (!canWrite || !contacto) return;
    const current = contacto.recibir_emails_etapas !== false;
    const nextVal = !current;
    try {
      await updateContacto({
        id: contacto.id,
        recibir_emails_etapas: nextVal,
      });
      if (!isMountedRef.current) return;
      success(`Emails automáticos de etapa para "${contacto.nombre}" ${nextVal ? 'activados' : 'desactivados'}`);
    } catch {
      // Error toast handled in useContactos
    }
  }, [canWrite, contacto, updateContacto, success]);

  const handleDelete = useCallback(async () => {
    if (!contacto || !canDeleteRecord(contacto.created_by)) return;
    try {
      await deleteContacto(contacto.id);
      if (!isMountedRef.current) return;
      navigate('/contactos');
    } catch {
      // Error toast handled in useContactos; keep confirmation modal open
    }
  }, [contacto, canDeleteRecord, deleteContacto, navigate]);

  const handleGoToInbox = useCallback(() => {
    if (!contacto) return;
    navigate(`/inbox?contactoId=${contacto.id}`);
  }, [contacto, navigate]);

  const handleCopyEmail = useCallback(() => {
    if (!contacto?.email) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(contacto.email)
        .then(() => success('Email copiado al portapapeles'))
        .catch(() => toastError('No se pudo copiar el email'));
    } else {
      toastError('Portapapeles no disponible en este navegador');
    }
  }, [contacto, success, toastError]);

  const handleOpenNewDoc = useCallback(() => {
    if (!canWrite) return;
    setEditingDoc(null);
    setIsDocModalOpen(true);
  }, [canWrite]);

  const handleDownloadPDF = useCallback(
    async (doc: Documento) => {
      setDownloadingDocId(doc.id);
      try {
        const { fileName } = await downloadDocumentoPDF(doc);
        if (!isMountedRef.current) return;
        success(`PDF "${fileName}" descargado exitosamente`);
      } catch (err) {
        console.error('Error downloading doc PDF:', err);
        if (!isMountedRef.current) return;
        toastError('No se pudo generar el PDF');
      } finally {
        if (isMountedRef.current) {
          setDownloadingDocId(null);
        }
      }
    },
    [success, toastError]
  );

  const handleOpenPreview = useCallback((doc: Documento) => {
    setPreviewDoc(doc);
    setIsPreviewOpen(true);
  }, []);

  const handleQuickAction = useCallback(
    (type: 'nota' | 'reunion' | 'tarea' | 'proyecto') => {
      if (!canWrite || !contacto) return;
      setSelectedContacto?.(contacto.id);
      openQuickCreate(type);
    },
    [canWrite, contacto, setSelectedContacto, openQuickCreate]
  );

  const handleNewProject = useCallback(() => handleQuickAction('proyecto'), [handleQuickAction]);
  const handleNewTask = useCallback(() => handleQuickAction('tarea'), [handleQuickAction]);
  const handleNewReunion = useCallback(() => handleQuickAction('reunion'), [handleQuickAction]);
  const handleNewNota = useCallback(() => handleQuickAction('nota'), [handleQuickAction]);
  const handleOpenDeleteModal = useCallback(() => {
    if (canDeleteContact) setShowDeleteModal(true);
  }, [canDeleteContact]);
  const handleCloseDeleteModal = useCallback(() => setShowDeleteModal(false), []);
  const handleCloseDocModal = useCallback(() => setIsDocModalOpen(false), []);
  const handleClosePreviewModal = useCallback(() => setIsPreviewOpen(false), []);

  const negociosContacto = useMemo(() => {
    if (!contacto) return [];
    return allNegocios.filter(
      n => !n.archivado && (n.contacto_id === contacto.id || n.cliente_id === contacto.id)
    );
  }, [allNegocios, contacto]);

  const proyectosContacto = useMemo(() => {
    if (!contacto) return [];
    const projs = allProyectos.filter(
      p => !p.archivado && (p.contacto_id === contacto.id || p.cliente_id === contacto.id)
    );
    const projIds = new Set(projs.map(p => p.id));
    const linkedNegocioIds = new Set(
      projs.map(p => p.negocio_id).filter((negId): negId is string => Boolean(negId))
    );
    const uniqueNegocios = negociosContacto.filter(
      n => !projIds.has(n.id) && !linkedNegocioIds.has(n.id)
    );
    return [...projs, ...uniqueNegocios];
  }, [allProyectos, negociosContacto, contacto]);

  const totalPipelineText = useMemo(() => {
    return formatCurrencyTotals(
      proyectosContacto.map(p => ({
        amount: p.valor_estimado ?? ('valor' in p ? p.valor : p.presupuesto_total) ?? 0,
        currency: p.moneda || 'USD',
      }))
    );
  }, [proyectosContacto]);

  const docMetrics = useMemo(() => calculateDocumentMetrics(documentos), [documentos]);
  const tareasPendientesCount = useMemo(() => tareas.filter(t => isTaskOpen(t)).length, [tareas]);

  const proximasReunionesCount = useMemo(() => {
    const now = new Date();
    return reuniones.filter(r => {
      const d = new Date(r.fecha_inicio);
      return !isNaN(d.getTime()) && d >= now;
    }).length;
  }, [reuniones]);

  const timelineItems: ContactoTimelineItem[] = useMemo(() => {
    const withTs: Array<{ item: ContactoTimelineItem; ts: number }> = [];

    const toTs = (dateStr?: string | null) => {
      if (!dateStr) return 0;
      const t = new Date(dateStr).getTime();
      return Number.isNaN(t) ? 0 : t;
    };

    mensajes.forEach(m => {
      withTs.push({
        item: { id: `m_${m.id}`, date: m.created_at, type: 'mensaje', data: m },
        ts: toTs(m.created_at),
      });
    });

    notas.forEach(a => {
      const tipo = a.tipo || 'nota';
      if (['email', 'reunion', 'tarea', 'documento'].includes(tipo)) return;
      const lowerTitle = (a.titulo || '').toLowerCase();
      if (
        lowerTitle.startsWith('📧 correo') ||
        lowerTitle.startsWith('ℹ️ notificación') ||
        lowerTitle.startsWith('⚡ trigger')
      ) {
        return;
      }
      const date = a.fecha || a.created_at;
      withTs.push({
        item: { id: `a_${a.id}`, date, type: 'actividad', data: a },
        ts: toTs(date),
      });
    });

    reuniones.forEach(r => {
      const date = r.fecha_inicio || r.created_at;
      withTs.push({
        item: { id: `r_${r.id}`, date, type: 'reunion', data: r },
        ts: toTs(date),
      });
    });

    withTs.sort((a, b) => b.ts - a.ts);
    return withTs.map(entry => entry.item);
  }, [mensajes, notas, reuniones]);

  const filteredTimeline = useMemo(() => {
    return timelineItems.filter(item => {
      if (timelineFilter === 'todos') return true;
      if (timelineFilter === 'mensajes') return item.type === 'mensaje';
      if (timelineFilter === 'actividades') return item.type === 'actividad';
      if (timelineFilter === 'reuniones') return item.type === 'reunion';
      return true;
    });
  }, [timelineItems, timelineFilter]);

  const filteredTareas = useMemo(() => {
    return tareas.filter(t => {
      if (taskFilter === 'todas') return true;
      if (taskFilter === 'pendientes') return isTaskOpen(t);
      if (taskFilter === 'completadas') return t.estado === 'completada';
      return true;
    });
  }, [tareas, taskFilter]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <div className="w-7 h-7 rounded-full border-2 border-accent border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error || !contacto) {
    return (
      <div className="p-4 text-center bg-surface rounded-lg border border-line">
        <p className="text-sm text-rose-500 dark:text-rose-300 mb-3">No se pudo encontrar el contacto solicitado.</p>
        <Link
          to="/contactos"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-white bg-raised dark:bg-inset border border-line-strong rounded-md hover:bg-surface-hover transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al directorio</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-line">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/contactos"
            className="p-1 rounded-md text-slate-500 dark:text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised dark:hover:bg-surface-hover transition-colors shrink-0"
            title="Volver a contactos"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                {contacto.nombre}
              </h1>
              {contacto.empresa && (
                <span className="text-xs text-slate-500 dark:text-muted font-normal truncate hidden md:inline">
                  ({contacto.empresa})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={handleGoToInbox}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer"
            title="Abrir conversación o redactar email en el Inbox"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Redactar Email</span>
          </button>

          <button
            onClick={handleNewNota}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface border border-line hover:border-line-strong hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Registrar una nueva nota, minuta o llamada'}
          >
            <StickyNote className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
            <span>Nota</span>
          </button>

          <button
            onClick={handleNewReunion}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface border border-line hover:border-line-strong hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Agendar nueva reunión'}
          >
            <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
            <span>Reunión</span>
          </button>

          <button
            onClick={handleNewTask}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface border border-line hover:border-line-strong hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Asignar tarea para este cliente'}
          >
            <CheckSquare className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
            <span>Tarea</span>
          </button>

          <button
            onClick={handleOpenNewDoc}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface border border-line hover:border-line-strong hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Generar presupuesto o cotización'}
          >
            <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
            <span>Cotización</span>
          </button>

          <button
            onClick={handleNewProject}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface border border-line hover:border-line-strong hover:bg-surface-hover rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nuevo proyecto asociado'}
          >
            <FolderKanban className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
            <span>Proyecto</span>
          </button>

          <button
            onClick={handleOpenDeleteModal}
            disabled={!canDeleteContact}
            className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-md border border-transparent hover:border-rose-500/25 transition-colors cursor-pointer ml-auto sm:ml-0 disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canDeleteContact ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar contacto'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <KpiGrid>
        <KpiCard
          label="Proyectos Asociados"
          value={proyectosContacto.length}
          subtext="vinculados"
          tone="indigo"
          icon={<FolderKanban />}
        />
        <KpiCard
          label="Valor Pipeline"
          value={totalPipelineText}
          subtext="acumulado"
          tone="emerald"
          icon={<DollarSign />}
        />
        <KpiCard
          label="Cotizaciones Total"
          value={docMetrics.cotizacionesCount}
          subtext={docMetrics.totalCotizadoText}
          tone="sky"
          icon={<FileText />}
        />
        <KpiCard
          label="Pendientes & Citas"
          value={`${tareasPendientesCount} / ${proximasReunionesCount}`}
          subtext="tareas / citas"
          tone="amber"
          icon={<Clock />}
        />
      </KpiGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <ContactoSidebar
          contacto={contacto}
          proyectosContacto={proyectosContacto}
          documentos={documentos}
          canWrite={canWrite}
          isUpdating={isUpdating}
          downloadingDocId={downloadingDocId}
          onSaveEdit={handleSaveContact}
          onGoToInbox={handleGoToInbox}
          onCopyEmail={handleCopyEmail}
          onToggleEmailNotifications={handleToggleEmailNotifications}
          onNewProject={handleNewProject}
          onNewDoc={handleOpenNewDoc}
          onOpenPreview={handleOpenPreview}
          onDownloadPDF={handleDownloadPDF}
        />

        <ContactoHubTabs
          activeHubTab={activeHubTab}
          setActiveHubTab={setActiveHubTab}
          timelineFilter={timelineFilter}
          setTimelineFilter={setTimelineFilter}
          taskFilter={taskFilter}
          setTaskFilter={setTaskFilter}
          timelineCount={timelineItems.length}
          filteredTimeline={filteredTimeline}
          tareasCount={tareas.length}
          filteredTareas={filteredTareas}
          reuniones={reuniones}
          canWrite={canWrite}
          onToggleTask={toggleComplete}
          onNewTask={handleNewTask}
          onNewReunion={handleNewReunion}
        />
      </div>

      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={handleCloseDeleteModal}
        onConfirm={handleDelete}
        title="¿Eliminar contacto?"
        message={`Esta acción eliminará de forma permanente al contacto "${contacto.nombre}" y desvinculará sus registros.`}
        confirmText="Eliminar Contacto"
        variant="danger"
      />

      <DocumentoModal
        isOpen={isDocModalOpen}
        onClose={handleCloseDocModal}
        onSave={saveDocumento}
        initialData={editingDoc}
        defaultTipo="presupuesto"
        defaultContactoId={contacto.id}
        isSaving={isSavingDoc}
        canWrite={canWrite}
      />

      <PDFPreviewModal
        isOpen={isPreviewOpen}
        onClose={handleClosePreviewModal}
        documento={previewDoc}
        canWrite={canWrite}
      />
    </div>
  );
}
