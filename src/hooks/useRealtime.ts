import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';
import { useToast } from '../context/ToastContext';
import { soundEffects } from '../lib/audioNotification';
import { cleanMeetingTitle } from '../lib/utils';
import { patchPaginatedCacheRecord, removeFromPaginatedCacheRecord, isInfinitePaginatedCache } from '../lib/paginationCache';
import { clearPlantillasAutomaticasMemory } from './usePlantillasAutomaticas';

export type RealtimeStatusType = 'SUBSCRIBED' | 'CONNECTING' | 'DISCONNECTED' | 'CHANNEL_ERROR';

interface RealtimeState {
  status: RealtimeStatusType;
  lastEventTime: string | null;
  lastEventTable: string | null;
  eventsCount: number;
}

let globalRealtimeState: RealtimeState = {
  status: 'DISCONNECTED',
  lastEventTime: null,
  lastEventTable: null,
  eventsCount: 0,
};

const statusListeners = new Set<() => void>();

function subscribeStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

function getStatusSnapshot(): RealtimeState {
  return globalRealtimeState;
}

function updateGlobalState(updates: Partial<RealtimeState>) {
  globalRealtimeState = { ...globalRealtimeState, ...updates };
  statusListeners.forEach(listener => listener());
}

export function useRealtimeStatus() {
  return useSyncExternalStore(subscribeStatus, getStatusSnapshot, getStatusSnapshot);
}

interface RealtimeCallbacks {
  queryClient: QueryClient;
  info: (message: string, title?: string) => void;
}

let activeChannel: ReturnType<typeof supabase.channel> | null = null;
let subscriberCount = 0;
let activeLocalStoreHandler: ((e: Event) => void) | null = null;
let sharedCallbacks: RealtimeCallbacks | null = null;
const activeSubscribers = new Set<{ current: RealtimeCallbacks }>();

function syncSharedCallbacks(): void {
  let latest: RealtimeCallbacks | null = null;
  activeSubscribers.forEach(entry => {
    latest = entry.current;
  });
  sharedCallbacks = latest;
}

function getActiveCallbacks(): RealtimeCallbacks | null {
  return sharedCallbacks;
}

/*
 * Matriz de dependencias Realtime -> React Query (MEM-02)
 * =======================================================
 * Tabla PostgreSQL             | QueryKeys afectadas                      | Estrategia de caché
 * -----------------------------|------------------------------------------|-------------------------------------------
 * mensajes                     | ['mensajes']                             | UPDATE/DELETE via setQueryData; INSERT invalida (joins)
 * negocios                     | ['negocios'], ['negocio', id],           | UPDATE/DELETE via setQueryData en negocio(s) +
 *                              | ['proyectos'], ['proyecto']              | invalida proyectos; INSERT invalida negocios/proyectos
 * proyectos                    | ['proyectos'], ['proyecto', id]          | UPDATE/DELETE via setQueryData; INSERT invalida
 * contactos                    | ['contactos'], ['contacto', id],         | UPDATE/DELETE via setQueryData en contacto(s) +
 *                              | ['mensajes'] (solo UPDATE/DELETE)        | invalida mensajes; INSERT invalida contactos
 * empresas                     | ['empresas'],                            | INSERT/UPDATE/DELETE directo via setQueryData;
 *                              | ['contactos'], ['negocios'],             | UPDATE/DELETE invalida colecciones que muestran
 *                              | ['proyectos'] (solo UPDATE/DELETE)       | datos denormalizados de empresa
 * crm_documentos               | ['documentos']                           | UPDATE/DELETE via setQueriesData; INSERT invalida
 * actividades                  | ['actividades'], ['notas']               | UPDATE/DELETE via setQueriesData; INSERT invalida
 * tareas                       | ['tareas']                               | UPDATE/DELETE via setQueriesData; INSERT invalida
 * reuniones                    | ['reuniones']                            | INSERT/UPDATE/DELETE directo via setQueryData
 * crm_plantillas               | ['plantillas']                           | INSERT/UPDATE/DELETE directo via setQueryData
 * crm_plantillas_automaticas   | ['plantillas_automaticas']               | invalida plantilla automática
 * crm_historial_etapas         | ['historial']                            | invalida historial
 */

interface RealtimeRecord {
  id: string;
  [key: string]: unknown;
}

function upsertById<T extends RealtimeRecord>(
  list: T[] | undefined,
  record: Partial<T> & { id: string },
  prependOnInsert: boolean = true
): T[] | undefined {
  if (!Array.isArray(list)) return list;
  const idx = list.findIndex(item => item.id === record.id);
  if (idx >= 0) {
    const next = list.slice();
    next[idx] = { ...list[idx], ...record };
    return next;
  }
  if (!prependOnInsert) return list;
  return [record as T, ...list];
}

function removeById<T extends RealtimeRecord>(
  list: T[] | undefined,
  id: string
): T[] | undefined {
  if (!Array.isArray(list)) return list;
  if (!list.some(item => item.id === id)) return list;
  return list.filter(item => item.id !== id);
}

function patchIfCached(
  qc: QueryClient,
  queryKey: readonly unknown[],
  record: RealtimeRecord,
  prependOnInsert: boolean = false
): boolean {
  const existing = qc.getQueryData<RealtimeRecord[]>(queryKey);
  if (!Array.isArray(existing)) return false;
  const exists = existing.some(item => item.id === record.id);
  if (!exists && !prependOnInsert) return false;
  qc.setQueryData<RealtimeRecord[]>(queryKey, old => upsertById(old, record, prependOnInsert));
  return true;
}

const RELATION_FK_KEYS = ['contacto_id', 'empresa_id', 'negocio_id', 'proyecto_id', 'responsable_id'] as const;

function hasForeignKeyChanged(
  existing: Record<string, unknown> | undefined,
  nextRow: RealtimeRecord
): boolean {
  if (!existing) return false;
  for (const fk of RELATION_FK_KEYS) {
    if (fk in nextRow && fk in existing) {
      const prevVal = existing[fk] ?? null;
      const nextVal = nextRow[fk] ?? null;
      if (prevVal !== nextVal) return true;
    }
  }
  return false;
}

function findRecordInCache(data: unknown, id: string): Record<string, unknown> | undefined {
  if (Array.isArray(data)) {
    return data.find(
      item => item && typeof item === 'object' && (item as { id?: string }).id === id
    ) as Record<string, unknown> | undefined;
  }
  if (isInfinitePaginatedCache<RealtimeRecord>(data)) {
    for (const page of data.pages) {
      const found = page.items.find(item => item.id === id);
      if (found) return found;
    }
  }
  return undefined;
}

function doesPatchedRowStillMatchFilter(
  key: readonly unknown[],
  mergedRow: Record<string, unknown>
): boolean {
  if (key[1] !== 'paginated' || !key[2] || typeof key[2] !== 'object') return true;
  const filterObj = key[2] as Record<string, unknown>;
  if (typeof filterObj.estado === 'string' && filterObj.estado !== 'todas' && filterObj.estado !== 'todos') {
    if ('estado' in mergedRow && mergedRow.estado !== filterObj.estado) return false;
  }
  if (typeof filterObj.prioridad === 'string' && filterObj.prioridad !== 'todas') {
    if ('prioridad' in mergedRow && mergedRow.prioridad !== filterObj.prioridad) return false;
  }
  if (typeof filterObj.archivado === 'boolean') {
    if ('archivado' in mergedRow && Boolean(mergedRow.archivado) !== filterObj.archivado) return false;
  }
  if (typeof filterObj.tipo === 'string' && filterObj.tipo !== 'todos') {
    if ('tipo' in mergedRow && mergedRow.tipo !== filterObj.tipo) return false;
  }
  if (typeof filterObj.contactoId === 'string' && filterObj.contactoId) {
    if ('contacto_id' in mergedRow && mergedRow.contacto_id !== filterObj.contactoId) return false;
  }
  return true;
}

function invalidateIfCachedPrefix(qc: QueryClient, queryKey: readonly unknown[]): void {
  if (qc.getQueriesData({ queryKey }).length > 0) {
    qc.invalidateQueries({ queryKey });
  }
}

function patchPrefixQueriesIfCached(
  qc: QueryClient,
  prefixKey: readonly unknown[],
  record: RealtimeRecord
): boolean {
  const queries = qc.getQueriesData<unknown>({ queryKey: prefixKey });
  let updatedAny = false;
  for (const [key, data] of queries) {
    const existing = findRecordInCache(data, record.id);
    if (existing && hasForeignKeyChanged(existing, record)) {
      qc.invalidateQueries({ queryKey: key });
      updatedAny = true;
      continue;
    }
    const res = patchPaginatedCacheRecord<RealtimeRecord>(data, record);
    if (res.matched) {
      const merged = existing ? { ...existing, ...record } : record;
      if (!doesPatchedRowStillMatchFilter(key, merged)) {
        qc.invalidateQueries({ queryKey: key });
      } else {
        qc.setQueryData(key, old => patchPaginatedCacheRecord<RealtimeRecord>(old, record).next);
      }
      updatedAny = true;
    }
  }
  return updatedAny;
}

function removeFromPrefixQueries(
  qc: QueryClient,
  prefixKey: readonly unknown[],
  id: string
): boolean {
  const queries = qc.getQueriesData<unknown>({ queryKey: prefixKey });
  let removedAny = false;
  for (const [key, data] of queries) {
    const res = removeFromPaginatedCacheRecord<RealtimeRecord>(data, id);
    if (res.removed) {
      qc.setQueryData(key, old => removeFromPaginatedCacheRecord<RealtimeRecord>(old, id).next);
      removedAny = true;
    }
  }
  return removedAny;
}

function normalizeNegocioPayload(row: RealtimeRecord): RealtimeRecord {
  return {
    ...row,
    nombre_proyecto: (row.nombre_proyecto as string | undefined) || (row.nombre as string | undefined) || 'Sin título',
    valor_estimado: row.valor !== undefined ? row.valor : row.valor_estimado,
    responsable_nombre: row.responsable_nombre ?? row.responsable ?? null,
    pipeline: 'ventas',
    archivado: row.archivado ?? false,
  };
}

function normalizeProyectoPayload(row: RealtimeRecord): RealtimeRecord {
  return {
    ...row,
    nombre_proyecto: (row.nombre as string | undefined) || (row.nombre_proyecto as string | undefined) || 'Sin título',
    valor_estimado: row.presupuesto_total ?? row.valor_estimado,
    progreso_desarrollo: row.progreso ?? row.progreso_desarrollo,
    saldo_monto: row.saldo_pendiente ?? row.saldo_monto,
    responsable_nombre: row.responsable_nombre ?? row.responsable ?? null,
    pipeline: 'desarrollo',
    archivado: row.archivado ?? false,
  };
}

function normalizeMensajePayload(row: RealtimeRecord): RealtimeRecord {
  const dir = row.direccion === 'entrante' ? 'inbound' : row.direccion === 'saliente' ? 'outbound' : (row.direccion || 'inbound');
  return {
    ...row,
    direccion: dir,
  };
}

function createLocalStoreHandler(): (e: Event) => void {
  return (e: Event) => {
    const customEvent = e as CustomEvent;
    const table = customEvent.detail?.table || 'store';
    updateGlobalState({
      lastEventTime: new Date().toISOString(),
      lastEventTable: table,
      eventsCount: globalRealtimeState.eventsCount + 1,
    });

    const cb = getActiveCallbacks();
    if (!cb) return;
    const qc = cb.queryClient;
    if (table === 'empresas') qc.invalidateQueries({ queryKey: ['empresas'] });
    if (table === 'negocios') {
      qc.invalidateQueries({ queryKey: ['negocios'] });
      qc.invalidateQueries({ queryKey: ['proyectos'] });
    }
    if (table === 'proyectos') {
      qc.invalidateQueries({ queryKey: ['proyectos'] });
      qc.invalidateQueries({ queryKey: ['negocios'] });
    }
    if (table === 'tareas') qc.invalidateQueries({ queryKey: ['tareas'] });
    if (table === 'actividades') {
      qc.invalidateQueries({ queryKey: ['actividades'] });
      qc.invalidateQueries({ queryKey: ['notas'] });
    }
    if (table === 'reuniones') qc.invalidateQueries({ queryKey: ['reuniones'] });
    if (table === 'documentos') qc.invalidateQueries({ queryKey: ['documentos'] });
    if (table === 'plantillas') qc.invalidateQueries({ queryKey: ['plantillas'] });
    if (table === 'mensajes') qc.invalidateQueries({ queryKey: ['mensajes'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['charts'] });
  };
}

export function useRealtime(enabled: boolean = true) {
  const queryClient = useQueryClient();
  const { info } = useToast();

  const callbacksRef = useRef({
    queryClient,
    info,
  });

  useEffect(() => {
    callbacksRef.current = { queryClient, info };
    if (enabled) {
      syncSharedCallbacks();
    }
  }, [queryClient, info, enabled]);

  useEffect(() => {
    if (!enabled) {
      if (subscriberCount <= 0) {
        if (activeLocalStoreHandler && typeof window !== 'undefined') {
          window.removeEventListener('crm_store_change', activeLocalStoreHandler);
          activeLocalStoreHandler = null;
        }
        if (activeChannel) {
          try {
            supabase.removeChannel(activeChannel);
          } catch {}
          activeChannel = null;
        }
        activeSubscribers.clear();
        sharedCallbacks = null;
        soundEffects.close();
        updateGlobalState({
          status: 'DISCONNECTED',
          lastEventTime: null,
          lastEventTable: null,
          eventsCount: 0,
        });
      }
      return;
    }

    const subscriberEntry = callbacksRef;
    activeSubscribers.add(subscriberEntry);
    syncSharedCallbacks();
    subscriberCount = activeSubscribers.size;

    if (!activeLocalStoreHandler && typeof window !== 'undefined') {
      activeLocalStoreHandler = createLocalStoreHandler();
      window.addEventListener('crm_store_change', activeLocalStoreHandler);
    }

    const cleanupSubscription = () => {
      activeSubscribers.delete(subscriberEntry);
      subscriberCount = activeSubscribers.size;
      syncSharedCallbacks();
      if (subscriberCount <= 0) {
        if (activeLocalStoreHandler && typeof window !== 'undefined') {
          window.removeEventListener('crm_store_change', activeLocalStoreHandler);
          activeLocalStoreHandler = null;
        }
        if (activeChannel) {
          try {
            supabase.removeChannel(activeChannel);
          } catch {}
          activeChannel = null;
        }
        subscriberCount = 0;
        sharedCallbacks = null;
        soundEffects.close();
        updateGlobalState({ status: 'DISCONNECTED' });
      }
    };

    if (activeChannel) {
      return cleanupSubscription;
    }

    updateGlobalState({ status: 'CONNECTING' });

    const channelName = 'crm-global-realtime';

    try {
      const existingChannels = supabase.getChannels();
      const existing = existingChannels.find(ch => ch.topic === `realtime:${channelName}` || ch.topic === channelName);
      if (existing) {
        supabase.removeChannel(existing);
      }
    } catch {}

    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: true },
        presence: { key: 'crm-user' },
      },
    });

    // 1. Mensajes -> ['mensajes']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'mensajes' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'mensajes',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });

        const cb = getActiveCallbacks();
        if (!cb) return;
        const { queryClient: qc, info: toastInfo } = cb;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const updated = patchPrefixQueriesIfCached(qc, ['mensajes'], normalizeMensajePayload(newRow));
          if (!updated) {
            qc.invalidateQueries({ queryKey: ['mensajes'] });
          } else {
            invalidateIfCachedPrefix(qc, ['mensajes', 'pending-reply-count']);
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          removeFromPrefixQueries(qc, ['mensajes'], oldRow.id);
          invalidateIfCachedPrefix(qc, ['mensajes', 'pending-reply-count']);
        } else {
          qc.invalidateQueries({ queryKey: ['mensajes'] });
        }

        if (payload.eventType === 'INSERT') {
          const msg = payload.new;
          if (msg) {
            const isOutbound = msg.direccion === 'outbound';
            if (msg.canal === 'llamada') {
              soundEffects.playCallChime();
              const dur = msg.metadata?.duracion_minutos ? ` (${msg.metadata.duracion_minutos} min)` : '';
              toastInfo(`Registro de llamada guardado${dur}`, '📞 Nueva Llamada');
            } else if (msg.canal === 'email' && !isOutbound) {
              soundEffects.playInboundChime();
              const asunto = msg.metadata?.asunto ? `"${msg.metadata.asunto}"` : 'Nuevo correo entrante';
              toastInfo(asunto, '✉️ Email Recibido');
            }
          }
        }
      }
    );

    // 2. Negocios (Ventas) -> ['negocios'], ['negocio', id], ['proyectos'], ['proyecto']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'negocios' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'negocios',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });

        const cb = getActiveCallbacks();
        if (!cb) return;
        const { queryClient: qc, info: toastInfo } = cb;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;
        const cachedList = qc.getQueryData<RealtimeRecord[]>(['negocios']);
        const cachedDetail = newRow?.id ? qc.getQueryData<RealtimeRecord | null>(['negocio', newRow.id]) : null;
        const cachedListItem = cachedList?.find(n => n.id === newRow?.id);
        const prevEtapa =
          (typeof oldRow?.etapa === 'string' ? oldRow.etapa : undefined) ??
          cachedDetail?.etapa ??
          cachedListItem?.etapa;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const normalized = normalizeNegocioPayload(newRow);
          if (hasForeignKeyChanged(cachedListItem, normalized)) {
            qc.invalidateQueries({ queryKey: ['negocios'] });
          } else {
            const updatedList = patchIfCached(qc, ['negocios'], normalized, false);
            if (!updatedList) {
              qc.invalidateQueries({ queryKey: ['negocios'] });
            }
          }
          const detailKey = ['negocio', newRow.id] as const;
          const existingDetail = qc.getQueryData<RealtimeRecord | null>(detailKey);
          if (existingDetail) {
            if (hasForeignKeyChanged(existingDetail, normalized)) {
              qc.invalidateQueries({ queryKey: detailKey });
            } else {
              qc.setQueryData<RealtimeRecord>(detailKey, { ...existingDetail, ...normalized });
            }
          }
          qc.invalidateQueries({ queryKey: ['proyectos'] });
          qc.invalidateQueries({ queryKey: ['proyecto'] });
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          qc.setQueryData<RealtimeRecord[]>(['negocios'], old => removeById(old, oldRow.id));
          qc.removeQueries({ queryKey: ['negocio', oldRow.id], exact: true });
          qc.invalidateQueries({ queryKey: ['proyectos'] });
          qc.invalidateQueries({ queryKey: ['proyecto'] });
        } else {
          qc.invalidateQueries({ queryKey: ['negocios'] });
          qc.invalidateQueries({ queryKey: ['negocio'] });
          qc.invalidateQueries({ queryKey: ['proyectos'] });
          qc.invalidateQueries({ queryKey: ['proyecto'] });
        }

        if (payload.eventType === 'INSERT') {
          toastInfo(`Oportunidad "${payload.new?.nombre_proyecto || 'Nueva'}" registrada`, '💼 Nueva Oportunidad');
        } else if (
          payload.eventType === 'UPDATE' &&
          typeof prevEtapa === 'string' &&
          typeof newRow?.etapa === 'string' &&
          prevEtapa !== newRow.etapa
        ) {
          toastInfo(
            `"${newRow.nombre_proyecto || 'Oportunidad'}" avanzó a "${newRow.etapa}"`,
            '⚡ Cambio de Etapa'
          );
        }
      }
    );

    // 3. Proyectos (Desarrollo) -> ['proyectos'], ['proyecto', id]
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'proyectos' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'proyectos',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });

        const cb = getActiveCallbacks();
        if (!cb) return;
        const { queryClient: qc, info: toastInfo } = cb;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const normalized = normalizeProyectoPayload(newRow);
          const cachedListItem = qc.getQueryData<RealtimeRecord[]>(['proyectos'])?.find(p => p.id === newRow.id);
          if (hasForeignKeyChanged(cachedListItem, normalized)) {
            qc.invalidateQueries({ queryKey: ['proyectos'] });
          } else {
            const updatedList = patchIfCached(qc, ['proyectos'], normalized, false);
            if (!updatedList) {
              qc.invalidateQueries({ queryKey: ['proyectos'] });
            }
          }
          const detailKey = ['proyecto', newRow.id] as const;
          const existingDetail = qc.getQueryData<RealtimeRecord | null>(detailKey);
          if (existingDetail) {
            if (hasForeignKeyChanged(existingDetail, normalized)) {
              qc.invalidateQueries({ queryKey: detailKey });
            } else {
              qc.setQueryData<RealtimeRecord>(detailKey, { ...existingDetail, ...normalized });
            }
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          qc.setQueryData<RealtimeRecord[]>(['proyectos'], old => removeById(old, oldRow.id));
          qc.removeQueries({ queryKey: ['proyecto', oldRow.id], exact: true });
        } else {
          qc.invalidateQueries({ queryKey: ['proyectos'] });
          qc.invalidateQueries({ queryKey: ['proyecto'] });
        }

        if (payload.eventType === 'INSERT') {
          toastInfo(`Proyecto técnico "${payload.new?.nombre || 'Nuevo Proyecto'}" inicializado`, '🚀 Proyecto Creado');
        }
      }
    );

    // 4. Contactos -> ['contactos'], ['contacto', id], ['mensajes'] (solo UPDATE/DELETE)
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'contactos' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'contactos',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });

        const cb = getActiveCallbacks();
        if (!cb) return;
        const { queryClient: qc, info: toastInfo } = cb;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const updatedList = patchPrefixQueriesIfCached(qc, ['contactos'], newRow);
          if (!updatedList) {
            qc.invalidateQueries({ queryKey: ['contactos'] });
          }
          const detailKey = ['contacto', newRow.id] as const;
          const existingDetail = qc.getQueryData<RealtimeRecord | null>(detailKey);
          if (existingDetail) {
            if (hasForeignKeyChanged(existingDetail, newRow)) {
              qc.invalidateQueries({ queryKey: detailKey });
            } else {
              qc.setQueryData<RealtimeRecord>(detailKey, { ...existingDetail, ...newRow });
            }
          }
          qc.invalidateQueries({ queryKey: ['mensajes'] });
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          removeFromPrefixQueries(qc, ['contactos'], oldRow.id);
          qc.removeQueries({ queryKey: ['contacto', oldRow.id], exact: true });
          qc.invalidateQueries({ queryKey: ['mensajes'] });
        } else {
          qc.invalidateQueries({ queryKey: ['contactos'] });
          qc.invalidateQueries({ queryKey: ['contacto'] });
        }

        if (payload.eventType === 'INSERT') {
          toastInfo(`Contacto "${payload.new?.nombre}" agregado`, '👤 Nuevo Contacto');
        }
      }
    );

    // 5. Empresas -> ['empresas'], más colecciones que muestran relación empresa en UPDATE/DELETE
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'empresas' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'empresas',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });
        const cb = getActiveCallbacks();
        if (!cb) return;
        const qc = cb.queryClient;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if ((payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') && newRow?.id) {
          const cached = qc.getQueryData<RealtimeRecord[]>(['empresas']);
          if (Array.isArray(cached)) {
            qc.setQueryData<RealtimeRecord[]>(['empresas'], old => upsertById(old, newRow, true));
          } else {
            qc.invalidateQueries({ queryKey: ['empresas'] });
          }
          if (payload.eventType === 'UPDATE') {
            qc.invalidateQueries({ queryKey: ['contactos'] });
            qc.invalidateQueries({ queryKey: ['negocios'] });
            qc.invalidateQueries({ queryKey: ['proyectos'] });
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          qc.setQueryData<RealtimeRecord[]>(['empresas'], old => removeById(old, oldRow.id));
          qc.invalidateQueries({ queryKey: ['contactos'] });
          qc.invalidateQueries({ queryKey: ['negocios'] });
          qc.invalidateQueries({ queryKey: ['proyectos'] });
        } else {
          qc.invalidateQueries({ queryKey: ['empresas'] });
        }
      }
    );

    // 6. Documentos & Presupuestos -> ['documentos']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'crm_documentos' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'crm_documentos',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });
        const cb = getActiveCallbacks();
        if (!cb) return;
        const qc = cb.queryClient;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const updated = patchPrefixQueriesIfCached(qc, ['documentos'], newRow);
          if (!updated) {
            qc.invalidateQueries({ queryKey: ['documentos'] });
          } else {
            invalidateIfCachedPrefix(qc, ['documentos', 'summary']);
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          removeFromPrefixQueries(qc, ['documentos'], oldRow.id);
          invalidateIfCachedPrefix(qc, ['documentos', 'summary']);
        } else {
          qc.invalidateQueries({ queryKey: ['documentos'] });
        }
      }
    );

    // 7. Actividades -> ['actividades'], ['notas']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'actividades' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'actividades',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });
        const cb = getActiveCallbacks();
        if (!cb) return;
        const qc = cb.queryClient;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const updatedAct = patchPrefixQueriesIfCached(qc, ['actividades'], newRow);
          const updatedNotas = patchPrefixQueriesIfCached(qc, ['notas'], newRow);
          if (!updatedAct) qc.invalidateQueries({ queryKey: ['actividades'] });
          if (!updatedNotas) qc.invalidateQueries({ queryKey: ['notas'] });
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          removeFromPrefixQueries(qc, ['actividades'], oldRow.id);
          removeFromPrefixQueries(qc, ['notas'], oldRow.id);
        } else {
          qc.invalidateQueries({ queryKey: ['actividades'] });
          qc.invalidateQueries({ queryKey: ['notas'] });
        }
      }
    );

    // 8. Tareas -> ['tareas']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tareas' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'tareas',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });
        const cb = getActiveCallbacks();
        if (!cb) return;
        const qc = cb.queryClient;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if (payload.eventType === 'UPDATE' && newRow?.id) {
          const updated = patchPrefixQueriesIfCached(qc, ['tareas'], newRow);
          if (!updated) {
            qc.invalidateQueries({ queryKey: ['tareas'] });
          } else {
            invalidateIfCachedPrefix(qc, ['tareas', 'open-count']);
            invalidateIfCachedPrefix(qc, ['tareas', 'summary']);
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          removeFromPrefixQueries(qc, ['tareas'], oldRow.id);
          invalidateIfCachedPrefix(qc, ['tareas', 'open-count']);
          invalidateIfCachedPrefix(qc, ['tareas', 'summary']);
        } else {
          qc.invalidateQueries({ queryKey: ['tareas'] });
        }
      }
    );

    // 9. Reuniones -> ['reuniones']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'reuniones' },
      payload => {
        if (activeChannel !== channel) return;
        updateGlobalState({
          lastEventTime: new Date().toISOString(),
          lastEventTable: 'reuniones',
          eventsCount: globalRealtimeState.eventsCount + 1,
        });
        const cb = getActiveCallbacks();
        if (!cb) return;
        const { queryClient: qc, info: toastInfo } = cb;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if ((payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') && newRow?.id) {
          const normalized: RealtimeRecord = {
            ...newRow,
            titulo: cleanMeetingTitle(typeof newRow.titulo === 'string' ? newRow.titulo : ''),
          };
          const cached = qc.getQueryData<RealtimeRecord[]>(['reuniones']);
          if (Array.isArray(cached)) {
            qc.setQueryData<RealtimeRecord[]>(['reuniones'], old => upsertById(old, normalized, true));
          } else {
            qc.invalidateQueries({ queryKey: ['reuniones'] });
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          qc.setQueryData<RealtimeRecord[]>(['reuniones'], old => removeById(old, oldRow.id));
        } else {
          qc.invalidateQueries({ queryKey: ['reuniones'] });
        }

        if (payload.eventType === 'INSERT') {
          toastInfo(`Sesión "${payload.new?.titulo}" agendada`, '📅 Nueva Reunión');
        }
      }
    );

    // 10. Plantillas -> ['plantillas']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'crm_plantillas' },
      payload => {
        if (activeChannel !== channel) return;
        const cb = getActiveCallbacks();
        if (!cb) return;
        const qc = cb.queryClient;

        const newRow = payload.new as RealtimeRecord | undefined;
        const oldRow = payload.old as RealtimeRecord | undefined;

        if ((payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') && newRow?.id) {
          const cached = qc.getQueryData<RealtimeRecord[]>(['plantillas']);
          if (Array.isArray(cached)) {
            qc.setQueryData<RealtimeRecord[]>(['plantillas'], old => upsertById(old, newRow, true));
          } else {
            qc.invalidateQueries({ queryKey: ['plantillas'] });
          }
        } else if (payload.eventType === 'DELETE' && oldRow?.id) {
          qc.setQueryData<RealtimeRecord[]>(['plantillas'], old => removeById(old, oldRow.id));
        } else {
          qc.invalidateQueries({ queryKey: ['plantillas'] });
        }
      }
    );

    // 11. Plantillas automáticas -> ['plantillas_automaticas']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'crm_plantillas_automaticas' },
      () => {
        if (activeChannel !== channel) return;
        clearPlantillasAutomaticasMemory();
        const cb = getActiveCallbacks();
        if (!cb) return;
        cb.queryClient.invalidateQueries({ queryKey: ['plantillas_automaticas'] });
      }
    );

    // 12. Historial de etapas -> ['historial']
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'crm_historial_etapas' },
      () => {
        if (activeChannel !== channel) return;
        const cb = getActiveCallbacks();
        if (!cb) return;
        cb.queryClient.invalidateQueries({ queryKey: ['historial'] });
      }
    );

    activeChannel = channel;
    channel.subscribe(status => {
      if (activeChannel !== channel) return;
      if (status === 'SUBSCRIBED') {
        updateGlobalState({ status: 'SUBSCRIBED' });
      } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
        updateGlobalState({ status: 'CHANNEL_ERROR' });
      } else if (status === 'CLOSED') {
        updateGlobalState({ status: 'DISCONNECTED' });
      }
    });

    return cleanupSubscription;
  }, [queryClient, enabled]);
}
