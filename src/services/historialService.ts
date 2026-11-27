import { supabase } from '../lib/supabaseClient';
import { HistorialEtapa } from '../types/crm';
import { isMissingJoinRelationError } from '../lib/utils';
import { assertSupabaseReady, buildEntityOrClause, resolveUniqueUUIDs, toSupabaseError } from './serviceHelpers';

export async function getHistorialStorage(targetId?: string | string[]): Promise<HistorialEtapa[]> {
  assertSupabaseReady();
  let entityScopeIds: string[] = [];
  if (Array.isArray(targetId)) {
    const hasNonEmpty = targetId.some(t => typeof t === 'string' && t.trim() !== '');
    entityScopeIds = resolveUniqueUUIDs(targetId);
    if (hasNonEmpty && entityScopeIds.length === 0) {
      return [];
    }
  } else if (targetId !== undefined && targetId !== '') {
    entityScopeIds = resolveUniqueUUIDs([targetId]);
    if (entityScopeIds.length === 0) {
      return [];
    }
  }
  const entityOrClause = buildEntityOrClause(entityScopeIds);

  let query = supabase
    .from('crm_historial_etapas')
    .select('*, negocio:negocios(*), proyecto:proyectos(*)')
    .order('fecha_inicio', { ascending: false });

  if (entityOrClause) {
    query = query.or(entityOrClause);
  }
  const { data, error } = await query;
  if (!error) {
    return (data || []) as HistorialEtapa[];
  }
  if (!isMissingJoinRelationError(error)) {
    throw toSupabaseError(error, 'Error al cargar historial de etapas desde Supabase');
  }

  let simpleQuery = supabase
    .from('crm_historial_etapas')
    .select('*')
    .order('fecha_inicio', { ascending: false });
  if (entityOrClause) {
    simpleQuery = simpleQuery.or(entityOrClause);
  }
  const { data: simpleData, error: simpleError } = await simpleQuery;
  if (simpleError) {
    throw toSupabaseError(simpleError, 'Error al cargar historial de etapas desde Supabase');
  }
  return (simpleData || []) as HistorialEtapa[];
}
