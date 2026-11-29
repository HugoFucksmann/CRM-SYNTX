import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { Negocio, Proyecto, EtapaNegocio, ChangeEtapaParams } from '../types/crm';
import { useToast } from '../context/ToastContext';
import { normalizeString, generateUUID, sanitizeUUID } from '../lib/utils';
import { handleStageEmailAutomation } from '../lib/automations';
import { saveDocumentoStorage } from '../services/documentosService';
import { archivarProyectoEnCascadaStorage } from '../services/mantenimientoService';
import { convertDealToProjectWorkflow } from '../lib/projectConversion';
import { fetchContactos } from './useContactos';

const EMPTY_NEGOCIOS: Negocio[] = [];

export async function fetchNegocios(): Promise<Negocio[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data, error } = await supabase
    .from('negocios')
    .select('*, contacto:contactos(*), empresa:empresas(*)')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Error al cargar negocios desde Supabase');
  }

  type RawNegocioRow = Record<string, unknown> & {
    nombre_proyecto?: string;
    nombre?: string;
    valor?: number | null;
    valor_estimado?: number | null;
    responsable_nombre?: string | null;
    responsable?: string | null;
    contacto?: Negocio['contacto'];
    contacto_id?: string | null;
  };

  const formatted: Negocio[] = ((data || []) as RawNegocioRow[]).map(item => ({
    ...item,
    nombre_proyecto: item.nombre_proyecto || item.nombre || 'Sin título',
    valor_estimado: item.valor !== undefined ? item.valor : item.valor_estimado,
    responsable_nombre: item.responsable_nombre ?? item.responsable ?? null,
    pipeline: 'ventas',
    cliente: item.contacto,
    cliente_id: item.contacto_id,
  })) as Negocio[];
  return formatted;
}

export interface NegociosFilter {
  contactoId?: string;
  empresaId?: string;
  etapa?: string;
  archivado?: boolean | 'todas';
  searchTerm?: string;
  enabled?: boolean;
}

export function useNegocios(
  filterOrSearchTerm?: string | NegociosFilter,
  legacyFilter?: NegociosFilter
) {
  const queryClient = useQueryClient();
  const { success, error, warning } = useToast();

  let filter: NegociosFilter = {};
  if (typeof filterOrSearchTerm === 'string') {
    filter = { searchTerm: filterOrSearchTerm, ...(legacyFilter || {}) };
  } else if (filterOrSearchTerm && typeof filterOrSearchTerm === 'object') {
    filter = { ...filterOrSearchTerm, ...(legacyFilter || {}) };
  }

  const query = useQuery({
    queryKey: ['negocios'],
    queryFn: fetchNegocios,
    staleTime: 1000 * 30, // 30s
    enabled: filter.enabled ?? true,
  });

  const allNegocios = query.data || EMPTY_NEGOCIOS;
  const filterContactoId = filter.contactoId;
  const filterEmpresaId = filter.empresaId;
  const filterEtapa = filter.etapa;
  const filterSearchTerm = filter.searchTerm;
  const filterArchivado = filter.archivado;

  const filteredNegocios = useMemo(() => {
    const term = filterSearchTerm ? normalizeString(filterSearchTerm) : '';
    return allNegocios.filter(negocio => {
      if (filterContactoId && negocio.contacto_id !== filterContactoId) return false;
      if (filterEmpresaId && negocio.empresa_id !== filterEmpresaId) return false;
      if (filterEtapa && filterEtapa !== 'todas' && negocio.etapa !== filterEtapa) return false;

      if (term) {
        const nombre = normalizeString(negocio.nombre_proyecto || '');
        const cliente = normalizeString(negocio.contacto?.nombre || '');
        const empresa = normalizeString(negocio.contacto?.empresa || negocio.empresa?.nombre || '');
        const etapa = normalizeString(negocio.etapa || '');
        if (!nombre.includes(term) && !cliente.includes(term) && !empresa.includes(term) && !etapa.includes(term)) {
          return false;
        }
      }

      if (filterArchivado !== undefined && filterArchivado !== 'todas') {
        const isArchived = Boolean(negocio.archivado);
        if (isArchived !== filterArchivado) return false;
      }

      return true;
    });
  }, [allNegocios, filterContactoId, filterEmpresaId, filterEtapa, filterSearchTerm, filterArchivado]);

  // Active / Archived filters
  const negocios = useMemo(() => filteredNegocios.filter(n => !n.archivado), [filteredNegocios]);
  const negociosArchivados = useMemo(() => filteredNegocios.filter(n => n.archivado), [filteredNegocios]);

  const createMutation = useMutation({
    mutationFn: async (nuevo: Partial<Negocio> & { nombre_proyecto: string }) => {
      const payload: Record<string, unknown> = {
        id: nuevo.id || generateUUID(),
        nombre_proyecto: nuevo.nombre_proyecto.trim(),
        contacto_id: nuevo.contacto_id || nuevo.cliente_id || null,
        empresa_id: nuevo.empresa_id || null,
        etapa: nuevo.etapa || 'consulta',
        valor: nuevo.valor !== undefined ? nuevo.valor : (nuevo.valor_estimado || 0),
        moneda: nuevo.moneda || 'USD',
        probabilidad: nuevo.probabilidad !== undefined ? nuevo.probabilidad : 20,
        responsable: nuevo.responsable || nuevo.responsable_nombre || null,
        responsable_id: sanitizeUUID(nuevo.responsable_id),
        motivo_perdida: nuevo.motivo_perdida || null,
        link_reunion: nuevo.link_reunion || null,
        notas: nuevo.notas || null,
        fecha_inicio: nuevo.fecha_inicio || null,
        fecha_fin: nuevo.fecha_fin || null,
        fecha_cambio_etapa: new Date().toISOString(),
        archivado: nuevo.archivado ?? false,
      };

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data, error: sbError } = await supabase
        .from('negocios')
        .insert(payload)
        .select('*, contacto:contactos(*), empresa:empresas(*)')
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al crear oportunidad en Supabase');
      }

      const created: Negocio = {
        ...data,
        nombre_proyecto: data.nombre_proyecto,
        valor_estimado: data.valor,
        responsable_nombre: data.responsable_nombre ?? data.responsable ?? null,
        pipeline: 'ventas',
        cliente: data.contacto,
        cliente_id: data.contacto_id,
        archivado: data.archivado ?? false,
      };
      return created;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Oportunidad "${data.nombre_proyecto}" creada con éxito`);
    },
    onError: (err: Error) => {
      error(`Error al crear oportunidad: ${err.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (negocio: Partial<Negocio> & { id: string }) => {
      const { id } = negocio;
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (negocio.nombre_proyecto !== undefined) payload.nombre_proyecto = negocio.nombre_proyecto;
      const resolvedContactoId = negocio.contacto_id !== undefined ? negocio.contacto_id : negocio.cliente_id;
      if (resolvedContactoId !== undefined) payload.contacto_id = resolvedContactoId;
      if (negocio.empresa_id !== undefined) payload.empresa_id = negocio.empresa_id;
      if (negocio.etapa !== undefined) payload.etapa = negocio.etapa;
      const resolvedValor = negocio.valor !== undefined ? negocio.valor : negocio.valor_estimado;
      if (resolvedValor !== undefined) payload.valor = resolvedValor;
      if (negocio.moneda !== undefined) payload.moneda = negocio.moneda;
      if (negocio.probabilidad !== undefined) payload.probabilidad = negocio.probabilidad;
      const resolvedResponsable = negocio.responsable !== undefined ? negocio.responsable : negocio.responsable_nombre;
      if (resolvedResponsable !== undefined) payload.responsable = resolvedResponsable;
      if (negocio.responsable_id !== undefined) payload.responsable_id = sanitizeUUID(negocio.responsable_id);
      if (negocio.motivo_perdida !== undefined) payload.motivo_perdida = negocio.motivo_perdida;
      if (negocio.link_reunion !== undefined) payload.link_reunion = negocio.link_reunion;
      if (negocio.notas !== undefined) payload.notas = negocio.notas;
      if (negocio.fecha_inicio !== undefined) payload.fecha_inicio = negocio.fecha_inicio;
      if (negocio.fecha_fin !== undefined) payload.fecha_fin = negocio.fecha_fin;
      if (negocio.fecha_cambio_etapa !== undefined) payload.fecha_cambio_etapa = negocio.fecha_cambio_etapa;
      if (negocio.archivado !== undefined) payload.archivado = negocio.archivado;

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data, error: sbError } = await supabase
        .from('negocios')
        .update(payload)
        .eq('id', id)
        .select('*, contacto:contactos(*), empresa:empresas(*)')
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al actualizar oportunidad en Supabase');
      }

      const updated: Negocio = {
        ...data,
        nombre_proyecto: data.nombre_proyecto,
        valor_estimado: data.valor,
        responsable_nombre: data.responsable_nombre ?? data.responsable ?? null,
        pipeline: 'ventas',
        cliente: data.contacto,
        cliente_id: data.contacto_id,
      };
      return updated;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['negocio', data.id] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['proyecto', data.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Oportunidad "${data.nombre_proyecto}" actualizada`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar oportunidad: ${err.message}`);
    },
  });

  const changeEtapaMutation = useMutation({
    mutationFn: async (params: ChangeEtapaParams) => {
      const targetId = params.negocioId || params.proyectoId;
      if (!targetId) throw new Error('ID de oportunidad no especificado');

      const currentNegocios = queryClient.getQueryData<Negocio[]>(['negocios']) ?? [];
      const existing =
        currentNegocios.find(n => n.id === targetId) ??
        queryClient.getQueryData<Negocio>(['negocio', targetId]) ??
        (queryClient.getQueryData<Proyecto>(['proyecto', targetId]) as unknown as Negocio | undefined);
      const nuevaEtapa = params.nuevaEtapa;

      const updatePayload: Record<string, unknown> = {
        etapa: nuevaEtapa,
        fecha_cambio_etapa: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (params.motivoPerdida) updatePayload.motivo_perdida = params.motivoPerdida;
      if (params.valorEstimado !== undefined) updatePayload.valor = params.valorEstimado;
      if (params.moneda) updatePayload.moneda = params.moneda;
      if (params.fechaInicio) updatePayload.fecha_inicio = params.fechaInicio;

      // 1. Update Negocio in DB
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { error: sbError } = await supabase.from('negocios').update(updatePayload).eq('id', targetId);
      if (sbError) {
        throw new Error(sbError.message || 'Error al actualizar etapa en Supabase');
      }

      // 2. Stage gate automatic actions (historial de negocios lo registra trigger trg_log_etapa_change)
      if (nuevaEtapa === 'propuesta_presupuesto' && params.crearDocumentoPresupuesto) {
        const docTitle = `Presupuesto Inicial: ${existing?.nombre_proyecto || 'Propuesta Comercial'}`;
        await saveDocumentoStorage({
          negocio_id: targetId,
          contacto_id: existing?.contacto_id || params.contactoId,
          titulo: docTitle,
          tipo: 'presupuesto',
          moneda: params.moneda || existing?.moneda || 'USD',
          items: [
            {
              id: generateUUID(),
              descripcion: 'Desarrollo de Software & Arquitectura Cloud',
              cantidad: 1,
              precio_unitario: params.valorEstimado || existing?.valor || existing?.valor_estimado || 0,
              total: params.valorEstimado || existing?.valor || existing?.valor_estimado || 0,
            },
          ],
          estado: 'borrador',
        });
      }

      const selectedDocId = params.documentoId || params.presupuestoId;
      const contactObj =
        existing?.contacto ||
        (params.contactoId ? (await fetchContactos()).find(c => c.id === params.contactoId) : null);

      let emailWarning: string | undefined;

      // 3. If deal transitioned to 'ganado', run unified conversion workflow (5% progress + kickoff tasks + inicio_proyecto email)
      if (nuevaEtapa === 'ganado') {
        const dealForConversion: Negocio = existing || {
          id: targetId,
          nombre_proyecto: params.nombreProyectoNuevo || 'Nuevo Proyecto Ganado',
          etapa: 'ganado',
          contacto_id: params.contactoId || null,
          valor: params.valorEstimado ?? 0,
          moneda: params.moneda || 'USD',
          fecha_inicio: params.fechaInicio || new Date().toISOString(),
          created_at: new Date().toISOString(),
        };
        const workflowRes = await convertDealToProjectWorkflow({
          deal: dealForConversion,
          documentoId: selectedDocId,
          customPayload: params.nombreProyectoNuevo ? { nombre: params.nombreProyectoNuevo } : undefined,
          montoTotal: params.valorEstimado,
          moneda: params.moneda,
          fechaInicio: params.fechaInicio,
          customEmailOptions: params.customEmailOptions,
          contactOverride: contactObj,
          markDealGanado: false,
        });
        emailWarning = workflowRes.emailWarning;
      } else {
        if (selectedDocId) {
          await supabase
            .from('crm_documentos')
            .update({ estado: 'aprobado', updated_at: new Date().toISOString() })
            .eq('id', selectedDocId);
        }

        // 4. Send non-ganado Stage Email Automation
        if (contactObj && !params.customEmailOptions?.skipEmail) {
          try {
            const autoRes = await handleStageEmailAutomation({
              etapa: nuevaEtapa as EtapaNegocio,
              pipeline: 'ventas',
              contacto: contactObj,
              proyectoNombre: existing?.nombre_proyecto || 'Tu Proyecto',
              proyectoId: targetId,
              empresaNombre: contactObj.empresa || existing?.empresa?.nombre,
              customOptions: params.customEmailOptions,
            });
            if (autoRes?.emailWarning) {
              emailWarning = autoRes.emailWarning;
            }
          } catch {}
        }
      }

      return { id: targetId, ...updatePayload, emailWarning };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['negocio', data.id] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['documentos'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['historial'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Etapa comercial actualizada`);
      if (data?.emailWarning) {
        warning(data.emailWarning, 'Aviso de Envío');
      }
    },
    onError: (err: Error) => {
      error(`Error al cambiar etapa: ${err.message}`);
    },
  });

  const toggleArchivado = useMutation({
    mutationFn: async ({ id, archivado }: { id: string; archivado: boolean; archivarTareas?: boolean }) => {
      await archivarProyectoEnCascadaStorage(id, archivado);
      return { id, archivado };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['negocio', data.id] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(data.archivado ? 'Oportunidad archivada' : 'Oportunidad desarchivada');
    },
    onError: (err: Error) => {
      error(`Error al cambiar estado de archivado: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { error: sbError } = await supabase.from('negocios').delete().eq('id', id);
      if (sbError) {
        throw new Error(sbError.message || 'Error al eliminar oportunidad en Supabase');
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success('Oportunidad eliminada');
    },
    onError: (err: Error) => {
      error(`Error al eliminar oportunidad: ${err.message}`);
    },
  });

  return useMemo(
    () => ({
      negocios,
      negociosArchivados,
      allNegocios,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: query.refetch,
      createNegocio: createMutation.mutateAsync,
      isCreating: createMutation.isPending,
      updateNegocio: updateMutation.mutateAsync,
      isUpdating: updateMutation.isPending,
      changeEtapa: changeEtapaMutation.mutateAsync,
      isChangingEtapa: changeEtapaMutation.isPending,
      toggleArchivado: toggleArchivado.mutateAsync,
      isTogglingArchivado: toggleArchivado.isPending,
      deleteNegocio: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
    }),
    [
      negocios,
      negociosArchivados,
      allNegocios,
      query.isLoading,
      query.isError,
      query.error,
      query.refetch,
      createMutation.mutateAsync,
      createMutation.isPending,
      updateMutation.mutateAsync,
      updateMutation.isPending,
      changeEtapaMutation.mutateAsync,
      changeEtapaMutation.isPending,
      toggleArchivado.mutateAsync,
      toggleArchivado.isPending,
      deleteMutation.mutateAsync,
      deleteMutation.isPending,
    ]
  );
}

export function useNegocioDetalle(id?: string) {
  return useQuery({
    queryKey: ['negocio', id],
    queryFn: async () => {
      if (!id) return null;

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      const { data, error } = await supabase
        .from('negocios')
        .select('*, contacto:contactos(*), empresa:empresas(*)')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        throw new Error(error.message || 'Error al cargar detalle del negocio en Supabase');
      }

      if (!data) return null;

      return {
        ...data,
        nombre_proyecto: data.nombre_proyecto,
        valor_estimado: data.valor,
        responsable_nombre: data.responsable_nombre ?? data.responsable ?? null,
        pipeline: 'ventas',
        cliente: data.contacto,
        cliente_id: data.contacto_id,
      } as Negocio;
    },
    enabled: Boolean(id),
  });
}
