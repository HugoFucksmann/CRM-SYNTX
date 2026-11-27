import { supabase } from '../lib/supabaseClient';
import { Contacto } from '../types/crm';
import { isMissingJoinRelationError, sanitizePostgrestSearchTerm } from '../lib/utils';
import {
  assertSupabaseReady,
  PaginatedResult,
  PaginationParams,
  resolvePaginationRange,
  toSupabaseError,
} from './serviceHelpers';

type RawContactoRow = Record<string, unknown> & {
  empresa_rel?: { nombre?: string } | null;
};

function formatContactoRows(rows: RawContactoRow[]): Contacto[] {
  return rows.map(c => ({
    ...c,
    empresa: c.empresa || c.empresa_rel?.nombre || '',
    recibir_emails_etapas: c.recibir_emails_etapas ?? true,
  })) as Contacto[];
}

export async function getContactosStorage(): Promise<Contacto[]> {
  assertSupabaseReady();

  const joinedRes = await supabase
    .from('contactos')
    .select('*, empresa_rel:empresas(*)')
    .order('created_at', { ascending: false });

  let data = joinedRes.data;
  if (joinedRes.error) {
    if (!isMissingJoinRelationError(joinedRes.error)) {
      throw toSupabaseError(joinedRes.error, 'Error al cargar contactos desde Supabase');
    }
    const simpleRes = await supabase
      .from('contactos')
      .select('*')
      .order('created_at', { ascending: false });

    if (simpleRes.error) {
      throw toSupabaseError(simpleRes.error, 'Error al cargar contactos desde Supabase');
    }
    data = simpleRes.data;
  }

  return formatContactoRows((data || []) as RawContactoRow[]);
}

export async function getContactosPaginated(
  filter?: { searchTerm?: string; archivado?: boolean | 'todas' },
  pagination?: PaginationParams
): Promise<PaginatedResult<Contacto>> {
  assertSupabaseReady();
  const { from, to } = resolvePaginationRange(pagination);
  const safeTerm = sanitizePostgrestSearchTerm(filter?.searchTerm);

  const runPaged = async (selectExpr: string) => {
    let query = supabase
      .from('contactos')
      .select(selectExpr, { count: 'exact' })
      .order('created_at', { ascending: false });

    if (filter?.archivado !== undefined && filter.archivado !== 'todas') {
      query = query.eq('archivado', Boolean(filter.archivado));
    }

    if (safeTerm && typeof query.or === 'function') {
      query = query.or(
        `nombre.ilike.%${safeTerm}%,email.ilike.%${safeTerm}%,empresa.ilike.%${safeTerm}%,cargo.ilike.%${safeTerm}%,telefono.ilike.%${safeTerm}%,fuente.ilike.%${safeTerm}%`
      );
    }

    return await query.range(from, to);
  };

  let res = await runPaged('*, empresa_rel:empresas(*)');
  if (res.error && isMissingJoinRelationError(res.error)) {
    res = await runPaged('*');
  }
  if (res.error) {
    throw toSupabaseError(res.error, 'Error al cargar contactos paginados desde Supabase');
  }

  const items = formatContactoRows((res.data || []) as unknown as RawContactoRow[]);
  const totalCount = typeof res.count === 'number' ? res.count : items.length;
  return {
    items,
    totalCount,
    hasMore: to + 1 < totalCount,
  };
}
