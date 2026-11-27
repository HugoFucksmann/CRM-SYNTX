import React, { useState, useMemo } from 'react';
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
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Documento } from '../../types/crm';
import { DocumentoModal } from '../documentos/DocumentoModal';
import { PDFPreviewModal } from '../documentos/PDFPreviewModal';
import { downloadDocumentoPDF } from '../../lib/pdfGenerator';
import { calculateDocumentMetrics } from '../../lib/documentMetrics';
import { formatCurrencyTotals, isTaskOpen } from '../../lib/utils';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { ContactoSidebar, ContactoEditFormState } from './ContactoSidebar';
import { ContactoHubTabs, ContactoTimelineItem } from './ContactoHubTabs';

const INITIAL_CONTACT_EDIT: ContactoEditFormState = {
  nombre: '',
  email: '',
  empresa: '',
  fuente: '',
  recibirEmailsEtapas: true,
};

export function ContactoDetalle() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { openQuickCreate, setSelectedContacto } = useCRM();
  const { canWrite, canDeleteRecord } = useAuth();
  const { success, error: toastError } = useToast();

  const { data: contacto, isLoading, error } = useContactoDetalle(id);
  const { updateContacto, deleteContacto, isUpdating } = useContactos();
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
  const [taskFilter, setTaskFilter] = useState<'todas' | 'pendientes' | 'completadas'>('pendientes');
  const [timelineFilter, setTimelineFilter] = useState<'todos' | 'mensajes' | 'actividades' | 'reuniones'>('todos');

  const [isEditing, setIsEditing] = useState(false);
  const [editState, setEditState] = useState<ContactoEditFormState>(INITIAL_CONTACT_EDIT);
  const setEditField = <K extends keyof ContactoEditFormState>(key: K, value: ContactoEditFormState[K]) => {
    setEditState(prev => ({ ...prev, [key]: value }));
  };

  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const canDeleteContact = canDeleteRecord(contacto?.created_by);

  const startEditing = () => {
    if (!contacto || !canWrite) return;
    setEditState({
      nombre: contacto.nombre || '',
      email: contacto.email || '',
      empresa: contacto.empresa || '',
      fuente: contacto.fuente || '',
      recibirEmailsEtapas: contacto.recibir_emails_etapas !== false,
    });
    setIsEditing(true);
  };

  const handleSaveContact = async () => {
    if (!canWrite || !contacto || !editState.nombre || !editState.email) return;
    await updateContacto({
      id: contacto.id,
      nombre: editState.nombre,
      email: editState.email,
      empresa: editState.empresa || null,
      fuente: editState.fuente || null,
      recibir_emails_etapas: editState.recibirEmailsEtapas,
    });
    setIsEditing(false);
  };

  const handleToggleEmailNotifications = async () => {
    if (!canWrite || !contacto) return;
    const current = contacto.recibir_emails_etapas !== false;
    const nextVal = !current;
    await updateContacto({
      id: contacto.id,
      recibir_emails_etapas: nextVal,
    });
    success(`Emails automáticos de etapa para "${contacto.nombre}" ${nextVal ? 'activados' : 'desactivados'}`);
  };

  const handleDelete = async () => {
    if (!contacto || !canDeleteRecord(contacto.created_by)) return;
    await deleteContacto(contacto.id);
    navigate('/contactos');
  };

  const handleGoToInbox = () => {
    if (!contacto) return;
    navigate(`/inbox?contactoId=${contacto.id}`);
  };

  const handleCopyEmail = () => {
    if (!contacto?.email) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(contacto.email)
        .then(() => success('Email copiado al portapapeles'))
        .catch(() => toastError('No se pudo copiar el email'));
    } else {
      toastError('Portapapeles no disponible en este navegador');
    }
  };

  const handleOpenNewDoc = () => {
    if (!canWrite) return;
    setEditingDoc(null);
    setIsDocModalOpen(true);
  };

  const handleDownloadPDF = async (doc: Documento) => {
    setDownloadingDocId(doc.id);
    try {
      const { fileName } = await downloadDocumentoPDF(doc);
      success(`PDF "${fileName}" descargado exitosamente`);
    } catch (err) {
      console.error('Error downloading doc PDF:', err);
      toastError('No se pudo generar el PDF');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleOpenPreview = (doc: Documento) => {
    setPreviewDoc(doc);
    setIsPreviewOpen(true);
  };

  const handleQuickAction = (type: 'nota' | 'reunion' | 'tarea' | 'proyecto') => {
    if (!canWrite || !contacto) return;
    setSelectedContacto?.(contacto.id);
    openQuickCreate(type);
  };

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
    const items: ContactoTimelineItem[] = [];

    mensajes.forEach(m => {
      items.push({ id: `m_${m.id}`, date: m.created_at, type: 'mensaje', data: m });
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
      items.push({ id: `a_${a.id}`, date: a.fecha || a.created_at, type: 'actividad', data: a });
    });

    reuniones.forEach(r => {
      items.push({ id: `r_${r.id}`, date: r.fecha_inicio || r.created_at, type: 'reunion', data: r });
    });

    items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return items;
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
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 rounded-full border-2 border-[#ff5500] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error || !contacto) {
    return (
      <div className="p-8 text-center bg-white dark:bg-[#111114] rounded-xl border border-slate-200 dark:border-[#1f1f24] shadow-xs">
        <p className="text-sm text-rose-500 dark:text-rose-300 mb-4 ">No se pudo encontrar el contacto solicitado.</p>
        <Link
          to="/contactos"
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] rounded-lg hover:border-[#ff5500] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al directorio</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-200 dark:border-[#1f1f24]">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/contactos"
            className="p-1 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors shrink-0"
            title="Volver a contactos"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {contacto.nombre}
              </h1>
              {contacto.empresa && (
                <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium truncate hidden md:inline">
                  ({contacto.empresa})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={handleGoToInbox}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg transition-colors shadow-xs cursor-pointer"
            title="Abrir conversación o redactar email en el Inbox"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Redactar Email</span>
          </button>

          <button
            onClick={() => handleQuickAction('nota')}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] hover:border-[#ff5500] dark:hover:border-[#ff5500] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Registrar una nueva nota, minuta o llamada'}
          >
            <StickyNote className="w-3.5 h-3.5 text-amber-500" />
            <span>Nota</span>
          </button>

          <button
            onClick={() => handleQuickAction('reunion')}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] hover:border-[#ff5500] dark:hover:border-[#ff5500] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Agendar nueva reunión'}
          >
            <Calendar className="w-3.5 h-3.5 text-purple-500" />
            <span>Reunión</span>
          </button>

          <button
            onClick={() => handleQuickAction('tarea')}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] hover:border-[#ff5500] dark:hover:border-[#ff5500] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Asignar tarea para este cliente'}
          >
            <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
            <span>Tarea</span>
          </button>

          <button
            onClick={handleOpenNewDoc}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] hover:border-[#ff5500] dark:hover:border-[#ff5500] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Generar presupuesto o cotización'}
          >
            <FileText className="w-3.5 h-3.5 text-blue-500" />
            <span>Cotización</span>
          </button>

          <button
            onClick={() => handleQuickAction('proyecto')}
            disabled={!canWrite}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] hover:border-[#ff5500] dark:hover:border-[#ff5500] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nuevo proyecto asociado'}
          >
            <FolderKanban className="w-3.5 h-3.5 text-[#ff5500]" />
            <span>Proyecto</span>
          </button>

          <button
            onClick={() => canDeleteContact && setShowDeleteModal(true)}
            disabled={!canDeleteContact}
            className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg border border-transparent hover:border-rose-200 dark:hover:border-rose-900/50 transition-colors cursor-pointer ml-auto sm:ml-0 disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canDeleteContact ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar contacto'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] flex items-center justify-between">
          <div className="min-w-0">
            <span className="text-2xs text-slate-500 dark:text-zinc-400 block truncate">
              Proyectos Asociados
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white ">
              {proyectosContacto.length}
            </span>
          </div>
          <FolderKanban className="w-4 h-4 text-[#ff5500] shrink-0 opacity-80" />
        </div>

        <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] flex items-center justify-between">
          <div className="min-w-0">
            <span className="text-2xs text-slate-500 dark:text-zinc-400 block truncate">
              Valor Pipeline
            </span>
            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 truncate block" title={totalPipelineText}>
              {totalPipelineText}
            </span>
          </div>
          <DollarSign className="w-4 h-4 text-emerald-500 shrink-0 opacity-80" />
        </div>

        <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] flex items-center justify-between">
          <div className="min-w-0">
            <span className="text-2xs text-slate-500 dark:text-zinc-400 block truncate">
              Cotizaciones Total
            </span>
            <span
              className="text-sm font-bold text-blue-600 dark:text-blue-400 truncate block"
              title={`${docMetrics.cotizacionesCount} (${docMetrics.totalCotizadoText})`}
            >
              {docMetrics.cotizacionesCount} ({docMetrics.totalCotizadoText})
            </span>
          </div>
          <FileText className="w-4 h-4 text-blue-500 shrink-0 opacity-80" />
        </div>

        <div className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] flex items-center justify-between">
          <div className="min-w-0">
            <span className="text-2xs text-slate-500 dark:text-zinc-400 block truncate">
              Pendientes & Citas
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white ">
              {tareasPendientesCount} {tareasPendientesCount === 1 ? 'tarea' : 'tareas'} • {proximasReunionesCount}{' '}
              {proximasReunionesCount === 1 ? 'cita' : 'citas'}
            </span>
          </div>
          <Clock className="w-4 h-4 text-purple-500 shrink-0 opacity-80" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5 items-start">
        <ContactoSidebar
          contacto={contacto}
          proyectosContacto={proyectosContacto}
          documentos={documentos}
          canWrite={canWrite}
          isUpdating={isUpdating}
          isEditing={isEditing}
          editState={editState}
          setEditField={setEditField}
          downloadingDocId={downloadingDocId}
          onStartEditing={startEditing}
          onSaveEdit={handleSaveContact}
          onCancelEdit={() => setIsEditing(false)}
          onGoToInbox={handleGoToInbox}
          onCopyEmail={handleCopyEmail}
          onToggleEmailNotifications={handleToggleEmailNotifications}
          onNewProject={() => handleQuickAction('proyecto')}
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
          onNewTask={() => handleQuickAction('tarea')}
          onNewReunion={() => handleQuickAction('reunion')}
        />
      </div>

      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="¿Eliminar contacto?"
        message={`Esta acción eliminará de forma permanente al contacto "${contacto.nombre}" y desvinculará sus registros.`}
        confirmText="Eliminar Contacto"
        variant="danger"
      />

      <DocumentoModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        onSave={saveDocumento}
        initialData={editingDoc}
        defaultTipo="presupuesto"
        defaultContactoId={contacto.id}
        isSaving={isSavingDoc}
        canWrite={canWrite}
      />

      <PDFPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        documento={previewDoc}
        canWrite={canWrite}
      />
    </div>
  );
}
