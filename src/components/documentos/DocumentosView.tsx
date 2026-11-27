import React, { useState } from 'react';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useContactos } from '../../hooks/useContactos';
import { useProyectos } from '../../hooks/useProyectos';
import { Documento, TipoDocumento } from '../../types/crm';
import { DocumentoModal } from './DocumentoModal';
import { PDFPreviewModal } from './PDFPreviewModal';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { downloadDocumentoPDF } from '../../lib/pdfGenerator';
import { getSignedStorageUrl } from '../../lib/supabaseStorage';
import { exportAllDocumentsAsZip } from '../../lib/localFileSystem';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatCurrency, getInitials, getAvatarColor, openExternalUrl } from '../../lib/utils';
import {
  normalizeDocumentoEstado,
  calculateDocumentMetrics,
  DocumentoEstadoCanonical,
} from '../../lib/documentMetrics';
import {
  FileText,
  Search,
  Plus,
  Download,
  Eye,
  ExternalLink,
  Edit2,
  Trash2,
  DollarSign,
  CheckCircle2,
  Archive,
  User,
  Building,
  Clock,
  Send,
  XCircle,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const TABS: { id: TipoDocumento | 'todos' | 'cloud_links'; label: string; icon: string }[] = [
  { id: 'todos', label: 'Todos los Documentos', icon: '📁' },
  { id: 'presupuesto', label: 'Presupuestos & Cotizaciones', icon: '💰' },
  { id: 'propuesta', label: 'Propuestas Técnicas', icon: '📄' },
  { id: 'contrato', label: 'Contratos', icon: '📜' },
  { id: 'brief', label: 'Briefs', icon: '📝' },
  { id: 'factura', label: 'Facturas / Cobros', icon: '🧾' },
  { id: 'cloud_links', label: 'Enlaces & Adjuntos', icon: '🔗' },
];

const ESTADOS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ComponentType<{ className?: string }> }> = {
  borrador: {
    label: 'Borrador',
    color: 'text-slate-600 dark:text-zinc-400',
    bg: 'bg-slate-100 dark:bg-zinc-800/80 border-slate-300 dark:border-zinc-700',
    icon: Clock,
  },
  enviado: {
    label: 'Enviado',
    color: 'text-sky-600 dark:text-sky-400',
    bg: 'bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-800/60',
    icon: Send,
  },
  aprobado: {
    label: 'Aprobado',
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800/60',
    icon: CheckCircle2,
  },
  rechazado: {
    label: 'Rechazado',
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800/60',
    icon: XCircle,
  },
};

export function DocumentosView() {
  const { canWrite, canDeleteRecord } = useAuth();
  const { contactos } = useContactos();
  const { allProyectos, convertirPresupuestoEnGanado } = useProyectos();
  const [selectedTab, setSelectedTab] = useState<TipoDocumento | 'todos' | 'cloud_links'>('todos');
  const [selectedContactoFilter, setSelectedContactoFilter] = useState<string>('todos');
  const [selectedEstadoFilter, setSelectedEstadoFilter] = useState<string>('todos');
  const [searchTerm, setSearchTerm] = useState('');

  const { allDocumentos: summaryDocumentos } = useDocumentos();
  const {
    documentos,
    allDocumentos,
    totalCount,
    hasMore,
    isLoadingMore,
    loadMore,
    isError,
    error: documentosError,
    refetch,
    saveDocumento,
    deleteDocumento,
    updateEstado,
    isSaving,
  } = useDocumentos({
    tipo: selectedTab,
    estado: selectedEstadoFilter,
    contactoId: selectedContactoFilter !== 'todos' ? selectedContactoFilter : undefined,
    searchTerm,
    paginated: true,
    pageSize: 50,
  });

  const { success, info, error: toastError } = useToast();

  const [isExportingZip, setIsExportingZip] = useState(false);
  const [processingDocId, setProcessingDocId] = useState<string | null>(null);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDefaultTipo, setModalDefaultTipo] = useState<TipoDocumento>('presupuesto');
  const [modalDefaultContactoId, setModalDefaultContactoId] = useState<string | undefined>(undefined);
  const [editingDoc, setEditingDoc] = useState<Documento | null>(null);

  const [previewDoc, setPreviewDoc] = useState<Documento | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; titulo: string } | null>(null);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);

  const handleConvertirPresupuesto = async (doc: Documento) => {
    if (!doc.negocio_id) {
      toastError('El presupuesto debe estar asociado a un proyecto para convertirlo en Ganado.');
      return;
    }
    setProcessingDocId(doc.id);
    try {
      await convertirPresupuestoEnGanado({
        negocioId: doc.negocio_id,
        documentoId: doc.id,
        montoTotal: doc.total ?? undefined,
        moneda: doc.moneda,
      });
      success(`¡Presupuesto "${doc.titulo}" convertido en Ganado con éxito!`);
    } catch (err: unknown) {
      toastError(err instanceof Error ? err.message : 'No se pudo convertir el presupuesto');
    } finally {
      setProcessingDocId(null);
    }
  };

  // Filter documents by Contact & Estado
  const displayedDocumentos = documentos.filter(doc => {
    if (selectedContactoFilter !== 'todos' && doc.contacto_id !== selectedContactoFilter) return false;
    if (selectedEstadoFilter !== 'todos' && normalizeDocumentoEstado(doc.estado) !== selectedEstadoFilter) return false;
    return true;
  });

  // Calculate high-level commercial metrics grouped by currency (D-04.2: presupuesto + propuesta)
  const docMetrics = calculateDocumentMetrics(summaryDocumentos);
  const {
    totalCotizadoText,
    totalAprobadoText,
    totalPendienteText,
    aprobadosCount,
    pendientesCount,
    approvalRate,
  } = docMetrics;

  const handleOpenCreate = (tipo: TipoDocumento = 'presupuesto', contactoId?: string) => {
    setEditingDoc(null);
    setModalDefaultTipo(tipo);
    setModalDefaultContactoId(contactoId || (selectedContactoFilter !== 'todos' ? selectedContactoFilter : undefined));
    setIsModalOpen(true);
  };

  const handleOpenEdit = (doc: Documento) => {
    setEditingDoc(doc);
    setIsModalOpen(true);
  };

  const handleOpenPreview = (doc: Documento) => {
    setPreviewDoc(doc);
    setIsPreviewOpen(true);
  };

  // On-demand dynamic PDF download
  const handleDownloadPDF = async (doc: Documento) => {
    setProcessingDocId(doc.id);
    try {
      const { fileName } = await downloadDocumentoPDF(doc);
      success(`PDF "${fileName}" descargado exitosamente.`);
    } catch (err) {
      console.error('Error downloading PDF:', err);
      toastError('No se pudo generar el PDF del documento');
    } finally {
      setProcessingDocId(null);
    }
  };

  const handleExportZip = async () => {
    const exportList = summaryDocumentos.length > 0 ? summaryDocumentos : allDocumentos;
    if (exportList.length === 0) {
      info('No hay documentos para exportar');
      return;
    }
    setIsExportingZip(true);
    try {
      await exportAllDocumentsAsZip({
        documentos: exportList,
      });
      success('Archivo ZIP generado con todos los PDFs organizados por cliente.');
    } catch (err) {
      console.error('Error exporting zip:', err);
      toastError('Error al generar el archivo ZIP');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleDelete = (id: string, titulo: string) => {
    setDeleteTarget({ id, titulo });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeletingDoc(true);
    try {
      await deleteDocumento(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeletingDoc(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              Cotizaciones & Documentos
            </h1><span className="px-2.5 py-0.5 rounded-full bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30 text-xs font-bold">
              {totalCount ?? allDocumentos.length} docs
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Export full ZIP */}
          <button
            onClick={handleExportZip}
            disabled={isExportingZip}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#18181c] dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Descargar todos los presupuestos en un archivo ZIP ordenado por cliente"
          >
            <Archive className="w-4 h-4 text-amber-500" />
            <span>{isExportingZip ? 'Generando ZIP...' : 'Descargar ZIP (Clientes)'}</span>
          </button>

          {/* New Quote Button */}
          <button
            onClick={() => handleOpenCreate('presupuesto')}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="px-4 py-2 rounded-xl bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-[#ff5500]/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Cotización</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {isError && (
        <QueryErrorBanner
          title="Error al cargar los documentos."
          error={documentosError}
          onRetry={refetch}
        />
      )}

      {displayedDocumentos.length > 0 && (
        <LoadMoreBar
          loadedCount={displayedDocumentos.length}
          totalCount={totalCount}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={loadMore}
          itemLabel="documentos"
        />
      )}

      {/* Commercial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#ff5500]/10 border border-[#ff5500]/25 text-[#ff5500] flex items-center justify-center shrink-0 font-bold">
            <DollarSign className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-2xs font-semibold text-slate-500 dark:text-zinc-400 block">
              Total Presupuestado
            </span>
            <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
              {totalCotizadoText}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-2xs font-semibold text-slate-500 dark:text-zinc-400 block">
              Aprobados ({aprobadosCount})
            </span>
            <span className="text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400 break-words">
              {totalAprobadoText}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Send className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-2xs font-semibold text-slate-500 dark:text-zinc-400 block">
              Enviados / En Negociación ({pendientesCount})
            </span>
            <span className="text-sm sm:text-base font-bold text-sky-600 dark:text-sky-400 break-words">
              {totalPendienteText}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/25 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-2xs font-semibold text-slate-500 dark:text-zinc-400 block">
              Efectividad de Cierre
            </span>
            <span className="text-base font-bold text-purple-600 dark:text-purple-400">
              {approvalRate}%
            </span>
          </div>
        </div>
      </div>

      {/* Filters Bar: Document Type + Client Selector + Search */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl p-3.5 shadow-sm space-y-3">
        {/* Document Type Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-slate-100 dark:border-[#1f1f24]">
          {TABS.map(tab => {
            const count =
              tab.id === 'todos'
                ? summaryDocumentos.length
                : tab.id === 'cloud_links'
                ? summaryDocumentos.filter(d => ['adjunto_supabase', 'adjunto_drive', 'enlace'].includes(d.tipo)).length
                : summaryDocumentos.filter(d => d.tipo === tab.id).length;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                  selectedTab === tab.id
                    ? 'bg-[#ff5500] text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                <span
                  className={`text-2xs px-1.5 py-0.5 rounded-full  ${
                    selectedTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Secondary Filters: Client selector, Status & Search */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Client Filter Dropdown */}
          <div className="sm:col-span-4">
            <div className="relative">
              <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedContactoFilter}
                onChange={e => setSelectedContactoFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
              >
                <option value="todos">Todos los Clientes ({contactos.length})</option>
                {contactos.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status Filter Dropdown */}
          <div className="sm:col-span-3">
            <select
              value={selectedEstadoFilter}
              onChange={e => setSelectedEstadoFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
            >
              <option value="todos">Todos los Estados</option>
              <option value="borrador">Borradores</option>
              <option value="enviado">Enviados</option>
              <option value="aprobado">Aprobados</option>
              <option value="rechazado">Rechazados</option>
            </select>
          </div>

          {/* Search bar */}
          <div className="sm:col-span-5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por título, nº documento o concepto..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Documents Grid / List */}
      {displayedDocumentos.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#ff5500]/10 border border-[#ff5500]/20 text-[#ff5500] flex items-center justify-center mx-auto mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            No se encontraron documentos
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mb-4">
            {searchTerm || selectedContactoFilter !== 'todos' || selectedEstadoFilter !== 'todos'
              ? 'Prueba modificando los filtros de búsqueda o seleccionando otro cliente.'
              : 'Crea tu primera cotización comercial o adjunta un enlace para comenzar.'}
          </p>
          <button
            onClick={() => handleOpenCreate('presupuesto')}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="px-4 py-2 rounded-xl bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-[#ff5500]/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear Cotización</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedDocumentos.map(doc => {
            const normalizedEstado = normalizeDocumentoEstado(doc.estado);
            const estadoCfg = ESTADOS_CONFIG[normalizedEstado] || ESTADOS_CONFIG.borrador;
            const isDownloading = processingDocId === doc.id;
            const hasItems = doc.items && doc.items.length > 0;
            const canDeleteDoc = canDeleteRecord(doc.created_by);

            return (
              <div
                key={doc.id}
                className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl p-4.5 shadow-sm hover:border-slate-300 dark:hover:border-[#272b38] transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Card Header: Doc Number + Status Pill */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className=" text-2xs font-bold text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-[#18181c] px-2 py-0.5 rounded-md border border-slate-200 dark:border-[#26262c]">
                      {doc.numero_documento}
                    </span>

                    {/* Interactive Status Selector */}
                    <div className="relative">
                      <select
                        value={normalizedEstado}
                        disabled={!canWrite}
                        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                        onChange={e => updateEstado({ id: doc.id, estado: e.target.value as DocumentoEstadoCanonical })}
                        className={`text-2xs font-bold px-2 py-0.5 rounded-full border cursor-pointer focus:outline-hidden disabled:opacity-60 disabled:cursor-not-allowed ${estadoCfg.bg} ${estadoCfg.color}`}
                      >
                        <option value="borrador">Borrador</option>
                        <option value="enviado">Enviado</option>
                        <option value="aprobado">Aprobado</option>
                        <option value="rechazado">Rechazado</option>
                      </select>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mb-2 group-hover:text-[#ff5500] transition-colors line-clamp-2">
                    {doc.titulo}
                  </h3>

                  {/* Client & Project Relation */}
                  <div className="bg-slate-50 dark:bg-[#13151d] p-2.5 rounded-xl border border-slate-200/80 dark:border-[#1c1f2b] space-y-1.5 mb-3 text-xs">
                    {/* Contact Link */}
                    {doc.contacto ? (
                      <Link
                        to={`/contactos/${doc.contacto.id}`}
                        className="flex items-center gap-2 hover:text-[#ff5500] transition-colors"
                      >
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-2xs font-bold text-white shrink-0 ${getAvatarColor(doc.contacto.nombre)}`}>
                          {getInitials(doc.contacto.nombre)}
                        </div>
                        <div className="min-w-0 flex-1 truncate">
                          <span className="font-semibold text-slate-900 dark:text-zinc-200 truncate block">
                            {doc.contacto.nombre}
                          </span>
                          {doc.contacto.empresa && (
                            <span className="text-2xs text-slate-400 dark:text-zinc-500 truncate block">
                              {doc.contacto.empresa}
                            </span>
                          )}
                        </div>
                      </Link>
                    ) : (
                      <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500 text-2xs">
                        <User className="w-3.5 h-3.5" />
                        <span>Sin cliente específico</span>
                      </div>
                    )}

                    {/* Linked Project */}
                    {doc.negocio && (
                      <div className="flex items-center gap-1.5 text-2xs text-slate-600 dark:text-zinc-400 pt-1 border-t border-slate-200/60 dark:border-[#1e222e]">
                        <Building className="w-3 h-3 text-[#ff5500] shrink-0" />
                        <span className="truncate">{doc.negocio.nombre_proyecto}</span>
                      </div>
                    )}
                  </div>

                  {/* Total & Line items summary */}
                  {doc.tipo !== 'enlace' && (
                    <div className="flex items-baseline justify-between mb-3 pt-1 border-t border-slate-100 dark:border-[#191b24]">
                      <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400">
                        {hasItems ? `${doc.items?.length} conceptos` : 'Sin desglose'}
                      </span>
                      <div className="text-right">
                        <span className=" text-base font-bold text-slate-900 dark:text-white">
                          {formatCurrency(doc.total, doc.moneda || 'USD')}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Private Storage file or External link info */}
                  {doc.storage_path ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const signed = await getSignedStorageUrl(
                          doc.storage_path!,
                          doc.storage_bucket || 'documentos'
                        );
                        if (signed) {
                          openExternalUrl(signed);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium mb-3 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[210px]">
                        {doc.archivo_nombre || doc.storage_path}
                      </span>
                    </button>
                  ) : (
                    ['enlace', 'adjunto_drive', 'adjunto_supabase'].includes(doc.tipo) &&
                    doc.url_externa && (
                      <SafeExternalLink
                        href={doc.url_externa}
                        className="inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-600 font-medium mb-3 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[200px]">{doc.url_externa}</span>
                      </SafeExternalLink>
                    )
                  )}

                  {/* Date info */}
                  <div className="flex items-center justify-between text-2xs text-slate-400 dark:text-zinc-500 mb-3 ">
                    <span>Emisión: {doc.fecha_emision ? formatDate(doc.fecha_emision) : '—'}</span>
                    {doc.fecha_vencimiento && (
                      <span>Vence: {formatDate(doc.fecha_vencimiento)}</span>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-[#191b24] flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {/* Preview Button */}
                    <button
                      onClick={() => handleOpenPreview(doc)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      title="Vista Previa & Imprimir"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    {/* Edit Button */}
                    <button
                      onClick={() => handleOpenEdit(doc)}
                      disabled={!canWrite}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canWrite ? 'Editar' : 'Solo lectura: tu rol no permite modificar datos'}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => handleDelete(doc.id, doc.titulo)}
                      disabled={!canDeleteDoc}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canDeleteDoc ? 'Eliminar' : 'Solo el administrador o el creador puede eliminar este registro'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Actions right side */}
                  <div className="flex items-center gap-1.5">
                    {/* Convert to Won button */}
                    {['presupuesto', 'propuesta'].includes(doc.tipo) &&
                      Boolean(doc.negocio_id) &&
                      doc.negocio?.etapa !== 'ganado' &&
                      doc.negocio?.etapa !== 'perdido' &&
                      doc.negocio?.pipeline !== 'desarrollo' &&
                      !doc.proyecto_id &&
                      !doc.proyecto &&
                      !allProyectos.some(p => p.id === doc.negocio_id || p.negocio_id === doc.negocio_id) && (
                      <button
                        onClick={() => handleConvertirPresupuesto(doc)}
                        disabled={!canWrite || processingDocId === doc.id}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Convertir presupuesto en Negocio Ganado y generar proyecto de desarrollo'}
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>{processingDocId === doc.id ? '...' : 'Ganar'}</span>
                      </button>
                    )}

                    {/* Download PDF Button */}
                    {doc.tipo !== 'enlace' && (
                      <button
                        onClick={() => handleDownloadPDF(doc)}
                        disabled={isDownloading}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                        title="Descargar archivo PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isDownloading ? 'Generando...' : 'PDF'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Creation / Edit Modal */}
      <DocumentoModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={saveDocumento}
        initialData={editingDoc}
        defaultTipo={modalDefaultTipo}
        defaultContactoId={modalDefaultContactoId}
        isSaving={isSaving}
        canWrite={canWrite}
      />

      {/* Interactive PDF Preview Modal */}
      <PDFPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        documento={previewDoc}
        canWrite={canWrite}
        onConvertToWon={
          previewDoc &&
          allProyectos.some(p => p.id === previewDoc.negocio_id || p.negocio_id === previewDoc.negocio_id)
            ? undefined
            : handleConvertirPresupuesto
        }
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar documento?"
        message={`¿Estás seguro de eliminar el documento "${deleteTarget?.titulo || ''}"? Esta acción no se puede deshacer.`}
        confirmText="Eliminar Documento"
        variant="danger"
        isLoading={isDeletingDoc}
      />
    </div>
  );
}
