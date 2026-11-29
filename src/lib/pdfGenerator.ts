import { jsPDF } from 'jspdf';
import { Documento, DocumentoItem } from '../types/crm';
import { uploadToSupabaseStorage, StorageUploadResult } from './supabaseStorage';
import { saveFileToLocalPC, SaveLocalFileResult } from './localFileSystem';
import { formatCurrency } from './utils';
import { logger } from './logger';

export function generateDocumentoPDF(doc: Documento): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 18;
  let y = margin;

  // Header Banner Background
  pdf.setFillColor(15, 17, 23); // #0f1117 (Dark SYNTX)
  pdf.rect(0, 0, pageWidth, 38, 'F');

  // Orange accent strip
  pdf.setFillColor(217, 119, 54); // #d97736 (SYNTX Brand Orange)
  pdf.rect(0, 36, pageWidth, 2.5, 'F');

  // Brand Name
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.text('SYNTX', margin, 18);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(180, 185, 200);
  pdf.text('SOFTWARE & CLOUD SOLUTIONS • CRM HUB', margin, 24);
  pdf.text('contacto@syntx.dev • www.syntx.dev', margin, 29);

  // Document Type & Number (Right aligned in header)
  pdf.setTextColor(217, 119, 54);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  const docTypeLabel =
    doc.tipo === 'presupuesto'
      ? 'PRESUPUESTO / COTIZACIÓN'
      : doc.tipo === 'propuesta'
      ? 'PROPUESTA TÉCNICA'
      : doc.tipo === 'brief'
      ? 'BRIEF DE REQUERIMIENTOS'
      : doc.tipo === 'contrato'
      ? 'CONTRATO DE SERVICIOS'
      : doc.tipo === 'factura'
      ? 'FACTURA PROFORMA'
      : 'DOCUMENTO COMERCIAL';
  pdf.text(docTypeLabel, pageWidth - margin, 18, { align: 'right' });

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text(`Nº: ${doc.numero_documento}`, pageWidth - margin, 24, { align: 'right' });

  pdf.setTextColor(180, 185, 200);
  pdf.setFontSize(8);
  pdf.text(`Fecha Emisión: ${doc.fecha_emision}`, pageWidth - margin, 29, { align: 'right' });
  if (doc.fecha_vencimiento) {
    pdf.text(`Válido hasta: ${doc.fecha_vencimiento}`, pageWidth - margin, 33, { align: 'right' });
  }

  y = 48;

  // Title of the Document
  pdf.setTextColor(20, 24, 33);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text(doc.titulo, margin, y);
  y += 7;

  // Client and Project Info Box
  pdf.setFillColor(248, 249, 252);
  pdf.setDrawColor(225, 229, 238);
  pdf.roundedRect(margin, y, pageWidth - margin * 2, 26, 2, 2, 'FD');

  const col2X = margin + (pageWidth - margin * 2) / 2;

  // Col 1: Cliente
  pdf.setFontSize(7.5);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(120, 125, 140);
  pdf.text('CLIENTE / RECEPTOR:', margin + 4, y + 6);

  pdf.setFontSize(9.5);
  pdf.setTextColor(20, 24, 33);
  pdf.setFont('helvetica', 'bold');
  const clienteNombre = doc.contacto?.nombre || 'Cliente General';
  pdf.text(clienteNombre, margin + 4, y + 12);

  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(80, 85, 100);
  const clienteEmpresa = doc.contacto?.empresa ? `Empresa: ${doc.contacto.empresa}` : 'Sin empresa especificada';
  pdf.text(clienteEmpresa, margin + 4, y + 17);
  const clienteContacto = doc.contacto?.email || 'contacto@cliente.com';
  pdf.text(clienteContacto, margin + 4, y + 22);

  // Col 2: Proyecto / Estado
  pdf.setFontSize(7.5);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(120, 125, 140);
  pdf.text('PROYECTO & ESTADO:', col2X, y + 6);

  pdf.setFontSize(9.5);
  pdf.setTextColor(20, 24, 33);
  pdf.setFont('helvetica', 'bold');
  const proyectoNombre =
    doc.proyecto?.nombre ||
    doc.proyecto?.nombre_proyecto ||
    doc.negocio?.nombre_proyecto ||
    'Desarrollo de Software SYNTX';
  pdf.text(proyectoNombre, col2X, y + 12);

  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(80, 85, 100);
  pdf.text(`Moneda: ${doc.moneda || 'USD'}`, col2X, y + 17);
  pdf.text(`Estado: ${(doc.estado || 'Borrador').toUpperCase()}`, col2X, y + 22);

  y += 33;

  const maxContentY = pageHeight - 20;
  const ensureSpace = (neededHeight: number, onPageBreak?: () => void) => {
    if (y + neededHeight > maxContentY) {
      pdf.addPage();
      y = margin;
      onPageBreak?.();
    }
  };

  // Items Table (if items exist)
  if (doc.items && doc.items.length > 0) {
    const tableWidth = pageWidth - margin * 2;
    const colWidths = {
      num: 10,
      desc: tableWidth - 10 - 20 - 32 - 32,
      qty: 20,
      unit: 32,
      total: 32,
    };

    const drawTableHeader = () => {
      pdf.setFillColor(24, 27, 36);
      pdf.rect(margin, y, tableWidth, 7.5, 'F');

      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(255, 255, 255);

      let curX = margin + 2;
      pdf.text('#', curX, y + 5);
      curX += colWidths.num;
      pdf.text('DESCRIPCIÓN DEL SERVICIO / ENTREGABLE', curX, y + 5);
      curX += colWidths.desc;
      pdf.text('CANT.', curX + colWidths.qty - 4, y + 5, { align: 'right' });
      curX += colWidths.qty;
      pdf.text(`UNITARIO (${doc.moneda})`, curX + colWidths.unit - 4, y + 5, { align: 'right' });
      curX += colWidths.unit;
      pdf.text(`TOTAL (${doc.moneda})`, curX + colWidths.total - 4, y + 5, { align: 'right' });

      y += 7.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
    };

    ensureSpace(16);
    drawTableHeader();

    // Table Rows
    doc.items.forEach((item: DocumentoItem, index: number) => {
      ensureSpace(8, drawTableHeader);

      const isEven = index % 2 === 0;
      if (isEven) {
        pdf.setFillColor(252, 252, 254);
        pdf.rect(margin, y, tableWidth, 8, 'F');
      }
      pdf.setDrawColor(235, 238, 245);
      pdf.line(margin, y + 8, margin + tableWidth, y + 8);

      pdf.setTextColor(40, 44, 55);

      let rowX = margin + 2;
      pdf.text(String(index + 1), rowX, y + 5.5);
      rowX += colWidths.num;

      // Truncate description if too long
      const maxDescLen = 58;
      const descText = item.descripcion.length > maxDescLen ? item.descripcion.slice(0, maxDescLen) + '...' : item.descripcion;
      pdf.text(descText, rowX, y + 5.5);
      rowX += colWidths.desc;

      pdf.text(String(item.cantidad), rowX + colWidths.qty - 4, y + 5.5, { align: 'right' });
      rowX += colWidths.qty;

      const docCurrency = doc.moneda || 'USD';
      pdf.text(
        formatCurrency(item.precio_unitario, docCurrency),
        rowX + colWidths.unit - 4,
        y + 5.5,
        { align: 'right' }
      );
      rowX += colWidths.unit;

      const itemTotal = item.total || item.cantidad * item.precio_unitario;
      pdf.setFont('helvetica', 'bold');
      pdf.text(
        formatCurrency(itemTotal, docCurrency),
        rowX + colWidths.total - 4,
        y + 5.5,
        { align: 'right' }
      );
      pdf.setFont('helvetica', 'normal');

      y += 8;
    });

    y += 4;

    // Totals Box
    const totalsBoxHeight = doc.descuento_porcentaje ? 28 : 20;
    ensureSpace(totalsBoxHeight + 6);
    const docCurrency = doc.moneda || 'USD';
    const totalsBoxWidth = 75;
    const totalsBoxX = pageWidth - margin - totalsBoxWidth;

    pdf.setFillColor(248, 249, 252);
    pdf.setDrawColor(225, 229, 238);
    pdf.roundedRect(totalsBoxX, y, totalsBoxWidth, totalsBoxHeight, 2, 2, 'FD');

    let totalRowY = y + 5.5;
    pdf.setFontSize(8);
    pdf.setTextColor(100, 105, 120);
    pdf.text('Subtotal:', totalsBoxX + 4, totalRowY);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(30, 35, 45);
    pdf.text(
      `${formatCurrency(doc.subtotal || doc.total || 0, docCurrency)} ${docCurrency}`,
      totalsBoxX + totalsBoxWidth - 4,
      totalRowY,
      { align: 'right' }
    );
    pdf.setFont('helvetica', 'normal');

    if (doc.descuento_porcentaje) {
      totalRowY += 6;
      pdf.setTextColor(220, 38, 38);
      pdf.text(`Descuento (${doc.descuento_porcentaje}%):`, totalsBoxX + 4, totalRowY);
      const discountAmount = ((doc.subtotal || doc.total || 0) * doc.descuento_porcentaje) / 100;
      pdf.text(
        `-${formatCurrency(discountAmount, docCurrency)}`,
        totalsBoxX + totalsBoxWidth - 4,
        totalRowY,
        { align: 'right' }
      );
    }

    totalRowY += 7;
    pdf.setFillColor(255, 85, 0);
    pdf.rect(totalsBoxX, totalRowY - 4.5, totalsBoxWidth, 8, 'F');

    pdf.setFontSize(9.5);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(255, 255, 255);
    pdf.text('TOTAL FINAL:', totalsBoxX + 4, totalRowY + 1);
    pdf.text(
      `${formatCurrency(doc.total || 0, docCurrency)} ${docCurrency}`,
      totalsBoxX + totalsBoxWidth - 4,
      totalRowY + 1,
      { align: 'right' }
    );

    y += (doc.descuento_porcentaje ? 34 : 26);
  } else if (doc.url_externa) {
    ensureSpace(26);
    // External link info box
    pdf.setFillColor(240, 245, 255);
    pdf.setDrawColor(180, 205, 255);
    pdf.roundedRect(margin, y, pageWidth - margin * 2, 20, 2, 2, 'FD');

    pdf.setFontSize(8.5);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(30, 80, 200);
    pdf.text(`ENLACE VINCULADO (${(doc.servicio_cloud || 'Supabase Storage').toUpperCase()}):`, margin + 4, y + 6);

    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(60, 70, 90);
    pdf.text(doc.url_externa, margin + 4, y + 13);

    y += 26;
  }

  // Notes & Terms
  if (doc.notas || doc.terminos_condiciones) {
    if (doc.notas) {
      ensureSpace(12);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(120, 125, 140);
      pdf.text('ALCANCE & NOTAS TÉCNICAS:', margin, y);
      y += 4.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(50, 55, 70);
      const splitNotas = pdf.splitTextToSize(doc.notas, pageWidth - margin * 2) as string[];
      splitNotas.forEach(line => {
        ensureSpace(5);
        pdf.text(line, margin, y);
        y += 4.5;
      });
      y += 4;
    }

    if (doc.terminos_condiciones) {
      ensureSpace(12);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(120, 125, 140);
      pdf.text('TÉRMINOS Y CONDICIONES COMERCIALES:', margin, y);
      y += 4.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(70, 75, 90);
      const splitTerms = pdf.splitTextToSize(doc.terminos_condiciones, pageWidth - margin * 2) as string[];
      splitTerms.forEach(line => {
        ensureSpace(4.5);
        pdf.text(line, margin, y);
        y += 4;
      });
      y += 4;
    }
  }

  // Sign-off / Signature section
  ensureSpace(26);
  const signY = Math.max(y + 6, pageHeight - 38);
  pdf.setDrawColor(210, 215, 225);
  pdf.line(margin, signY, margin + 65, signY);
  pdf.line(pageWidth - margin - 65, signY, pageWidth - margin, signY);

  pdf.setFontSize(7.5);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(80, 85, 100);
  pdf.text('Por SYNTX Software Solutions', margin, signY + 4.5);
  pdf.text('Firma y Aceptación de Cliente', pageWidth - margin - 65, signY + 4.5);

  pdf.setFontSize(7);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(140, 145, 160);
  pdf.text('Dirección de Operaciones & Tech Lead', margin, signY + 8.5);
  pdf.text('Fecha: ____ / ____ / ________', pageWidth - margin - 65, signY + 8.5);

  // Footer rendered across every page with real total page count
  const totalPages = pdf.getNumberOfPages();
  const dateLabel = new Date().toLocaleDateString('es-ES');
  for (let page = 1; page <= totalPages; page++) {
    pdf.setPage(page);
    pdf.setFillColor(15, 17, 23);
    pdf.rect(0, pageHeight - 12, pageWidth, 12, 'F');
    pdf.setFontSize(7);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(160, 165, 180);
    pdf.text(
      'SYNTX CRM • Documento almacenado en Supabase Storage y organizado por cliente.',
      margin,
      pageHeight - 5
    );
    pdf.text(
      `Pág. ${page} / ${totalPages} • ${dateLabel}`,
      pageWidth - margin,
      pageHeight - 5,
      { align: 'right' }
    );
  }

  return pdf;
}

export function generateDocumentoPDFBlob(doc: Documento): Blob {
  const pdf = generateDocumentoPDF(doc);
  return pdf.output('blob');
}

export function getDocumentoStandardFileName(doc: Documento): string {
  const num = (doc.numero_documento || 'DOC').replace(/[^a-zA-Z0-9_-]/g, '');
  const tipo = doc.tipo || 'documento';
  const cleanTitle = (doc.titulo || 'documento')
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .substring(0, 40);
  return `${tipo.toUpperCase()}_${num}_${cleanTitle}.pdf`;
}

/**
 * High level workflow:
 * 1. Generates fresh PDF Blob in-memory directly from structured database data (Zero Storage Cost)
 * 2. Saves to local PC in organized client folder structure (or browser download)
 * 3. Optionally uploads to Supabase Storage only if explicitly requested
 */
export async function generateAndSaveDocumentoPDF(
  doc: Documento,
  options: {
    saveToSupabase?: boolean;
    saveToLocalPC?: boolean;
    autoDownloadFallback?: boolean;
  } = {}
): Promise<{
  blob: Blob;
  fileName: string;
  storageResult?: StorageUploadResult;
  localResult?: SaveLocalFileResult;
}> {
  const blob = generateDocumentoPDFBlob(doc);
  const fileName = getDocumentoStandardFileName(doc);
  const contactoNombre = doc.contacto?.nombre || 'Sin_Cliente';
  const proyectoNombre = doc.negocio?.nombre_proyecto || 'General';

  let storageResult: StorageUploadResult | undefined;
  let localResult: SaveLocalFileResult | undefined;

  // 1. Supabase Storage upload (Optional)
  if (options.saveToSupabase === true) {
    try {
      storageResult = await uploadToSupabaseStorage({
        file: blob,
        fileName,
        contactoNombre,
        proyectoNombre,
        contentType: 'application/pdf',
      });
    } catch (err) {
      logger.warn('pdfGenerator', 'Could not upload PDF to Supabase Storage', err);
    }
  }

  // 2. Local PC save with client folder structure
  if (options.saveToLocalPC !== false) {
    try {
      localResult = await saveFileToLocalPC({
        blob,
        fileName,
        contactoNombre,
        proyectoNombre,
        autoDownloadFallback: options.autoDownloadFallback ?? true,
      });
    } catch (err) {
      logger.warn('pdfGenerator', 'Could not save PDF to local PC folder', err);
    }
  }

  return {
    blob,
    fileName,
    storageResult,
    localResult,
  };
}

export async function downloadDocumentoPDF(doc: Documento) {
  const { blob, fileName, localResult } = await generateAndSaveDocumentoPDF(doc, {
    saveToSupabase: false, // Zero storage consumption: generated dynamically
    saveToLocalPC: true,
    autoDownloadFallback: true,
  });
  return { blob, fileName, localResult };
}

export function printDocumento(doc: Documento) {
  const pdf = generateDocumentoPDF(doc);
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const safeFileName = `${(doc.titulo || 'documento').replace(/[^a-z0-9-_]+/gi, '_')}.pdf`;

  const triggerDownloadFallback = () => {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = safeFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  let iframe: HTMLIFrameElement | null = null;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let cleaned = false;

  const performCleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (iframe?.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
    URL.revokeObjectURL(blobUrl);
  };

  const scheduleCleanup = (delayMs = 60_000) => {
    if (cleaned) return;
    if (cleanupTimer) clearTimeout(cleanupTimer);
    cleanupTimer = setTimeout(performCleanup, delayMs);
  };

  try {
    iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = blobUrl;

    // Guarantee cleanup even if neither onload nor onerror fires
    fallbackTimer = setTimeout(performCleanup, 120_000);

    iframe.onload = () => {
      try {
        iframe?.contentWindow?.focus();
        iframe?.contentWindow?.print();
      } catch {
        triggerDownloadFallback();
      } finally {
        scheduleCleanup(60_000);
      }
    };

    iframe.onerror = () => {
      try {
        triggerDownloadFallback();
      } finally {
        scheduleCleanup(5_000);
      }
    };

    document.body.appendChild(iframe);
  } catch {
    try {
      triggerDownloadFallback();
    } finally {
      scheduleCleanup(5_000);
    }
  }
}
