import { isSupabaseConfigured } from '../lib/supabaseClient';
import { sanitizeUUID } from '../lib/utils';

export const LEGACY_PII_STORAGE_KEYS = {
  EMPRESAS: 'crm_empresas_cache_v1',
  CONTACTOS: 'crm_contactos_cache_v1',
  NEGOCIOS: 'crm_negocios_cache_v1',
  PROYECTOS: 'crm_proyectos_cache_v1',
  TAREAS: 'crm_tareas_v1',
  ACTIVIDADES: 'crm_actividades_v1',
  REUNIONES: 'crm_reuniones_v1',
  HISTORIAL: 'crm_historial_etapas_v1',
  PLANTILLAS: 'crm_plantillas_v1',
  PLANTILLAS_AUTOMATICAS: 'crm_plantillas_automaticas_v2',
  DOCUMENTOS: 'crm_documentos_v1',
  MENSAJES: 'crm_mensajes_cache_v1',
} as const;

export const DEFAULT_PAGE_SIZE = 50;

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  from?: number;
  to?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
  hasMore: boolean;
}

export function resolvePaginationRange(params?: PaginationParams): { from: number; to: number; pageSize: number } {
  const pageSize = Math.max(1, Math.min(200, params?.pageSize ?? DEFAULT_PAGE_SIZE));
  if (typeof params?.from === 'number' && typeof params?.to === 'number') {
    const from = Math.max(0, params.from);
    const to = Math.max(from, params.to);
    return { from, to, pageSize: to - from + 1 };
  }
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return { from, to, pageSize };
}

const FETCH_ALL_PAGE_SIZE = 1000;
const FETCH_ALL_MAX_PAGES = 50;

/**
 * PostgREST corta silenciosamente las respuestas en `max-rows` (1000 por defecto).
 * Esta utilidad pagina con `.range()` hasta traer todas las filas, para consultas
 * que necesitan la colección completa (listas de selección, calendarios, etc.).
 */
export async function fetchAllRows<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<{ data: T[] | null; error: unknown }> {
  const rows: T[] = [];
  for (let page = 0; page < FETCH_ALL_MAX_PAGES; page++) {
    const from = page * FETCH_ALL_PAGE_SIZE;
    const { data, error } = await fetchPage(from, from + FETCH_ALL_PAGE_SIZE - 1);
    if (error) return { data: null, error };
    const chunk = data || [];
    rows.push(...chunk);
    if (chunk.length < FETCH_ALL_PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}

const suppressedLocalChangeCounts = new Map<string, number>();

export async function withSuppressedLocalChange<T>(
  table: string,
  fn: () => Promise<T>
): Promise<T> {
  suppressedLocalChangeCounts.set(table, (suppressedLocalChangeCounts.get(table) || 0) + 1);
  try {
    return await fn();
  } finally {
    const nextCount = (suppressedLocalChangeCounts.get(table) || 1) - 1;
    if (nextCount <= 0) {
      suppressedLocalChangeCounts.delete(table);
    } else {
      suppressedLocalChangeCounts.set(table, nextCount);
    }
  }
}

export function dispatchLocalChange(table: string): void {
  if ((suppressedLocalChangeCounts.get(table) || 0) > 0) return;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('crm_store_change', { detail: { table } }));
  }
}

export function assertSupabaseReady(): void {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }
}

export function toSupabaseError(err: unknown, fallbackMessage: string): Error {
  if (err instanceof Error && err.message) return err;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return new Error(msg);
  }
  return new Error(fallbackMessage);
}

export function resolveUniqueUUIDs(ids?: Array<string | null | undefined>): string[] {
  if (!ids || ids.length === 0) return [];
  const unique = new Set<string>();
  for (const id of ids) {
    const safe = sanitizeUUID(id);
    if (safe) unique.add(safe);
  }
  return Array.from(unique);
}

export function buildEntityOrClause(ids: string[]): string | null {
  if (ids.length === 0) return null;
  if (ids.length === 1) {
    return `negocio_id.eq.${ids[0]},proyecto_id.eq.${ids[0]}`;
  }
  const inList = ids.join(',');
  return `negocio_id.in.(${inList}),proyecto_id.in.(${inList})`;
}
