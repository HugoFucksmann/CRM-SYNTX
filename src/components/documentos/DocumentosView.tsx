import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useContactos } from '../../hooks/useContactos';
import { useProyectos } from '../../hooks/useProyectos';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Documento, TipoDocumento } from '../../types/crm';
import { DocumentoModal } from './DocumentoModal';
import { PDFPreviewModal } from './PDFPreviewModal';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { KpiGrid, KpiCard } from '../shared/KpiCard';
import { ColorBadge, ToneIconTile, type BadgeTone } from '../shared/ColorBadge';
import { useCardHover } from '../../hooks/useCardHover';
import { downloadDocumentoPDF } from '../../lib/pdfGenerator';
import { getSignedStorageUrl } from '../../lib/supabaseStorage';
import { exportAllDocumentsAsZip } from '../../lib/localFileSystem';
import { getDocumentosStorage } from '../../services/documentosService';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatCurrency, getInitials, getEmpresaAvatarColor, openExternalUrl } from '../../lib/utils';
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
  FolderOpen,
  FileCode,
  ScrollText,
  ClipboardList,
  Receipt,
  Link2,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const TABS: {
  id: TipoDocumento | 'todos' | 'cloud_links';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'todos', label: 'Todos', icon: FolderOpen },
  { id: 'presupuesto', label: 'Presupuestos', icon: DollarSign },
  { id: 'propuesta', label: 'Propuestas', icon: FileCode },
  { id: 'contrato', label: 'Contratos', icon: ScrollText },
  { id: 'brief', label: 'Briefs', icon: ClipboardList },
  { id: 'factura', label: 'Facturas', icon: Receipt },
  { id: 'cloud_links', label: 'Enlaces', icon: Link2 },
];

const ESTADOS_CONFIG: Record<
  string,
  { label: string; tone: BadgeTone; icon: React.ComponentType<{ className?: string }> }
> = {
  borrador: {
    label: 'Borrador',
    tone: 'muted',
    icon: Clock,
  },
  enviado: {
    label: 'Enviado',
    tone: 'sky',
    icon: Send,
  },
  aprobado: {
    label: 'Aprobado',
    tone: 'emerald',
    icon: CheckCircle2,
  },
  rechazado: {
    label: 'Rechazado',
    tone: 'rose',
    icon: XCircle,
  },
};

function getTipoDocVisual(tipo?: TipoDocumento | string | null): {
  label: string;
  tone: BadgeTone;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (tipo) {
    case 'presupuesto':
      return { label: 'Presupuesto', tone: 'accent', Icon: DollarSign };
    case 'propuesta':
      return { label: 'Propuesta', tone: 'indigo', Icon: FileCode };
    case 'contrato':
      return { label: 'Contrato', tone: 'emerald', Icon: ScrollText };
    case 'brief':
      return { label: 'Brief', tone: 'purple', Icon: ClipboardList };
    case 'factura':
      return { label: 'Factura', tone: 'sky', Icon: Receipt };
    default:
      return { label: 'Enlace', tone: 'sky', Icon: Link2 };
  }
}

interface DocumentoCardProps {
  doc: Documento;
  cardHover: string;
  canWrite: boolean;
  canDeleteDoc: boolean;
  canConvert: boolean;
  isProcessing: boolean;
  onUpdateEstado: (id: string, estado: DocumentoEstadoCanonical) => void;
  onOpenStorageFile: (path: string, bucket: string) => void;
  onOpenPreview: (doc: Documento) => void;
  onOpenEdit: (doc: Documento) => void;
  onDelete: (id: string, titulo: string) => void;
  onConvertirPresupuesto: (doc: Documento) => void;
  onDownloadPDF: (doc: Documento) => void;
}

const DocumentoCard = React.memo(function DocumentoCard({
  doc,
  cardHover,
  canWrite,
  canDeleteDoc,
  canConvert,
  isProcessing,
  onUpdateEstado,
  onOpenStorageFile,
  onOpenPreview,
  onOpenEdit,
  onDelete,
  onConvertirPresupuesto,
  onDownloadPDF,
}: DocumentoCardProps) {
  const normalizedEstado = normalizeDocumentoEstado(doc.estado);
  const estadoCfg = ESTADOS_CONFIG[normalizedEstado] || ESTADOS_CONFIG.borrador;
  const tipoVisual = getTipoDocVisual(doc.tipo);
  const TipoIcon = tipoVisual.Icon;
  const hasItems = doc.items && doc.items.length > 0;

  return (
    <div
      className={`${cardHover} bg-surface border border-line rounded-lg p-3 hover:border-line-strong transition-colors flex flex-col justify-between group`}
    >
      <div>
        {/* Card Header: Doc Type Tile + Number/Type + Neutral Status Selector */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <ToneIconTile tone={tipoVisual.tone}>
              <TipoIcon className="w-4 h-4" />
            </ToneIconTile>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <ColorBadge tone={tipoVisual.tone}>
                  {tipoVisual.label}
                </ColorBadge>
                <span className="text-faint text-2xs">·</span>
                <ColorBadge tone={estadoCfg.tone} dot size="xs">
                  {estadoCfg.label}
                </ColorBadge>
              </div>
              <span className="text-2xs font-medium text-muted tabular-nums block truncate">
                {doc.numero_documento}
              </span>
            </div>
          </div>

          {/* Interactive Status Selector (neutral control, no colorful fill) */}
          <div className="relative shrink-0">
            <select
              value={normalizedEstado}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Cambiar estado'}
              onChange={e => onUpdateEstado(doc.id, e.target.value as DocumentoEstadoCanonical)}
              className="text-2xs font-medium px-2 py-0.5 rounded-md bg-inset border border-line-strong text-slate-700 dark:text-zinc-200 hover:border-slate-400 dark:hover:border-zinc-500 cursor-pointer focus:outline-hidden focus:border-accent/70 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option value="borrador">Borrador</option>
              <option value="enviado">Enviado</option>
              <option value="aprobado">Aprobado</option>
              <option value="rechazado">Rechazado</option>
            </select>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug mb-2 group-hover:text-accent transition-colors line-clamp-2">
          {doc.titulo}
        </h3>

        {/* Client & Project Relation */}
        <div className="bg-inset p-2 rounded-md border border-line space-y-1.5 mb-2.5 text-xs">
          {/* Contact Link */}
          {doc.contacto ? (
            <Link
              to={`/contactos/${doc.contacto.id}`}
              className="flex items-center gap-2 hover:text-accent transition-colors"
            >
              <div className={`w-6 h-6 rounded-md border flex items-center justify-center text-3xs font-semibold shrink-0 uppercase ${getEmpresaAvatarColor(doc.contacto.nombre)}`}>
                {getInitials(doc.contacto.nombre)}
              </div>
              <div className="min-w-0 flex-1 truncate">
                <span className="font-medium text-slate-900 dark:text-zinc-200 truncate block">
                  {doc.contacto.nombre}
                </span>
                {doc.contacto.empresa && (
                  <span className="text-2xs text-muted truncate block">
                    {doc.contacto.empresa}
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <div className="flex items-center gap-1.5 text-muted text-2xs">
              <User className="w-3.5 h-3.5 text-sky-600/80 dark:text-sky-400/80" />
              <span>Sin cliente específico</span>
            </div>
          )}

          {/* Linked Project */}
          {doc.negocio && (
            <div className="flex items-center gap-1.5 text-2xs text-slate-600 dark:text-zinc-400 pt-1 border-t border-line">
              <Building className="w-3 h-3 text-indigo-600/80 dark:text-indigo-400/80 shrink-0" />
              <span className="truncate">{doc.negocio.nombre_proyecto}</span>
            </div>
          )}
        </div>

        {/* Total & Line items summary */}
        {doc.tipo !== 'enlace' && (
          <div className="flex items-baseline justify-between mb-2 pt-1.5 border-t border-line">
            <span className="text-2xs font-medium text-muted tabular-nums">
              {hasItems ? `${doc.items?.length} conceptos` : 'Sin desglose'}
            </span>
            <div className="text-right">
              <span
                className={`text-sm font-semibold tabular-nums ${
                  normalizedEstado === 'aprobado'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {formatCurrency(doc.total, doc.moneda || 'USD')}
              </span>
            </div>
          </div>
        )}

        {/* Private Storage file or External link info */}
        {doc.storage_path ? (
          <button
            type="button"
            onClick={() => onOpenStorageFile(doc.storage_path!, doc.storage_bucket || 'documentos')}
            className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium mb-2 cursor-pointer"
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
              className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium mb-2"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="truncate max-w-[200px]">{doc.url_externa}</span>
            </SafeExternalLink>
          )
        )}

        {/* Date info */}
        <div className="flex items-center justify-between text-2xs text-muted mb-2.5 tabular-nums">
          <span>Emisión: {doc.fecha_emision ? formatDate(doc.fecha_emision) : '—'}</span>
          {doc.fecha_vencimiento && (
            <span>Vence: {formatDate(doc.fecha_vencimiento)}</span>
          )}
        </div>
      </div>

      {/* Card Footer Actions */}
      <div className="pt-2.5 border-t border-line flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          {/* Preview Button */}
          <button
            onClick={() => onOpenPreview(doc)}
            className="p-1.5 rounded-md text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised transition-colors cursor-pointer"
            title="Vista Previa & Imprimir"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {/* Edit Button */}
          <button
            onClick={() => onOpenEdit(doc)}
            disabled={!canWrite}
            className="p-1.5 rounded-md text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canWrite ? 'Editar' : 'Solo lectura: tu rol no permite modificar datos'}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>

          {/* Delete Button */}
          <button
            onClick={() => onDelete(doc.id, doc.titulo)}
            disabled={!canDeleteDoc}
            className="p-1.5 rounded-md text-faint hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canDeleteDoc ? 'Eliminar' : 'Solo el administrador o el creador puede eliminar este registro'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Actions right side */}
        <div className="flex items-center gap-1.5">
          {/* Convert to Won button */}
          {canConvert && (
            <button
              onClick={() => onConvertirPresupuesto(doc)}
              disabled={!canWrite || isProcessing}
              className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Convertir presupuesto en Negocio Ganado y generar proyecto de desarrollo'}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{isProcessing ? '...' : 'Ganar'}</span>
            </button>
          )}

          {/* Download PDF Button */}
          {doc.tipo !== 'enlace' && (
            <button
              onClick={() => onDownloadPDF(doc)}
              disabled={isProcessing}
              className="px-2.5 py-1 rounded-md bg-raised hover:bg-surface-hover border border-line-strong text-slate-900 dark:text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Descargar archivo PDF"
            >
              <Download className="w-3.5 h-3.5 text-muted" />
              <span>{isProcessing ? 'Generando...' : 'PDF'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export function DocumentosView() {
  const cardHover = useCardHover();
  const { canWrite, canDeleteRecord } = useAuth();
  const { contactos } = useContactos();
  const { allProyectos, convertirPresupuestoEnGanado } = useProyectos();
  const [selectedTab, setSelectedTab] = useState<TipoDocumento | 'todos' | 'cloud_links'>('todos');
  const [selectedContactoFilter, setSelectedContactoFilter] = useState<string>('todos');
  const [selectedEstadoFilter, setSelectedEstadoFilter] = useState<string>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 250);

  const { allDocumentos: summaryDocumentos } = useDocumentos({ summaryOnly: true });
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
    searchTerm: debouncedSearchTerm,
    paginated: true,
    pageSize: 50,
  });

  const { success, info, error: toastError } = useToast();

  const [isExportingZip, setIsExportingZip] = useState(false);
  const [processingDocId, setProcessingDocId] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDefaultTipo, setModalDefaultTipo] = useState<TipoDocumento>('presupuesto');
  const [modalDefaultContactoId, setModalDefaultContactoId] = useState<string | undefined>(undefined);
  const [editingDoc, setEditingDoc] = useState<Documento | null>(null);

  const [previewDoc, setPreviewDoc] = useState<Documento | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; titulo: string } | null>(null);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);

  const activePreviewDoc = useMemo(
    () =>
      previewDoc
        ? allDocumentos.find(d => d.id === previewDoc.id) ||
          summaryDocumentos.find(d => d.id === previewDoc.id) ||
          previewDoc
        : null,
    [previewDoc, allDocumentos, summaryDocumentos]
  );

  const projectIdSet = useMemo(() => {
    const ids = new Set<string>();
    for (const p of allProyectos) {
      ids.add(p.id);
      if (p.negocio_id) ids.add(p.negocio_id);
    }
    return ids;
  }, [allProyectos]);

  const canConvertDocToWon = useCallback(
    (doc: Documento | null): boolean =>
      Boolean(
        doc &&
          ['presupuesto', 'propuesta'].includes(doc.tipo) &&
          doc.negocio_id &&
          doc.negocio?.etapa !== 'ganado' &&
          doc.negocio?.etapa !== 'perdido' &&
          doc.negocio?.pipeline !== 'desarrollo' &&
          !doc.proyecto_id &&
          !doc.proyecto &&
          !projectIdSet.has(doc.negocio_id)
      ),
    [projectIdSet]
  );

  const handleConvertirPresupuesto = useCallback(
    async (doc: Documento) => {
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
        if (isMountedRef.current) {
          success(`¡Presupuesto "${doc.titulo}" convertido en Ganado con éxito!`);
        }
      } catch (err: unknown) {
        if (isMountedRef.current) {
          toastError(err instanceof Error ? err.message : 'No se pudo convertir el presupuesto');
        }
      } finally {
        if (isMountedRef.current) {
          setProcessingDocId(null);
        }
      }
    },
    [convertirPresupuestoEnGanado, success, toastError]
  );

  // Filter documents by Contact & Estado
  const displayedDocumentos = useMemo(
    () =>
      documentos.filter(doc => {
        if (selectedContactoFilter !== 'todos' && doc.contacto_id !== selectedContactoFilter) return false;
        if (selectedEstadoFilter !== 'todos' && normalizeDocumentoEstado(doc.estado) !== selectedEstadoFilter) return false;
        return true;
      }),
    [documentos, selectedContactoFilter, selectedEstadoFilter]
  );

  // Calculate high-level commercial metrics grouped by currency (D-04.2: presupuesto + propuesta)
  const docMetrics = useMemo(
    () => calculateDocumentMetrics(summaryDocumentos),
    [summaryDocumentos]
  );
  const {
    totalCotizadoText,
    totalAprobadoText,
    totalPendienteText,
    aprobadosCount,
    pendientesCount,
    approvalRate,
  } = docMetrics;

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {
      todos: summaryDocumentos.length,
      cloud_links: 0,
    };
    for (const d of summaryDocumentos) {
      if (d.tipo === 'adjunto_supabase' || d.tipo === 'adjunto_drive' || d.tipo === 'enlace') {
        counts.cloud_links += 1;
      } else {
        counts[d.tipo] = (counts[d.tipo] || 0) + 1;
      }
    }
    return counts;
  }, [summaryDocumentos]);

  const handleOpenCreate = useCallback(
    (tipo: TipoDocumento = 'presupuesto', contactoId?: string) => {
      setEditingDoc(null);
      setModalDefaultTipo(tipo);
      setModalDefaultContactoId(contactoId || (selectedContactoFilter !== 'todos' ? selectedContactoFilter : undefined));
      setIsModalOpen(true);
    },
    [selectedContactoFilter]
  );

  const handleOpenEdit = useCallback((doc: Documento) => {
    setEditingDoc(doc);
    setIsModalOpen(true);
  }, []);

  const handleOpenPreview = useCallback((doc: Documento) => {
    setPreviewDoc(doc);
    setIsPreviewOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => setIsModalOpen(false), []);
  const handleClosePreview = useCallback(() => setIsPreviewOpen(false), []);
  const handleCloseDelete = useCallback(() => setDeleteTarget(null), []);

  const handleUpdateEstado = useCallback(
    (id: string, estado: DocumentoEstadoCanonical) => {
      void updateEstado({ id, estado });
    },
    [updateEstado]
  );

  const handleOpenStorageFile = useCallback(
    async (storagePath: string, storageBucket: string) => {
      try {
        const signed = await getSignedStorageUrl(storagePath, storageBucket);
        if (!isMountedRef.current) return;
        if (!signed) {
          toastError('No se pudo obtener el enlace seguro del archivo adjunto.');
          return;
        }
        openExternalUrl(signed);
      } catch (err) {
        console.error('Error opening signed storage URL:', err);
        if (isMountedRef.current) {
          toastError('No se pudo abrir el archivo adjunto.');
        }
      }
    },
    [toastError]
  );

  // On-demand dynamic PDF download
  const handleDownloadPDF = useCallback(
    async (doc: Documento) => {
      setProcessingDocId(doc.id);
      try {
        const { fileName } = await downloadDocumentoPDF(doc);
        if (isMountedRef.current) {
          success(`PDF "${fileName}" descargado exitosamente.`);
        }
      } catch (err) {
        console.error('Error downloading PDF:', err);
        if (isMountedRef.current) {
          toastError('No se pudo generar el PDF del documento');
        }
      } finally {
        if (isMountedRef.current) {
          setProcessingDocId(null);
        }
      }
    },
    [success, toastError]
  );

  const handleExportZip = useCallback(async () => {
    if (summaryDocumentos.length === 0 && allDocumentos.length === 0) {
      info('No hay documentos para exportar');
      return;
    }
    setIsExportingZip(true);
    try {
      const fullDocs = await getDocumentosStorage().catch(() => allDocumentos);
      const exportList = fullDocs.length > 0 ? fullDocs : allDocumentos;
      if (exportList.length === 0) {
        if (isMountedRef.current) {
          info('No hay documentos para exportar');
        }
        return;
      }
      await exportAllDocumentsAsZip({
        documentos: exportList,
      });
      if (isMountedRef.current) {
        success('Archivo ZIP generado con todos los PDFs organizados por cliente.');
      }
    } catch (err) {
      console.error('Error exporting zip:', err);
      if (isMountedRef.current) {
        toastError('Error al generar el archivo ZIP');
      }
    } finally {
      if (isMountedRef.current) {
        setIsExportingZip(false);
      }
    }
  }, [summaryDocumentos.length, allDocumentos, info, success, toastError]);

  const handleDelete = useCallback((id: string, titulo: string) => {
    setDeleteTarget({ id, titulo });
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setIsDeletingDoc(true);
    try {
      await deleteDocumento(deleteTarget.id);
      if (isMountedRef.current) {
        setDeleteTarget(null);
      }
    } finally {
      if (isMountedRef.current) {
        setIsDeletingDoc(false);
      }
    }
  }, [deleteTarget, deleteDocumento]);

  const previewConvertHandler = canConvertDocToWon(activePreviewDoc) ? handleConvertirPresupuesto : undefined;

  return (
    <div className="space-y-3">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              Cotizaciones & Documentos
            </h1>
            <ColorBadge tone="muted" className="tabular-nums">
              {totalCount ?? allDocumentos.length} docs
            </ColorBadge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Export full ZIP */}
          <button
            onClick={handleExportZip}
            disabled={isExportingZip}
            className="px-2.5 py-1.5 rounded-md bg-raised hover:bg-surface-hover dark:bg-inset border border-line dark:border-line-strong text-xs font-medium text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Descargar todos los presupuestos en un archivo ZIP ordenado por cliente"
          >
            <Archive className="w-3.5 h-3.5 text-muted" />
            <span>{isExportingZip ? 'Generando ZIP...' : 'Descargar ZIP'}</span>
          </button>

          {/* New Quote Button */}
          <button
            onClick={() => handleOpenCreate('presupuesto')}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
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

      {/* Commercial Summary Cards */}
      <KpiGrid>
        <KpiCard
          label="Total Presupuestado"
          value={totalCotizadoText}
          subtext="cotizado"
          tone="sky"
          icon={<DollarSign />}
        />
        <KpiCard
          label="Aprobados"
          value={totalAprobadoText}
          subtext={`(${aprobadosCount})`}
          tone="emerald"
          icon={<CheckCircle2 />}
        />
        <KpiCard
          label="En Negociación"
          value={totalPendienteText}
          subtext={`(${pendientesCount})`}
          tone="amber"
          icon={<Send />}
        />
        <KpiCard
          label="Efectividad de Cierre"
          value={`${approvalRate}%`}
          subtext="aprobación"
          tone="indigo"
          icon={<FileText />}
        />
      </KpiGrid>

      {/* Filters Bar: Document Type + Client Selector + Search */}
      <div className="bg-surface border border-line rounded-lg p-2.5 space-y-2.5">
        {/* Document Type Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2 scrollbar-none border-b border-line">
          {TABS.map(tab => {
            const TabIcon = tab.icon;
            const isActive = selectedTab === tab.id;
            const count = tabCounts[tab.id] || 0;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedTab(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer border ${
                  isActive
                    ? 'bg-raised border-line-strong text-slate-900 dark:text-white shadow-2xs'
                    : 'border-transparent text-slate-600 dark:text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised/60'
                }`}
              >
                <TabIcon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-accent' : 'text-faint'}`} />
                <span>{tab.label}</span>
                <span className="text-3xs px-1.5 py-0.2 rounded bg-inset text-muted tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Secondary Filters: Client selector, Status & Search */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          {/* Client Filter Dropdown */}
          <div className="sm:col-span-4">
            <div className="relative">
              <User className="w-3.5 h-3.5 text-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
              <select
                value={selectedContactoFilter}
                onChange={e => setSelectedContactoFilter(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-inset border border-line dark:border-line-strong text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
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
              className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line dark:border-line-strong text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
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
              <Search className="w-3.5 h-3.5 text-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por título, nº documento o concepto..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-inset border border-line dark:border-line-strong text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Documents Grid / List */}
      {displayedDocumentos.length === 0 ? (
        <div className="p-6 text-center bg-surface border border-line rounded-lg">
          <div className="w-10 h-10 rounded-lg bg-inset border border-line text-muted flex items-center justify-center mx-auto mb-2.5">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            No se encontraron documentos
          </h3>
          <p className="text-xs text-slate-500 dark:text-muted max-w-sm mx-auto mb-3">
            {searchTerm || selectedContactoFilter !== 'todos' || selectedEstadoFilter !== 'todos'
              ? 'Prueba modificando los filtros de búsqueda o seleccionando otro cliente.'
              : 'Crea tu primera cotización comercial o adjunta un enlace para comenzar.'}
          </p>
          <button
            onClick={() => handleOpenCreate('presupuesto')}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear Cotización</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {displayedDocumentos.map(doc => (
            <DocumentoCard
              key={doc.id}
              doc={doc}
              cardHover={cardHover}
              canWrite={canWrite}
              canDeleteDoc={canDeleteRecord(doc.created_by)}
              canConvert={canConvertDocToWon(doc)}
              isProcessing={processingDocId === doc.id}
              onUpdateEstado={handleUpdateEstado}
              onOpenStorageFile={handleOpenStorageFile}
              onOpenPreview={handleOpenPreview}
              onOpenEdit={handleOpenEdit}
              onDelete={handleDelete}
              onConvertirPresupuesto={handleConvertirPresupuesto}
              onDownloadPDF={handleDownloadPDF}
            />
          ))}
        </div>
      )}

      {(displayedDocumentos.length > 0 || hasMore) && (
        <LoadMoreBar
          loadedCount={displayedDocumentos.length}
          totalCount={totalCount}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={loadMore}
          itemLabel="documentos"
        />
      )}

      {/* Creation / Edit Modal */}
      <DocumentoModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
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
        onClose={handleClosePreview}
        documento={activePreviewDoc}
        canWrite={canWrite}
        onConvertToWon={previewConvertHandler}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={handleCloseDelete}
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

