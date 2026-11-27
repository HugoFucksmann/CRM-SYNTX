import { formatCurrencyTotals } from './utils';

export type DocumentoEstadoCanonical = 'borrador' | 'enviado' | 'aprobado' | 'rechazado';

const ESTADO_LABELS: Record<DocumentoEstadoCanonical, string> = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
};

export function normalizeDocumentoEstado(estado?: string | null): DocumentoEstadoCanonical {
  const normalized = (estado || '').trim().toLowerCase();
  if (normalized === 'aceptado' || normalized === 'aprobado') return 'aprobado';
  if (normalized === 'enviado') return 'enviado';
  if (normalized === 'rechazado') return 'rechazado';
  return 'borrador';
}

export function isDocumentoAprobado(estado?: string | null): boolean {
  return normalizeDocumentoEstado(estado) === 'aprobado';
}

export function getDocumentoEstadoLabel(estado?: string | null): string {
  return ESTADO_LABELS[normalizeDocumentoEstado(estado)];
}

export function filterActiveTasks<T extends { estado?: string | null }>(tasks: T[]): T[] {
  return tasks.filter(t => t.estado !== 'cancelada');
}

export function calculateTaskCompletionRate(tasks: Array<{ estado?: string | null }>): number {
  const active = filterActiveTasks(tasks);
  if (active.length === 0) return 0;
  const completed = active.filter(t => t.estado === 'completada').length;
  return Math.round((completed / active.length) * 100);
}

export interface CurrencyEntry {
  amount: number | null | undefined;
  currency?: string | null;
}

export function groupAmountsByCurrency(
  entries: CurrencyEntry[],
  defaultCurrency: string = 'USD'
): Array<{ currency: string; total: number }> {
  const totalsByCurrency = new Map<string, number>();

  for (const entry of entries) {
    const val = Number(entry.amount) || 0;
    const curr = (entry.currency || defaultCurrency || 'USD').toUpperCase();
    totalsByCurrency.set(curr, (totalsByCurrency.get(curr) || 0) + val);
  }

  return Array.from(totalsByCurrency.entries()).map(([currency, total]) => ({
    currency,
    total,
  }));
}

export function formatGroupedCurrencyTotals(
  entries: CurrencyEntry[],
  defaultCurrency: string = 'USD'
): string {
  return formatCurrencyTotals(entries, defaultCurrency);
}

export const COTIZACION_DOCUMENT_TYPES = ['presupuesto', 'propuesta'] as const;

export interface DocumentMetricInput {
  tipo?: string | null;
  estado?: string | null;
  total?: number | null;
  moneda?: string | null;
}

export interface DocumentMetricsSummary {
  totalDocumentos: number;
  cotizacionesCount: number;
  aprobadosCount: number;
  pendientesCount: number;
  cloudLinksCount: number;
  totalCotizado: number;
  totalAprobado: number;
  totalCotizadoText: string;
  totalAprobadoText: string;
  totalPendienteText: string;
  approvalRate: number;
}

export function isCotizacionDocument(doc: Pick<DocumentMetricInput, 'tipo'>): boolean {
  const tipo = (doc.tipo || '').trim().toLowerCase();
  return tipo === 'presupuesto' || tipo === 'propuesta';
}

export function calculateDocumentMetrics(
  docs: DocumentMetricInput[],
  defaultCurrency: string = 'USD'
): DocumentMetricsSummary {
  const cotizaciones = docs.filter(isCotizacionDocument);
  const aprobados = cotizaciones.filter(d => isDocumentoAprobado(d.estado));
  const pendientes = cotizaciones.filter(d => {
    const st = normalizeDocumentoEstado(d.estado);
    return st === 'enviado' || st === 'borrador';
  });
  const cloudLinksCount = docs.filter(d => {
    const tipo = (d.tipo || '').trim().toLowerCase();
    return tipo === 'adjunto_supabase' || tipo === 'adjunto_drive' || tipo === 'enlace';
  }).length;

  const toEntries = (list: DocumentMetricInput[]): CurrencyEntry[] =>
    list.map(d => ({ amount: d.total || 0, currency: d.moneda || defaultCurrency }));

  const totalCotizado = cotizaciones.reduce((acc, d) => acc + (Number(d.total) || 0), 0);
  const totalAprobado = aprobados.reduce((acc, d) => acc + (Number(d.total) || 0), 0);
  const approvalRate =
    cotizaciones.length > 0 ? Math.round((aprobados.length / cotizaciones.length) * 100) : 0;

  return {
    totalDocumentos: docs.length,
    cotizacionesCount: cotizaciones.length,
    aprobadosCount: aprobados.length,
    pendientesCount: pendientes.length,
    cloudLinksCount,
    totalCotizado,
    totalAprobado,
    totalCotizadoText: formatCurrencyTotals(toEntries(cotizaciones), defaultCurrency),
    totalAprobadoText: formatCurrencyTotals(toEntries(aprobados), defaultCurrency),
    totalPendienteText: formatCurrencyTotals(toEntries(pendientes), defaultCurrency),
    approvalRate,
  };
}

