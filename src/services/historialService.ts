import { supabase } from '../lib/supabaseClient';
import { HistorialEtapa } from '../types/crm';
import { isMissingJoinRelationError } from '../lib/utils';
import { assertSupabaseReady, buildEntityOrClause, fetchAllRows, resolveUniqueUUIDs, toSupabaseError } from './serviceHelpers';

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

  const fetchAll = (columns: string) =>
    fetchAllRows<HistorialEtapa>(async (from, to) => {
      let query = supabase
        .from('crm_historial_etapas')
        .select(columns)
        .order('fecha_inicio', { ascending: false })
        .order('id', { ascending: false });
      if (entityOrClause) query = query.or(entityOrClause);
      return (await query.range(from, to)) as { data: HistorialEtapa[] | null; error: unknown };
    });

  const { data, error } = await fetchAll('*, negocio:negocios(*), proyecto:proyectos(*)');
  if (!error) return data || [];
  if (!isMissingJoinRelationError(error)) {
    throw toSupabaseError(error, 'Error al cargar historial de etapas desde Supabase');
  }

  const { data: simpleData, error: simpleError } = await fetchAll('*');
  if (simpleError) {
    throw toSupabaseError(simpleError, 'Error al cargar historial de etapas desde Supabase');
  }
  return simpleData || [];
}
