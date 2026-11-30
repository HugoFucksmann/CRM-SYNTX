import { supabase } from '../lib/supabaseClient';
import { Tarea, EstadoTarea, PrioridadTarea } from '../types/crm';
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

export interface TareasQueryFilter {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityId?: string;
  entityIds?: string[];
  estado?: EstadoTarea | 'todas';
  prioridad?: PrioridadTarea | 'todas';
  archivado?: boolean | 'todas';
  searchTerm?: string;
  includeRelations?: boolean;
}

interface FilterableTareasQuery<Self> {
  eq(column: string, value: unknown): Self;
  or(filters: string): Self;
}

function applyTareasFilters<TQuery extends FilterableTareasQuery<TQuery>>(
  query: TQuery,
  filter?: TareasQueryFilter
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

  if (filter?.estado && filter.estado !== 'todas') {
    nextQuery = nextQuery.eq('estado', filter.estado);
  }
  if (filter?.prioridad && filter.prioridad !== 'todas') {
    nextQuery = nextQuery.eq('prioridad', filter.prioridad);
  }
  if (filter?.archivado !== undefined && filter.archivado !== 'todas') {
    nextQuery = nextQuery.eq('archivado', Boolean(filter.archivado));
  }

  const safeTerm = sanitizePostgrestSearchTerm(filter?.searchTerm);
  if (safeTerm && typeof nextQuery.or === 'function') {
    nextQuery = nextQuery.or(`titulo.ilike.%${safeTerm}%,descripcion.ilike.%${safeTerm}%`);
  }

  return { query: nextQuery, emptyResult: false };
}

export async function getTareasStorage(filter?: TareasQueryFilter): Promise<Tarea[]> {
  assertSupabaseReady();

  if (filter?.includeRelations === false) {
    const simpleBase = supabase
      .from('tareas')
      .select('*')
      .order('created_at', { ascending: false });
    const simpleApplied = applyTareasFilters(simpleBase, filter);
    if (simpleApplied.emptyResult) return [];
    const { data: simpleData, error: simpleError } = await simpleApplied.query;
    if (simpleError) {
      throw toSupabaseError(simpleError, 'Error al cargar tareas desde Supabase');
    }
    return (simpleData || []) as Tarea[];
  }

  const baseQuery = supabase
    .from('tareas')
    .select('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)')
    .order('created_at', { ascending: false });

  const applied = applyTareasFilters(baseQuery, filter);
  if (applied.emptyResult) return [];

  const { data, error } = await applied.query;
  if (!error) {
    return (data || []) as Tarea[];
  }
  if (!isMissingJoinRelationError(error)) {
    throw toSupabaseError(error, 'Error al cargar tareas desde Supabase');
  }

  const simpleBase = supabase
    .from('tareas')
    .select('*')
    .order('created_at', { ascending: false });
  const simpleApplied = applyTareasFilters(simpleBase, filter);
  const { data: simpleData, error: simpleError } = await simpleApplied.query;
  if (simpleError) {
    throw toSupabaseError(simpleError, 'Error al cargar tareas desde Supabase');
  }
  return (simpleData || []) as Tarea[];
}

export async function getTareasOpenCountStorage(): Promise<number> {
  assertSupabaseReady();
  const { count, error } = await supabase
    .from('tareas')
    .select('id', { count: 'exact', head: true })
    .eq('archivado', false)
    .in('estado', ['pendiente', 'en_progreso']);

  if (error) {
    throw toSupabaseError(error, 'Error al contar tareas pendientes desde Supabase');
  }
  return typeof count === 'number' ? count : 0;
}

export async function getTareasSummaryStorage(): Promise<Tarea[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from('tareas')
    .select('id, estado, prioridad, archivado, tipo_tarea, fecha_vencimiento, created_at')
    .eq('archivado', false)
    .order('created_at', { ascending: false });

  if (error) {
    throw toSupabaseError(error, 'Error al cargar resumen de tareas desde Supabase');
  }
  return (data || []) as Tarea[];
}

export async function getTareasPaginated(
  filter?: TareasQueryFilter,
  pagination?: PaginationParams
): Promise<PaginatedResult<Tarea>> {
  assertSupabaseReady();
  const { from, to } = resolvePaginationRange(pagination);

  const runPaged = async (selectExpr: string) => {
    const baseQuery = supabase
      .from('tareas')
      .select(selectExpr, { count: 'exact' })
      .order('created_at', { ascending: false });
    const applied = applyTareasFilters(baseQuery, filter);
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
    throw toSupabaseError(res.error, 'Error al cargar tareas paginadas desde Supabase');
  }

  const items = (res.data || []) as Tarea[];
  const totalCount = typeof res.count === 'number' ? res.count : items.length;
  return {
    items,
    totalCount,
    hasMore: to + 1 < totalCount,
  };
}

export async function saveTareaStorage(tarea: Partial<Tarea>): Promise<Tarea> {
  const isCompleted = tarea.estado === 'completada';
  const completedAt = isCompleted
    ? (tarea.completed_at ?? tarea.fecha_completado ?? new Date().toISOString())
    : null;

  const newTarea: Tarea = {
    id: tarea.id || generateUUID(),
    created_at: tarea.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    contacto_id: tarea.contacto_id || null,
    negocio_id: tarea.negocio_id || null,
    proyecto_id: tarea.proyecto_id || null,
    titulo: tarea.titulo || 'Nueva tarea',
    descripcion: tarea.descripcion || '',
    estado: tarea.estado || 'pendiente',
    prioridad: tarea.prioridad || 'media',
    responsable: tarea.responsable || tarea.responsable_nombre || null,
    responsable_id: sanitizeUUID(tarea.responsable_id),
    tipo_tarea: tarea.tipo_tarea || 'general',
    fecha_vencimiento: tarea.fecha_vencimiento || null,
    completed_at: completedAt,
    fecha_completado: completedAt,
    archivado: tarea.archivado ?? false,
    archived_at: tarea.archivado ? tarea.archived_at ?? new Date().toISOString() : null,
  };

  assertSupabaseReady();
  const dbPayload: Record<string, unknown> = {
    id: newTarea.id,
    titulo: newTarea.titulo,
    descripcion: newTarea.descripcion || null,
    estado: newTarea.estado || 'pendiente',
    prioridad: newTarea.prioridad || 'media',
    tipo_tarea: newTarea.tipo_tarea || 'general',
    responsable: newTarea.responsable,
    responsable_id: sanitizeUUID(newTarea.responsable_id),
    contacto_id: newTarea.contacto_id ?? null,
    negocio_id: newTarea.negocio_id ?? null,
    proyecto_id: newTarea.proyecto_id ?? null,
    fecha_vencimiento: newTarea.fecha_vencimiento || null,
    completed_at: newTarea.completed_at || null,
    archivado: newTarea.archivado ?? false,
    updated_at: newTarea.updated_at,
  };

  const res = await supabase.from('tareas').upsert(dbPayload).select().single();
  if (res.error) {
    throw toSupabaseError(res.error, 'Error al guardar tarea en Supabase');
  }
  const saved: Tarea = {
    ...newTarea,
    ...(res.data || {}),
    fecha_completado: res.data?.completed_at ?? newTarea.completed_at ?? null,
  };
  dispatchLocalChange('tareas');
  return saved;
}

export async function setTareaArchivadoStorage(tareaId: string, archivado: boolean): Promise<boolean> {
  assertSupabaseReady();
  const { error } = await supabase.from('tareas').update({ archivado }).eq('id', tareaId);
  if (error) {
    throw toSupabaseError(error, 'Error al archivar tarea en Supabase');
  }
  dispatchLocalChange('tareas');
  return true;
}

export async function setMultiplesTareasArchivadoStorage(ids: string[], archivado: boolean): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  assertSupabaseReady();
  const { error } = await supabase.from('tareas').update({ archivado }).in('id', ids);
  if (error) {
    throw toSupabaseError(error, 'Error al archivar tareas en Supabase');
  }
  dispatchLocalChange('tareas');
  return true;
}

export async function updateMultiplesTareasStorage(
  ids: string[],
  updates: Partial<Pick<Tarea, 'estado' | 'fecha_vencimiento' | 'completed_at'>>
): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  const updatedAt = new Date().toISOString();
  const dbUpdates: Record<string, unknown> = { updated_at: updatedAt };
  if (updates.estado !== undefined) {
    dbUpdates.estado = updates.estado;
    if (updates.estado !== 'completada' && updates.completed_at === undefined) {
      dbUpdates.completed_at = null;
    }
  }
  if (updates.fecha_vencimiento !== undefined) dbUpdates.fecha_vencimiento = updates.fecha_vencimiento;
  if (updates.completed_at !== undefined) {
    dbUpdates.completed_at = updates.estado && updates.estado !== 'completada' ? null : updates.completed_at;
  }

  assertSupabaseReady();
  const res = await supabase.from('tareas').update(dbUpdates).in('id', ids);
  if (res.error) {
    throw toSupabaseError(res.error, 'Error al actualizar tareas en Supabase');
  }

  dispatchLocalChange('tareas');
  return true;
}

export async function deleteMultiplesTareasStorage(ids: string[]): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  assertSupabaseReady();
  const { error } = await supabase.from('tareas').delete().in('id', ids);
  if (error) {
    throw toSupabaseError(error, 'Error al eliminar tareas en Supabase');
  }
  dispatchLocalChange('tareas');
  return true;
}

export async function deleteTareaStorage(id: string): Promise<boolean> {
  assertSupabaseReady();
  const { error } = await supabase.from('tareas').delete().eq('id', id);
  if (error) {
    throw toSupabaseError(error, 'Error al eliminar tarea en Supabase');
  }
  dispatchLocalChange('tareas');
  return true;
}
