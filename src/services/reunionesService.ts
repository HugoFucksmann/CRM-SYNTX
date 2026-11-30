import { supabase } from '../lib/supabaseClient';
import { Reunion } from '../types/crm';
import { generateUUID, sanitizeUUID } from '../lib/utils';
import {
  assertSupabaseReady,
  buildEntityOrClause,
  dispatchLocalChange,
  fetchAllRows,
  resolveUniqueUUIDs,
  toSupabaseError,
} from './serviceHelpers';

export async function getReunionesStorage(filter?: {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityId?: string;
  entityIds?: string[];
}): Promise<Reunion[]> {
  assertSupabaseReady();
  const safeContactoId = filter?.contactoId ? sanitizeUUID(filter.contactoId) : null;
  if (filter?.contactoId && !safeContactoId) return [];
  const hasExplicitEntityFilter =
    Boolean(filter?.entityId) || Boolean(filter?.entityIds && filter.entityIds.length > 0);
  const entityScopeIds = resolveUniqueUUIDs([filter?.entityId, ...(filter?.entityIds || [])]);
  if (hasExplicitEntityFilter && entityScopeIds.length === 0) return [];
  const entityOrClause = buildEntityOrClause(entityScopeIds);
  const safeNegocioId = filter?.negocioId ? sanitizeUUID(filter.negocioId) : null;
  if (filter?.negocioId && !safeNegocioId) return [];
  const safeProyectoId = filter?.proyectoId ? sanitizeUUID(filter.proyectoId) : null;
  if (filter?.proyectoId && !safeProyectoId) return [];

  const { data, error } = await fetchAllRows<Reunion>((from, to) => {
    let query = supabase
      .from('reuniones')
      .select('*')
      .order('fecha_inicio', { ascending: true })
      .order('id', { ascending: true });

    if (safeContactoId) query = query.eq('contacto_id', safeContactoId);
    if (entityOrClause) {
      query = query.or(entityOrClause);
    } else {
      if (safeNegocioId) query = query.eq('negocio_id', safeNegocioId);
      if (safeProyectoId) query = query.eq('proyecto_id', safeProyectoId);
    }
    return query.range(from, to);
  });
  if (error) {
    throw toSupabaseError(error, 'Error al cargar reuniones desde Supabase');
  }
  return data || [];
}

export async function saveReunionStorage(reunion: Partial<Reunion>): Promise<Reunion> {
  const newReunion: Reunion = {
    id: reunion.id || generateUUID(),
    created_at: reunion.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    contacto_id: reunion.contacto_id || null,
    negocio_id: reunion.negocio_id || null,
    proyecto_id: reunion.proyecto_id || null,
    titulo: reunion.titulo || 'Reunión de coordinación',
    fecha_inicio: reunion.fecha_inicio || new Date().toISOString(),
    fecha_fin: reunion.fecha_fin || null,
    link: reunion.link || null,
    notas: reunion.notas || null,
    organizador: reunion.organizador || null,
    responsable_id: sanitizeUUID(reunion.responsable_id),
    tipo: reunion.tipo || 'manual',
  };

  assertSupabaseReady();
  const dbPayload: Record<string, unknown> = {
    id: newReunion.id,
    titulo: newReunion.titulo,
    fecha_inicio: newReunion.fecha_inicio,
    fecha_fin: newReunion.fecha_fin || null,
    link: newReunion.link || null,
    notas: newReunion.notas || null,
    organizador: newReunion.organizador || null,
    responsable_id: sanitizeUUID(newReunion.responsable_id),
    tipo: newReunion.tipo || 'manual',
    contacto_id: newReunion.contacto_id ?? null,
    negocio_id: newReunion.negocio_id ?? null,
    proyecto_id: newReunion.proyecto_id ?? null,
    updated_at: newReunion.updated_at,
  };

  const res = await supabase.from('reuniones').upsert(dbPayload).select().single();
  if (res.error) {
    throw toSupabaseError(res.error, 'Error al guardar reunión en Supabase');
  }
  const saved: Reunion = { ...newReunion, ...(res.data || {}) };
  dispatchLocalChange('reuniones');
  return saved;
}

export async function deleteReunionStorage(id: string): Promise<boolean> {
  assertSupabaseReady();
  const { error } = await supabase.from('reuniones').delete().eq('id', id);
  if (error) {
    throw toSupabaseError(error, 'Error al eliminar reunión en Supabase');
  }
  dispatchLocalChange('reuniones');
  return true;
}
