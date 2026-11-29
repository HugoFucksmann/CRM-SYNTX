import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  Calendar,
  Plus,
  FileText,
  Edit2,
  Check,
  X,
  Target,
  Share2,
  Download,
  Eye,
  Bell,
  BellOff,
  Copy,
} from 'lucide-react';
import { Contacto, Documento, Negocio, Proyecto } from '../../types/crm';
import { getDocumentoEstadoLabel } from '../../lib/documentMetrics';
import { formatCurrency, formatDate, getAvatarColor, getInitials } from '../../lib/utils';
import { StageBadge } from '../shared/StageBadge';

export interface ContactoEditFormState {
  nombre: string;
  email: string;
  empresa: string;
  fuente: string;
  recibirEmailsEtapas: boolean;
}

const INITIAL_CONTACT_EDIT: ContactoEditFormState = {
  nombre: '',
  email: '',
  empresa: '',
  fuente: '',
  recibirEmailsEtapas: true,
};

interface ContactoSidebarProps {
  contacto: Contacto;
  proyectosContacto: Array<Proyecto | Negocio>;
  documentos: Documento[];
  canWrite: boolean;
  isUpdating: boolean;
  downloadingDocId: string | null;
  onSaveEdit: (state: ContactoEditFormState) => Promise<void>;
  onGoToInbox: () => void;
  onCopyEmail: () => void;
  onToggleEmailNotifications: () => void;
  onNewProject: () => void;
  onNewDoc: () => void;
  onOpenPreview: (doc: Documento) => void;
  onDownloadPDF: (doc: Documento) => void;
}

export const ContactoSidebar: React.FC<ContactoSidebarProps> = React.memo(({
  contacto,
  proyectosContacto,
  documentos,
  canWrite,
  isUpdating,
  downloadingDocId,
  onSaveEdit,
  onGoToInbox,
  onCopyEmail,
  onToggleEmailNotifications,
  onNewProject,
  onNewDoc,
  onOpenPreview,
  onDownloadPDF,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editState, setEditState] = useState<ContactoEditFormState>(INITIAL_CONTACT_EDIT);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const setEditField = <K extends keyof ContactoEditFormState>(key: K, value: ContactoEditFormState[K]) => {
    setEditState(prev => ({ ...prev, [key]: value }));
  };

  const handleStartEditing = () => {
    if (!canWrite) return;
    setEditState({
      nombre: contacto.nombre || '',
      email: contacto.email || '',
      empresa: contacto.empresa || '',
      fuente: contacto.fuente || '',
      recibirEmailsEtapas: contacto.recibir_emails_etapas !== false,
    });
    setIsEditing(true);
  };

  const handleConfirmSave = async () => {
    if (!canWrite || !editState.nombre || !editState.email) return;
    try {
      await onSaveEdit(editState);
      if (isMountedRef.current) {
        setIsEditing(false);
      }
    } catch {
      // Error toast handled by updateContacto mutation; keep edit form open
    }
  };

  return (
  <div className="lg:col-span-5 space-y-3">
    <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-md bg-gradient-to-tr ${getAvatarColor(
              contacto.nombre
            )} flex items-center justify-center text-white text-2xs font-semibold shrink-0`}
          >
            {getInitials(contacto.nombre)}
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-white truncate">{contacto.nombre}</h2>
            {contacto.empresa_id ? (
              <Link
                to={`/empresas?empresaId=${encodeURIComponent(contacto.empresa_id)}`}
                className="text-2xs text-slate-500 dark:text-muted hover:text-accent hover:underline truncate block"
                title="Abrir ficha 360° de la empresa"
              >
                {contacto.empresa || 'Ver empresa'}
              </Link>
            ) : (
              <p className="text-2xs text-slate-500 dark:text-muted truncate">
                {contacto.empresa || 'Sin empresa'}
              </p>
            )}
          </div>
        </div>

        {!isEditing ? (
          <button
            onClick={handleStartEditing}
            disabled={!canWrite}
            className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar datos del contacto'}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="flex items-center gap-1">
            <button
              onClick={handleConfirmSave}
              disabled={isUpdating}
              className="p-1 text-emerald-600 hover:bg-emerald-500/10 rounded-md transition-colors cursor-pointer"
              title="Guardar cambios"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="p-1 text-slate-400 hover:bg-raised dark:hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
              title="Cancelar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2 pt-0.5 text-xs">
          <div>
            <label className="block text-2xs text-slate-500 dark:text-muted mb-0.5">Nombre</label>
            <input
              type="text"
              value={editState.nombre}
              onChange={e => setEditField('nombre', e.target.value)}
              className="w-full px-2.5 py-1 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-xs focus:border-accent/70 outline-none"
            />
          </div>
          <div>
            <label className="block text-2xs text-slate-500 dark:text-muted mb-0.5">Email</label>
            <input
              type="email"
              value={editState.email}
              onChange={e => setEditField('email', e.target.value)}
              className="w-full px-2.5 py-1 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-xs focus:border-accent/70 outline-none"
            />
          </div>
          <div>
            <label className="block text-2xs text-slate-500 dark:text-muted mb-0.5">Empresa</label>
            <input
              type="text"
              value={editState.empresa}
              onChange={e => setEditField('empresa', e.target.value)}
              className="w-full px-2.5 py-1 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-xs focus:border-accent/70 outline-none"
            />
          </div>
          <div>
            <label className="block text-2xs text-slate-500 dark:text-muted mb-0.5">Fuente</label>
            <input
              type="text"
              value={editState.fuente}
              onChange={e => setEditField('fuente', e.target.value)}
              className="w-full px-2.5 py-1 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-xs focus:border-accent/70 outline-none"
            />
          </div>
          <div className="pt-2 border-t border-line flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-2xs font-medium text-slate-900 dark:text-white">Emails de avance</span>
              <span className="text-2xs text-slate-500 dark:text-muted">Notificar al cambiar etapa</span>
            </div>
            <button
              type="button"
              onClick={() => setEditField('recibirEmailsEtapas', !editState.recibirEmailsEtapas)}
              className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 ease-in-out ${
                editState.recibirEmailsEtapas ? 'bg-accent border-transparent' : 'bg-raised border-line-strong'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-surface shadow-2xs transition duration-200 ease-in-out ${
                  editState.recibirEmailsEtapas ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between py-0.5">
            <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 text-2xs">
              <Mail className="w-3 h-3 text-slate-400 dark:text-faint" />
              Email
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={onGoToInbox}
                className="text-accent hover:underline text-2xs truncate max-w-[180px] cursor-pointer"
                title="Abrir en Inbox"
              >
                {contacto.email}
              </button>
              <button
                onClick={onCopyEmail}
                className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                title="Copiar email"
              >
                <Copy className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between py-0.5">
            <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 text-2xs">
              <Share2 className="w-3 h-3 text-slate-400 dark:text-faint" />
              Fuente
            </span>
            <span className="px-1.5 py-0.5 rounded bg-raised dark:bg-inset text-slate-700 dark:text-zinc-300 text-2xs font-medium border border-line">
              {contacto.fuente || 'Manual'}
            </span>
          </div>

          <div className="flex items-center justify-between py-0.5">
            <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 text-2xs">
              <Calendar className="w-3 h-3 text-slate-400 dark:text-faint" />
              Alta
            </span>
            <span className="text-slate-600 dark:text-muted text-2xs tabular-nums">
              {formatDate(contacto.created_at)}
            </span>
          </div>

          <div className="pt-1.5 border-t border-line flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {contacto.recibir_emails_etapas !== false ? (
                <Bell className="w-3 h-3 text-accent" />
              ) : (
                <BellOff className="w-3 h-3 text-slate-400 dark:text-muted" />
              )}
              <span className="text-2xs font-medium text-slate-700 dark:text-zinc-300">Emails de etapa</span>
            </div>
            <button
              type="button"
              onClick={onToggleEmailNotifications}
              disabled={!canWrite}
              className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed ${
                contacto.recibir_emails_etapas !== false ? 'bg-accent border-transparent' : 'bg-raised border-line-strong'
              }`}
              title={
                !canWrite
                  ? 'Solo lectura: tu rol no permite modificar datos'
                  : contacto.recibir_emails_etapas !== false
                  ? 'Desactivar emails automáticos de avance'
                  : 'Activar emails automáticos de avance'
              }
            >
              <span
                className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-surface shadow-2xs transition duration-200 ease-in-out ${
                  contacto.recibir_emails_etapas !== false ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      )}
    </div>

    <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between pb-1.5 border-b border-line">
        <div className="flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
          <h3 className="text-2xs font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
            Proyectos ({proyectosContacto.length})
          </h3>
        </div>
        <button
          onClick={onNewProject}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nuevo proyecto'}
          className="text-2xs font-medium text-accent hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-3 h-3" />
          <span>Nuevo</span>
        </button>
      </div>

      {proyectosContacto.length === 0 ? (
        <div className="py-2.5 text-center text-xs text-slate-400 dark:text-muted">
          Sin proyectos asociados
        </div>
      ) : (
        <div className="divide-y divide-line">
          {proyectosContacto.map(n => (
            <div
              key={n.id}
              className="py-1.5 px-1 hover:bg-inset/70 dark:hover:bg-surface-hover rounded transition-colors group"
            >
              <div className="flex items-center justify-between gap-1.5">
                <Link
                  to={`/negocios/${n.id}`}
                  className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate flex-1"
                  title={n.nombre_proyecto}
                >
                  {n.nombre_proyecto}
                </Link>
                <StageBadge etapa={n.etapa} size="xs" />
              </div>
              <div className="flex items-center justify-between text-2xs text-slate-500 dark:text-muted mt-0.5">
                <span>{n.pipeline || 'ventas'}</span>
                {n.valor_estimado ? (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCurrency(n.valor_estimado, n.moneda || 'USD')}
                  </span>
                ) : (
                  <span className="tabular-nums">{formatDate(n.fecha_inicio || n.created_at)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>

    <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between pb-1.5 border-b border-line">
        <div className="flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
          <h3 className="text-2xs font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
            Cotizaciones ({documentos.length})
          </h3>
        </div>
        <button
          onClick={onNewDoc}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Nueva cotización'}
          className="text-2xs font-medium text-accent hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-3 h-3" />
          <span>Nueva</span>
        </button>
      </div>

      {documentos.length === 0 ? (
        <div className="py-2.5 text-center text-xs text-slate-400 dark:text-muted">
          Sin cotizaciones generadas
        </div>
      ) : (
        <div className="divide-y divide-line">
          {documentos.map(doc => (
            <div
              key={doc.id}
              className="py-1.5 px-1 hover:bg-inset/70 dark:hover:bg-surface-hover rounded transition-colors group"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold text-xs text-slate-900 dark:text-white truncate flex-1" title={doc.titulo}>
                  {doc.titulo}
                </span>
                <span className="text-2xs font-medium px-1.5 py-0.5 rounded bg-raised dark:bg-inset text-slate-600 dark:text-zinc-300 border border-line">
                  {getDocumentoEstadoLabel(doc.estado)}
                </span>
              </div>

              <div className="flex items-center justify-between mt-1 pt-0.5">
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 tabular-nums">
                  {formatCurrency(doc.total, doc.moneda || 'USD')}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onOpenPreview(doc)}
                    className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    title="Vista Previa"
                  >
                    <Eye className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onDownloadPDF(doc)}
                    disabled={downloadingDocId === doc.id}
                    className="px-1.5 py-0.5 rounded bg-raised hover:bg-surface-hover border border-line-strong text-slate-700 dark:text-zinc-200 text-2xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                    title="Descargar PDF"
                  >
                    <Download className="w-2.5 h-2.5" />
                    <span>{downloadingDocId === doc.id ? '...' : 'PDF'}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
  );
});
