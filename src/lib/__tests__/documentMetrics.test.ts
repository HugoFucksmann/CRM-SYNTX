import { describe, it, expect } from 'vitest';
import {
  normalizeDocumentoEstado,
  isDocumentoAprobado,
  getDocumentoEstadoLabel,
  filterActiveTasks,
  calculateTaskCompletionRate,
  groupAmountsByCurrency,
  formatGroupedCurrencyTotals,
  isCotizacionDocument,
  calculateDocumentMetrics,
} from '../documentMetrics';

describe('documentMetrics helpers (D-04.1..D-04.4)', () => {
  it('normalizes legacy "aceptado" state into canonical "aprobado" (D-04.1)', () => {
    expect(normalizeDocumentoEstado('aceptado')).toBe('aprobado');
    expect(normalizeDocumentoEstado(' ACEPTADO ')).toBe('aprobado');
    expect(normalizeDocumentoEstado('aprobado')).toBe('aprobado');
    expect(normalizeDocumentoEstado('enviado')).toBe('enviado');
    expect(normalizeDocumentoEstado('rechazado')).toBe('rechazado');
    expect(normalizeDocumentoEstado(undefined)).toBe('borrador');

    expect(isDocumentoAprobado('aceptado')).toBe(true);
    expect(isDocumentoAprobado('aprobado')).toBe(true);
    expect(isDocumentoAprobado('enviado')).toBe(false);

    expect(getDocumentoEstadoLabel('aceptado')).toBe('Aprobado');
    expect(getDocumentoEstadoLabel('aprobado')).toBe('Aprobado');
    expect(getDocumentoEstadoLabel('rechazado')).toBe('Rechazado');
  });

  it('groups amounts by currency without mixing USD, EUR, and ARS (D-04.3)', () => {
    const grouped = groupAmountsByCurrency([
      { amount: 1200, currency: 'usd' },
      { amount: 800, currency: 'USD' },
      { amount: 500, currency: 'EUR' },
      { amount: 150000, currency: 'ARS' },
      { amount: null, currency: 'USD' },
    ]);

    expect(grouped).toEqual([
      { currency: 'USD', total: 2000 },
      { currency: 'EUR', total: 500 },
      { currency: 'ARS', total: 150000 },
    ]);

    const formatted = formatGroupedCurrencyTotals([
      { amount: 2000, currency: 'USD' },
      { amount: 500, currency: 'EUR' },
    ]);
    expect(formatted).toContain('·');
    expect(formatted).toContain('2');
    expect(formatted).toContain('500');
  });

  it('excludes cancelled tasks from active task pool and completion rate denominator (D-04.4)', () => {
    const tasks = [
      { id: 't1', estado: 'completada' },
      { id: 't2', estado: 'pendiente' },
      { id: 't3', estado: 'cancelada' },
      { id: 't4', estado: 'cancelada' },
    ];

    const active = filterActiveTasks(tasks);
    expect(active.map(t => t.id)).toEqual(['t1', 't2']);
    expect(calculateTaskCompletionRate(tasks)).toBe(50);
    expect(calculateTaskCompletionRate([{ estado: 'cancelada' }])).toBe(0);
  });

  it('includes only presupuesto + propuesta in quoted totals and computes consistent approval rate (D-04.2)', () => {
    expect(isCotizacionDocument({ tipo: 'presupuesto' })).toBe(true);
    expect(isCotizacionDocument({ tipo: 'propuesta' })).toBe(true);
    expect(isCotizacionDocument({ tipo: 'factura' })).toBe(false);
    expect(isCotizacionDocument({ tipo: 'contrato' })).toBe(false);
    expect(isCotizacionDocument({ tipo: 'brief' })).toBe(false);
    expect(isCotizacionDocument({ tipo: 'enlace' })).toBe(false);

    const summary = calculateDocumentMetrics([
      { tipo: 'presupuesto', estado: 'aceptado', total: 2000, moneda: 'USD' },
      { tipo: 'propuesta', estado: 'enviado', total: 1000, moneda: 'EUR' },
      { tipo: 'factura', estado: 'aprobado', total: 5000, moneda: 'USD' },
      { tipo: 'contrato', estado: 'aprobado', total: 9000, moneda: 'USD' },
      { tipo: 'enlace', estado: 'borrador', total: 0, moneda: 'USD' },
    ]);

    expect(summary.totalDocumentos).toBe(5);
    expect(summary.cotizacionesCount).toBe(2);
    expect(summary.aprobadosCount).toBe(1);
    expect(summary.pendientesCount).toBe(1);
    expect(summary.cloudLinksCount).toBe(1);
    expect(summary.totalCotizado).toBe(3000);
    expect(summary.totalAprobado).toBe(2000);
    expect(summary.approvalRate).toBe(50);
    expect(summary.totalCotizadoText).toContain('·');
    expect(summary.totalCotizadoText).toContain('2');
    expect(summary.totalCotizadoText).toContain('1');
    expect(summary.totalAprobadoText).not.toContain('5');
    expect(summary.totalAprobadoText).not.toContain('9');
  });
});
