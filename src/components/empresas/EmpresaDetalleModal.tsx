import React, { useState, useMemo, useCallback } from 'react';
import { Empresa, Contacto, Negocio, Proyecto, Documento } from '../../types/crm';
import { formatCurrency, formatCurrencyTotals, formatDate, getEmpresaAvatarColor } from '../../lib/utils';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { ColorBadge, type BadgeTone } from '../shared/ColorBadge';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { PDFPreviewModal } from '../documentos/PDFPreviewModal';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import { useAuth } from '../../context/AuthContext';
import {
  X,
  Building2,
  Globe,
  Phone,
  Mail,
  FileText,
  Users,
  Target,
  Code2,
  ExternalLink,
  Edit2,
  Trash2,
  Plus,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  ChevronRight,
  MapPin,
  Hash,
  Eye,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface EmpresaDetalleModalProps {
  isOpen: boolean;
  onClose: () => void;
  empresa: Empresa | null;
  onEdit: (empresa: Empresa) => void;
  onDelete: (id: string, name: string) => void;
  contactos: Contacto[];
  negocios: Negocio[];
  proyectos: Proyecto[];
  documentos: Documento[];
  onOpenQuickCreateDeal?: (empresaId: string) => void;
  onOpenQuickCreateContact?: (empresaId: string) => void;
}

type TabType = 'resumen' | 'contactos' | 'oportunidades' | 'proyectos' | 'documentos';

function getDocBadgeVisual(tipo?: string | null): { label: string; tone: BadgeTone } {
  switch (tipo) {
    case 'presupuesto':
      return { label: 'Presupuesto', tone: 'accent' };
    case 'propuesta':
      return { label: 'Propuesta', tone: 'sky' };
    case 'contrato':
      return { label: 'Contrato', tone: 'purple' };
    case 'brief':
      return { label: 'Brief', tone: 'indigo' };
    case 'factura':
      return { label: 'Factura', tone: 'emerald' };
    case 'enlace':
    case 'adjunto_drive':
    case 'adjunto_supabase':
      return { label: 'Enlace', tone: 'teal' };
    default:
      return { label: tipo || 'Documento', tone: 'muted' };
  }
}

function getDealStageTone(etapa?: string | null): BadgeTone {
  switch (etapa) {
    case 'ganado':
      return 'emerald';
    case 'perdido':
      return 'rose';
    case 'negociacion':
    case 'propuesta_enviada':
      return 'amber';
    default:
      return 'sky';
  }
}

export const EmpresaDetalleModal = React.memo(function EmpresaDetalleModal(props: EmpresaDetalleModalProps) {
  if (!props.isOpen || !props.empresa) return null;
  return (
    <EmpresaDetalleModalContent
      key={props.empresa.id}
      onClose={props.onClose}
      empresa={props.empresa}
      onEdit={props.onEdit}
      onDelete={props.onDelete}
      contactos={props.contactos}
      negocios={props.negocios}
      proyectos={props.proyectos}
      documentos={props.documentos}
      onOpenQuickCreateDeal={props.onOpenQuickCreateDeal}
      onOpenQuickCreateContact={props.onOpenQuickCreateContact}
    />
  );
});

const EmpresaDetalleModalContent = React.memo(function EmpresaDetalleModalContent({
  onClose,
  empresa,
  onEdit,
  onDelete,
  contactos,
  negocios,
  proyectos,
  documentos,
  onOpenQuickCreateDeal,
  onOpenQuickCreateContact,
}: Omit<EmpresaDetalleModalProps, 'isOpen'> & { empresa: Empresa }) {
  const [activeTab, setActiveTab] = useState<TabType>('resumen');
  const [previewDoc, setPreviewDoc] = useState<Documento | null>(null);
  const { canWrite, canDeleteRecord } = useAuth();

  const canDeleteEmpresa = canDeleteRecord(empresa.created_by);
  const handleClosePreview = useCallback(() => setPreviewDoc(null), []);

  const {
    relatedContacts,
    relatedDeals,
    relatedProjects,
    relatedDocs,
    pipelineFormatted,
    wonFormatted,
  } = useMemo(() => {
    const empresaNameLower = empresa.nombre.toLowerCase();

    const relContacts = contactos.filter(
      c => c.empresa_id === empresa.id || (c.empresa && c.empresa.toLowerCase() === empresaNameLower)
    );
    const contactIdSet = new Set(relContacts.map(c => c.id));

    const relDeals = negocios.filter(
      n =>
        n.empresa_id === empresa.id ||
        (n.contacto_id && contactIdSet.has(n.contacto_id)) ||
        (n.contacto?.empresa && n.contacto.empresa.toLowerCase() === empresaNameLower)
    );
    const dealIdSet = new Set(relDeals.map(d => d.id));

    const relProjects = proyectos.filter(
      p =>
        p.empresa_id === empresa.id ||
        (p.contacto_id && contactIdSet.has(p.contacto_id)) ||
        (p.contacto?.empresa && p.contacto.empresa.toLowerCase() === empresaNameLower)
    );
    const projectIdSet = new Set(relProjects.map(p => p.id));

    const relDocs = documentos.filter(
      d =>
        (d.contacto_id && contactIdSet.has(d.contacto_id)) ||
        (d.negocio_id && dealIdSet.has(d.negocio_id)) ||
        (d.proyecto_id && projectIdSet.has(d.proyecto_id))
    );

    const pipelineText = formatCurrencyTotals(
      relDeals.map(d => ({ amount: d.valor || d.valor_estimado || 0, currency: d.moneda }))
    );
    const wonText = formatCurrencyTotals(
      relDeals
        .filter(d => d.etapa === 'ganado')
        .map(d => ({ amount: d.valor || d.valor_estimado || 0, currency: d.moneda }))
    );

    return {
      relatedContacts: relContacts,
      relatedDeals: relDeals,
      relatedProjects: relProjects,
      relatedDocs: relDocs,
      pipelineFormatted: pipelineText,
      wonFormatted: wonText,
    };
  }, [empresa.id, empresa.nombre, contactos, negocios, proyectos, documentos]);

  const {
    visibleItems: visibleContacts,
    hasMore: hasMoreContacts,
    showMore: showMoreContacts,
  } = useProgressiveList(relatedContacts, {
    initialLimit: 24,
    step: 24,
    resetKey: `${empresa.id}:${activeTab}:contactos`,
  });
  const {
    visibleItems: visibleDeals,
    hasMore: hasMoreDeals,
    showMore: showMoreDeals,
  } = useProgressiveList(relatedDeals, {
    initialLimit: 24,
    step: 24,
    resetKey: `${empresa.id}:${activeTab}:deals`,
  });
  const {
    visibleItems: visibleProjects,
    hasMore: hasMoreProjects,
    showMore: showMoreProjects,
  } = useProgressiveList(relatedProjects, {
    initialLimit: 24,
    step: 24,
    resetKey: `${empresa.id}:${activeTab}:projects`,
  });
  const {
    visibleItems: visibleDocs,
    hasMore: hasMoreDocs,
    showMore: showMoreDocs,
  } = useProgressiveList(relatedDocs, {
    initialLimit: 24,
    step: 24,
    resetKey: `${empresa.id}:${activeTab}:docs`,
  });

  const websiteValue = empresa.sitio_web || empresa.dominio || '';
  const locationValue = [empresa.direccion, empresa.ciudad, empresa.pais].filter(Boolean).join(', ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="bg-surface border border-line-strong rounded-lg w-full max-w-4xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header Corporativo */}
        <div className="px-5 py-3.5 border-b border-line bg-inset flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className={`w-11 h-11 rounded-lg border flex items-center justify-center font-semibold text-base shrink-0 uppercase ${getEmpresaAvatarColor(empresa.nombre)}`}>
              {empresa.nombre.substring(0, 2)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
                  {empresa.nombre}
                </h2>
                {empresa.industria && (
                  <ColorBadge tone="sky">
                    {empresa.industria}
                  </ColorBadge>
                )}
                {empresa.industria && empresa.sector && (
                  <span className="text-faint text-2xs" aria-hidden="true">·</span>
                )}
                {empresa.sector && (
                  <ColorBadge tone="muted">
                    {empresa.sector}
                  </ColorBadge>
                )}
              </div>

              <div className="flex items-center gap-3 text-2xs text-slate-500 dark:text-muted mt-1 flex-wrap">
                {empresa.cif_nif && (
                  <span className="text-slate-600 dark:text-zinc-300 flex items-center gap-1 tabular-nums">
                    <Hash className="w-3 h-3 text-slate-400 dark:text-faint" />
                    {empresa.cif_nif}
                  </span>
                )}
                {empresa.tamano && (
                  <span>{empresa.tamano}</span>
                )}
                {(empresa.ciudad || empresa.pais) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 dark:text-faint" />
                    {[empresa.ciudad, empresa.pais].filter(Boolean).join(', ')}
                  </span>
                )}
                {empresa.created_at && (
                  <span className="text-slate-400 dark:text-faint tabular-nums">
                    Alta: {formatDate(empresa.created_at)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => canWrite && onEdit(empresa)}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar empresa'}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-raised hover:bg-surface-hover border border-line-strong text-slate-700 dark:text-zinc-200 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
            <button
              onClick={() => canDeleteEmpresa && onDelete(empresa.id, empresa.nombre)}
              disabled={!canDeleteEmpresa}
              className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={!canDeleteEmpresa ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar Empresa'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 sm:gap-6 px-5 py-3 bg-inset/50 dark:bg-page/50 border-b border-line text-xs shrink-0">
          <div className="py-0.5 min-w-0">
            <span className="text-slate-400 dark:text-muted block text-2xs whitespace-nowrap">Personas Clave</span>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                {relatedContacts.length}
              </span>
            </div>
          </div>

          <div className="py-0.5 min-w-0">
            <span className="text-slate-400 dark:text-muted block text-2xs whitespace-nowrap">Pipeline Activo</span>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <Target className="w-3.5 h-3.5 text-accent shrink-0" />
              <span
                title={pipelineFormatted}
                className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate tabular-nums"
              >
                {pipelineFormatted}
              </span>
            </div>
          </div>

          <div className="py-0.5 min-w-0">
            <span className="text-slate-400 dark:text-muted block text-2xs whitespace-nowrap">Cierres Ganados</span>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span
                title={wonFormatted}
                className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate tabular-nums"
              >
                {wonFormatted}
              </span>
            </div>
          </div>

          <div className="py-0.5 min-w-0">
            <span className="text-slate-400 dark:text-muted block text-2xs whitespace-nowrap">Proyectos Técnicos</span>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <Code2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                {relatedProjects.length}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-4 px-5 pt-2.5 border-b border-line overflow-x-auto">
          <button
            onClick={() => setActiveTab('resumen')}
            className={`pb-2.5 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'resumen'
                ? 'border-accent text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Building2 className={`w-3.5 h-3.5 ${activeTab === 'resumen' ? 'text-accent' : ''}`} />
            <span>Perfil & Resumen</span>
          </button>

          <button
            onClick={() => setActiveTab('contactos')}
            className={`pb-2.5 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'contactos'
                ? 'border-accent text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Users className={`w-3.5 h-3.5 ${activeTab === 'contactos' ? 'text-accent' : ''}`} />
            <span className="tabular-nums">Contactos ({relatedContacts.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('oportunidades')}
            className={`pb-2.5 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'oportunidades'
                ? 'border-accent text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Target className={`w-3.5 h-3.5 ${activeTab === 'oportunidades' ? 'text-accent' : ''}`} />
            <span className="tabular-nums">Oportunidades ({relatedDeals.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('proyectos')}
            className={`pb-2.5 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'proyectos'
                ? 'border-accent text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Code2 className={`w-3.5 h-3.5 ${activeTab === 'proyectos' ? 'text-accent' : ''}`} />
            <span className="tabular-nums">Proyectos ({relatedProjects.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('documentos')}
            className={`pb-2.5 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'documentos'
                ? 'border-accent text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-muted hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${activeTab === 'documentos' ? 'text-accent' : ''}`} />
            <span className="tabular-nums">Documentos ({relatedDocs.length})</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {/* TAB 1: RESUMEN Y PERFIL */}
          {activeTab === 'resumen' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {/* Contact Data Card */}
              <div className="p-4 rounded-lg bg-inset/50 border border-line flex flex-col">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center gap-2 mb-3">
                  <Phone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Canales de Comunicación</span>
                </h3>

                <div className="divide-y divide-line text-xs flex-1">
                  <div className="flex items-center justify-between gap-4 py-2 first:pt-0">
                    <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 shrink-0">
                      <Globe className="w-3.5 h-3.5 text-sky-600/80 dark:text-sky-400/80" />
                      <span>Sitio Web / Dominio</span>
                    </span>
                    {websiteValue ? (
                      <SafeExternalLink
                        href={websiteValue}
                        assumeHttpsIfMissingProtocol
                        renderInvalidAsText
                        className="text-accent hover:underline flex items-center gap-1 font-medium min-w-0 truncate"
                      >
                        <span className="truncate">{websiteValue.replace(/^https?:\/\//, '')}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </SafeExternalLink>
                    ) : (
                      <span className="text-slate-400 dark:text-faint">Sin configurar</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2">
                    <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 shrink-0">
                      <Mail className="w-3.5 h-3.5 text-accent/80" />
                      <span>Email General</span>
                    </span>
                    {empresa.email_general ? (
                      <SafeExternalLink
                        href={`mailto:${empresa.email_general}`}
                        allowMailto
                        renderInvalidAsText
                        className="text-slate-800 dark:text-zinc-200 hover:text-accent font-medium min-w-0 truncate"
                      >
                        {empresa.email_general}
                      </SafeExternalLink>
                    ) : (
                      <span className="text-slate-400 dark:text-faint">Sin configurar</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2">
                    <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 shrink-0">
                      <Phone className="w-3.5 h-3.5 text-emerald-600/80 dark:text-emerald-400/80" />
                      <span>Teléfono</span>
                    </span>
                    {empresa.telefono ? (
                      <SafeExternalLink
                        href={`tel:${empresa.telefono}`}
                        allowTel
                        renderInvalidAsText
                        className="text-slate-800 dark:text-zinc-200 hover:text-accent font-medium tabular-nums"
                      >
                        {empresa.telefono}
                      </SafeExternalLink>
                    ) : (
                      <span className="text-slate-400 dark:text-faint">Sin configurar</span>
                    )}
                  </div>

                  {empresa.cif_nif && (
                    <div className="flex items-center justify-between gap-4 py-2">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 shrink-0">
                        <Hash className="w-3.5 h-3.5 text-slate-400 dark:text-faint" />
                        <span>CIF / NIF</span>
                      </span>
                      <span className="font-medium text-slate-800 dark:text-zinc-200 tabular-nums">
                        {empresa.cif_nif}
                      </span>
                    </div>
                  )}

                  {locationValue && (
                    <div className="flex items-start justify-between gap-4 py-2 last:pb-0">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-faint" />
                        <span>Ubicación</span>
                      </span>
                      <span className="text-right text-slate-800 dark:text-zinc-200 font-medium">
                        {locationValue}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes & Strategic Profile */}
              <div className="p-4 rounded-lg bg-inset/50 border border-line flex flex-col">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center gap-2 mb-3">
                  <FileText className="w-3.5 h-3.5 text-accent" />
                  <span>Perfil Estratégico & Notas</span>
                </h3>

                {empresa.notas ? (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed flex-1">
                    {empresa.notas}
                  </p>
                ) : (
                  <div className="flex-1 flex items-center justify-center py-6 text-center text-xs text-slate-400 dark:text-muted border border-dashed border-line-strong rounded-md">
                    Sin notas registradas para esta cuenta.
                  </div>
                )}

                {(empresa.tamano || empresa.sector) && (
                  <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between gap-2 text-2xs text-slate-500 dark:text-muted flex-wrap">
                    {empresa.sector && <span>Sector: <strong className="font-medium text-slate-700 dark:text-zinc-200">{empresa.sector}</strong></span>}
                    {empresa.tamano && <span>Tamaño: <strong className="font-medium text-slate-700 dark:text-zinc-200">{empresa.tamano}</strong></span>}
                  </div>
                )}
              </div>

              {/* Linked Contacts Preview */}
              <div className="md:col-span-2 p-4 rounded-lg bg-inset/50 border border-line space-y-3">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center gap-2 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Equipo & Contactos Vinculados ({relatedContacts.length})</span>
                </h3>

                {relatedContacts.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-muted py-1">
                    No hay contactos asociados todavía a esta empresa.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {relatedContacts.map(c => (
                      <Link
                        key={c.id}
                        to={`/contactos/${c.id}`}
                        onClick={onClose}
                        className="p-2.5 rounded-md bg-surface border border-line hover:border-accent/50 hover:bg-surface-hover flex items-center gap-2.5 transition-colors cursor-pointer group"
                      >
                        <div className={`w-8 h-8 rounded-md border flex items-center justify-center font-semibold text-xs shrink-0 uppercase ${getEmpresaAvatarColor(c.nombre)}`}>
                          {c.nombre.substring(0, 2)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate">
                            {c.nombre}
                          </h4>
                          <p className="text-2xs text-slate-400 dark:text-muted truncate">{c.cargo || c.email}</p>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-faint group-hover:text-accent shrink-0 transition-colors" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CONTACTOS */}
          {activeTab === 'contactos' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-muted">
                  Personas y directivos que pertenecen a {empresa.nombre}
                </p>
                {onOpenQuickCreateContact && (
                  <button
                    onClick={() => canWrite && onOpenQuickCreateContact(empresa.id)}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Añadir contacto'}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-md shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir Contacto</span>
                  </button>
                )}
              </div>

              {relatedContacts.length === 0 ? (
                <div className="p-5 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <Users className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin contactos asociados
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Vincula personas clave para gestionar la relación comercial.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {visibleContacts.map(c => (
                      <Link
                        key={c.id}
                        to={`/contactos/${c.id}`}
                        onClick={onClose}
                        className="p-3 rounded-lg bg-inset border border-line hover:border-accent/50 hover:bg-surface-hover flex items-start justify-between gap-2.5 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className={`w-8 h-8 rounded-md border flex items-center justify-center font-semibold text-xs shrink-0 uppercase ${getEmpresaAvatarColor(c.nombre)}`}>
                            {c.nombre.substring(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate">
                              {c.nombre}
                            </h4>
                            {c.cargo && (
                              <p className="text-2xs text-slate-500 dark:text-muted font-medium truncate">{c.cargo}</p>
                            )}
                            <div className="mt-1.5 space-y-0.5 text-2xs text-slate-500 dark:text-muted">
                              {c.email && (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <Mail className="w-3 h-3 text-slate-400 dark:text-faint shrink-0" />
                                  <span className="truncate">{c.email}</span>
                                </div>
                              )}
                              {c.telefono && (
                                <div className="flex items-center gap-1.5 tabular-nums">
                                  <Phone className="w-3 h-3 text-slate-400 dark:text-faint shrink-0" />
                                  <span>{c.telefono}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-faint group-hover:text-accent transition-colors shrink-0 mt-0.5" />
                      </Link>
                    ))}
                  </div>
                  <LoadMoreBar
                    compact
                    onlyWhenHasMore
                    loadedCount={visibleContacts.length}
                    totalCount={relatedContacts.length}
                    hasMore={hasMoreContacts}
                    onLoadMore={showMoreContacts}
                    itemLabel="contactos"
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 3: OPORTUNIDADES (DEALS) */}
          {activeTab === 'oportunidades' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-muted">
                  Tratos comerciales y negociaciones del pipeline de ventas
                </p>
                {onOpenQuickCreateDeal && (
                  <button
                    onClick={() => canWrite && onOpenQuickCreateDeal(empresa.id)}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Nueva oportunidad'}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-md shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva Oportunidad</span>
                  </button>
                )}
              </div>

              {relatedDeals.length === 0 ? (
                <div className="p-5 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <Target className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    No hay tratos comerciales abiertos
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Registra una oportunidad de venta para dar seguimiento comercial.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line border border-line rounded-lg bg-inset/40 dark:bg-page/40 overflow-hidden">
                  {visibleDeals.map(deal => (
                    <Link
                      key={deal.id}
                      to={`/negocios/${deal.id}`}
                      onClick={onClose}
                      className="p-3 hover:bg-surface-hover/70 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate">
                            {deal.nombre_proyecto || 'Sin título'}
                          </h4>
                          <ColorBadge tone={getDealStageTone(deal.etapa)} dot size="xs" className="capitalize">
                            {(deal.etapa || '').replace(/_/g, ' ')}
                          </ColorBadge>
                        </div>
                        <p className="text-2xs text-slate-400 dark:text-muted mt-0.5 truncate">
                          {deal.contacto?.nombre ? `Contacto: ${deal.contacto.nombre}` : 'Sin contacto asignado'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(deal.valor || deal.valor_estimado || 0, deal.moneda || 'USD')}
                        </span>
                        <ChevronRight className="w-4 h-4 text-faint group-hover:text-accent transition-colors" />
                      </div>
                    </Link>
                  ))}
                  <LoadMoreBar
                    compact
                    onlyWhenHasMore
                    loadedCount={visibleDeals.length}
                    totalCount={relatedDeals.length}
                    hasMore={hasMoreDeals}
                    onLoadMore={showMoreDeals}
                    itemLabel="oportunidades"
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PROYECTOS TÉCNICOS */}
          {activeTab === 'proyectos' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-muted">
                Proyectos de desarrollo, entregables técnicos y staging
              </p>

              {relatedProjects.length === 0 ? (
                <div className="p-5 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <Code2 className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin proyectos técnicos registrados
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Los proyectos cerrados en ventas se gestionan en el pipeline de desarrollo.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line border border-line rounded-lg bg-inset/40 dark:bg-page/40 overflow-hidden">
                  {visibleProjects.map(proj => (
                    <Link
                      key={proj.id}
                      to={`/proyectos/${proj.id}`}
                      onClick={onClose}
                      className="p-3 hover:bg-surface-hover/70 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate">
                            {proj.nombre_proyecto || proj.nombre || 'Proyecto'}
                          </h4>
                          <ColorBadge tone="emerald" dot size="xs" className="capitalize">
                            {(proj.etapa || '').replace(/_/g, ' ')}
                          </ColorBadge>
                        </div>
                        {proj.fecha_fin_estimada && (
                          <p className="text-2xs text-slate-400 dark:text-muted mt-0.5 flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            Entrega estimada: {formatDate(proj.fecha_fin_estimada)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatCurrency(proj.presupuesto_total || proj.valor_estimado || 0, proj.moneda || 'USD')}
                        </span>
                        <ChevronRight className="w-4 h-4 text-faint group-hover:text-accent transition-colors" />
                      </div>
                    </Link>
                  ))}
                  <LoadMoreBar
                    compact
                    onlyWhenHasMore
                    loadedCount={visibleProjects.length}
                    totalCount={relatedProjects.length}
                    hasMore={hasMoreProjects}
                    onLoadMore={showMoreProjects}
                    itemLabel="proyectos"
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 5: DOCUMENTOS */}
          {activeTab === 'documentos' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-muted">
                Presupuestos, contratos y documentación corporativa
              </p>

              {relatedDocs.length === 0 ? (
                <div className="p-5 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <FileSpreadsheet className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin documentos asociados
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Los presupuestos y contratos emitidos se indexan automáticamente aquí.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line border border-line rounded-lg bg-inset/40 dark:bg-page/40 overflow-hidden">
                  {visibleDocs.map(doc => {
                    const docBadge = getDocBadgeVisual(doc.tipo);
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="w-full text-left p-3 hover:bg-surface-hover/70 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-accent/80 shrink-0" />
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate">
                              {doc.titulo || doc.numero_documento || 'Documento'}
                            </h4>
                            <div className="flex items-center gap-1.5 text-2xs text-slate-400 dark:text-muted mt-0.5 tabular-nums flex-wrap">
                              <ColorBadge tone={docBadge.tone} size="xs">
                                {docBadge.label}
                              </ColorBadge>
                              <span aria-hidden="true">·</span>
                              <span>{formatDate(doc.created_at)}</span>
                              {doc.total ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-slate-700 dark:text-zinc-200">
                                    {formatCurrency(doc.total, doc.moneda)}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-2xs font-medium text-faint group-hover:text-accent shrink-0 transition-colors">
                          <Eye className="w-3.5 h-3.5" />
                          <ChevronRight className="w-4 h-4" />
                        </div>
                      </button>
                    );
                  })}
                  <LoadMoreBar
                    compact
                    onlyWhenHasMore
                    loadedCount={visibleDocs.length}
                    totalCount={relatedDocs.length}
                    hasMore={hasMoreDocs}
                    onLoadMore={showMoreDocs}
                    itemLabel="documentos"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <PDFPreviewModal
        isOpen={Boolean(previewDoc)}
        onClose={handleClosePreview}
        documento={previewDoc}
        canWrite={canWrite}
      />
    </div>
  );
});
