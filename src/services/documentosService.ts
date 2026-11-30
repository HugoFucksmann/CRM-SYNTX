import { supabase } from '../lib/supabaseClient';
import { Documento, DocumentoItem, TipoDocumento } from '../types/crm';
import {
  generateUUID,
  sanitizeUUID,
  isMissingJoinRelationError,
  sanitizePostgrestSearchTerm,
  sanitizeExternalUrl,
} from '../lib/utils';
import { deleteFromSupabaseStorage } from '../lib/supabaseStorage';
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

export interface DocumentosQueryFilter {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityId?: string;
  entityIds?: string[];
  tipo?: TipoDocumento | 'todos' | 'documentos_comerciales' | 'cloud_links' | 'supabase_storage';
  estado?: string;
  searchTerm?: string;
}

interface RawDocumentoItemRow extends Partial<DocumentoItem> {
  _meta?: {
    notas?: string;
    terminos_condiciones?: string;
    storage_path?: string | null;
    storage_bucket?: string | null;
    local_folder_path?: string | null;
    fecha_vencimiento?: string | null;
    archivo_nombre?: string | null;
    file_size?: number | null;
    mime_type?: string | null;
  };
}

interface FilterableDocumentosQuery<Self> {
  eq(column: string, value: unknown): Self;
  in(column: string, values: readonly unknown[]): Self;
  or(filters: string): Self;
}

function mapDocumentoRows(rows: Record<string, unknown>[]): Documento[] {
  return rows.map(d => {
    const rawList = Array.isArray(d.items) ? (d.items as RawDocumentoItemRow[]) : [];
    const rawItems = rawList.filter(it => it && !it._meta) as DocumentoItem[];
    const metaItem = rawList.find(it => it && it._meta);
    const meta = metaItem?._meta || {};
    const calculatedSubtotal = rawItems.reduce(
      (acc: number, it: DocumentoItem) => acc + (it.total || it.cantidad * it.precio_unitario || 0),
      0
    );
    const discount = Number(d.descuento_porcentaje) || 0;
    const calculatedTotal = calculatedSubtotal * (1 - discount / 100);
    const createdAt = typeof d.created_at === 'string' ? d.created_at : undefined;

    return {
      ...d,
      id: String(d.id || ''),
      created_at: createdAt || '',
      updated_at: typeof d.updated_at === 'string' ? d.updated_at : undefined,
      contacto_id: (d.contacto_id as string | null | undefined) ?? null,
      negocio_id: (d.negocio_id as string | null | undefined) ?? null,
      proyecto_id: (d.proyecto_id as string | null | undefined) ?? null,
      numero_documento: String(d.numero_documento || ''),
      titulo: String(d.titulo || ''),
      tipo: (d.tipo as TipoDocumento) || 'presupuesto',
      moneda: (d.moneda as Documento['moneda']) || 'USD',
      descuento_porcentaje: discount,
      items: rawItems,
      subtotal: d.subtotal !== null && d.subtotal !== undefined ? Number(d.subtotal) : calculatedSubtotal,
      total:
        d.total !== null && d.total !== undefined
          ? Number(d.total)
          : Math.round(calculatedTotal * 100) / 100,
      estado: d.estado === 'aceptado' ? 'aprobado' : ((d.estado as Documento['estado']) || 'borrador'),
      url_externa: (d.url_externa as string | null | undefined) ?? null,
      servicio_cloud: d.servicio_cloud as Documento['servicio_cloud'],
      notas: d.notas !== null && d.notas !== undefined ? String(d.notas) : meta.notas || '',
      terminos_condiciones:
        d.terminos_condiciones !== null && d.terminos_condiciones !== undefined
          ? String(d.terminos_condiciones)
          : meta.terminos_condiciones || '',
      storage_path: (d.storage_path as string | null | undefined) ?? meta.storage_path ?? null,
      storage_bucket: (d.storage_bucket as string | null | undefined) ?? meta.storage_bucket ?? 'documentos',
      local_folder_path: (d.local_folder_path as string | null | undefined) ?? meta.local_folder_path ?? null,
      fecha_vencimiento: (d.fecha_vencimiento as string | null | undefined) || meta.fecha_vencimiento || null,
      archivo_nombre: (d.archivo_nombre as string | null | undefined) ?? meta.archivo_nombre ?? null,
      file_size: (d.file_size as number | null | undefined) ?? meta.file_size ?? null,
      mime_type: (d.mime_type as string | null | undefined) ?? meta.mime_type ?? null,
      created_by: (d.created_by as string | null | undefined) ?? null,
      updated_by: (d.updated_by as string | null | undefined) ?? null,
      contacto: (d.contacto as Documento['contacto']) ?? null,
      negocio: (d.negocio as Documento['negocio']) ?? null,
      proyecto: (d.proyecto as Documento['proyecto']) ?? null,
      fecha_emision:
        (d.fecha_emision as string | undefined) ||
        (createdAt ? createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
    } as Documento;
  });
}

function applyDocumentosFilters<TQuery extends FilterableDocumentosQuery<TQuery>>(
  query: TQuery,
  filter?: DocumentosQueryFilter
): { query: TQuery; emptyResult: boolean } {
  const hasExplicitEntityFilter =
    Boolean(filter?.entityId) || Boolean(filter?.entityIds && filter.entityIds.length > 0);
  const entityScopeIds = resolveUniqueUUIDs([filter?.entityId, ...(filter?.entityIds || [])]);
  if (hasExplicitEntityFilter && entityScopeIds.length === 0) return { query, emptyResult: true };
  const entityOrClause = buildEntityOrClause(entityScopeIds);

  const safeContactoId = filter?.contactoId ? sanitizeUUID(filter.contactoId) : null;
  if (filter?.contactoId && !safeContactoId) return { query, emptyResult: true };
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
    if (filter.tipo === 'documentos_comerciales') {
      nextQuery = nextQuery.in('tipo', ['presupuesto', 'propuesta', 'brief', 'contrato', 'factura']);
    } else if (filter.tipo === 'cloud_links') {
      nextQuery = nextQuery.in('tipo', ['adjunto_supabase', 'adjunto_drive', 'enlace']);
    } else if (filter.tipo === 'supabase_storage') {
      if (typeof nextQuery.or === 'function') {
        nextQuery = nextQuery.or('tipo.eq.adjunto_supabase,storage_path.not.is.null');
      } else {
        nextQuery = nextQuery.eq('tipo', 'adjunto_supabase');
      }
    } else {
      nextQuery = nextQuery.eq('tipo', filter.tipo);
    }
  }

  if (filter?.estado && filter.estado !== 'todos') {
    if (filter.estado === 'aprobado') {
      nextQuery = nextQuery.in('estado', ['aprobado', 'aceptado']);
    } else {
      nextQuery = nextQuery.eq('estado', filter.estado);
    }
  }

  const safeTerm = sanitizePostgrestSearchTerm(filter?.searchTerm);
  if (safeTerm && typeof nextQuery.or === 'function') {
    nextQuery = nextQuery.or(
      `titulo.ilike.%${safeTerm}%,numero_documento.ilike.%${safeTerm}%,storage_path.ilike.%${safeTerm}%`
    );
  }

  return { query: nextQuery, emptyResult: false };
}

export async function getDocumentosStorage(filter?: DocumentosQueryFilter): Promise<Documento[]> {
  assertSupabaseReady();

  const baseQuery = supabase
    .from('crm_documentos')
    .select('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)')
    .order('created_at', { ascending: false });
  const applied = applyDocumentosFilters(baseQuery, filter);
  if (applied.emptyResult) return [];

  const { data, error } = await applied.query;
  if (!error) {
    return mapDocumentoRows((data || []) as Record<string, unknown>[]);
  }
  if (!isMissingJoinRelationError(error)) {
    throw toSupabaseError(error, 'Error al cargar documentos desde Supabase');
  }

  const simpleBase = supabase
    .from('crm_documentos')
    .select('*')
    .order('created_at', { ascending: false });
  const simpleApplied = applyDocumentosFilters(simpleBase, filter);
  const { data: simpleData, error: simpleError } = await simpleApplied.query;
  if (simpleError) {
    throw toSupabaseError(simpleError, 'Error al cargar documentos desde Supabase');
  }
  return mapDocumentoRows((simpleData || []) as Record<string, unknown>[]);
}

export async function getDocumentosSummaryStorage(): Promise<Documento[]> {
  assertSupabaseReady();
  const { data, error } = await supabase
    .from('crm_documentos')
    .select('id, tipo, estado, moneda, subtotal, total, descuento_porcentaje, fecha_emision, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw toSupabaseError(error, 'Error al cargar resumen de documentos desde Supabase');
  }
  return mapDocumentoRows((data || []) as Record<string, unknown>[]);
}

export async function getDocumentosPaginated(
  filter?: DocumentosQueryFilter,
  pagination?: PaginationParams
): Promise<PaginatedResult<Documento>> {
  assertSupabaseReady();
  const { from, to } = resolvePaginationRange(pagination);

  const runPaged = async (selectExpr: string) => {
    const baseQuery = supabase
      .from('crm_documentos')
      .select(selectExpr, { count: 'exact' })
      .order('created_at', { ascending: false });
    const applied = applyDocumentosFilters(baseQuery, filter);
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
    throw toSupabaseError(res.error, 'Error al cargar documentos paginados desde Supabase');
  }

  const items = mapDocumentoRows((res.data || []) as Record<string, unknown>[]);
  const totalCount = typeof res.count === 'number' ? res.count : items.length;
  return {
    items,
    totalCount,
    hasMore: to + 1 < totalCount,
  };
}

function matchesHostnameOrSubdomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function detectCloudServiceFromUrl(
  rawUrl?: string | null
): 'figma' | 'google_drive' | 'notion' | 'dropbox' | 'otro' {
  const safeUrl = sanitizeExternalUrl(rawUrl);
  if (!safeUrl) return 'otro';
  try {
    const host = new URL(safeUrl).hostname.toLowerCase();
    if (matchesHostnameOrSubdomain(host, 'figma.com')) return 'figma';
    if (host === 'drive.google.com' || host === 'docs.google.com') return 'google_drive';
    if (matchesHostnameOrSubdomain(host, 'notion.so') || matchesHostnameOrSubdomain(host, 'notion.site')) {
      return 'notion';
    }
    if (matchesHostnameOrSubdomain(host, 'dropbox.com')) return 'dropbox';
    return 'otro';
  } catch {
    return 'otro';
  }
}

export async function saveDocumentoStorage(doc: Partial<Documento>): Promise<Documento> {
  const calculatedItems = doc.items || [];
  const subtotal = calculatedItems.reduce(
    (acc: number, it: DocumentoItem) => acc + (it.total || it.cantidad * it.precio_unitario || 0),
    0
  );
  const discount = doc.descuento_porcentaje || 0;
  const total = subtotal * (1 - discount / 100);

  const newDoc: Documento = {
    id: doc.id || generateUUID(),
    created_at: doc.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    numero_documento:
      doc.numero_documento || `DOC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    titulo: doc.titulo || 'Documento sin título',
    tipo: doc.tipo || 'presupuesto',
    contacto_id: doc.contacto_id || null,
    negocio_id: doc.negocio_id || null,
    proyecto_id: doc.proyecto_id || null,
    fecha_emision: doc.fecha_emision || new Date().toISOString().split('T')[0],
    fecha_vencimiento: doc.fecha_vencimiento || null,
    moneda: doc.moneda || 'USD',
    items: calculatedItems,
    subtotal: doc.subtotal !== undefined ? doc.subtotal : subtotal,
    descuento_porcentaje: discount,
    total: doc.total !== undefined ? doc.total : Math.round(total * 100) / 100,
    notas: doc.notas || '',
    terminos_condiciones: doc.terminos_condiciones || '',
    url_externa: doc.url_externa || null,
    storage_path: doc.storage_path || null,
    storage_bucket: doc.storage_bucket || 'documentos',
    file_size: doc.file_size || null,
    mime_type: doc.mime_type || null,
    local_folder_path: doc.local_folder_path || null,
    servicio_cloud:
      doc.servicio_cloud ||
      (doc.storage_path ? 'supabase' : detectCloudServiceFromUrl(doc.url_externa)),
    archivo_nombre: doc.archivo_nombre || null,
    estado: doc.estado === 'aceptado' ? 'aprobado' : doc.estado || 'borrador',
    contacto: doc.contacto || null,
    negocio: doc.negocio || null,
    proyecto: doc.proyecto || null,
  };

  assertSupabaseReady();

  const fullPayload: Record<string, unknown> = {
    id: newDoc.id,
    contacto_id: newDoc.contacto_id ?? null,
    negocio_id: newDoc.negocio_id ?? null,
    proyecto_id: newDoc.proyecto_id ?? null,
    numero_documento: newDoc.numero_documento,
    titulo: newDoc.titulo,
    tipo: newDoc.tipo,
    moneda: newDoc.moneda,
    descuento_porcentaje: newDoc.descuento_porcentaje,
    subtotal: newDoc.subtotal,
    total: newDoc.total,
    notas: newDoc.notas || null,
    terminos_condiciones: newDoc.terminos_condiciones || null,
    fecha_emision: newDoc.fecha_emision || null,
    fecha_vencimiento: newDoc.fecha_vencimiento || null,
    items: calculatedItems,
    estado: newDoc.estado,
    url_externa: newDoc.url_externa,
    servicio_cloud: newDoc.servicio_cloud,
    storage_path: newDoc.storage_path || null,
    storage_bucket: newDoc.storage_bucket || 'documentos',
    archivo_nombre: newDoc.archivo_nombre || null,
    file_size: newDoc.file_size ?? null,
    mime_type: newDoc.mime_type || null,
    local_folder_path: newDoc.local_folder_path || null,
    updated_at: newDoc.updated_at,
  };

  const upsertRes = await supabase
    .from('crm_documentos')
    .upsert(fullPayload)
    .select('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)')
    .single();

  if (upsertRes.error) {
    throw toSupabaseError(upsertRes.error, 'Error al guardar documento en Supabase');
  }

  const saved = {
    ...newDoc,
    ...(upsertRes.data || {}),
    estado: (upsertRes.data?.estado === 'aceptado' ? 'aprobado' : upsertRes.data?.estado) || newDoc.estado,
    items: calculatedItems,
  } as Documento;
  dispatchLocalChange('documentos');
  return saved;
}

export async function updateDocumentoEstadoStorage(
  id: string,
  estado: string
): Promise<Documento> {
  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new Error('ID de documento inválido.');
  }
  assertSupabaseReady();
  const normalizedEstado = estado === 'aceptado' ? 'aprobado' : estado;
  const updatedAt = new Date().toISOString();

  const runUpdate = async (selectExpr: string) =>
    supabase
      .from('crm_documentos')
      .update({ estado: normalizedEstado, updated_at: updatedAt })
      .eq('id', id)
      .select(selectExpr)
      .single();

  let res = await runUpdate('*, contacto:contactos(*), negocio:negocios(*), proyecto:proyectos(*)');
  if (res.error && isMissingJoinRelationError(res.error)) {
    res = await runUpdate('*');
  }
  if (res.error || !res.data) {
    throw toSupabaseError(res.error || new Error('Documento no encontrado'), 'Error al actualizar estado del documento en Supabase');
  }

  const mapped = mapDocumentoRows([res.data as unknown as Record<string, unknown>])[0];
  dispatchLocalChange('documentos');
  return mapped;
}

export async function deleteDocumentoStorage(id: string): Promise<boolean> {
  assertSupabaseReady();
  const { data: existingDoc } = await supabase
    .from('crm_documentos')
    .select('storage_path, storage_bucket')
    .eq('id', id)
    .maybeSingle();

  const { error } = await supabase.from('crm_documentos').delete().eq('id', id);
  if (error) {
    throw toSupabaseError(error, 'Error al eliminar documento en Supabase');
  }

  if (existingDoc?.storage_path) {
    await deleteFromSupabaseStorage(
      existingDoc.storage_path,
      existingDoc.storage_bucket || 'documentos'
    );
  }
  dispatchLocalChange('documentos');
  return true;
}
