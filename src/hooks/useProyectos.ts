import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  Proyecto,
  EtapaNegocio,
  ChangeEtapaParams,
} from '../types/crm';
import { useToast } from '../context/ToastContext';
import { normalizeString, generateUUID, sanitizeUUID } from '../lib/utils';
import { handleStageEmailAutomation } from '../lib/automations';
import {
  archivarProyectoEnCascadaStorage,
  deleteMultiplesProyectosStorage,
  setMultiplesProyectosArchivadoStorage,
  purgarRegistrosArchivadosStorage,
} from '../services/mantenimientoService';
import { convertDealToProjectWorkflow } from '../lib/projectConversion';
import { fetchContactos } from './useContactos';
import { fetchNegocios } from './useNegocios';

const EMPTY_PROYECTOS: Proyecto[] = [];

export async function fetchProyectos(): Promise<Proyecto[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data, error } = await supabase
    .from('proyectos')
    .select('*, contacto:contactos(*), empresa:empresas(*), negocio:negocios(*)')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Error al cargar proyectos desde Supabase');
  }

  type RawProyectoRow = Record<string, unknown> & {
    nombre?: string;
    nombre_proyecto?: string;
    presupuesto_total?: number | null;
    progreso?: number | null;
    saldo_pendiente?: number | null;
    responsable_nombre?: string | null;
    responsable?: string | null;
    contacto?: Proyecto['contacto'];
    contacto_id?: string | null;
  };

  const formatted: Proyecto[] = ((data || []) as RawProyectoRow[]).map(item => ({
    ...item,
    nombre_proyecto: item.nombre || item.nombre_proyecto || 'Sin título',
    valor_estimado: item.presupuesto_total,
    progreso_desarrollo: item.progreso,
    saldo_monto: item.saldo_pendiente,
    responsable_nombre: item.responsable_nombre ?? item.responsable ?? null,
    pipeline: 'desarrollo',
    cliente: item.contacto,
    cliente_id: item.contacto_id,
  })) as Proyecto[];
  return formatted;
}

export interface ProyectosFilter {
  contactoId?: string;
  empresaId?: string;
  negocioId?: string;
  etapa?: string;
  archivado?: boolean | 'todas';
  searchTerm?: string;
  enabled?: boolean;
}

export function useProyectos(
  filterOrSearchTerm?: string | ProyectosFilter,
  legacyFilter?: ProyectosFilter
) {
  const queryClient = useQueryClient();
  const { success, error, warning } = useToast();

  let filter: ProyectosFilter = {};
  if (typeof filterOrSearchTerm === 'string') {
    filter = { searchTerm: filterOrSearchTerm, ...(legacyFilter || {}) };
  } else if (filterOrSearchTerm && typeof filterOrSearchTerm === 'object') {
    filter = { ...filterOrSearchTerm, ...(legacyFilter || {}) };
  }

  const query = useQuery({
    queryKey: ['proyectos'],
    queryFn: fetchProyectos,
    staleTime: 1000 * 30, // 30s
    enabled: filter.enabled ?? true,
  });

  const allProyectos = query.data || EMPTY_PROYECTOS;
  const filterContactoId = filter.contactoId;
  const filterEmpresaId = filter.empresaId;
  const filterNegocioId = filter.negocioId;
  const filterEtapa = filter.etapa;
  const filterSearchTerm = filter.searchTerm;
  const filterArchivado = filter.archivado;

  const filteredProyectos = useMemo(() => {
    const term = filterSearchTerm ? normalizeString(filterSearchTerm) : '';
    return allProyectos.filter(proyecto => {
      if (filterContactoId && proyecto.contacto_id !== filterContactoId) return false;
      if (filterEmpresaId && proyecto.empresa_id !== filterEmpresaId) return false;
      if (filterNegocioId && proyecto.negocio_id !== filterNegocioId) return false;
      if (filterEtapa && filterEtapa !== 'todas' && proyecto.etapa !== filterEtapa) return false;

      if (term) {
        const nombre = normalizeString(proyecto.nombre || proyecto.nombre_proyecto || '');
        const cliente = normalizeString(proyecto.contacto?.nombre || '');
        const empresa = normalizeString(proyecto.contacto?.empresa || proyecto.empresa?.nombre || '');
        const etapa = normalizeString(proyecto.etapa || '');
        if (!nombre.includes(term) && !cliente.includes(term) && !empresa.includes(term) && !etapa.includes(term)) {
          return false;
        }
      }

      if (filterArchivado !== undefined && filterArchivado !== 'todas') {
        const isArchived = Boolean(proyecto.archivado);
        if (isArchived !== filterArchivado) return false;
      }

      return true;
    });
  }, [allProyectos, filterContactoId, filterEmpresaId, filterNegocioId, filterEtapa, filterSearchTerm, filterArchivado]);

  const proyectos = useMemo(() => filteredProyectos.filter(p => !p.archivado), [filteredProyectos]);
  const proyectosArchivados = useMemo(() => filteredProyectos.filter(p => p.archivado), [filteredProyectos]);

  const createMutation = useMutation({
    mutationFn: async (nuevo: Partial<Proyecto> & { nombre_proyecto?: string; nombre?: string }) => {
      const nombreFinal = (nuevo.nombre || nuevo.nombre_proyecto || 'Nuevo Proyecto').trim();
      const budget = Number(nuevo.presupuesto_total ?? nuevo.valor_estimado ?? 0);
      const anticipoPct = Number(nuevo.anticipo_porcentaje ?? 50);
      const anticipoMonto = Number(nuevo.anticipo_monto ?? (budget * anticipoPct) / 100);
      const saldo = budget - anticipoMonto;

      const payload: Record<string, unknown> = {
        id: nuevo.id || generateUUID(),
        negocio_id: nuevo.negocio_id || null,
        contacto_id: nuevo.contacto_id || nuevo.cliente_id || null,
        empresa_id: nuevo.empresa_id || null,
        nombre: nombreFinal,
        descripcion: nuevo.descripcion || null,
        etapa: nuevo.etapa || 'inicio_proyecto',
        progreso: nuevo.progreso !== undefined ? nuevo.progreso : (nuevo.progreso_desarrollo || 0),
        responsable: nuevo.responsable || nuevo.responsable_nombre || null,
        responsable_id: sanitizeUUID(nuevo.responsable_id),
        presupuesto_total: budget,
        anticipo_monto: anticipoMonto,
        anticipo_porcentaje: anticipoPct,
        anticipo_cobrado: nuevo.anticipo_cobrado ?? false,
        saldo_pendiente: saldo,
        moneda: nuevo.moneda || 'USD',
        figma_url: nuevo.figma_url || null,
        repositorio_url: nuevo.repositorio_url || null,
        staging_url: nuevo.staging_url || null,
        produccion_url: nuevo.produccion_url || null,
        fecha_inicio: nuevo.fecha_inicio || new Date().toISOString(),
        fecha_fin_estimada: nuevo.fecha_fin_estimada || nuevo.fecha_fin || null,
        archivado: nuevo.archivado ?? false,
      };

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data, error: sbError } = await supabase
        .from('proyectos')
        .insert(payload)
        .select('*, contacto:contactos(*), empresa:empresas(*), negocio:negocios(*)')
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al crear proyecto en Supabase');
      }

      const created: Proyecto = {
        ...data,
        nombre_proyecto: data.nombre,
        valor_estimado: data.presupuesto_total,
        progreso_desarrollo: data.progreso,
        saldo_monto: data.saldo_pendiente,
        responsable_nombre: data.responsable_nombre ?? data.responsable ?? null,
        pipeline: 'desarrollo',
        cliente: data.contacto,
        cliente_id: data.contacto_id,
        archivado: data.archivado ?? false,
      };
      return created;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Proyecto "${data.nombre || data.nombre_proyecto}" iniciado con éxito`);
    },
    onError: (err: Error) => {
      error(`Error al crear proyecto: ${err.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (proyecto: Partial<Proyecto> & { id: string }) => {
      const { id } = proyecto;
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      const resolvedNombre = proyecto.nombre !== undefined ? proyecto.nombre : proyecto.nombre_proyecto;
      if (resolvedNombre !== undefined) payload.nombre = resolvedNombre;
      if (proyecto.negocio_id !== undefined) payload.negocio_id = proyecto.negocio_id;
      const resolvedContactoId = proyecto.contacto_id !== undefined ? proyecto.contacto_id : proyecto.cliente_id;
      if (resolvedContactoId !== undefined) payload.contacto_id = resolvedContactoId;
      if (proyecto.empresa_id !== undefined) payload.empresa_id = proyecto.empresa_id;
      if (proyecto.descripcion !== undefined) payload.descripcion = proyecto.descripcion;
      if (proyecto.etapa !== undefined) payload.etapa = proyecto.etapa;
      const resolvedProgreso = proyecto.progreso !== undefined ? proyecto.progreso : proyecto.progreso_desarrollo;
      if (resolvedProgreso !== undefined) payload.progreso = resolvedProgreso;
      const resolvedResponsable = proyecto.responsable !== undefined ? proyecto.responsable : proyecto.responsable_nombre;
      if (resolvedResponsable !== undefined) payload.responsable = resolvedResponsable;
      if (proyecto.responsable_id !== undefined) payload.responsable_id = sanitizeUUID(proyecto.responsable_id);
      const resolvedPresupuesto = proyecto.presupuesto_total !== undefined ? proyecto.presupuesto_total : proyecto.valor_estimado;
      if (resolvedPresupuesto !== undefined) payload.presupuesto_total = resolvedPresupuesto;
      if (proyecto.anticipo_monto !== undefined) payload.anticipo_monto = proyecto.anticipo_monto;
      if (proyecto.anticipo_porcentaje !== undefined) payload.anticipo_porcentaje = proyecto.anticipo_porcentaje;
      if (proyecto.anticipo_cobrado !== undefined) payload.anticipo_cobrado = proyecto.anticipo_cobrado;
      const resolvedSaldo = proyecto.saldo_pendiente !== undefined ? proyecto.saldo_pendiente : proyecto.saldo_monto;
      if (resolvedSaldo !== undefined) payload.saldo_pendiente = resolvedSaldo;
      if (proyecto.moneda !== undefined) payload.moneda = proyecto.moneda;
      if (proyecto.figma_url !== undefined) payload.figma_url = proyecto.figma_url;
      if (proyecto.repositorio_url !== undefined) payload.repositorio_url = proyecto.repositorio_url;
      if (proyecto.staging_url !== undefined) payload.staging_url = proyecto.staging_url;
      if (proyecto.produccion_url !== undefined) payload.produccion_url = proyecto.produccion_url;
      if (proyecto.fecha_inicio !== undefined) payload.fecha_inicio = proyecto.fecha_inicio;
      const resolvedFechaFin = proyecto.fecha_fin_estimada !== undefined ? proyecto.fecha_fin_estimada : proyecto.fecha_fin;
      if (resolvedFechaFin !== undefined) payload.fecha_fin_estimada = resolvedFechaFin;
      if (proyecto.fecha_entrega_real !== undefined) payload.fecha_entrega_real = proyecto.fecha_entrega_real;
      if (proyecto.archivado !== undefined) payload.archivado = proyecto.archivado;

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { data, error: sbError } = await supabase
        .from('proyectos')
        .update(payload)
        .eq('id', id)
        .select('*, contacto:contactos(*), empresa:empresas(*), negocio:negocios(*)')
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al actualizar proyecto en Supabase');
      }

      const updated: Proyecto = {
        ...data,
        nombre_proyecto: data.nombre,
        valor_estimado: data.presupuesto_total,
        progreso_desarrollo: data.progreso,
        saldo_monto: data.saldo_pendiente,
        responsable_nombre: data.responsable_nombre ?? data.responsable ?? null,
        pipeline: 'desarrollo',
        cliente: data.contacto,
        cliente_id: data.contacto_id,
        archivado: data.archivado ?? false,
      };
      return updated;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['proyecto', data.id] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['negocio', data.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Proyecto "${data.nombre || data.nombre_proyecto}" actualizado`);
    },
    onError: (err: Error) => {
      error(`Error al actualizar proyecto: ${err.message}`);
    },
  });

  const changeEtapaMutation = useMutation({
    mutationFn: async (params: ChangeEtapaParams) => {
      const targetId = params.proyectoId || params.negocioId;
      if (!targetId) throw new Error('ID de proyecto no especificado');

      const currentProyectos = queryClient.getQueryData<Proyecto[]>(['proyectos']) ?? [];
      const existing =
        currentProyectos.find(p => p.id === targetId) ??
        queryClient.getQueryData<Proyecto>(['proyecto', targetId]);
      const nuevaEtapa = params.nuevaEtapa;

      const updatePayload: Record<string, unknown> = {
        etapa: nuevaEtapa,
        fecha_cambio_etapa: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // Calculate progress estimate based on stage
      const stageProgressMap: Record<string, number> = {
        inicio_proyecto: 5,
        planificacion: 15,
        desarrollo: 45,
        revision_cliente: 75,
        ajustes: 85,
        revision_final: 95,
        entrega: 100,
        finalizado: 100,
      };
      if (stageProgressMap[nuevaEtapa] !== undefined && (existing?.progreso || 0) < stageProgressMap[nuevaEtapa]) {
        updatePayload.progreso = stageProgressMap[nuevaEtapa];
      }
      if (nuevaEtapa === 'entrega' || nuevaEtapa === 'finalizado') {
        updatePayload.fecha_entrega_real = new Date().toISOString();
      }

      // 1. Update in DB (DB trigger trg_proyectos_log_etapa_change registers history atomically)
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { error: sbError } = await supabase.from('proyectos').update(updatePayload).eq('id', targetId);
      if (sbError) {
        throw new Error(sbError.message || 'Error al actualizar etapa del proyecto en Supabase');
      }

      // 3. Send stage email
      let emailWarning: string | undefined;
      const contactObj = existing?.contacto || (params.contactoId ? (await fetchContactos()).find(c => c.id === params.contactoId) : null);
      if (contactObj && !params.customEmailOptions?.skipEmail) {
        try {
          const autoRes = await handleStageEmailAutomation({
            etapa: nuevaEtapa as EtapaNegocio,
            pipeline: 'desarrollo',
            contacto: contactObj,
            proyectoNombre: existing?.nombre || existing?.nombre_proyecto || 'Tu Proyecto',
            proyectoId: targetId,
            negocio: existing,
            empresaNombre: contactObj.empresa || existing?.empresa?.nombre,
            customOptions: params.customEmailOptions,
          });
          if (autoRes?.emailWarning) {
            emailWarning = autoRes.emailWarning;
          }
        } catch {}
      }

      return { id: targetId, ...updatePayload, emailWarning };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['proyecto', data.id] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['historial'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Etapa de desarrollo actualizada`);
      if (data?.emailWarning) {
        warning(data.emailWarning, 'Aviso de Envío');
      }
    },
    onError: (err: Error) => {
      error(`Error al cambiar etapa: ${err.message}`);
    },
  });

  // Handoff: Start Development / Won Deal conversion
  const iniciarDesarrollo = useMutation({
    mutationFn: async ({
      negocioId,
      customPayload,
      documentoId,
      montoTotal,
      moneda,
      fechaInicio,
      notas,
    }: {
      negocioId: string;
      customPayload?: Partial<Proyecto>;
      documentoId?: string;
      montoTotal?: number;
      moneda?: string;
      fechaInicio?: string;
      notas?: string;
      archivarTareas?: boolean;
    }) => {
      // 1. Fetch deal details
      const allDeals = await fetchNegocios();
      const deal = allDeals.find(n => n.id === negocioId);
      if (!deal) throw new Error('Oportunidad comercial no encontrada');

      // 2. Unified deal->project workflow (D-03.1/03.2/03.3/03.4)
      const workflowRes = await convertDealToProjectWorkflow({
        deal,
        documentoId,
        customPayload,
        montoTotal,
        moneda,
        fechaInicio,
        notas,
        markDealGanado: true,
      });

      return { ...workflowRes.proyecto, emailWarning: workflowRes.emailWarning };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['historial'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['documentos'] });
      success(`¡Desarrollo iniciado para "${data.nombre || data.nombre_proyecto}"!`);
      if (data?.emailWarning) {
        warning(data.emailWarning, 'Aviso de Envío');
      }
    },
    onError: (err: Error) => {
      error(`Error al iniciar desarrollo: ${err.message}`);
    },
  });

  const toggleArchivado = useMutation({
    mutationFn: async ({ id, archivado }: { id: string; archivado: boolean; archivarTareas?: boolean }) => {
      await archivarProyectoEnCascadaStorage(id, archivado);
      return { id, archivado };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['proyecto', data.id] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(data.archivado ? 'Proyecto archivado' : 'Proyecto desarchivado');
    },
    onError: (err: Error) => {
      error(`Error al cambiar estado de archivado: ${err.message}`);
    },
  });

  const toggleMultiplesArchivado = useMutation({
    mutationFn: async ({ ids, archivado }: { ids: string[]; archivado: boolean }) => {
      await setMultiplesProyectosArchivadoStorage(ids, archivado);
      return { ids, archivado };
    },
    onSuccess: ({ ids, archivado }) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`${ids.length} proyectos ${archivado ? 'archivados' : 'restaurados'}`);
    },
    onError: (err: Error) => {
      error(`Error: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }
      const { error: sbError } = await supabase.from('proyectos').delete().eq('id', id);
      if (sbError) {
        throw new Error(sbError.message || 'Error al eliminar proyecto en Supabase');
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success('Proyecto eliminado');
    },
    onError: (err: Error) => {
      error(`Error al eliminar proyecto: ${err.message}`);
    },
  });

  const deleteMultipleProyectos = useMutation({
    mutationFn: async (payload: string[] | { ids: string[]; eliminarTareas?: boolean }) => {
      const ids = Array.isArray(payload) ? payload : payload.ids;
      await deleteMultiplesProyectosStorage(ids);
      return ids;
    },
    onSuccess: (ids) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`${ids.length} proyectos eliminados definitivamente`);
    },
    onError: (err: Error) => {
      error(`Error al eliminar proyectos: ${err.message}`);
    },
  });

  const purgarMutation = useMutation({
    mutationFn: async (payload: number | { diasAntiguedad: number }) => {
      const dias = typeof payload === 'number' ? payload : payload.diasAntiguedad;
      return await purgarRegistrosArchivadosStorage(dias);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['negocios'] });
      queryClient.invalidateQueries({ queryKey: ['tareas'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Purga completada: ${res.total_eliminados} registros eliminados con éxito`);
    },
    onError: (err: Error) => {
      error(`Error en la purga: ${err.message}`);
    },
  });

  return useMemo(
    () => ({
      proyectos,
      proyectosArchivados,
      allProyectos,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: query.refetch,
      createProyecto: createMutation.mutateAsync,
      isCreating: createMutation.isPending,
      updateProyecto: updateMutation.mutateAsync,
      isUpdating: updateMutation.isPending,
      changeEtapa: changeEtapaMutation.mutateAsync,
      isChangingEtapa: changeEtapaMutation.isPending,
      iniciarDesarrollo: iniciarDesarrollo.mutateAsync,
      isIniciandoDesarrollo: iniciarDesarrollo.isPending,
      convertirPresupuestoEnGanado: iniciarDesarrollo.mutateAsync,
      isConvertingPresupuesto: iniciarDesarrollo.isPending,
      toggleArchivado: toggleArchivado.mutateAsync,
      isTogglingArchivado: toggleArchivado.isPending,
      toggleMultiplesArchivado: toggleMultiplesArchivado.mutateAsync,
      isTogglingMultiples: toggleMultiplesArchivado.isPending,
      deleteProyecto: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
      deleteMultipleProyectos: deleteMultipleProyectos.mutateAsync,
      isDeletingMultiple: deleteMultipleProyectos.isPending,
      purgarArchivados: purgarMutation.mutateAsync,
      isPurgando: purgarMutation.isPending,
    }),
    [
      proyectos,
      proyectosArchivados,
      allProyectos,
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
      iniciarDesarrollo.mutateAsync,
      iniciarDesarrollo.isPending,
      toggleArchivado.mutateAsync,
      toggleArchivado.isPending,
      toggleMultiplesArchivado.mutateAsync,
      toggleMultiplesArchivado.isPending,
      deleteMutation.mutateAsync,
      deleteMutation.isPending,
      deleteMultipleProyectos.mutateAsync,
      deleteMultipleProyectos.isPending,
      purgarMutation.mutateAsync,
      purgarMutation.isPending,
    ]
  );
}

export function useProyectoDetalle(id?: string) {
  return useQuery({
    queryKey: ['proyecto', id],
    queryFn: async () => {
      if (!id) return null;

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      // 1. Try finding in proyectos
      const { data, error } = await supabase
        .from('proyectos')
        .select('*, contacto:contactos(*), empresa:empresas(*), negocio:negocios(*)')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        throw new Error(error.message || 'Error al cargar detalle del proyecto en Supabase');
      }

      if (data) {
        return {
          ...data,
          nombre_proyecto: data.nombre,
          valor_estimado: data.presupuesto_total,
          progreso_desarrollo: data.progreso,
          saldo_monto: data.saldo_pendiente,
          responsable_nombre: data.responsable_nombre ?? data.responsable ?? null,
          pipeline: 'desarrollo',
          cliente: data.contacto,
          cliente_id: data.contacto_id,
        } as Proyecto;
      }

      // 2. Try finding in negocios if it was a deal ID
      const { data: dealData, error: dealError } = await supabase
        .from('negocios')
        .select('*, contacto:contactos(*), empresa:empresas(*)')
        .eq('id', id)
        .maybeSingle();

      if (dealError) {
        throw new Error(dealError.message || 'Error al cargar detalle del negocio en Supabase');
      }

      if (dealData) {
        return {
          ...dealData,
          nombre_proyecto: dealData.nombre_proyecto,
          valor_estimado: dealData.valor,
          responsable_nombre: dealData.responsable_nombre ?? dealData.responsable ?? null,
          pipeline: 'ventas',
          cliente: dealData.contacto,
          cliente_id: dealData.contacto_id,
        } as unknown as Proyecto;
      }

      return null;
    },
    enabled: Boolean(id),
  });
}
