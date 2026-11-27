import { supabase } from '../lib/supabaseClient';
import { isMissingColumnError, isRpcMissingError, sanitizeUUID } from '../lib/utils';
import { assertSupabaseReady, dispatchLocalChange, toSupabaseError } from './serviceHelpers';

export interface PurgaResult {
  success: boolean;
  dias_antiguedad: number;
  tareas_eliminadas: number;
  actividades_eliminadas: number;
  negocios_eliminados: number;
  proyectos_eliminados: number;
  total_eliminados: number;
  method?: 'rpc' | 'fallback';
}

async function resolveLinkedProyectoAndNegocioIds(targetIds: string[]): Promise<{
  proyectoIds: string[];
  negocioIds: string[];
}> {
  const uniqueTargets = Array.from(
    new Set(targetIds.map(id => sanitizeUUID(id)).filter((id): id is string => Boolean(id)))
  );
  const proyectoIdSet = new Set<string>(uniqueTargets);
  const negocioIdSet = new Set<string>(uniqueTargets);

  if (uniqueTargets.length === 0) {
    return { proyectoIds: [], negocioIds: [] };
  }

  try {
    const inList = uniqueTargets.join(',');
    const { data, error } = await supabase
      .from('proyectos')
      .select('id, negocio_id')
      .or(`id.in.(${inList}),negocio_id.in.(${inList})`);

    if (!error && data) {
      data.forEach((p: { id?: string | null; negocio_id?: string | null }) => {
        const safeProjId = sanitizeUUID(p?.id);
        const safeNegId = sanitizeUUID(p?.negocio_id);
        if (safeProjId) proyectoIdSet.add(safeProjId);
        if (safeNegId) negocioIdSet.add(safeNegId);
      });
    }
  } catch {
    // Best-effort linked resolution when querying fallback
  }

  return {
    proyectoIds: Array.from(proyectoIdSet),
    negocioIds: Array.from(negocioIdSet),
  };
}

async function tryArchivarEnCascadaRpc(targetIds: string[], archivado: boolean): Promise<boolean> {
  if (typeof supabase.rpc !== 'function') {
    return false;
  }

  const { error } = await supabase.rpc('archivar_en_cascada', {
    p_target_ids: targetIds,
    p_archivado: archivado,
  });

  if (error) {
    if (isRpcMissingError(error)) {
      return false;
    }
    throw toSupabaseError(error, 'Error al ejecutar archivar_en_cascada en Supabase');
  }

  dispatchLocalChange('tareas');
  dispatchLocalChange('proyectos');
  dispatchLocalChange('negocios');
  return true;
}

export async function archivarProyectoEnCascadaStorage(
  targetId: string,
  archivado: boolean
): Promise<boolean> {
  const safeTargetId = sanitizeUUID(targetId);
  if (!safeTargetId) {
    throw new Error('ID de proyecto/negocio inválido para archivar.');
  }
  assertSupabaseReady();

  if (await tryArchivarEnCascadaRpc([safeTargetId], archivado)) {
    return true;
  }

  const { proyectoIds, negocioIds } = await resolveLinkedProyectoAndNegocioIds([safeTargetId]);

  if (negocioIds.length > 0) {
    const { error } = await supabase.from('negocios').update({ archivado }).in('id', negocioIds);
    if (error) throw toSupabaseError(error, 'Error al archivar negocio en Supabase');
  }
  if (proyectoIds.length > 0 || negocioIds.length > 0) {
    const orConditions: string[] = [];
    if (proyectoIds.length > 0) orConditions.push(`id.in.(${proyectoIds.join(',')})`);
    if (negocioIds.length > 0) orConditions.push(`negocio_id.in.(${negocioIds.join(',')})`);
    const { error } = await supabase.from('proyectos').update({ archivado }).or(orConditions.join(','));
    if (error) throw toSupabaseError(error, 'Error al archivar proyecto en Supabase');
  }
  const taskOrConditions: string[] = [];
  if (negocioIds.length > 0) taskOrConditions.push(`negocio_id.in.(${negocioIds.join(',')})`);
  if (proyectoIds.length > 0) taskOrConditions.push(`proyecto_id.in.(${proyectoIds.join(',')})`);
  if (taskOrConditions.length > 0) {
    const { error } = await supabase.from('tareas').update({ archivado }).or(taskOrConditions.join(','));
    if (error) throw toSupabaseError(error, 'Error al archivar tareas asociadas en Supabase');
  }

  dispatchLocalChange('tareas');
  dispatchLocalChange('proyectos');
  dispatchLocalChange('negocios');
  return true;
}

export async function deleteMultiplesProyectosStorage(ids: string[]): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  const safeIds = ids.map(id => sanitizeUUID(id)).filter((id): id is string => Boolean(id));
  if (safeIds.length === 0) {
    throw new Error('IDs de proyectos inválidos para eliminar.');
  }
  const { proyectoIds, negocioIds } = await resolveLinkedProyectoAndNegocioIds(safeIds);

  assertSupabaseReady();
  if (proyectoIds.length > 0 || negocioIds.length > 0) {
    const orConditions: string[] = [];
    if (proyectoIds.length > 0) orConditions.push(`id.in.(${proyectoIds.join(',')})`);
    if (negocioIds.length > 0) orConditions.push(`negocio_id.in.(${negocioIds.join(',')})`);
    const { error } = await supabase.from('proyectos').delete().or(orConditions.join(','));
    if (error) throw toSupabaseError(error, 'Error al eliminar proyectos en Supabase');
  }
  if (negocioIds.length > 0) {
    const { error } = await supabase.from('negocios').delete().in('id', negocioIds);
    if (error) throw toSupabaseError(error, 'Error al eliminar negocios asociados en Supabase');
  }

  dispatchLocalChange('negocios');
  dispatchLocalChange('proyectos');
  return true;
}

export async function setMultiplesProyectosArchivadoStorage(
  ids: string[],
  archivado: boolean
): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  const safeIds = ids.map(id => sanitizeUUID(id)).filter((id): id is string => Boolean(id));
  if (safeIds.length === 0) {
    throw new Error('IDs de proyectos inválidos para actualizar archivado.');
  }
  assertSupabaseReady();

  if (await tryArchivarEnCascadaRpc(safeIds, archivado)) {
    return true;
  }

  const { proyectoIds, negocioIds } = await resolveLinkedProyectoAndNegocioIds(safeIds);

  if (negocioIds.length > 0) {
    const { error } = await supabase.from('negocios').update({ archivado }).in('id', negocioIds);
    if (error) throw toSupabaseError(error, 'Error al actualizar negocios en Supabase');
  }
  if (proyectoIds.length > 0 || negocioIds.length > 0) {
    const orConditions: string[] = [];
    if (proyectoIds.length > 0) orConditions.push(`id.in.(${proyectoIds.join(',')})`);
    if (negocioIds.length > 0) orConditions.push(`negocio_id.in.(${negocioIds.join(',')})`);
    const { error } = await supabase.from('proyectos').update({ archivado }).or(orConditions.join(','));
    if (error) throw toSupabaseError(error, 'Error al actualizar proyectos en Supabase');
  }
  const taskOrConditions: string[] = [];
  if (negocioIds.length > 0) taskOrConditions.push(`negocio_id.in.(${negocioIds.join(',')})`);
  if (proyectoIds.length > 0) taskOrConditions.push(`proyecto_id.in.(${proyectoIds.join(',')})`);
  if (taskOrConditions.length > 0) {
    const { error } = await supabase.from('tareas').update({ archivado }).or(taskOrConditions.join(','));
    if (error) throw toSupabaseError(error, 'Error al actualizar tareas en Supabase');
  }

  dispatchLocalChange('negocios');
  dispatchLocalChange('proyectos');
  dispatchLocalChange('tareas');
  return true;
}

function applyArchiveCutoffFilter<
  TQuery extends {
    or?: (filters: string) => TQuery;
    lte: (column: string, value: string) => TQuery;
  }
>(query: TQuery, cutoffDate: string): TQuery {
  if (typeof query.or === 'function') {
    return query.or(`archived_at.lte.${cutoffDate},and(archived_at.is.null,created_at.lte.${cutoffDate})`);
  }
  return query.lte('created_at', cutoffDate);
}

export async function purgarRegistrosArchivadosStorage(diasAntiguedad: number): Promise<PurgaResult> {
  const cutoffDate = new Date(Date.now() - diasAntiguedad * 24 * 60 * 60 * 1000).toISOString();

  let negociosCount = 0;
  let proyectosCount = 0;

  assertSupabaseReady();

  // 1. Try Supabase Stored Procedure / RPC
  if (typeof supabase.rpc === 'function') {
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('purgar_registros_archivados', {
        dias_antiguedad: diasAntiguedad,
      });
      if (rpcError) {
        if (!isRpcMissingError(rpcError)) {
          throw toSupabaseError(
            rpcError,
            'Acceso denegado o error al ejecutar purgar_registros_archivados en Supabase'
          );
        }
      } else if (rpcData) {
        dispatchLocalChange('tareas');
        dispatchLocalChange('proyectos');
        dispatchLocalChange('negocios');
        dispatchLocalChange('actividades');
        return {
          success: true,
          dias_antiguedad: diasAntiguedad,
          tareas_eliminadas: rpcData.tareas_eliminadas ?? 0,
          actividades_eliminadas: rpcData.actividades_eliminadas ?? 0,
          negocios_eliminados: rpcData.negocios_eliminados ?? 0,
          proyectos_eliminados: rpcData.proyectos_eliminados ?? 0,
          total_eliminados: rpcData.total_eliminados ?? 0,
          method: 'rpc',
        };
      }
    } catch (err: unknown) {
      if (!isRpcMissingError(err)) {
        throw toSupabaseError(
          err,
          'Acceso denegado o error al ejecutar purgar_registros_archivados en Supabase'
        );
      }
    }
  }

  // 2. Client-side table queries fallback (INC-03.b: archived_at with created_at fallback if 42703)
  let delTareasRes = await applyArchiveCutoffFilter(
    supabase.from('tareas').delete().eq('archivado', true),
    cutoffDate
  ).select('id');
  if (delTareasRes.error && isMissingColumnError(delTareasRes.error)) {
    delTareasRes = await supabase
      .from('tareas')
      .delete()
      .eq('archivado', true)
      .lte('created_at', cutoffDate)
      .select('id');
  }
  if (delTareasRes.error) {
    throw toSupabaseError(delTareasRes.error, 'Error al purgar tareas archivadas en Supabase');
  }
  const tareasCount = delTareasRes.data?.length || 0;

  let selNegRes = await applyArchiveCutoffFilter(
    supabase.from('negocios').select('id').eq('archivado', true),
    cutoffDate
  );
  if (selNegRes.error && isMissingColumnError(selNegRes.error)) {
    selNegRes = await supabase
      .from('negocios')
      .select('id')
      .eq('archivado', true)
      .lte('created_at', cutoffDate);
  }
  if (selNegRes.error) {
    throw toSupabaseError(selNegRes.error, 'Error al consultar negocios archivados en Supabase');
  }
  const purgedNegocioIds: string[] = (selNegRes.data || [])
    .map((n: { id?: string }) => n.id)
    .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0);

  let selProjRes = await applyArchiveCutoffFilter(
    supabase.from('proyectos').select('id').eq('archivado', true),
    cutoffDate
  );
  if (selProjRes.error && isMissingColumnError(selProjRes.error)) {
    selProjRes = await supabase
      .from('proyectos')
      .select('id')
      .eq('archivado', true)
      .lte('created_at', cutoffDate);
  }
  if (selProjRes.error) {
    throw toSupabaseError(selProjRes.error, 'Error al consultar proyectos archivados en Supabase');
  }
  const purgedProjIds: string[] = (selProjRes.data || [])
    .map((p: { id?: string }) => p.id)
    .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0);

  const deletedActivityIds = new Set<string>();
  if (purgedNegocioIds.length > 0) {
    const { data: deletedActsNeg, error: delActsNegErr } = await supabase
      .from('actividades')
      .delete()
      .in('negocio_id', purgedNegocioIds)
      .select('id');
    if (delActsNegErr) throw toSupabaseError(delActsNegErr, 'Error al purgar actividades de negocios en Supabase');
    (deletedActsNeg || []).forEach((a: { id?: string }) => a?.id && deletedActivityIds.add(a.id));
  }
  if (purgedProjIds.length > 0) {
    const { data: deletedActsProj, error: delActsProjErr } = await supabase
      .from('actividades')
      .delete()
      .in('proyecto_id', purgedProjIds)
      .select('id');
    if (delActsProjErr) throw toSupabaseError(delActsProjErr, 'Error al purgar actividades de proyectos en Supabase');
    (deletedActsProj || []).forEach((a: { id?: string }) => a?.id && deletedActivityIds.add(a.id));
  }
  const actividadesCount = deletedActivityIds.size;

  if (purgedProjIds.length > 0) {
    const { data: deletedProjs, error: delProjErr } = await supabase
      .from('proyectos')
      .delete()
      .in('id', purgedProjIds)
      .select('id');
    if (delProjErr) throw toSupabaseError(delProjErr, 'Error al purgar proyectos archivados en Supabase');
    proyectosCount = deletedProjs?.length || 0;
  }

  if (purgedNegocioIds.length > 0) {
    const { data: deletedNegocios, error: delNegErr } = await supabase
      .from('negocios')
      .delete()
      .in('id', purgedNegocioIds)
      .select('id');
    if (delNegErr) throw toSupabaseError(delNegErr, 'Error al purgar negocios archivados en Supabase');
    negociosCount = deletedNegocios?.length || 0;
  }

  dispatchLocalChange('tareas');
  dispatchLocalChange('negocios');
  dispatchLocalChange('proyectos');
  dispatchLocalChange('actividades');

  return {
    success: true,
    dias_antiguedad: diasAntiguedad,
    tareas_eliminadas: tareasCount,
    actividades_eliminadas: actividadesCount,
    negocios_eliminados: negociosCount,
    proyectos_eliminados: proyectosCount,
    total_eliminados: tareasCount + actividadesCount + negociosCount + proyectosCount,
    method: 'fallback',
  };
}
