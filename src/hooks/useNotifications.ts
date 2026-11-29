import { useMemo, useState, useCallback } from 'react';
import { useTareas } from './useTareas';
import { useReuniones } from './useReuniones';
import { useNegocios } from './useNegocios';
import { useDocumentos } from './useDocumentos';
import { AlertaNotificacion } from '../types/crm';
import { getAutomationLogs } from '../lib/automations';
import { cleanMeetingTitle, toDateInputValue, isTaskOpen, safeGetStorageJson, safeSetStorageJson } from '../lib/utils';
import { getStageReferenceDate } from '../constants/pipelines';

const READ_NOTIFICATIONS_KEY = 'crm_read_notifications_ids_v1';
export const MAX_READ_NOTIFICATIONS = 500;

export function pruneReadNotificationIds(
  prevIds: string[],
  addedIds: string[],
  activeAlertIds: Set<string>,
  maxEntries: number = MAX_READ_NOTIFICATIONS
): string[] {
  const retainedPrev = prevIds.filter(id => activeAlertIds.has(id));
  const merged = Array.from(new Set([...retainedPrev, ...addedIds]));
  if (merged.length <= maxEntries) return merged;
  return merged.slice(merged.length - maxEntries);
}

const PRIORITY_WEIGHT: Record<string, number> = { urgente: 4, alta: 3, media: 2, baja: 1 };

export function useNotifications() {
  const { tareas, toggleComplete } = useTareas();
  const { reuniones } = useReuniones();
  const { negocios } = useNegocios();
  const { documentos } = useDocumentos({ includeRelations: false });

  const [readIds, setReadIds] = useState<string[]>(() => {
    const parsed = safeGetStorageJson<unknown>(READ_NOTIFICATIONS_KEY, []);
    if (!Array.isArray(parsed)) return [];
    const unique = Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string')));
    return unique.length > MAX_READ_NOTIFICATIONS ? unique.slice(unique.length - MAX_READ_NOTIFICATIONS) : unique;
  });

  const readIdsSet = useMemo(() => new Set(readIds), [readIds]);

  const rawAlertas: Omit<AlertaNotificacion, 'leida'>[] = useMemo(() => {
    const alerts: Omit<AlertaNotificacion, 'leida'>[] = [];
    const now = new Date();
    const nowIsoFallback = now.toISOString();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // 1. Tareas Vencidas
    tareas.forEach(t => {
      if (isTaskOpen(t) && t.fecha_vencimiento) {
        const dueDate = toDateInputValue(t.fecha_vencimiento);
        if (!dueDate) return;
        if (dueDate < todayStr) {
          alerts.push({
            id: `overdue-task-${t.id}`,
            tipo: 'tarea_vencida',
            titulo: `Tarea vencida: ${t.titulo}`,
            descripcion: `Venció el ${dueDate}. Prioridad: ${t.prioridad.toUpperCase()}.`,
            fecha: t.fecha_vencimiento,
            prioridad: t.prioridad === 'urgente' ? 'urgente' : 'alta',
            link: '/tareas',
            metadata: { tareaId: t.id, tarea: t },
          });
        } else if (dueDate === todayStr) {
          alerts.push({
            id: `today-task-${t.id}`,
            tipo: 'tarea_hoy',
            titulo: `Tarea para hoy: ${t.titulo}`,
            descripcion: `Vence hoy. Prioridad: ${t.prioridad.toUpperCase()}.`,
            fecha: t.fecha_vencimiento,
            prioridad: t.prioridad === 'alta' || t.prioridad === 'urgente' ? 'alta' : 'media',
            link: '/tareas',
            metadata: { tareaId: t.id, tarea: t },
          });
        }
      }
    });

    // 2. Reuniones de Hoy o próximas
    reuniones.forEach(r => {
      if (r.fecha_inicio) {
        const meetingDate = toDateInputValue(r.fecha_inicio);
        const parsedStart = new Date(r.fecha_inicio);
        if (meetingDate && meetingDate === todayStr && !isNaN(parsedStart.getTime())) {
          const time = parsedStart.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const cleanedTitle = cleanMeetingTitle(r.titulo);
          alerts.push({
            id: `today-meeting-${r.id}`,
            tipo: 'reunion_hoy',
            titulo: `${cleanedTitle} (${time}hs)`,
            descripcion: r.notas ? r.notas.substring(0, 80) : 'Sesión programada en la agenda.',
            fecha: r.fecha_inicio,
            prioridad: 'alta',
            link: '/agenda',
            metadata: { reunionId: r.id, linkVideollamada: r.link },
          });
        }
      }
    });

    // 3. Negocios Estancados (> 7 días sin avanzar en negociación o propuesta)
    negocios.forEach(n => {
      if (['propuesta_presupuesto', 'en_negociacion', 'revision_cliente'].includes(n.etapa)) {
        const refDateStr = getStageReferenceDate(n);
        const refTime = refDateStr ? new Date(refDateStr).getTime() : NaN;
        if (isNaN(refTime)) return;
        const diffDays = Math.floor((now.getTime() - refTime) / (1000 * 60 * 60 * 24));
        if (diffDays >= 7) {
          alerts.push({
            id: `stagnant-deal-${n.id}`,
            tipo: 'negocio_estancado',
            titulo: `Seguimiento pendiente: "${n.nombre_proyecto}"`,
            descripcion: `Lleva ${diffDays} días en etapa "${n.etapa}". Considera enviar un mensaje o llamada.`,
            fecha: refDateStr || n.created_at,
            prioridad: 'media',
            link: `/negocios/${n.id}`,
            metadata: { negocioId: n.id },
          });
        }
      }
    });

    // 4. Presupuestos Pendientes
    documentos.forEach(d => {
      if (['presupuesto', 'propuesta'].includes(d.tipo) && d.estado === 'enviado') {
        alerts.push({
          id: `pending-doc-${d.id}`,
          tipo: 'presupuesto_pendiente',
          titulo: `Presupuesto enviado: ${d.numero_documento} (${d.titulo})`,
          descripcion: `Total: ${d.moneda} ${d.total || 0}. Esperando respuesta del cliente.`,
          fecha: d.fecha_emision || d.created_at || nowIsoFallback,
          prioridad: 'media',
          link: '/documentos',
          metadata: { docId: d.id },
        });
      }
    });

    // 5. Automatizaciones & Triggers recientes
    const autoLogs = getAutomationLogs();
    autoLogs.slice(0, 5).forEach(log => {
      alerts.push({
        id: `auto-log-${log.id}`,
        tipo: 'automatizacion_trigger',
        titulo: `⚡ Trigger ejecutado: ${log.nombre_proyecto || 'Proyecto'}`,
        descripcion: log.mensaje || `Transición a ${log.etapa_nueva}. Tareas creadas automáticamente.`,
        fecha: log.timestamp || nowIsoFallback,
        prioridad: 'baja',
        link: log.negocio_id ? `/negocios/${log.negocio_id}` : '/tareas',
        metadata: log,
      });
    });

    return alerts;
  }, [tareas, reuniones, negocios, documentos]);

  const activeAlertIds = useMemo(() => new Set(rawAlertas.map(a => a.id)), [rawAlertas]);

  const allAlertas: AlertaNotificacion[] = useMemo(() => {
    return rawAlertas
      .map(alert => ({
        ...alert,
        leida: readIdsSet.has(alert.id),
      }))
      .sort((a, b) => {
        if (a.leida !== b.leida) return a.leida ? 1 : -1;
        const weightDiff = (PRIORITY_WEIGHT[b.prioridad] || 0) - (PRIORITY_WEIGHT[a.prioridad] || 0);
        if (weightDiff !== 0) return weightDiff;
        const tb = new Date(b.fecha).getTime();
        const ta = new Date(a.fecha).getTime();
        return (isNaN(tb) ? 0 : tb) - (isNaN(ta) ? 0 : ta);
      });
  }, [rawAlertas, readIdsSet]);

  const markAsRead = useCallback(
    (id: string) => {
      setReadIds(prev => {
        if (prev.includes(id) && prev.every(existing => activeAlertIds.has(existing)) && prev.length <= MAX_READ_NOTIFICATIONS) {
          return prev;
        }
        const next = pruneReadNotificationIds(prev, [id], activeAlertIds);
        safeSetStorageJson(READ_NOTIFICATIONS_KEY, next);
        return next;
      });
    },
    [activeAlertIds]
  );

  const markAllAsRead = useCallback(
    (ids: string[]) => {
      setReadIds(prev => {
        const next = pruneReadNotificationIds(prev, ids, activeAlertIds);
        safeSetStorageJson(READ_NOTIFICATIONS_KEY, next);
        return next;
      });
    },
    [activeAlertIds]
  );

  const clearAllNotifications = useCallback(() => {
    const allCurrentIds = allAlertas.map(a => a.id);
    markAllAsRead(allCurrentIds);
  }, [allAlertas, markAllAsRead]);

  const unreadCount = useMemo(
    () => allAlertas.reduce((acc, a) => (a.leida ? acc : acc + 1), 0),
    [allAlertas]
  );

  return useMemo(
    () => ({
      alertas: allAlertas,
      unreadCount,
      markAsRead,
      markAllAsRead,
      clearAllNotifications,
      toggleComplete,
    }),
    [allAlertas, unreadCount, markAsRead, markAllAsRead, clearAllNotifications, toggleComplete]
  );
}
