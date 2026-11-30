import { useMemo, useCallback } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient, QueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { Mensaje, ConversacionInbox, CanalMensaje, DireccionMensaje, Proyecto, Negocio, Contacto } from '../types/crm';
import { useToast } from '../context/ToastContext';
import { generateUUID } from '../lib/utils';
import { fetchContactos } from './useContactos';
import { fetchProyectos } from './useProyectos';
import { fetchNegocios } from './useNegocios';
import { invokeSendEmailEdge } from '../services/emailService';
import {
  getMensajesPaginated,
  getMensajesPendingReplyCountStorage,
  registrarLlamadaYActividad,
} from '../services/mensajesService';
import { DEFAULT_PAGE_SIZE, PaginatedResult } from '../services/serviceHelpers';
import { flattenPaginatedPages, getPaginatedTotalCount } from '../lib/paginationCache';
import { logger } from '../lib/logger';

const EMPTY_MENSAJES: Mensaje[] = [];

async function getCachedOrFetch<T>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  queryFn: () => Promise<T[]>
): Promise<T[]> {
  const cached = queryClient.getQueryData<T[]>(queryKey);
  if (cached) return cached;
  try {
    return await queryClient.ensureQueryData({
      queryKey,
      queryFn,
      staleTime: 1000 * 30,
    });
  } catch {
    return [] as T[];
  }
}

async function enrichMensajesRows(
  queryClient: QueryClient,
  rows: Array<Record<string, unknown>>
): Promise<Mensaje[]> {
  const proyectosMap: Record<string, Proyecto> = {};
  const negociosMap: Record<string, Negocio> = {};
  try {
    const [proyectos, negocios] = await Promise.all([
      getCachedOrFetch<Proyecto>(queryClient, ['proyectos'], fetchProyectos),
      getCachedOrFetch<Negocio>(queryClient, ['negocios'], fetchNegocios),
    ]);
    proyectos.forEach(p => {
      proyectosMap[p.id] = p;
      if (p.negocio_id && !proyectosMap[p.negocio_id]) {
        proyectosMap[p.negocio_id] = p;
      }
    });
    negocios.forEach(n => {
      negociosMap[n.id] = n;
    });
  } catch {
    // Auxiliary enrichment failure should not block rendering messages
  }

  return rows.map((m) => {
    const metadata = (m.metadata as Record<string, unknown> | undefined) || undefined;
    const proyectoId = (m.proyecto_id as string | null | undefined) ?? null;
    const negocioId = (m.negocio_id as string | null | undefined) ?? null;
    const refId =
      proyectoId ||
      negocioId ||
      (metadata?.proyecto_id as string | null | undefined) ||
      (metadata?.negocio_id as string | null | undefined) ||
      null;
    const proj = (proyectoId ? proyectosMap[proyectoId] : null) || (refId ? proyectosMap[refId] : null) || null;
    const neg =
      (negocioId ? negociosMap[negocioId] : null) ||
      (proj?.negocio_id ? negociosMap[proj.negocio_id] : null) ||
      (refId ? negociosMap[refId] : null) ||
      null;
    const rawDir = m.direccion as string | undefined;
    const dir = rawDir === 'entrante' ? 'inbound' : rawDir === 'saliente' ? 'outbound' : rawDir || 'inbound';
    return {
      ...m,
      direccion: dir,
      proyecto_id: proyectoId || proj?.id || null,
      negocio_id: negocioId || neg?.id || proj?.negocio_id || null,
      proyecto: proj || (neg as unknown as Proyecto) || null,
      negocio: neg || (proj as unknown as Negocio) || null,
    } as Mensaje;
  });
}

async function fetchMensajes(
  queryClient: QueryClient,
  contactoIdFilter?: string | null
): Promise<Mensaje[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  let query = supabase
    .from('mensajes')
    .select('*, contacto:contactos(*)')
    .order('created_at', { ascending: false });

  if (typeof contactoIdFilter === 'string' && contactoIdFilter) {
    query = query.eq('contacto_id', contactoIdFilter);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message || 'Error al cargar mensajes desde Supabase');
  }

  return enrichMensajesRows(queryClient, (data || []) as Array<Record<string, unknown>>);
}

async function fetchMensajesPage(
  queryClient: QueryClient,
  filter: { contactoId?: string | null; searchTerm?: string },
  page: number,
  pageSize: number
): Promise<PaginatedResult<Mensaje>> {
  const result = await getMensajesPaginated(filter, { page, pageSize });
  const enriched = await enrichMensajesRows(
    queryClient,
    result.items as unknown as Array<Record<string, unknown>>
  );
  return {
    items: enriched,
    totalCount: result.totalCount,
    hasMore: result.hasMore,
  };
}

export function useMensajes(
  contactoIdFilter?: string | null,
  options?: {
    enabled?: boolean;
    paginated?: boolean;
    pageSize?: number;
    searchTerm?: string;
    onlyPendingCount?: boolean;
  }
) {
  const queryClient = useQueryClient();
  const { success, error, warning } = useToast();
  const isEnabled = options?.enabled ?? true;
  const onlyPendingCount = Boolean(options?.onlyPendingCount);
  const isPaginated = Boolean(options?.paginated) && !onlyPendingCount;
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
  const hasStringContactFilter = typeof contactoIdFilter === 'string' && contactoIdFilter.length > 0;

  const query = useQuery({
    queryKey: hasStringContactFilter ? ['mensajes', 'contact', contactoIdFilter] : ['mensajes'],
    queryFn: () => fetchMensajes(queryClient, hasStringContactFilter ? contactoIdFilter : undefined),
    staleTime: 1000 * 15,
    enabled: isEnabled && !isPaginated && !onlyPendingCount,
  });

  const pendingCountQuery = useQuery<number>({
    queryKey: ['mensajes', 'pending-reply-count'],
    queryFn: () => getMensajesPendingReplyCountStorage(),
    staleTime: 1000 * 15,
    enabled: isEnabled && onlyPendingCount,
  });

  const infiniteQuery = useInfiniteQuery({
    queryKey: [
      'mensajes',
      'paginated',
      {
        contactoId: contactoIdFilter ?? null,
        searchTerm: (options?.searchTerm || '').trim(),
        pageSize,
      },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchMensajesPage(
        queryClient,
        { contactoId: contactoIdFilter ?? undefined, searchTerm: options?.searchTerm },
        Number(pageParam) || 1,
        pageSize
      ),
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length + 1 : undefined),
    staleTime: 1000 * 15,
    enabled: isEnabled && isPaginated,
  });

  const allMensajes = useMemo(
    () =>
      onlyPendingCount
        ? EMPTY_MENSAJES
        : isPaginated
          ? flattenPaginatedPages(infiniteQuery.data?.pages)
          : query.data || EMPTY_MENSAJES,
    [onlyPendingCount, isPaginated, infiniteQuery.data?.pages, query.data]
  );

  const totalCount = isPaginated
    ? getPaginatedTotalCount(infiniteQuery.data?.pages, allMensajes.length)
    : allMensajes.length;

  // Filter for specific contact if requested
  const mensajesContacto = useMemo(
    () =>
      contactoIdFilter !== undefined
        ? allMensajes.filter(m =>
            contactoIdFilter === null ? m.contacto_id === null : m.contacto_id === contactoIdFilter
          )
        : allMensajes,
    [allMensajes, contactoIdFilter]
  );

  // Group into conversations for Inbox (compute timestamps once per message)
  const conversacions = useMemo(() => {
    const conversationsMap = new Map<string, { conv: ConversacionInbox; latestTs: number }>();

    for (const m of allMensajes) {
      const key = m.contacto_id || '__no_contact__';
      const metaProjId = typeof m.metadata?.proyecto_id === 'string' ? m.metadata.proyecto_id : null;
      const metaNegId = typeof m.metadata?.negocio_id === 'string' ? m.metadata.negocio_id : null;
      const msgProjId = m.proyecto_id || metaProjId || m.negocio_id || metaNegId || null;
      const msgProj = m.proyecto || null;
      const msgTs = new Date(m.created_at).getTime();

      const existingEntry = conversationsMap.get(key);
      if (!existingEntry) {
        conversationsMap.set(key, {
          conv: {
            contactoId: m.contacto_id || null,
            contacto: m.contacto || null,
            proyectoId: msgProjId,
            proyecto: msgProj,
            ultimoMensaje: m,
            totalMensajes: 1,
            pendienteRespuesta: m.direccion === 'inbound',
            canales: [m.canal as CanalMensaje],
          },
          latestTs: msgTs,
        });
      } else {
        const { conv, latestTs } = existingEntry;
        conv.totalMensajes += 1;
        if (!conv.canales.includes(m.canal as CanalMensaje)) {
          conv.canales.push(m.canal as CanalMensaje);
        }
        if (msgProjId && !conv.proyectoId) {
          conv.proyectoId = msgProjId;
          conv.proyecto = msgProj;
        }
        if (msgTs >= latestTs) {
          existingEntry.latestTs = msgTs;
          conv.ultimoMensaje = m;
          conv.pendienteRespuesta = m.direccion === 'inbound';
          if (msgProjId) {
            conv.proyectoId = msgProjId;
            conv.proyecto = msgProj;
          }
        }
      }
    }

    return Array.from(conversationsMap.values())
      .sort((a, b) => b.latestTs - a.latestTs)
      .map(entry => entry.conv);
  }, [allMensajes]);

  const fetchNextPage = infiniteQuery.fetchNextPage;
  const loadMore = useCallback(
    () => (isPaginated ? fetchNextPage() : Promise.resolve(undefined)),
    [isPaginated, fetchNextPage]
  );

  // Send Email via Edge Function (passes proyecto_id if selected)
  const sendEmailMutation = useMutation({
    mutationFn: async ({
      contacto_id,
      proyecto_id,
      asunto,
      contenido,
    }: {
      contacto_id: string;
      proyecto_id?: string | null;
      asunto: string;
      contenido: string;
    }) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      // Lookup contact information from React Query cache or fetch once if absent
      const allContacts = await getCachedOrFetch<Contacto>(queryClient, ['contactos'], fetchContactos);
      const targetContact = allContacts.find(c => c.id === contacto_id);
      const recipientEmail = targetContact?.email?.trim() || '';

      if (!recipientEmail) {
        throw new Error('El contacto seleccionado no tiene un correo electrónico válido.');
      }

      let targetProject: Proyecto | undefined;
      let targetDeal: Negocio | undefined;
      if (proyecto_id) {
        const [allProyectos, allNegocios] = await Promise.all([
          getCachedOrFetch<Proyecto>(queryClient, ['proyectos'], fetchProyectos),
          getCachedOrFetch<Negocio>(queryClient, ['negocios'], fetchNegocios),
        ]);
        targetProject = allProyectos.find(p => p.id === proyecto_id || p.negocio_id === proyecto_id);
        targetDeal = allNegocios.find(
          n => n.id === proyecto_id || (targetProject?.negocio_id ? n.id === targetProject.negocio_id : false)
        );
      }

      const resolvedProyectoId = targetProject?.id || null;
      const resolvedNegocioId = targetDeal?.id || targetProject?.negocio_id || null;
      const resolvedNombreProyecto =
        targetProject?.nombre_proyecto || targetProject?.nombre || targetDeal?.nombre_proyecto || null;

      const { emailSent, resendId, edgeErrorDetail } = await invokeSendEmailEdge({
        contacto_id,
        recipientEmail,
        recipientName: targetContact?.nombre || '',
        proyectoId: resolvedProyectoId,
        negocioId: resolvedNegocioId,
        nombreProyecto: resolvedNombreProyecto,
        asunto,
        contenido,
      });

      const usedFallback = !emailSent;

      const dbPayload = {
        id: generateUUID(),
        contacto_id: contacto_id || null,
        proyecto_id: resolvedProyectoId,
        negocio_id: resolvedNegocioId,
        asunto: asunto.trim(),
        canal: 'email',
        direccion: 'outbound',
        contenido: contenido.trim(),
        metadata: {
          asunto: asunto.trim(),
          proyecto_id: resolvedProyectoId,
          negocio_id: resolvedNegocioId,
          nombre_proyecto: resolvedNombreProyecto,
          to: recipientEmail,
          envio_real: emailSent,
          ...(resendId ? { resend_id: resendId } : {}),
          ...(edgeErrorDetail ? { error_entrega: edgeErrorDetail } : {}),
        },
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insErr } = await supabase
        .from('mensajes')
        .insert(dbPayload)
        .select('*, contacto:contactos(*)')
        .single();

      if (insErr) {
        throw new Error(insErr.message || 'Error al guardar mensaje en Supabase');
      }

      return { ...inserted, usedFallback, edgeErrorDetail };
    },
    onSuccess: (res: { usedFallback?: boolean; edgeErrorDetail?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['notas'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['charts'] });
      
      if (res?.usedFallback && res?.edgeErrorDetail) {
        warning(
          `Mensaje guardado en el CRM. La Edge Function no pudo enviarlo externamente: ${res.edgeErrorDetail}`,
          'Aviso de Envío'
        );
      } else {
        success('Email enviado y registrado correctamente');
      }
    },
    onError: (err: Error) => {
      logger.error('useMensajes', 'Error al procesar email', err);
      error(`Error al procesar email: ${err.message || 'Error de conexión'}`);
    },
  });

  // Register Manual Call directly in 'mensajes' table and 'actividades' table
  const registerLlamadaMutation = useMutation({
    mutationFn: async ({
      contacto_id,
      proyecto_id,
      direccion,
      resumen,
      duracion_minutos,
      responsable,
    }: {
      contacto_id?: string | null;
      proyecto_id?: string | null;
      direccion: DireccionMensaje;
      resumen: string;
      duracion_minutos?: number;
      responsable?: string | null;
    }) => {
      let targetProject: Proyecto | undefined;
      let targetDeal: Negocio | undefined;
      if (proyecto_id) {
        const [allProyectos, allNegocios] = await Promise.all([
          getCachedOrFetch<Proyecto>(queryClient, ['proyectos'], fetchProyectos),
          getCachedOrFetch<Negocio>(queryClient, ['negocios'], fetchNegocios),
        ]);
        targetProject = allProyectos.find(p => p.id === proyecto_id || p.negocio_id === proyecto_id);
        targetDeal = allNegocios.find(
          n => n.id === proyecto_id || (targetProject?.negocio_id ? n.id === targetProject.negocio_id : false)
        );
      }
      const resolvedProyectoId = targetProject?.id || null;
      const resolvedNegocioId = targetDeal?.id || targetProject?.negocio_id || null;

      return await registrarLlamadaYActividad({
        contacto_id: contacto_id || null,
        proyecto_id: resolvedProyectoId,
        negocio_id: resolvedNegocioId,
        direccion,
        resumen,
        duracion_minutos,
        responsable: responsable || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['notas'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      queryClient.invalidateQueries({ queryKey: ['contacto'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['charts'] });
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      success('Llamada registrada en el historial');
    },
    onError: (err: Error) => {
      error(`Error al registrar llamada: ${err.message}`);
    },
  });

  // Link or update project/deal associated with a message
  const vincularProyectoMutation = useMutation({
    mutationFn: async ({
      mensajeId,
      proyectoId,
      nombreProyecto,
    }: {
      mensajeId: string;
      proyectoId: string | null;
      nombreProyecto?: string;
    }) => {
      let resolvedProyectoId: string | null = null;
      let resolvedNegocioId: string | null = null;
      let resolvedNombreProyecto: string | null = nombreProyecto || null;

      if (proyectoId) {
        const [allProyectos, allNegocios] = await Promise.all([
          getCachedOrFetch<Proyecto>(queryClient, ['proyectos'], fetchProyectos),
          getCachedOrFetch<Negocio>(queryClient, ['negocios'], fetchNegocios),
        ]);
        const targetProject = allProyectos.find(p => p.id === proyectoId || p.negocio_id === proyectoId);
        const targetDeal = allNegocios.find(
          n => n.id === proyectoId || (targetProject?.negocio_id ? n.id === targetProject.negocio_id : false)
        );
        resolvedProyectoId = targetProject?.id || null;
        resolvedNegocioId = targetDeal?.id || targetProject?.negocio_id || null;
        resolvedNombreProyecto =
          nombreProyecto ||
          targetProject?.nombre_proyecto ||
          targetProject?.nombre ||
          targetDeal?.nombre_proyecto ||
          null;
      }

      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      let baseMetadata = allMensajes.find(m => m.id === mensajeId)?.metadata;
      if (!baseMetadata) {
        const cachedMessages = queryClient.getQueryData<Mensaje[]>(['mensajes']) || [];
        baseMetadata = cachedMessages.find(m => m.id === mensajeId)?.metadata;
      }
      if (!baseMetadata) {
        const { data: freshMsg } = await supabase
          .from('mensajes')
          .select('metadata')
          .eq('id', mensajeId)
          .maybeSingle();
        baseMetadata = freshMsg?.metadata || undefined;
      }

      const updatedMetadata = {
        ...(baseMetadata || {}),
        proyecto_id: resolvedProyectoId || proyectoId || null,
        negocio_id: resolvedNegocioId,
        nombre_proyecto: resolvedNombreProyecto,
      };

      const { data, error: sbError } = await supabase
        .from('mensajes')
        .update({
          proyecto_id: resolvedProyectoId,
          negocio_id: resolvedNegocioId,
          metadata: updatedMetadata,
        })
        .eq('id', mensajeId)
        .select('*, contacto:contactos(*)')
        .single();

      if (sbError) {
        throw new Error(sbError.message || 'Error al vincular proyecto en Supabase');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      success('Proyecto vinculado a la conversación');
    },
    onError: (err: Error) => {
      error(`Error al vincular proyecto: ${err.message}`);
    },
  });

  // Retry sending a previously failed outbound email message and update its delivery metadata
  const retryEmailMutation = useMutation({
    mutationFn: async (mensaje: Mensaje) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado en este entorno.');
      }

      const allContacts = await getCachedOrFetch<Contacto>(queryClient, ['contactos'], fetchContactos);
      const targetContact =
        (mensaje.contacto_id ? allContacts.find(c => c.id === mensaje.contacto_id) : undefined) ||
        mensaje.contacto ||
        undefined;
      const recipientEmail = targetContact?.email?.trim() || String(mensaje.metadata?.to || '').trim();

      if (!recipientEmail) {
        throw new Error('No se encontró un correo electrónico válido para reintentar el envío.');
      }

      const resolvedProyectoId = mensaje.proyecto_id || mensaje.metadata?.proyecto_id || null;
      const resolvedNegocioId = mensaje.negocio_id || mensaje.metadata?.negocio_id || null;
      const resolvedNombreProyecto =
        mensaje.metadata?.nombre_proyecto ||
        mensaje.proyecto?.nombre_proyecto ||
        mensaje.negocio?.nombre_proyecto ||
        null;
      const asunto = String(mensaje.asunto || mensaje.metadata?.asunto || 'Mensaje de seguimiento');

      const { emailSent, resendId, edgeErrorDetail } = await invokeSendEmailEdge({
        contacto_id: mensaje.contacto_id || null,
        recipientEmail,
        recipientName: targetContact?.nombre || '',
        proyectoId: resolvedProyectoId,
        negocioId: resolvedNegocioId,
        nombreProyecto: resolvedNombreProyecto,
        asunto,
        contenido: mensaje.contenido,
      });

      const nextMetadata: Record<string, unknown> = {
        ...(mensaje.metadata || {}),
        to: recipientEmail,
        envio_real: emailSent,
      };
      if (emailSent) {
        delete nextMetadata.error_entrega;
        if (resendId) nextMetadata.resend_id = resendId;
      } else if (edgeErrorDetail) {
        nextMetadata.error_entrega = edgeErrorDetail;
      }

      const { data: updated, error: updErr } = await supabase
        .from('mensajes')
        .update({ metadata: nextMetadata })
        .eq('id', mensaje.id)
        .select('*, contacto:contactos(*)')
        .single();

      if (updErr) {
        throw new Error(updErr.message || 'Error al actualizar estado de envío en Supabase');
      }

      return { ...updated, emailSent, edgeErrorDetail };
    },
    onSuccess: (res: { emailSent?: boolean; edgeErrorDetail?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['mensajes'] });
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      if (res?.emailSent) {
        success('Email reenviado y entregado correctamente');
      } else {
        warning(
          `El reintento volvió a fallar: ${res?.edgeErrorDetail || 'Error desconocido'}`,
          'Fallo al reintentar'
        );
      }
    },
    onError: (err: Error) => {
      error(`Error al reintentar envío: ${err.message || 'Error de conexión'}`);
    },
  });

  const activeIsLoading = onlyPendingCount
    ? pendingCountQuery.isLoading
    : isPaginated
      ? infiniteQuery.isLoading
      : query.isLoading;
  const activeIsError = onlyPendingCount
    ? pendingCountQuery.isError
    : isPaginated
      ? infiniteQuery.isError
      : query.isError;
  const activeError = onlyPendingCount
    ? pendingCountQuery.error
    : isPaginated
      ? infiniteQuery.error
      : query.error;
  const activeRefetch = onlyPendingCount
    ? pendingCountQuery.refetch
    : isPaginated
      ? infiniteQuery.refetch
      : query.refetch;
  const resolvedPendingReplyCount = onlyPendingCount ? pendingCountQuery.data : undefined;

  return useMemo(
    () => ({
      mensajes: mensajesContacto,
      allMensajes,
      conversaciones: conversacions,
      pendingReplyCount: resolvedPendingReplyCount,
      totalCount,
      hasMore: isPaginated ? Boolean(infiniteQuery.hasNextPage) : false,
      isLoadingMore: isPaginated ? infiniteQuery.isFetchingNextPage : false,
      loadMore,
      isLoading: activeIsLoading,
      isError: activeIsError,
      error: activeError,
      refetch: activeRefetch,
      sendEmail: sendEmailMutation.mutateAsync,
      isSendingEmail: sendEmailMutation.isPending,
      retryEmail: retryEmailMutation.mutateAsync,
      isRetryingEmail: retryEmailMutation.isPending,
      registerLlamada: registerLlamadaMutation.mutateAsync,
      isRegisteringLlamada: registerLlamadaMutation.isPending,
      vincularProyecto: vincularProyectoMutation.mutateAsync,
      isVinculandoProyecto: vincularProyectoMutation.isPending,
    }),
    [
      mensajesContacto,
      allMensajes,
      conversacions,
      resolvedPendingReplyCount,
      totalCount,
      isPaginated,
      infiniteQuery.hasNextPage,
      infiniteQuery.isFetchingNextPage,
      loadMore,
      activeIsLoading,
      activeIsError,
      activeError,
      activeRefetch,
      sendEmailMutation.mutateAsync,
      sendEmailMutation.isPending,
      retryEmailMutation.mutateAsync,
      retryEmailMutation.isPending,
      registerLlamadaMutation.mutateAsync,
      registerLlamadaMutation.isPending,
      vincularProyectoMutation.mutateAsync,
      vincularProyectoMutation.isPending,
    ]
  );
}