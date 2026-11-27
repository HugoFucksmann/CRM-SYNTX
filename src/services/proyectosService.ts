import { supabase } from '../lib/supabaseClient';
import { Contacto, KickoffTareaPlantilla, Negocio, Proyecto } from '../types/crm';
import { generateUUID, isRpcMissingError, sanitizeUUID } from '../lib/utils';
import { assertSupabaseReady, dispatchLocalChange, toSupabaseError } from './serviceHelpers';

export interface ConvertirNegocioAProyectoParams {
  deal: Partial<Negocio> & { id: string };
  customPayload?: Partial<Proyecto>;
  montoTotal?: number;
  moneda?: string;
  fechaInicio?: string;
  notas?: string;
  progresoInicial?: number;
}

export function formatProyectoCompat(
  item: Record<string, unknown> & { contacto?: Contacto | null },
  dealContacto?: Contacto | null
): Proyecto {
  const resolvedContacto = item.contacto || dealContacto || null;
  return {
    ...item,
    nombre_proyecto: item.nombre || item.nombre_proyecto || 'Nuevo Proyecto',
    valor_estimado: item.presupuesto_total,
    progreso_desarrollo: item.progreso,
    saldo_monto: item.saldo_pendiente,
    responsable_nombre: item.responsable_nombre ?? item.responsable ?? null,
    pipeline: 'desarrollo',
    cliente: resolvedContacto,
    cliente_id: item.contacto_id || resolvedContacto?.id || null,
    archivado: item.archivado ?? false,
  } as Proyecto;
}

export interface IniciarDesarrolloRpcParams {
  deal: Partial<Negocio> & { id: string };
  markDealGanado?: boolean;
  documentoId?: string;
  customPayload?: Partial<Proyecto>;
  montoTotal?: number;
  moneda?: string;
  fechaInicio?: string;
  notas?: string;
  progresoInicial?: number;
  kickoffTasks?: KickoffTareaPlantilla[];
}

export interface IniciarDesarrolloRpcResult {
  proyecto: Proyecto;
  alreadyExisted: boolean;
  tasksCreated: number;
  usedRpc: boolean;
}

/**
 * Invoca el RPC transaccional `iniciar_desarrollo_desde_negocio` cuando está disponible en Postgres.
 * Retorna `null` únicamente si el RPC aún no existe (`isRpcMissingError`) o si el entorno no expone `supabase.rpc`
 * para permitir el fallback compatible con versiones previas. Propaga errores reales de permisos/negocio (`42501`, `P0002`, etc.).
 */
export async function tryIniciarDesarrolloRpc(
  params: IniciarDesarrolloRpcParams
): Promise<IniciarDesarrolloRpcResult | null> {
  assertSupabaseReady();
  const safeDealId = sanitizeUUID(params.deal.id);
  if (!safeDealId || typeof supabase.rpc !== 'function') {
    return null;
  }

  const rawBudget =
    params.montoTotal !== undefined
      ? params.montoTotal
      : params.customPayload?.presupuesto_total !== undefined
      ? params.customPayload.presupuesto_total
      : params.deal.valor !== undefined && params.deal.valor !== null
      ? params.deal.valor
      : params.deal.valor_estimado;

  const customPayloadJson: Record<string, unknown> = {
    ...(params.customPayload || {}),
    progreso: params.customPayload?.progreso ?? params.progresoInicial ?? 5,
    ...(rawBudget !== undefined ? { presupuesto_total: Number(rawBudget) || 0 } : {}),
    ...(params.moneda || params.customPayload?.moneda ? { moneda: params.moneda || params.customPayload?.moneda } : {}),
    ...(params.fechaInicio || params.customPayload?.fecha_inicio
      ? { fecha_inicio: params.fechaInicio || params.customPayload?.fecha_inicio }
      : {}),
    ...(params.notas && !params.customPayload?.descripcion ? { descripcion: params.notas } : {}),
  };

  const safeDocId = params.documentoId ? sanitizeUUID(params.documentoId) : null;

  const { data, error } = await supabase.rpc('iniciar_desarrollo_desde_negocio', {
    p_negocio_id: safeDealId,
    p_mark_deal_ganado: Boolean(params.markDealGanado),
    p_documento_id: safeDocId,
    p_custom_payload: customPayloadJson,
    p_kickoff_tasks: params.kickoffTasks || [],
  });

  if (error) {
    if (isRpcMissingError(error)) {
      return null;
    }
    throw toSupabaseError(error, 'Error al ejecutar iniciar_desarrollo_desde_negocio en Supabase');
  }

  const rpcPayload = data as {
    proyecto?: Record<string, unknown>;
    already_existed?: boolean;
    tasks_created?: number;
  } | null;

  if (!rpcPayload?.proyecto) {
    return null;
  }

  dispatchLocalChange('proyectos');
  dispatchLocalChange('negocios');
  dispatchLocalChange('tareas');

  return {
    proyecto: formatProyectoCompat(rpcPayload.proyecto, params.deal.contacto || null),
    alreadyExisted: Boolean(rpcPayload.already_existed),
    tasksCreated: Number(rpcPayload.tasks_created) || 0,
    usedRpc: true,
  };
}

export async function convertirNegocioAProyectoStorage({
  deal,
  customPayload,
  montoTotal,
  moneda,
  fechaInicio,
  notas,
  progresoInicial = 5,
}: ConvertirNegocioAProyectoParams): Promise<{ proyecto: Proyecto; alreadyExisted: boolean }> {
  assertSupabaseReady();
  const safeDealId = sanitizeUUID(deal.id);
  if (!safeDealId) {
    throw new Error('ID de negocio inválido para convertir a proyecto.');
  }

  // 1. Idempotency check in Supabase (matches both legacy id = negocio.id and negocio_id = deal.id)
  const { data: existingRows, error: findError } = await supabase
    .from('proyectos')
    .select('*, contacto:contactos(*), empresa:empresas(*), negocio:negocios(*)')
    .or(`id.eq.${safeDealId},negocio_id.eq.${safeDealId}`)
    .limit(1);

  if (findError) {
    throw toSupabaseError(findError, 'Error al verificar proyecto existente en Supabase');
  }

  if (existingRows && existingRows.length > 0) {
    const formattedExisting = formatProyectoCompat(existingRows[0], deal.contacto || null);
    return { proyecto: formattedExisting, alreadyExisted: true };
  }

  // 2. Build new project payload with its own distinct UUID (negocio_id links back to the deal)
  const rawBudget =
    montoTotal !== undefined
      ? montoTotal
      : customPayload?.presupuesto_total !== undefined
      ? customPayload.presupuesto_total
      : deal.valor !== undefined && deal.valor !== null
      ? deal.valor
      : deal.valor_estimado || 0;
  const budget = Number(rawBudget) || 0;
  const anticipoPct =
    customPayload?.anticipo_porcentaje !== undefined
      ? Number(customPayload.anticipo_porcentaje)
      : deal.anticipo_porcentaje ?? 50;
  const anticipoMonto = (budget * anticipoPct) / 100;
  const saldo = budget - anticipoMonto;

  const projectPayload: Record<string, unknown> = {
    id: generateUUID(),
    negocio_id: safeDealId,
    contacto_id: customPayload?.contacto_id !== undefined ? customPayload.contacto_id : deal.contacto_id || null,
    empresa_id: customPayload?.empresa_id !== undefined ? customPayload.empresa_id : deal.empresa_id || null,
    nombre: (customPayload?.nombre || deal.nombre_proyecto || 'Nuevo Proyecto').trim(),
    descripcion:
      customPayload?.descripcion ??
      (notas || deal.notas || (deal.nombre_proyecto ? `Proyecto derivado del negocio ${deal.nombre_proyecto}` : null)),
    etapa: 'inicio_proyecto',
    progreso: customPayload?.progreso !== undefined ? customPayload.progreso : progresoInicial,
    responsable: customPayload?.responsable || deal.responsable || deal.responsable_nombre || 'Equipo SYNTX',
    responsable_id: sanitizeUUID(
      customPayload?.responsable_id !== undefined ? customPayload.responsable_id : deal.responsable_id
    ),
    presupuesto_total: budget,
    anticipo_monto: anticipoMonto,
    anticipo_porcentaje: anticipoPct,
    anticipo_cobrado: customPayload?.anticipo_cobrado ?? false,
    saldo_pendiente: saldo,
    moneda: moneda || customPayload?.moneda || deal.moneda || 'USD',
    figma_url: customPayload?.figma_url || null,
    repositorio_url: customPayload?.repositorio_url || null,
    staging_url: customPayload?.staging_url || null,
    produccion_url: customPayload?.produccion_url || null,
    fecha_inicio: fechaInicio || customPayload?.fecha_inicio || deal.fecha_inicio || new Date().toISOString(),
    fecha_fin_estimada: customPayload?.fecha_fin_estimada || deal.fecha_fin || null,
    fecha_cambio_etapa: new Date().toISOString(),
    archivado: false,
  };

  const { data, error: sbError } = await supabase
    .from('proyectos')
    .insert(projectPayload)
    .select('*, contacto:contactos(*), empresa:empresas(*), negocio:negocios(*)')
    .single();

  if (sbError) {
    throw toSupabaseError(sbError, 'Error al crear proyecto en Supabase');
  }
  const createdProj = formatProyectoCompat(data || projectPayload, deal.contacto || null);

  dispatchLocalChange('proyectos');
  return { proyecto: createdProj, alreadyExisted: false };
}
