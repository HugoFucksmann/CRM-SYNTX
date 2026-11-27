import { supabase } from '../lib/supabaseClient';
import { Actividad, TipoActividad } from '../types/crm';
import {
  generateUUID,
  sanitizeUUID,
  isMissingJoinRelationError,
  sanitizePostgrestSearchTerm,
} from '../lib/utils';
import {
  assertSupabaseReady,
  buildEntityOrClause,
  dispatchLocalChange,
  PaginatedResult,
  PaginationParams,
  resolvePaginationRange,
  resolveUniqueUUIDs,
  toSupabaseError,
} from './serviceHelpers';

export interface ActividadesQueryFilter {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityId?: string;
  entityIds?: string[];
  tipo?: TipoActividad | 'todos';
  searchTerm?: string;
}

function normalizeActividades(items: Record<string, unknown>[]): Actividad[] {
  return items.map(a => ({
    ...a,
    is_pinned: (a.is_pinned as boolean | undefined) ?? false,
    completada: (a.completada as boolean | undefined) ?? true,
  })) as Actividad[];
}

interface FilterableActividadesQuery<Self> {
  eq(column: string, value: unknown): Self;
  or(filters: string): Self;
}

function applyActividadesFilters<TQuery extends FilterableActividadesQuery<TQuery>>(
  query: TQuery,
  filter?: ActividadesQueryFilter
): { query: TQuery; emptyResult: boolean } {
  const safeContactoId = filter?.contactoId ? sanitizeUUID(filter.contactoId) : null;
  if (filter?.contactoId && !safeContactoId) return { query, emptyResult: true };
  const hasExplicitEntityFilter =
    Boolean(filter?.entityId) || Boolean(filter?.entityIds && filter.entityIds.length > 0);
  const entityScopeIds = resolveUniqueUUIDs([filter?.entityId, ...(filter?.entityIds || [])]);
  if (hasExplicitEntityFilter && entityScopeIds.length === 0) return { query, emptyResult: true };
  const entityOrClause = buildEntityOrClause(entityScopeIds);

  const safeNegocioId = filter?.negocioId ? sanitizeUUID(filter.negocioId) : null;
  if (filter?.negocioId && !safeNegocioId) return { query, emptyResult: true };
  const safeProyectoId = filter?.proyectoId ? sanitizeUUID(filter.proyectoId) : null;
  if (filter?.proyectoId && !safeProyectoId) return { query, emptyResult: true };

  let nextQuery = query;
  if (safeContactoId) nextQuery = nextQuery.eq('contacto_id', safeContactoId);
  if (entityOrClause) {
    nextQuery = nextQuery.or(entityOrClause);
  } else {
    if (safeNegocioId) nextQuery = nextQuery.eq('negocio_id', safeNegocioId);
    if (safeProyectoId) nextQuery = nextQuery.eq('proyecto_id', safeProyectoId);
  }

  if (filter?.tipo && filter.tipo !== 'todos') {
    nextQuery = nextQuery.eq('tipo', filter.tipo);
  }

  const safeTerm = sanitizePostgrestSearchTerm(filter?.searchTerm);
  if (safeTerm && typeof nextQuery.or === 'function') {
    nextQuery = nextQuery.or(`titulo.ilike.%${safeTerm}%,descripcion.ilike.%${safeTerm}%`);
  }

  return { query: nextQuery, emptyResult: false };
}

export async function getActividadesStorage(filter?: ActividadesQueryFilter): Promise<Actividad[]> {
  assertSupabaseReady();

  const baseQuery = supabase
    .from('actividades')
    .select('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)')
    .order('fecha', { ascending: false });

  const applied = applyActividadesFilters(baseQuery, filter);
  if (applied.emptyResult) return [];

  const { data, error } = await applied.query;
  if (!error) {
    return normalizeActividades((data || []) as Record<string, unknown>[]);
  }
  if (!isMissingJoinRelationError(error)) {
    throw toSupabaseError(error, 'Error al cargar actividades desde Supabase');
  }

  const simpleBase = supabase
    .from('actividades')
    .select('*')
    .order('fecha', { ascending: false });
  const simpleApplied = applyActividadesFilters(simpleBase, filter);
  const { data: simpleData, error: simpleError } = await simpleApplied.query;
  if (simpleError) {
    throw toSupabaseError(simpleError, 'Error al cargar actividades desde Supabase');
  }
  return normalizeActividades((simpleData || []) as Record<string, unknown>[]);
}

export async function getActividadesPaginated(
  filter?: ActividadesQueryFilter,
  pagination?: PaginationParams
): Promise<PaginatedResult<Actividad>> {
  assertSupabaseReady();
  const { from, to } = resolvePaginationRange(pagination);

  const runPaged = async (selectExpr: string) => {
    const baseQuery = supabase
      .from('actividades')
      .select(selectExpr, { count: 'exact' })
      .order('fecha', { ascending: false });
    const applied = applyActividadesFilters(baseQuery, filter);
    if (applied.emptyResult) {
      return { data: [], count: 0, error: null };
    }
    return await applied.query.range(from, to);
  };

  let res = await runPaged('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)');
  if (res.error && isMissingJoinRelationError(res.error)) {
    res = await runPaged('*');
  }
  if (res.error) {
    throw toSupabaseError(res.error, 'Error al cargar actividades paginadas desde Supabase');
  }

  const items = normalizeActividades((res.data || []) as Record<string, unknown>[]);
  const totalCount = typeof res.count === 'number' ? res.count : items.length;
  return {
    items,
    totalCount,
    hasMore: to + 1 < totalCount,
  };
}

export async function saveActividadStorage(actividad: Partial<Actividad>): Promise<Actividad> {
  const newAct: Actividad = {
    id: actividad.id || generateUUID(),
    created_at: actividad.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    contacto_id: actividad.contacto_id || null,
    negocio_id: actividad.negocio_id || null,
    proyecto_id: actividad.proyecto_id || null,
    tipo: actividad.tipo || 'nota',
    direccion: (actividad.tipo || 'nota') === 'llamada' ? (actividad.direccion || null) : null,
    titulo: actividad.titulo || 'Nueva actividad',
    descripcion: actividad.descripcion || '',
    responsable: actividad.responsable || null,
    responsable_id: sanitizeUUID(actividad.responsable_id),
    fecha: actividad.fecha || new Date().toISOString(),
    completada: actividad.completada ?? true,
    is_pinned: actividad.is_pinned ?? false,
  };

  assertSupabaseReady();
  const dbPayload: Record<string, unknown> = {
    id: newAct.id,
    tipo: newAct.tipo,
    direccion: newAct.tipo === 'llamada' ? (newAct.direccion || null) : null,
    titulo: newAct.titulo,
    descripcion: newAct.descripcion,
    responsable: newAct.responsable,
    responsable_id: sanitizeUUID(newAct.responsable_id),
    contacto_id: newAct.contacto_id ?? null,
    negocio_id: newAct.negocio_id ?? null,
    proyecto_id: newAct.proyecto_id ?? null,
    fecha: newAct.fecha,
    is_pinned: Boolean(newAct.is_pinned),
    completada: newAct.completada ?? true,
    updated_at: newAct.updated_at,
  };

  const res = await supabase.from('actividades').upsert(dbPayload).select().single();
  if (res.error) {
    throw toSupabaseError(res.error, 'Error al guardar actividad en Supabase');
  }
  const saved: Actividad = {
    ...newAct,
    ...(res.data || {}),
    is_pinned: res.data?.is_pinned ?? newAct.is_pinned ?? false,
    completada: res.data?.completada ?? newAct.completada ?? true,
  };
  dispatchLocalChange('actividades');
  return saved;
}

export async function deleteActividadStorage(id: string): Promise<boolean> {
  assertSupabaseReady();
  const { error } = await supabase.from('actividades').delete().eq('id', id);
  if (error) {
    throw toSupabaseError(error, 'Error al eliminar actividad en Supabase');
  }
  dispatchLocalChange('actividades');
  return true;
}

export const getNotasStorage = getActividadesStorage;
export const getNotasPaginated = getActividadesPaginated;
export const saveNotaStorage = saveActividadStorage;
export const deleteNotaStorage = deleteActividadStorage;
