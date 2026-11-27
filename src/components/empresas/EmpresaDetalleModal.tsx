import React, { useState } from 'react';
import { Empresa, Contacto, Negocio, Proyecto, Documento } from '../../types/crm';
import { formatCurrency, formatCurrencyTotals, formatDate, openExternalUrl } from '../../lib/utils';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#222430] rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header Corporativo */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-[#1f1f24] bg-slate-50/80 dark:bg-[#18181c]/80 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1f1f24] border border-slate-200 dark:border-[#2a2d3d] flex items-center justify-center text-[#ff5500] font-black text-xl shrink-0 shadow-xs">
              {empresa.nombre.substring(0, 2)}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {empresa.nombre}
                </h2>
                {empresa.industria && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#ff5500]/10 text-[#ff5500] border border-[#ff5500]/20">
                    {empresa.industria}
                  </span>
                )}
                {empresa.sector && (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-[#1f1f24] text-slate-600 dark:text-zinc-300">
                    {empresa.sector}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400 mt-1.5 flex-wrap">
                {empresa.cif_nif && (
                  <span className=" text-slate-600 dark:text-zinc-300 flex items-center gap-1">
                    <Hash className="w-3 h-3 text-slate-400" />
                    {empresa.cif_nif}
                  </span>
                )}
                {empresa.tamano && (
                  <span>{empresa.tamano}</span>
                )}
                {(empresa.ciudad || empresa.pais) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {[empresa.ciudad, empresa.pais].filter(Boolean).join(', ')}
                  </span>
                )}
                {empresa.created_at && (
                  <span className="text-slate-400">
                    Alta: {formatDate(empresa.created_at)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => canWrite && onEdit(empresa)}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar empresa'}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-[#1a1d29] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-200 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
            <button
              onClick={() => canDeleteEmpresa && onDelete(empresa.id, empresa.nombre)}
              disabled={!canDeleteEmpresa}
              className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={!canDeleteEmpresa ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar Empresa'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-6 py-3 bg-slate-50/50 dark:bg-[#12141c]/50 border-b border-slate-200 dark:border-[#1f1f24] text-xs">
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#18181c] border border-slate-200/80 dark:border-[#222533]">
            <span className="text-slate-400 block text-2xs">Personas Clave</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Users className="w-4 h-4 text-blue-500" />
              <span className="text-base font-bold text-slate-900 dark:text-white">
                {relatedContacts.length}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#18181c] border border-slate-200/80 dark:border-[#222533]">
            <span className="text-slate-400 block text-2xs">Pipeline Activo</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Target className="w-4 h-4 text-[#ff5500]" />
              <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
                {pipelineFormatted}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#18181c] border border-slate-200/80 dark:border-[#222533]">
            <span className="text-slate-400 block text-2xs">Cierres Ganados</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
                {wonFormatted}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-[#18181c] border border-slate-200/80 dark:border-[#222533]">
            <span className="text-slate-400 block text-2xs">Proyectos Técnicos</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Code2 className="w-4 h-4 text-purple-500" />
              <span className="text-base font-bold text-slate-900 dark:text-white">
                {relatedProjects.length}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-6 pt-3 border-b border-slate-200 dark:border-[#1f1f24] overflow-x-auto">
          <button
            onClick={() => setActiveTab('resumen')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'resumen'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Perfil & Resumen</span>
          </button>

          <button
            onClick={() => setActiveTab('contactos')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'contactos'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Contactos ({relatedContacts.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('oportunidades')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'oportunidades'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Oportunidades ({relatedDeals.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('proyectos')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'proyectos'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Proyectos ({relatedProjects.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('documentos')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'documentos'
                ? 'border-[#ff5500] text-[#ff5500]'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Documentos ({relatedDocs.length})</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: RESUMEN Y PERFIL */}
          {activeTab === 'resumen' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Contact Data Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] space-y-3.5">
                <h3 className="text-xs font-bold text-slate-400 flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#ff5500]" />
                  Canales de Comunicación
                </h3>

                <div className="space-y-2.5 text-xs">
                  {(empresa.sitio_web || empresa.dominio) ? (
                    <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-[#20222d]">
                      <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-slate-400" /> Sitio Web / Dominio
                      </span>
                      <SafeExternalLink
                        href={empresa.sitio_web || empresa.dominio || ''}
                        assumeHttpsIfMissingProtocol
                        renderInvalidAsText
                        className="text-[#ff5500] hover:underline flex items-center gap-1 font-medium max-w-[200px] truncate"
                      >
                        {(empresa.sitio_web || empresa.dominio || '').replace(/^https?:\/\//, '')}
                        <ExternalLink className="w-3 h-3" />
                      </SafeExternalLink>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between py-1 text-slate-400 border-b border-slate-200/60 dark:border-[#20222d]">
                      <span>Sitio Web / Dominio</span>
                      <span>No configurado</span>
                    </div>
                  )}

                  {empresa.email_general && (
                    <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-[#20222d]">
                      <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" /> Email General
                      </span>
                      <SafeExternalLink
                        href={`mailto:${empresa.email_general}`}
                        allowMailto
                        renderInvalidAsText
                        className="text-slate-800 dark:text-zinc-200 hover:text-[#ff5500] font-medium truncate max-w-[200px]"
                      >
                        {empresa.email_general}
                      </SafeExternalLink>
                    </div>
                  )}

                  {empresa.telefono ? (
                    <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-[#20222d]">
                      <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" /> Teléfono
                      </span>
                      <SafeExternalLink
                        href={`tel:${empresa.telefono}`}
                        allowTel
                        renderInvalidAsText
                        className="text-slate-800 dark:text-zinc-200 hover:text-[#ff5500] font-medium"
                      >
                        {empresa.telefono}
                      </SafeExternalLink>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between py-1 text-slate-400 border-b border-slate-200/60 dark:border-[#20222d]">
                      <span>Teléfono</span>
                      <span>No configurado</span>
                    </div>
                  )}

                  {empresa.cif_nif && (
                    <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-[#20222d]">
                      <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-slate-400" /> CIF / NIF
                      </span>
                      <span className=" font-medium text-slate-800 dark:text-zinc-200">
                        {empresa.cif_nif}
                      </span>
                    </div>
                  )}

                  {(empresa.direccion || empresa.ciudad || empresa.pais) && (
                    <div className="flex items-start justify-between gap-4 py-1">
                      <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" /> Ubicación
                      </span>
                      <span className="text-right text-slate-800 dark:text-zinc-200 font-medium">
                        {[empresa.direccion, empresa.ciudad, empresa.pais].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes & Strategic Profile */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] space-y-3">
                <h3 className="text-xs font-bold text-slate-400 flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-[#ff5500]" />
                  Perfil Estratégico & Notas
                </h3>

                {empresa.notas ? (
                  <p className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed bg-white dark:bg-[#0e1015] p-3 rounded-lg border border-slate-200/80 dark:border-[#1f1f24]">
                    {empresa.notas}
                  </p>
                ) : (
                  <div className="p-4 text-center text-xs text-slate-400 bg-white/50 dark:bg-[#0e1015]/50 rounded-lg border border-dashed border-slate-300 dark:border-[#222430]">
                    Sin notas registradas para esta cuenta.
                  </div>
                )}
              </div>

              {/* Recent Key Contacts Preview */}
              <div className="md:col-span-2 p-4 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-400 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-blue-500" />
                    Equipo & Contactos Vinculados ({relatedContacts.length})
                  </h3>
                  <button
                    onClick={() => setActiveTab('contactos')}
                    className="text-xs text-[#ff5500] hover:underline font-semibold cursor-pointer"
                  >
                    Ver todos
                  </button>
                </div>

                {relatedContacts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    No hay contactos asociados todavía a esta empresa.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {relatedContacts.slice(0, 3).map(c => (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-lg bg-white dark:bg-[#0e1015] border border-slate-200/80 dark:border-[#1f1f24] flex items-center gap-2.5"
                      >
                        <div className="w-8 h-8 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold text-xs shrink-0">
                          {c.nombre.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {c.nombre}
                          </h4>
                          <p className="text-2xs text-slate-400 truncate">{c.cargo || c.email}</p>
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
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Personas y directivos que pertenecen a {empresa.nombre}
                </p>
                {onOpenQuickCreateContact && (
                  <button
                    onClick={() => canWrite && onOpenQuickCreateContact(empresa.id)}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Añadir contacto'}
                    className="flex items-center gap-1 px-3 py-1.5 bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir Contacto</span>
                  </button>
                )}
              </div>

              {relatedContacts.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#18181c] rounded-xl border border-dashed border-slate-300 dark:border-[#222430]">
                  <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin contactos asociados
                  </p>
                  <p className="text-2xs text-slate-400 mt-0.5">
                    Vincula personas clave para gestionar la relación comercial.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {relatedContacts.map(c => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center justify-center font-bold text-sm shrink-0">
                          {c.nombre.charAt(0)}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {c.nombre}
                          </h4>
                          {c.cargo && (
                            <p className="text-2xs text-[#ff5500] font-medium">{c.cargo}</p>
                          )}
                          <div className="mt-2 space-y-1 text-2xs text-slate-500 dark:text-zinc-400">
                            {c.email && (
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3 h-3 text-slate-400" />
                                <span>{c.email}</span>
                              </div>
                            )}
                            {c.telefono && (
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{c.telefono}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <Link
                        to={`/contactos/${c.id}`}
                        className="p-1.5 text-slate-400 hover:text-[#ff5500] hover:bg-slate-200 dark:hover:bg-surface-hover rounded-lg transition-colors"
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
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Tratos comerciales y negociaciones del pipeline de ventas
                </p>
                {onOpenQuickCreateDeal && (
                  <button
                    onClick={() => canWrite && onOpenQuickCreateDeal(empresa.id)}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Nueva oportunidad'}
                    className="flex items-center gap-1 px-3 py-1.5 bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva Oportunidad</span>
                  </button>
                )}
              </div>

              {relatedDeals.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#18181c] rounded-xl border border-dashed border-slate-300 dark:border-[#222430]">
                  <Target className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    No hay tratos comerciales abiertos
                  </p>
                  <p className="text-2xs text-slate-400 mt-0.5">
                    Registra una oportunidad de venta para dar seguimiento comercial.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {relatedDeals.map(deal => (
                    <div
                      key={deal.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {deal.nombre_proyecto || 'Sin título'}
                          </h4>
                          <span className="text-2xs font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-[#202330] text-slate-700 dark:text-zinc-300 capitalize">
                            {(deal.etapa || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-2xs text-slate-400 mt-1">
                          {deal.contacto?.nombre ? `Contacto: ${deal.contacto.nombre}` : 'Sin contacto asignado'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-[#ff5500]">
                          {formatCurrency(deal.valor || deal.valor_estimado || 0, deal.moneda || 'USD')}
                        </span>
                        <Link
                          to={`/negocios/${deal.id}`}
                          className="p-1.5 text-slate-400 hover:text-[#ff5500] hover:bg-slate-200 dark:hover:bg-surface-hover rounded-lg transition-colors"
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
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Proyectos de desarrollo, entregables técnicos y staging
              </p>

              {relatedProjects.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#18181c] rounded-xl border border-dashed border-slate-300 dark:border-[#222430]">
                  <Code2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin proyectos técnicos registrados
                  </p>
                  <p className="text-2xs text-slate-400 mt-0.5">
                    Los proyectos cerrados en ventas se gestionan en el pipeline de desarrollo.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {relatedProjects.map(proj => (
                    <div
                      key={proj.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {proj.nombre_proyecto || proj.nombre || 'Proyecto'}
                          </h4>
                          <span className="text-2xs font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 capitalize">
                            {(proj.etapa || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        {proj.fecha_fin_estimada && (
                          <p className="text-2xs text-slate-400 mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Entrega estimada: {formatDate(proj.fecha_fin_estimada)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-emerald-500">
                          {formatCurrency(proj.presupuesto_total || proj.valor_estimado || 0, proj.moneda || 'USD')}
                        </span>
                        <Link
                          to={`/proyectos/${proj.id}`}
                          className="p-1.5 text-slate-400 hover:text-[#ff5500] hover:bg-slate-200 dark:hover:bg-surface-hover rounded-lg transition-colors"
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
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Presupuestos, contratos y documentación corporativa
              </p>

              {relatedDocs.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#18181c] rounded-xl border border-dashed border-slate-300 dark:border-[#222430]">
                  <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Sin documentos asociados
                  </p>
                  <p className="text-2xs text-slate-400 mt-0.5">
                    Los presupuestos y contratos emitidos se indexan automáticamente aquí.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {relatedDocs.map(doc => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#20222d] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-[#ff5500]" />
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {doc.titulo || doc.numero_documento || 'Documento'}
                          </h4>
                          <p className="text-2xs text-slate-400">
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
                          className="px-2.5 py-1 text-2xs font-semibold text-[#ff5500] hover:bg-[#ff5500]/10 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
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
