import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Documento } from '../../types/crm';
import { generateDocumentoPDF, printDocumento } from '../pdfGenerator';

function makeDocumento(itemCount: number): Documento {
  const items = Array.from({ length: itemCount }, (_, i) => ({
    id: `item-${i + 1}`,
    descripcion: `Módulo de servicio técnico #${i + 1}`,
    cantidad: 1,
    precio_unitario: 250,
    total: 250,
  }));

  return {
    id: 'doc-1',
    created_at: '2026-11-18T10:00:00Z',
    tipo: 'presupuesto',
    numero_documento: 'COT-2026-999',
    titulo: 'Presupuesto Multi-Página',
    contacto_id: 'c-1',
    negocio_id: 'n-1',
    contacto: {
      id: 'c-1',
      nombre: 'Laura Gómez',
      email: 'laura@acme.com',
      empresa: 'Acme Corp',
      created_at: '2026-11-01T10:00:00Z',
    },
    negocio: {
      id: 'n-1',
      nombre_proyecto: 'Plataforma Cloud',
      etapa: 'propuesta_presupuesto',
      valor: itemCount * 250,
      created_at: '2026-11-01T10:00:00Z',
    },
    fecha_emision: '2026-11-18',
    fecha_vencimiento: '2026-12-03',
    moneda: 'USD',
    subtotal: itemCount * 250,
    total: itemCount * 250,
    items,
    notas: 'Alcance extendido del proyecto con pruebas automatizadas.',
    terminos_condiciones: '50% anticipo, 50% entrega final.',
    estado: 'borrador',
  };
}

describe('V2-A8: pdfGenerator pagination & iframe/ObjectURL cleanup', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('adds pages automatically for long item lists and writes real Pág. X / Y footers', () => {
    const shortPdf = generateDocumentoPDF(makeDocumento(2));
    expect(shortPdf.getNumberOfPages()).toBe(1);

    const longPdf = generateDocumentoPDF(makeDocumento(40));
    const totalPages = longPdf.getNumberOfPages();

    expect(totalPages).toBeGreaterThan(1);

    const pagesRecord = (longPdf as unknown as { internal: { pages: Record<number, string[]> } }).internal.pages;
    for (let page = 1; page <= totalPages; page++) {
      const pageStream = (pagesRecord[page] || []).join('\n');
      expect(pageStream).toContain(`${page} / ${totalPages}`);
    }
  });

  it('cleans up iframe and revokes blobUrl on onload and on safety timeout when onload never fires', () => {
    vi.useFakeTimers();

    const createUrlMock = vi.fn(() => 'blob:http://localhost:3000/fake-pdf');
    const revokeUrlMock = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createUrlMock,
      revokeObjectURL: revokeUrlMock,
    });

    // Case 1: onload fires normally -> cleaned up after 60s
    printDocumento(makeDocumento(2));
    let iframe = document.querySelector('iframe');
    expect(iframe).toBeTruthy();

    iframe!.onload?.(new Event('load'));
    vi.advanceTimersByTime(60_000);

    expect(document.querySelector('iframe')).toBeNull();
    expect(revokeUrlMock).toHaveBeenCalledWith('blob:http://localhost:3000/fake-pdf');

    // Case 2: onload/onerror never fires -> safety fallback timer cleans up after 120s
    revokeUrlMock.mockClear();
    printDocumento(makeDocumento(2));
    iframe = document.querySelector('iframe');
    expect(iframe).toBeTruthy();

    vi.advanceTimersByTime(120_000);
    expect(document.querySelector('iframe')).toBeNull();
    expect(revokeUrlMock).toHaveBeenCalledWith('blob:http://localhost:3000/fake-pdf');

    vi.unstubAllGlobals();
  });

  it('uses doc.proyecto.nombre in PDF output for development project documents (INC-04)', () => {
    const devDoc: Documento = {
      ...makeDocumento(1),
      negocio: undefined,
      negocio_id: null,
      proyecto_id: 'proj-dev-1',
      proyecto: {
        id: 'proj-dev-1',
        nombre: 'Portal Delivery SYNTX',
        nombre_proyecto: 'Portal Delivery Compat',
        etapa: 'desarrollo',
        created_at: '2026-11-01T10:00:00Z',
      },
    };

    const pdf = generateDocumentoPDF(devDoc);
    const pagesRecord = (pdf as unknown as { internal: { pages: Record<number, string[]> } }).internal.pages;
    const firstPageStream = (pagesRecord[1] || []).join('\n');
    expect(firstPageStream).toContain('Portal Delivery SYNTX');
  });
});
