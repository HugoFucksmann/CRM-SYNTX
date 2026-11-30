import { supabase } from '../lib/supabaseClient';
import { DireccionMensaje, Mensaje } from '../types/crm';
import {
  generateUUID,
  isRpcMissingError,
  sanitizePostgrestSearchTerm,
  sanitizeUUID,
} from '../lib/utils';
import { saveActividadStorage } from './actividadesService';
import {
  assertSupabaseReady,
  dispatchLocalChange,
  PaginatedResult,
  PaginationParams,
  resolvePaginationRange,
  toSupabaseError,
} from './serviceHelpers';

export interface MensajesQueryFilter {
  contactoId?: string | null;
  searchTerm?: string;
}

export async function getMensajesStorage(contactoId?: string): Promise<Mensaje[]> {
  assertSupabaseReady();
  let query = supabase
    .from('mensajes')
    .select('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)')
    .order('created_at', { ascending: false });

  if (contactoId) query = query.eq('contacto_id', contactoId);

  const { data, error } = await query;
  if (error) {
    throw toSupabaseError(error, 'Error al cargar mensajes desde Supabase');
  }
  return (data || []) as Mensaje[];
}

export async function getMensajesPendingReplyCountStorage(): Promise<number> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from('mensajes')
    .select('contacto_id, direccion, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw toSupabaseError(error, 'Error al contar conversaciones pendientes desde Supabase');
  }

  const seenContacts = new Set<string>();
  let pendingCount = 0;
  for (const row of (data || []) as Array<{ contacto_id?: string | null; direccion?: string | null }>) {
    const key = row.contacto_id || '__no_contact__';
    if (seenContacts.has(key)) continue;
    seenContacts.add(key);
    if (row.direccion === 'inbound' || row.direccion === 'entrante') {
      pendingCount += 1;
    }
  }
  return pendingCount;
}

export async function getMensajesPaginated(
  filter?: MensajesQueryFilter,
  pagination?: PaginationParams
): Promise<PaginatedResult<Mensaje>> {
  assertSupabaseReady();
  const { from, to } = resolvePaginationRange(pagination);

  let query = supabase
    .from('mensajes')
    .select('*, contacto:contactos(*)', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (filter?.contactoId) {
    query = query.eq('contacto_id', filter.contactoId);
  }

  const safeTerm = sanitizePostgrestSearchTerm(filter?.searchTerm);
  if (safeTerm && typeof query.or === 'function') {
    query = query.or(`asunto.ilike.%${safeTerm}%,contenido.ilike.%${safeTerm}%`);
  }

  const { data, count, error } = await query.range(from, to);
  if (error) {
    throw toSupabaseError(error, 'Error al cargar mensajes paginados desde Supabase');
  }

  const items = (data || []) as Mensaje[];
  const totalCount = typeof count === 'number' ? count : items.length;
  return {
    items,
    totalCount,
    hasMore: to + 1 < totalCount,
  };
}

export async function saveMensajeStorage(mensaje: {
  contacto_id?: string | null;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  canal: 'email' | 'llamada' | string;
  direccion: 'inbound' | 'outbound' | string;
  asunto?: string | null;
  contenido: string;
  metadata?: Record<string, unknown>;
}): Promise<Mensaje> {
  const metaAsunto =
    mensaje.metadata && typeof mensaje.metadata.asunto === 'string' ? mensaje.metadata.asunto : null;
  const newMsg: Mensaje = {
    id: generateUUID(),
    created_at: new Date().toISOString(),
    contacto_id: mensaje.contacto_id || null,
    negocio_id: mensaje.negocio_id || null,
    proyecto_id: mensaje.proyecto_id || null,
    canal: mensaje.canal,
    direccion: mensaje.direccion,
    asunto: mensaje.asunto || metaAsunto,
    contenido: mensaje.contenido,
    leido: true,
    metadata: mensaje.metadata || null,
  };

  assertSupabaseReady();
  const { data, error } = await supabase.from('mensajes').insert(newMsg).select('*').single();
  if (error) {
    throw toSupabaseError(error, 'Error al guardar mensaje en Supabase');
  }
  const saved = (data || newMsg) as Mensaje;
  dispatchLocalChange('mensajes');
  return saved;
}

export interface RegistrarLlamadaYActividadParams {
  contacto_id?: string | null;
  proyecto_id?: string | null;
  negocio_id?: string | null;
  direccion: DireccionMensaje;
  resumen: string;
  duracion_minutos?: number;
  responsable?: string | null;
}

/**
 * Registra atómicamente una llamada en `mensajes` + `actividades` usando el RPC
 * transaccional `registrar_llamada_y_actividad` (ARQ-01), con fallback a inserción
 * secuencial únicamente cuando la función aún no existe en el esquema.
 */
export async function registrarLlamadaYActividad(
  params: RegistrarLlamadaYActividadParams
): Promise<Mensaje> {
  assertSupabaseReady();
  const duracion = Math.max(1, params.duracion_minutos || 5);
  const cleanSummary = params.resumen.trim();
  const safeContactoId = sanitizeUUID(params.contacto_id);
  const safeProyectoId = sanitizeUUID(params.proyecto_id);
  const safeNegocioId = sanitizeUUID(params.negocio_id);

  if (typeof supabase.rpc === 'function') {
    const { data: rpcData, error: rpcError } = await supabase.rpc('registrar_llamada_y_actividad', {
      p_contacto_id: safeContactoId,
      p_proyecto_id: safeProyectoId,
      p_negocio_id: safeNegocioId,
      p_direccion: params.direccion,
      p_resumen: cleanSummary,
      p_duracion_minutos: duracion,
      p_responsable: params.responsable || null,
      p_metadata: {},
    });

    if (rpcError) {
      if (!isRpcMissingError(rpcError)) {
        throw toSupabaseError(rpcError, 'Error al registrar llamada en Supabase');
      }
    } else if (rpcData && (rpcData as { mensaje?: Mensaje }).mensaje) {
      dispatchLocalChange('mensajes');
      dispatchLocalChange('actividades');
      return (rpcData as { mensaje: Mensaje }).mensaje;
    }
  }

  const payload = {
    contacto_id: safeContactoId ?? params.contacto_id ?? null,
    proyecto_id: safeProyectoId ?? params.proyecto_id ?? null,
    negocio_id: safeNegocioId ?? params.negocio_id ?? null,
    canal: 'llamada',
    direccion: params.direccion,
    contenido: cleanSummary,
    metadata: {
      duracion_minutos: duracion,
      registrado_manualmente: true,
      proyecto_id: safeProyectoId ?? params.proyecto_id ?? null,
      negocio_id: safeNegocioId ?? params.negocio_id ?? null,
      responsable: params.responsable || null,
      fecha: new Date().toISOString(),
    },
  };

  const { data, error: sbError } = await supabase
    .from('mensajes')
    .insert(payload)
    .select('*, contacto:contactos(*)')
    .single();

  if (sbError) {
    throw toSupabaseError(sbError, 'Error al registrar llamada en Supabase');
  }

  await saveActividadStorage({
    tipo: 'llamada',
    direccion: params.direccion,
    titulo: `Llamada ${params.direccion === 'inbound' ? 'Entrante' : 'Saliente'} (${duracion} min)`,
    descripcion: cleanSummary,
    contacto_id: safeContactoId ?? params.contacto_id ?? null,
    negocio_id: safeNegocioId ?? params.negocio_id ?? null,
    proyecto_id: safeProyectoId ?? params.proyecto_id ?? null,
    responsable: params.responsable || null,
    fecha: new Date().toISOString(),
    completada: true,
  });

  dispatchLocalChange('mensajes');
  return data as Mensaje;
}
