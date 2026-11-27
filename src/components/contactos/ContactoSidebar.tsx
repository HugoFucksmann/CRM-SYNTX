import React from 'react';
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

interface ContactoSidebarProps {
  contacto: Contacto;
  proyectosContacto: Array<Proyecto | Negocio>;
  documentos: Documento[];
  canWrite: boolean;
  isUpdating: boolean;
  isEditing: boolean;
  editState: ContactoEditFormState;
  setEditField: <K extends keyof ContactoEditFormState>(key: K, value: ContactoEditFormState[K]) => void;
  downloadingDocId: string | null;
  onStartEditing: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onGoToInbox: () => void;
  onCopyEmail: () => void;
  onToggleEmailNotifications: () => void;
  onNewProject: () => void;
  onNewDoc: () => void;
  onOpenPreview: (doc: Documento) => void;
  onDownloadPDF: (doc: Documento) => void;
}

export const ContactoSidebar: React.FC<ContactoSidebarProps> = ({
  contacto,
  proyectosContacto,
  documentos,
  canWrite,
  isUpdating,
  isEditing,
  editState,
  setEditField,
  downloadingDocId,
  onStartEditing,
  onSaveEdit,
  onCancelEdit,
  onGoToInbox,
  onCopyEmail,
  onToggleEmailNotifications,
  onNewProject,
  onNewDoc,
  onOpenPreview,
  onDownloadPDF,
}) => (
  <div className="lg:col-span-5 space-y-3 sm:space-y-3.5">
    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2.5 shadow-xs">
      <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-md bg-gradient-to-tr ${getAvatarColor(
              contacto.nombre
            )} flex items-center justify-center text-white text-2xs font-bold shrink-0 shadow-xs`}
          >
            {getInitials(contacto.nombre)}
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white truncate">{contacto.nombre}</h2>
            <p className="text-2xs text-slate-500 dark:text-zinc-400 truncate">
              {contacto.empresa || 'Sin empresa'}
            </p>
          </div>
        </div>

        {!isEditing ? (
          <button
            onClick={onStartEditing}
            disabled={!canWrite}
            className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar datos del contacto'}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="flex items-center gap-1">
            <button
              onClick={onSaveEdit}
              disabled={isUpdating}
              className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-md transition-colors cursor-pointer"
              title="Guardar cambios"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onCancelEdit}
              className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
              title="Cancelar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2 pt-1 text-xs">
          <div>
            <label className="block text-2xs text-slate-500 dark:text-zinc-400 mb-0.5">Nombre</label>
            <input
              type="text"
              value={editState.nombre}
              onChange={e => setEditField('nombre', e.target.value)}
              className="w-full px-2.5 py-1 rounded bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
            />
          </div>
          <div>
            <label className="block text-2xs text-slate-500 dark:text-zinc-400 mb-0.5">Email</label>
            <input
              type="email"
              value={editState.email}
              onChange={e => setEditField('email', e.target.value)}
              className="w-full px-2.5 py-1 rounded bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
            />
          </div>
          <div>
            <label className="block text-2xs text-slate-500 dark:text-zinc-400 mb-0.5">Empresa</label>
            <input
              type="text"
              value={editState.empresa}
              onChange={e => setEditField('empresa', e.target.value)}
              className="w-full px-2.5 py-1 rounded bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
            />
          </div>
          <div>
            <label className="block text-2xs text-slate-500 dark:text-zinc-400 mb-0.5">Fuente</label>
            <input
              type="text"
              value={editState.fuente}
              onChange={e => setEditField('fuente', e.target.value)}
              className="w-full px-2.5 py-1 rounded bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
            />
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-2xs font-medium text-slate-900 dark:text-white">Emails de avance</span>
              <span className="text-2xs text-slate-500 dark:text-zinc-400">Notificar al cambiar etapa</span>
            </div>
            <button
              type="button"
              onClick={() => setEditField('recibirEmailsEtapas', !editState.recibirEmailsEtapas)}
              className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out ${
                editState.recibirEmailsEtapas ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  editState.recibirEmailsEtapas ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between py-0.5">
            <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1 text-2xs">
              <Mail className="w-3 h-3 text-slate-400" />
              Email
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={onGoToInbox}
                className="text-[#ff5500] hover:underline text-2xs truncate max-w-[180px] cursor-pointer"
                title="Abrir en Inbox"
              >
                {contacto.email}
              </button>
              <button
                onClick={onCopyEmail}
                className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors"
                title="Copiar email"
              >
                <Copy className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between py-0.5">
            <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1 text-2xs">
              <Share2 className="w-3 h-3 text-slate-400" />
              Fuente
            </span>
            <span className="px-1.5 py-0.5 rounded bg-orange-500/10 text-[#ff5500] text-2xs font-medium border border-orange-500/20">
              {contacto.fuente || 'Manual'}
            </span>
          </div>

          <div className="flex items-center justify-between py-0.5">
            <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1 text-2xs">
              <Calendar className="w-3 h-3 text-slate-400" />
              Alta
            </span>
            <span className="text-slate-600 dark:text-zinc-400 text-2xs">
              {formatDate(contacto.created_at)}
            </span>
          </div>

          <div className="pt-1.5 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {contacto.recibir_emails_etapas !== false ? (
                <Bell className="w-3 h-3 text-[#ff5500]" />
              ) : (
                <BellOff className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
              )}
              <span className="text-2xs font-medium text-slate-700 dark:text-zinc-300">Emails de etapa</span>
            </div>
            <button
              type="button"
              onClick={onToggleEmailNotifications}
              disabled={!canWrite}
              className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed ${
                contacto.recibir_emails_etapas !== false ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-zinc-700'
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
                className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  contacto.recibir_emails_etapas !== false ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      )}
    </div>

    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2 shadow-xs">
      <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
        <div className="flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-[#ff5500]" />
          <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
            Proyectos ({proyectosContacto.length})
          </h3>
        </div>
        <button
          onClick={onNewProject}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nuevo proyecto'}
          className="text-2xs font-bold text-[#ff5500] hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-3 h-3" />
          <span>Nuevo</span>
        </button>
      </div>

      {proyectosContacto.length === 0 ? (
        <div className="py-2.5 text-center text-xs text-slate-400 dark:text-zinc-500 ">
          Sin proyectos asociados
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-[#1f1f24]/70">
          {proyectosContacto.map(n => (
            <div
              key={n.id}
              className="py-1.5 px-1 hover:bg-slate-50/80 dark:hover:bg-surface-hover rounded transition-colors group"
            >
              <div className="flex items-center justify-between gap-1.5">
                <Link
                  to={`/negocios/${n.id}`}
                  className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-[#ff5500] transition-colors truncate flex-1"
                  title={n.nombre_proyecto}
                >
                  {n.nombre_proyecto}
                </Link>
                <StageBadge etapa={n.etapa} size="xs" />
              </div>
              <div className="flex items-center justify-between text-2xs text-slate-500 dark:text-zinc-400 mt-0.5">
                <span className="">{n.pipeline || 'ventas'}</span>
                {n.valor_estimado ? (
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(n.valor_estimado, n.moneda || 'USD')}
                  </span>
                ) : (
                  <span>{formatDate(n.fecha_inicio || n.created_at)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>

    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2 shadow-xs">
      <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
        <div className="flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-[#ff5500]" />
          <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
            Cotizaciones ({documentos.length})
          </h3>
        </div>
        <button
          onClick={onNewDoc}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Nueva cotización'}
          className="text-2xs font-bold text-[#ff5500] hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-3 h-3" />
          <span>Nueva</span>
        </button>
      </div>

      {documentos.length === 0 ? (
        <div className="py-2.5 text-center text-xs text-slate-400 dark:text-zinc-500 ">
          Sin cotizaciones generadas
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-[#1f1f24]/70">
          {documentos.map(doc => (
            <div
              key={doc.id}
              className="py-1.5 px-1 hover:bg-slate-50/80 dark:hover:bg-surface-hover rounded transition-colors group"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-bold text-xs text-slate-900 dark:text-white truncate flex-1" title={doc.titulo}>
                  {doc.titulo}
                </span>
                <span className="text-2xs font-bold px-1.5 py-0.5 rounded bg-orange-500/10 text-[#ff5500] border border-orange-500/20">
                  {getDocumentoEstadoLabel(doc.estado)}
                </span>
              </div>

              <div className="flex items-center justify-between mt-1 pt-0.5">
                <span className=" text-xs font-bold text-slate-800 dark:text-zinc-200">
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
                    className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-slate-900 text-2xs font-bold flex items-center gap-0.5 transition-all cursor-pointer"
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
