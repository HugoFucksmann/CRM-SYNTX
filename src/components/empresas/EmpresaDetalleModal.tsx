import React, { useState } from 'react';
import { Empresa, Contacto, Negocio, Proyecto, Documento } from '../../types/crm';
import { formatCurrency, formatCurrencyTotals, formatDate, openExternalUrl, getEmpresaAvatarColor } from '../../lib/utils';
import { getSignedStorageUrl } from '../../lib/supabaseStorage';
import { SafeExternalLink } from '../shared/SafeExternalLink';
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

export function EmpresaDetalleModal(props: EmpresaDetalleModalProps) {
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
}

function EmpresaDetalleModalContent({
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
  const { canWrite, canDeleteRecord } = useAuth();

  const canDeleteEmpresa = canDeleteRecord(empresa.created_by);

  // Filtrar elementos relacionados con la empresa
  const relatedContacts = contactos.filter(
    c => c.empresa_id === empresa.id || (c.empresa && c.empresa.toLowerCase() === empresa.nombre.toLowerCase())
  );

  const contactIds = new Set(relatedContacts.map(c => c.id));

  const relatedDeals = negocios.filter(
    n => n.empresa_id === empresa.id || (n.contacto_id && contactIds.has(n.contacto_id)) || (n.contacto?.empresa && n.contacto.empresa.toLowerCase() === empresa.nombre.toLowerCase())
  );

  const relatedProjects = proyectos.filter(
    p => p.empresa_id === empresa.id || (p.contacto_id && contactIds.has(p.contacto_id)) || (p.contacto?.empresa && p.contacto.empresa.toLowerCase() === empresa.nombre.toLowerCase())
  );

  const relatedDocs = documentos.filter(
    d => (d.contacto_id && contactIds.has(d.contacto_id)) || relatedDeals.some(deal => deal.id === d.negocio_id) || relatedProjects.some(proj => proj.id === d.proyecto_id)
  );

  const pipelineFormatted = formatCurrencyTotals(
    relatedDeals.map(d => ({ amount: d.valor || d.valor_estimado || 0, currency: d.moneda }))
  );
  const wonFormatted = formatCurrencyTotals(
    relatedDeals
      .filter(d => d.etapa === 'ganado')
      .map(d => ({ amount: d.valor || d.valor_estimado || 0, currency: d.moneda }))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="bg-surface border border-line-strong rounded-lg w-full max-w-4xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header Corporativo */}
        <div className="px-4 py-3 border-b border-line bg-inset flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`w-11 h-11 rounded-lg border flex items-center justify-center font-semibold text-base shrink-0 uppercase ${getEmpresaAvatarColor(empresa.nombre)}`}>
              {empresa.nombre.substring(0, 2)}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  {empresa.nombre}
                </h2>
                {empresa.industria && (
                  <span className="text-2xs font-medium px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                    {empresa.industria}
                  </span>
                )}
                {empresa.sector && (
                  <span className="text-2xs font-medium px-2 py-0.5 rounded bg-surface-hover/70 dark:bg-raised text-slate-600 dark:text-zinc-300 border border-line">
                    {empresa.sector}
                  </span>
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

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => canWrite && onEdit(empresa)}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar empresa'}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-raised hover:bg-surface-hover border border-line-strong text-slate-700 dark:text-zinc-200 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-4 py-2.5 bg-inset/50 dark:bg-page/50 border-b border-line text-xs">
          <div className="py-0.5">
            <span className="text-slate-400 dark:text-muted block text-2xs">Personas Clave</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {relatedContacts.length}
              </span>
            </div>
          </div>

          <div className="py-0.5">
            <span className="text-slate-400 dark:text-muted block text-2xs">Pipeline Activo</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Target className="w-3.5 h-3.5 text-accent/80" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white break-words tabular-nums">
                {pipelineFormatted}
              </span>
            </div>
          </div>

          <div className="py-0.5">
            <span className="text-slate-400 dark:text-muted block text-2xs">Cierres Ganados</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500/80" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white break-words tabular-nums">
                {wonFormatted}
              </span>
            </div>
          </div>

          <div className="py-0.5">
            <span className="text-slate-400 dark:text-muted block text-2xs">Proyectos Técnicos</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Code2 className="w-3.5 h-3.5 text-slate-400 dark:text-faint" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {relatedProjects.length}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-3 px-4 pt-2 border-b border-line overflow-x-auto">
          <button
            onClick={() => setActiveTab('resumen')}
            className={`pb-2 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
            className={`pb-2 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
            className={`pb-2 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
            className={`pb-2 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
            className={`pb-2 px-1 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar">
          {/* TAB 1: RESUMEN Y PERFIL */}
          {activeTab === 'resumen' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Contact Data Card */}
              <div className="space-y-2.5">
                <h3 className="text-2xs font-semibold text-slate-500 dark:text-muted flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-faint" />
                  Canales de Comunicación
                </h3>

                <div className="space-y-1.5 text-xs">
                  {(empresa.sitio_web || empresa.dominio) ? (
                    <div className="flex items-center justify-between py-1 border-b border-line">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-slate-400 dark:text-faint" /> Sitio Web / Dominio
                      </span>
                      <SafeExternalLink
                        href={empresa.sitio_web || empresa.dominio || ''}
                        assumeHttpsIfMissingProtocol
                        renderInvalidAsText
                        className="text-accent hover:underline flex items-center gap-1 font-medium max-w-[200px] truncate"
                      >
                        {(empresa.sitio_web || empresa.dominio || '').replace(/^https?:\/\//, '')}
                        <ExternalLink className="w-3 h-3" />
                      </SafeExternalLink>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between py-1 text-slate-400 dark:text-faint border-b border-line">
                      <span>Sitio Web / Dominio</span>
                      <span>No configurado</span>
                    </div>
                  )}

                  {empresa.email_general && (
                    <div className="flex items-center justify-between py-1 border-b border-line">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-faint" /> Email General
                      </span>
                      <SafeExternalLink
                        href={`mailto:${empresa.email_general}`}
                        allowMailto
                        renderInvalidAsText
                        className="text-slate-800 dark:text-zinc-200 hover:text-accent font-medium truncate max-w-[200px]"
                      >
                        {empresa.email_general}
                      </SafeExternalLink>
                    </div>
                  )}

                  {empresa.telefono ? (
                    <div className="flex items-center justify-between py-1 border-b border-line">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-faint" /> Teléfono
                      </span>
                      <SafeExternalLink
                        href={`tel:${empresa.telefono}`}
                        allowTel
                        renderInvalidAsText
                        className="text-slate-800 dark:text-zinc-200 hover:text-accent font-medium tabular-nums"
                      >
                        {empresa.telefono}
                      </SafeExternalLink>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between py-1 text-slate-400 dark:text-faint border-b border-line">
                      <span>Teléfono</span>
                      <span>No configurado</span>
                    </div>
                  )}

                  {empresa.cif_nif && (
                    <div className="flex items-center justify-between py-1 border-b border-line">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-slate-400 dark:text-faint" /> CIF / NIF
                      </span>
                      <span className="font-medium text-slate-800 dark:text-zinc-200 tabular-nums">
                        {empresa.cif_nif}
                      </span>
                    </div>
                  )}

                  {(empresa.direccion || empresa.ciudad || empresa.pais) && (
                    <div className="flex items-start justify-between gap-4 py-1">
                      <span className="text-slate-500 dark:text-muted flex items-center gap-1.5 shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-faint" /> Ubicación
                      </span>
                      <span className="text-right text-slate-800 dark:text-zinc-200 font-medium">
                        {[empresa.direccion, empresa.ciudad, empresa.pais].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes & Strategic Profile */}
              <div className="space-y-2.5">
                <h3 className="text-2xs font-semibold text-slate-500 dark:text-muted flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-faint" />
                  Perfil Estratégico & Notas
                </h3>

                {empresa.notas ? (
                  <p className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed bg-inset/60 p-3 rounded-md border border-line">
                    {empresa.notas}
                  </p>
                ) : (
                  <div className="p-4 text-center text-xs text-slate-400 dark:text-muted bg-inset/50 rounded-md border border-dashed border-line-strong">
                    Sin notas registradas para esta cuenta.
                  </div>
                )}
              </div>

              {/* Recent Key Contacts Preview */}
              <div className="md:col-span-2 p-3 rounded-lg bg-inset border border-line space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-2xs font-semibold text-slate-500 dark:text-muted flex items-center gap-1.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-slate-400 dark:text-faint" />
                    Equipo & Contactos Vinculados ({relatedContacts.length})
                  </h3>
                  <button
                    onClick={() => setActiveTab('contactos')}
                    className="text-xs text-accent hover:underline font-medium cursor-pointer"
                  >
                    Ver todos
                  </button>
                </div>

                {relatedContacts.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-muted py-1">
                    No hay contactos asociados todavía a esta empresa.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {relatedContacts.slice(0, 3).map(c => (
                      <div
                        key={c.id}
                        className="p-2 rounded-md bg-surface border border-line flex items-center gap-2.5"
                      >
                        <div className="w-7 h-7 rounded-md bg-raised text-slate-700 dark:text-zinc-200 border border-line flex items-center justify-center font-semibold text-xs shrink-0">
                          {c.nombre.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {c.nombre}
                          </h4>
                          <p className="text-2xs text-slate-400 dark:text-muted truncate">{c.cargo || c.email}</p>
                        </div>
                      </div>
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
                <div className="p-4 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <Users className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin contactos asociados
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Vincula personas clave para gestionar la relación comercial.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {relatedContacts.map(c => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg bg-inset border border-line flex items-start justify-between gap-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-md bg-raised text-slate-700 dark:text-zinc-200 border border-line flex items-center justify-center font-semibold text-xs shrink-0">
                          {c.nombre.charAt(0)}
                        </div>
                        <div>
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                            {c.nombre}
                          </h4>
                          {c.cargo && (
                            <p className="text-2xs text-slate-500 dark:text-muted font-medium">{c.cargo}</p>
                          )}
                          <div className="mt-1.5 space-y-0.5 text-2xs text-slate-500 dark:text-muted">
                            {c.email && (
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3 h-3 text-slate-400 dark:text-faint" />
                                <span>{c.email}</span>
                              </div>
                            )}
                            {c.telefono && (
                              <div className="flex items-center gap-1.5 tabular-nums">
                                <Phone className="w-3 h-3 text-slate-400 dark:text-faint" />
                                <span>{c.telefono}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <Link
                        to={`/contactos/${c.id}`}
                        className="p-1 text-slate-400 hover:text-accent hover:bg-surface-hover rounded-md transition-colors"
                        title="Ver Perfil Completo"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    </div>
                  ))}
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
                <div className="p-4 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <Target className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    No hay tratos comerciales abiertos
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Registra una oportunidad de venta para dar seguimiento comercial.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line border border-line rounded-lg bg-inset/40 dark:bg-page/40">
                  {relatedDeals.map(deal => (
                    <div
                      key={deal.id}
                      className="p-2.5 hover:bg-surface-hover/50 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                            {deal.nombre_proyecto || 'Sin título'}
                          </h4>
                          <span className="text-2xs font-medium px-1.5 py-0.5 rounded bg-raised text-slate-600 dark:text-zinc-300 border border-line capitalize">
                            {(deal.etapa || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                          {deal.contacto?.nombre ? `Contacto: ${deal.contacto.nombre}` : 'Sin contacto asignado'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(deal.valor || deal.valor_estimado || 0, deal.moneda || 'USD')}
                        </span>
                        <Link
                          to={`/negocios/${deal.id}`}
                          className="p-1 text-slate-400 hover:text-accent hover:bg-surface-hover rounded-md transition-colors"
                          title="Ver Negocio"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  ))}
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
                <div className="p-4 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <Code2 className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin proyectos técnicos registrados
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Los proyectos cerrados en ventas se gestionan en el pipeline de desarrollo.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line border border-line rounded-lg bg-inset/40 dark:bg-page/40">
                  {relatedProjects.map(proj => (
                    <div
                      key={proj.id}
                      className="p-2.5 hover:bg-surface-hover/50 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                            {proj.nombre_proyecto || proj.nombre || 'Proyecto'}
                          </h4>
                          <span className="text-2xs font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 capitalize">
                            {(proj.etapa || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        {proj.fecha_fin_estimada && (
                          <p className="text-2xs text-slate-400 dark:text-muted mt-0.5 flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            Entrega estimada: {formatDate(proj.fecha_fin_estimada)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatCurrency(proj.presupuesto_total || proj.valor_estimado || 0, proj.moneda || 'USD')}
                        </span>
                        <Link
                          to={`/proyectos/${proj.id}`}
                          className="p-1 text-slate-400 hover:text-accent hover:bg-surface-hover rounded-md transition-colors"
                          title="Ver Proyecto"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  ))}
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
                <div className="p-4 text-center bg-inset rounded-lg border border-dashed border-line-strong">
                  <FileSpreadsheet className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin documentos asociados
                  </p>
                  <p className="text-2xs text-slate-400 dark:text-muted mt-0.5">
                    Los presupuestos y contratos emitidos se indexan automáticamente aquí.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line border border-line rounded-lg bg-inset/40 dark:bg-page/40">
                  {relatedDocs.map(doc => (
                    <div
                      key={doc.id}
                      className="p-2.5 hover:bg-surface-hover/50 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-slate-400 dark:text-muted" />
                        <div>
                          <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                            {doc.titulo || doc.numero_documento || 'Documento'}
                          </h4>
                          <p className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                            {doc.tipo.toUpperCase()} • {formatDate(doc.created_at)} {doc.total ? `• ${formatCurrency(doc.total, doc.moneda)}` : ''}
                          </p>
                        </div>
                      </div>

                      {(doc.storage_path || doc.url_externa) && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (doc.storage_path) {
                              const signed = await getSignedStorageUrl(
                                doc.storage_path,
                                doc.storage_bucket || 'documentos'
                              );
                              if (signed) {
                                openExternalUrl(signed);
                                return;
                              }
                            }
                            if (doc.url_externa) {
                              openExternalUrl(doc.url_externa);
                            }
                          }}
                          className="px-2 py-1 text-2xs font-medium text-accent hover:bg-accent/10 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
