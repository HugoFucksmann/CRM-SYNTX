import { supabase } from '../lib/supabaseClient';
import { Plantilla } from '../types/crm';
import { generateUUID } from '../lib/utils';
import { assertSupabaseReady, dispatchLocalChange, fetchAllRows, toSupabaseError } from './serviceHelpers';

export async function getPlantillasStorage(): Promise<Plantilla[]> {
  const formatPlantillas = (items: Record<string, unknown>[]): Plantilla[] =>
    items.map(d => ({
      id: String(d.id || ''),
      created_at: String(d.created_at || ''),
      updated_at: d.updated_at ? String(d.updated_at) : undefined,
      titulo: String(d.titulo || ''),
      canal: String(d.canal || 'general'),
      categoria: (d.categoria as Plantilla['categoria']) || 'propuesta',
      asunto: d.asunto ? String(d.asunto) : undefined,
      cuerpo: String(d.cuerpo || d.contenido || ''),
      contenido: String(d.cuerpo || d.contenido || ''),
      tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
      atajo: d.atajo ? String(d.atajo) : '',
      created_by: d.created_by ? String(d.created_by) : null,
      updated_by: d.updated_by ? String(d.updated_by) : null,
    }));

  assertSupabaseReady();
  const { data, error } = await fetchAllRows<Record<string, unknown>>((from, to) =>
    supabase
      .from('crm_plantillas')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)
  );
  if (error) {
    throw toSupabaseError(error, 'Error al cargar plantillas desde Supabase');
  }
  return formatPlantillas(data || []);
}

export async function savePlantillaStorage(plantilla: Partial<Plantilla>): Promise<Plantilla> {
  const newPlantilla: Plantilla = {
    id: plantilla.id || generateUUID(),
    created_at: plantilla.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    titulo: plantilla.titulo || 'Nueva Plantilla',
    canal: plantilla.canal || 'general',
    categoria: plantilla.categoria || 'propuesta',
    asunto: plantilla.asunto || '',
    cuerpo: plantilla.cuerpo || plantilla.contenido || '',
    contenido: plantilla.cuerpo || plantilla.contenido || '',
    tags: plantilla.tags || [],
    atajo: plantilla.atajo || '',
  };

  assertSupabaseReady();
  const dbPayload = {
    id: newPlantilla.id,
    titulo: newPlantilla.titulo,
    canal: newPlantilla.canal || 'general',
    categoria: newPlantilla.categoria,
    asunto: newPlantilla.asunto,
    cuerpo: newPlantilla.cuerpo,
    tags: newPlantilla.tags || [],
    atajo: newPlantilla.atajo?.trim() || null,
    updated_at: newPlantilla.updated_at,
  };
  const { data, error } = await supabase
    .from('crm_plantillas')
    .upsert(dbPayload)
    .select()
    .single();
  if (error) {
    throw toSupabaseError(error, 'Error al guardar plantilla en Supabase');
  }
  const saved = {
    ...newPlantilla,
    ...(data || {}),
    canal: data?.canal || newPlantilla.canal,
    atajo: data?.atajo ?? newPlantilla.atajo ?? '',
    contenido: data?.cuerpo || data?.contenido || newPlantilla.cuerpo,
  } as Plantilla;
  dispatchLocalChange('plantillas');
  return saved;
}

export async function deletePlantillaStorage(id: string): Promise<boolean> {
  assertSupabaseReady();
  const { error } = await supabase.from('crm_plantillas').delete().eq('id', id);
  if (error) {
    throw toSupabaseError(error, 'Error al eliminar plantilla en Supabase');
  }
  dispatchLocalChange('plantillas');
  return true;
}
