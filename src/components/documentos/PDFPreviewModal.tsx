import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Documento, DocumentoItem } from '../../types/crm';
import { downloadDocumentoPDF, printDocumento } from '../../lib/pdfGenerator';
import { getSignedStorageUrl } from '../../lib/supabaseStorage';
import { formatCurrency, openExternalUrl } from '../../lib/utils';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { getDocumentoEstadoLabel } from '../../lib/documentMetrics';
import { X, Download, Printer, FileText, ExternalLink, Trophy, Lock, AlertTriangle } from 'lucide-react';

interface PDFPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  documento: Documento | null;
  onConvertToWon?: (doc: Documento) => void;
  canWrite?: boolean;
}

export const PDFPreviewModal = React.memo(function PDFPreviewModal({
  isOpen,
  onClose,
  documento,
  onConvertToWon,
  canWrite = true,
}: PDFPreviewModalProps) {
  if (!isOpen || !documento) return null;
  return (
    <PDFPreviewModalContent
      key={documento.id}
      onClose={onClose}
      documento={documento}
      onConvertToWon={onConvertToWon}
      canWrite={canWrite}
    />
  );
});

function PDFPreviewModalContent({
  onClose,
  documento,
  onConvertToWon,
  canWrite = true,
}: Omit<PDFPreviewModalProps, 'isOpen' | 'documento'> & { documento: Documento }) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isOpeningStorage, setIsOpeningStorage] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  const docCurrency = documento.moneda || 'USD';

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleDownload = useCallback(async () => {
    if (isDownloading) return;
    setActionError(null);
    setIsDownloading(true);
    try {
      const result = await downloadDocumentoPDF(documento);
      if (isMountedRef.current && result?.localResult && !result.localResult.savedLocally && result.localResult.error) {
        setActionError(result.localResult.error);
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        setActionError(err instanceof Error ? err.message : 'No se pudo generar el PDF para descarga.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsDownloading(false);
      }
    }
  }, [documento, isDownloading]);

  const handlePrint = useCallback(() => {
    setActionError(null);
    try {
      printDocumento(documento);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'No se pudo abrir la vista de impresión.');
    }
  }, [documento]);

  const handleOpenStorageFile = useCallback(async () => {
    if (!documento.storage_path || isOpeningStorage) return;
    setActionError(null);
    setIsOpeningStorage(true);
    try {
      const signed = await getSignedStorageUrl(
        documento.storage_path,
        documento.storage_bucket || 'documentos'
      );
      if (!isMountedRef.current) return;
      if (!signed) {
        setActionError('No se pudo obtener el enlace seguro del archivo adjunto.');
        return;
      }
      openExternalUrl(signed);
    } catch (err: unknown) {
      if (isMountedRef.current) {
        setActionError(err instanceof Error ? err.message : 'No se pudo abrir el archivo adjunto.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsOpeningStorage(false);
      }
    }
  }, [documento.storage_path, documento.storage_bucket, isOpeningStorage]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/75 dark:bg-black/85 backdrop-blur-xs">
      <div
        id="pdf-preview-modal-dialog"
        className="w-full max-w-3xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Top bar */}
        <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-3 bg-inset dark:bg-page">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-raised flex items-center justify-center border border-line text-accent shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{documento.titulo}</h2>
                <span className="px-2 py-0.5 rounded bg-raised text-2xs text-accent font-medium border border-line tabular-nums">
                  {documento.numero_documento}
                </span>
              </div>
              <p className="text-2xs text-slate-500 dark:text-muted">
                Vista previa del documento y exportación en PDF.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onConvertToWon &&
              ['presupuesto', 'propuesta'].includes(documento.tipo) &&
              Boolean(documento.negocio_id) &&
              documento.negocio?.etapa !== 'ganado' &&
              documento.negocio?.etapa !== 'perdido' &&
              documento.negocio?.pipeline !== 'desarrollo' &&
              !documento.proyecto_id &&
              !documento.proyecto && (
              <button
                onClick={() => onConvertToWon(documento)}
                disabled={!canWrite}
                className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Convertir presupuesto en Negocio Ganado'}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Ganar Negocio</span>
              </button>
            )}
            <button
              onClick={handlePrint}
              className="px-2.5 py-1.5 rounded-md bg-surface hover:bg-raised dark:bg-inset dark:hover:bg-surface-hover text-slate-700 hover:text-slate-900 dark:text-zinc-200 dark:hover:text-white border border-line dark:border-line-strong text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir</span>
            </button>
            <button
              onClick={() => void handleDownload()}
              disabled={isDownloading}
              className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? 'Generando...' : 'Descargar PDF'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-faint hover:text-slate-700 dark:hover:text-white rounded-md hover:bg-surface-hover dark:hover:bg-inset transition-colors ml-0.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {actionError && (
          <div className="px-4 py-2 bg-rose-500/10 border-b border-rose-500/25 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* PDF Document Preview Canvas / Sheet */}
        <div className="flex-1 overflow-y-auto p-3.5 bg-raised dark:bg-page flex justify-center">
          <div className="w-full max-w-2xl bg-zinc-50 text-zinc-900 rounded-lg shadow-lg p-4 border border-zinc-200 font-sans space-y-4">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-zinc-200 pb-5">
              <div>
                <div className="text-2xl font-black tracking-tight text-zinc-900 flex items-center gap-2">
                  <span className="text-accent-500">SYNTX</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-zinc-900 text-white font-normal">
                    CRM Hub
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  SOFTWARE & CLOUD SOLUTIONS • www.syntx.dev
                </p>
                <p className="text-xs text-zinc-500 ">contacto@syntx.dev</p>
              </div>

              <div className="text-right tabular-nums">
                <span className="text-xs font-bold text-accent block">
                  {documento.tipo.toUpperCase()}
                </span>
                <span className="text-base font-bold text-zinc-900 block">
                  {documento.numero_documento}
                </span>
                <span className="text-xs text-zinc-500 block mt-1">
                  Fecha: {documento.fecha_emision}
                </span>
                {documento.fecha_vencimiento && (
                  <span className="text-xs text-zinc-500 block">
                    Vencimiento: {documento.fecha_vencimiento}
                  </span>
                )}
              </div>
            </div>

            {/* Document Title */}
            <div>
              <h3 className="text-lg font-bold text-zinc-900">{documento.titulo}</h3>
            </div>

            {/* Client & Deal Info */}
            <div className="grid grid-cols-2 gap-4 bg-zinc-50 p-4 rounded-lg border border-zinc-200">
              <div>
                <span className="text-2xs font-bold text-zinc-400 block">
                  Cliente / Destinatario:
                </span>
                <span className="text-sm font-bold text-zinc-800 block mt-0.5">
                  {documento.contacto?.nombre || 'Cliente General'}
                </span>
                {documento.contacto?.empresa && (
                  <span className="text-xs text-zinc-600 block">
                    {documento.contacto.empresa}
                  </span>
                )}
                {documento.contacto?.email && (
                  <span className="text-xs text-zinc-500 block">
                    {documento.contacto.email}
                  </span>
                )}
              </div>

              <div>
                <span className="text-2xs font-bold text-zinc-400 block">
                  Proyecto & Estado:
                </span>
                <span className="text-sm font-bold text-zinc-800 block mt-0.5">
                  {documento.negocio?.nombre_proyecto || 'Desarrollo de Software SYNTX'}
                </span>
                <span className="text-xs text-zinc-600 block">
                  Moneda: {documento.moneda}
                </span>
                <span className="text-xs font-semibold text-emerald-600 block capitalize">
                  Estado: {getDocumentoEstadoLabel(documento.estado)}
                </span>
              </div>
            </div>

            {/* Items Table */}
            {documento.items && documento.items.length > 0 && (
              <div className="border border-zinc-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-white text-2xs">
                    <tr>
                      <th className="py-2.5 px-3 w-10">#</th>
                      <th className="py-2.5 px-3">Descripción</th>
                      <th className="py-2.5 px-3 text-right w-16">Cant.</th>
                      <th className="py-2.5 px-3 text-right w-24">Precio ({documento.moneda})</th>
                      <th className="py-2.5 px-3 text-right w-24">Total ({documento.moneda})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 text-zinc-800">
                    {documento.items.map((it: DocumentoItem, idx: number) => (
                      <tr key={it.id || idx} className={idx % 2 === 0 ? 'bg-zinc-50' : 'bg-zinc-100/80'}>
                        <td className="py-2 px-3 text-zinc-400 tabular-nums">{idx + 1}</td>
                        <td className="py-2 px-3 font-medium">{it.descripcion}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{it.cantidad}</td>
                        <td className="py-2 px-3 text-right tabular-nums">
                          {formatCurrency(it.precio_unitario, docCurrency)}
                        </td>
                        <td className="py-2 px-3 text-right font-bold tabular-nums">
                          {formatCurrency(it.total || it.cantidad * it.precio_unitario, docCurrency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Private Supabase Storage attachment */}
            {documento.storage_path && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Archivo Adjunto en Storage Privado ({documento.storage_bucket || 'documentos'})</span>
                  </span>
                  <span className="text-xs text-emerald-700 truncate block max-w-md mt-0.5">
                    {documento.archivo_nombre || documento.storage_path}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleOpenStorageFile()}
                  disabled={isOpeningStorage}
                  className="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-semibold flex items-center gap-1 hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <span>{isOpeningStorage ? 'Abriendo...' : 'Abrir Archivo'}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* External URL if Cloud link */}
            {documento.url_externa && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-blue-900 block">
                    Enlace Cloud Vinculado ({documento.servicio_cloud || 'Enlace Externo'})
                  </span>
                  <span className="text-xs text-blue-700 truncate block max-w-md">
                    {documento.url_externa}
                  </span>
                </div>
                <SafeExternalLink
                  href={documento.url_externa}
                  className="px-3 py-1 bg-blue-600 text-white rounded text-xs font-semibold flex items-center gap-1 hover:bg-blue-700 transition-colors"
                >
                  <span>Abrir</span>
                  <ExternalLink className="w-3 h-3" />
                </SafeExternalLink>
              </div>
            )}

            {/* Totals Section */}
            {documento.items && documento.items.length > 0 && (
              <div className="flex justify-end">
                <div className="w-64 bg-zinc-50 border border-zinc-200 rounded-md p-3 space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal:</span>
                    <span className="font-semibold">
                      {formatCurrency(documento.subtotal || documento.total || 0, docCurrency)}
                    </span>
                  </div>

                  {Boolean(documento.descuento_porcentaje) && (
                    <div className="flex justify-between text-rose-600">
                      <span>Descuento ({documento.descuento_porcentaje}%):</span>
                      <span>
                        -{formatCurrency(
                          ((documento.subtotal || documento.total || 0) * (documento.descuento_porcentaje || 0)) / 100,
                          docCurrency
                        )}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-zinc-200 flex justify-between text-sm font-bold text-zinc-900">
                    <span>TOTAL:</span>
                    <span className="text-accent">
                      {formatCurrency(documento.total || 0, docCurrency)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Notes & Terms */}
            {(documento.notas || documento.terminos_condiciones) && (
              <div className="space-y-3 pt-3 border-t border-zinc-200 text-xs">
                {documento.notas && (
                  <div>
                    <span className="font-bold text-zinc-700 block mb-0.5">Notas & Alcance:</span>
                    <p className="text-zinc-600 leading-relaxed whitespace-pre-wrap">{documento.notas}</p>
                  </div>
                )}
                {documento.terminos_condiciones && (
                  <div>
                    <span className="font-bold text-zinc-700 block mb-0.5">Términos y Condiciones:</span>
                    <p className="text-zinc-500 text-2xs leading-relaxed whitespace-pre-wrap">
                      {documento.terminos_condiciones}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Signature row */}
            <div className="pt-8 grid grid-cols-2 gap-6 text-center text-xs text-zinc-400">
              <div className="border-t border-zinc-300 pt-2">
                <span className="font-bold text-zinc-700 block">SYNTX Software Solutions</span>
                <span className="text-2xs">Emisión y Validación Técnica</span>
              </div>
              <div className="border-t border-zinc-300 pt-2">
                <span className="font-bold text-zinc-700 block">Aceptación de Cliente</span>
                <span className="text-2xs">Firma / Conformidad</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
