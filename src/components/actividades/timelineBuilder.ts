import {
  Contacto,
  Documento,
  HistorialEtapa,
  Mensaje,
  Negocio,
  Nota,
  Proyecto,
  Reunion,
  Tarea,
  TipoNota,
} from '../../types/crm';
import { getEtapaConfig } from '../../constants/pipelines';
import { normalizeString, parseLocalDate, toSafeISOMinute } from '../../lib/utils';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

export type TimelineEntity = UnifiedProyectoNegocio | Negocio | Proyecto;

export interface UnifiedTimelineEvent {
  id: string;
  source: 'nota' | 'mensaje' | 'reunion' | 'documento' | 'tarea' | 'etapa';
  rawId: string;
  tipo: TipoNota | 'email' | 'reunion' | 'documento' | 'tarea' | 'cambio_etapa' | string;
  titulo: string;
  descripcion?: string | null;
  fecha: string;
  contacto_id?: string | null;
  negocio_id?: string | null;
  contacto?: Contacto | null;
  negocio?: TimelineEntity | null;
  rawItem?: Nota | Mensaje | Reunion | Documento | Tarea | HistorialEtapa | null;
  editable?: boolean;
}

export interface TimelineBuildInput {
  allNotas: Nota[];
  allMensajes: Mensaje[];
  reuniones: Reunion[];
  allDocumentos: Documento[];
  tareas: Tarea[];
  historialEtapas: HistorialEtapa[];
  contactosMap: Map<string, Contacto>;
  negociosMap: Map<string, TimelineEntity>;
}

export function buildUnifiedTimelineEvents({
  allNotas,
  allMensajes,
  reuniones,
  allDocumentos,
  tareas,
  historialEtapas,
  contactosMap,
  negociosMap,
}: TimelineBuildInput): UnifiedTimelineEvent[] {
  const events: UnifiedTimelineEvent[] = [];

  // 1. Mensajes (Emails y Llamadas)
  allMensajes.forEach(m => {
    const isCall = m.canal === 'llamada';
    const isInbound = m.direccion === 'inbound';
    const dirLabel = isInbound ? 'recibido' : 'enviado';
    const asunto = m.metadata?.asunto || 'Mensaje de comunicación';
    const durLabel = m.metadata?.duracion_minutos ? ` (${m.metadata.duracion_minutos} min)` : '';

    const tipo = isCall ? 'llamada' : 'email';
    const titulo = isCall
      ? `📞 Llamada ${isInbound ? 'Entrante' : 'Saliente'}${durLabel}`
      : `${isInbound ? '📥' : '📤'} Email ${dirLabel}: ${asunto}`;

    events.push({
      id: `msg_${m.id}`,
      source: 'mensaje',
      rawId: m.id,
      tipo,
      titulo,
      descripcion: m.contenido,
      fecha: m.created_at,
      contacto_id: m.contacto_id,
      negocio_id: m.proyecto_id || m.negocio_id,
      contacto: m.contacto || (m.contacto_id ? contactosMap.get(m.contacto_id) || null : null),
      negocio:
        m.proyecto ||
        m.negocio ||
        (m.proyecto_id ? negociosMap.get(m.proyecto_id) || null : m.negocio_id ? negociosMap.get(m.negocio_id) || null : null),
      rawItem: m,
      editable: false,
    });
  });

  // 2. Reuniones
  reuniones.forEach(r => {
    const linkMeet = r.link || r.link_reunion;
    const descText = r.notas || r.descripcion || '';
    const linkText = linkMeet ? `\n🔗 Meet: ${linkMeet}` : '';
    const desc = descText ? `${descText}${linkText}` : linkMeet ? `🔗 Enlace: ${linkMeet}` : 'Reunión agendada';

    events.push({
      id: `reu_${r.id}`,
      source: 'reunion',
      rawId: r.id,
      tipo: 'reunion',
      titulo: r.titulo?.startsWith('📅') ? r.titulo : `📅 Reunión: ${r.titulo || 'Sesión agendada'}`,
      descripcion: desc,
      fecha: r.fecha_inicio || r.created_at,
      contacto_id: r.contacto_id,
      negocio_id: r.negocio_id || r.proyecto_id,
      contacto: r.contacto || (r.contacto_id ? contactosMap.get(r.contacto_id) || null : null),
      negocio:
        r.negocio ||
        r.proyecto ||
        (r.negocio_id ? negociosMap.get(r.negocio_id) || null : r.proyecto_id ? negociosMap.get(r.proyecto_id) || null : null),
      rawItem: r,
      editable: false,
    });
  });

  // 3. Presupuestos y Documentos
  allDocumentos.forEach(d => {
    const docTipo = (d.tipo || 'documento').toUpperCase();
    const numDoc = d.numero_documento ? ` #${d.numero_documento}` : '';
    const totalStr = d.total != null ? `${d.moneda || 'USD'} ${Number(d.total).toLocaleString()}` : '';

    events.push({
      id: `doc_${d.id}`,
      source: 'documento',
      rawId: d.id,
      tipo: 'documento',
      titulo: `📄 Documento: ${d.titulo || d.tipo}${numDoc}`,
      descripcion: `${docTipo} emitido${totalStr ? ` por total de ${totalStr}` : ''}. Estado: ${d.estado || 'borrador'}.`,
      fecha: d.created_at,
      contacto_id: d.contacto_id,
      negocio_id: d.negocio_id || d.proyecto_id,
      contacto: d.contacto || (d.contacto_id ? contactosMap.get(d.contacto_id) || null : null),
      negocio:
        d.negocio ||
        d.proyecto ||
        (d.negocio_id ? negociosMap.get(d.negocio_id) || null : d.proyecto_id ? negociosMap.get(d.proyecto_id) || null : null),
      rawItem: d,
      editable: false,
    });
  });

  // 4. Tareas
  tareas.forEach(t => {
    events.push({
      id: `tar_${t.id}`,
      source: 'tarea',
      rawId: t.id,
      tipo: 'tarea',
      titulo: `✅ Tarea: ${t.titulo}`,
      descripcion: `Prioridad: ${t.prioridad || 'media'} | Estado: ${t.estado || 'pendiente'}${t.descripcion ? ` — ${t.descripcion}` : ''}`,
      fecha: t.fecha_completado || t.completed_at || t.fecha_vencimiento || t.created_at,
      contacto_id: t.contacto_id,
      negocio_id: t.negocio_id || t.proyecto_id,
      contacto: t.contacto_id ? contactosMap.get(t.contacto_id) || null : null,
      negocio: t.negocio_id ? negociosMap.get(t.negocio_id) || null : t.proyecto_id ? negociosMap.get(t.proyecto_id) || null : null,
      rawItem: t,
      editable: false,
    });
  });

  // 5. Historial de Cambios de Etapa
  historialEtapas.forEach(h => {
    const deal =
      h.negocio ||
      h.proyecto ||
      (h.negocio_id ? negociosMap.get(h.negocio_id) || null : h.proyecto_id ? negociosMap.get(h.proyecto_id) || null : null);
    const contact = deal?.contacto || (deal?.contacto_id ? contactosMap.get(deal.contacto_id) || null : null);
    const etapaLabel = h.etapa ? getEtapaConfig(h.etapa).label : 'Etapa';

    const metaParts = [`Pipeline: ${h.pipeline || 'crm'}`, `Fase: "${etapaLabel}"`];
    if (h.responsable) metaParts.push(`Responsable: ${h.responsable}`);
    if (h.duracion_dias !== null && h.duracion_dias !== undefined) {
      metaParts.push(`Duración: ${h.duracion_dias} días`);
    }

    events.push({
      id: `etapa_${h.id}`,
      source: 'etapa',
      rawId: h.id,
      tipo: 'cambio_etapa',
      titulo: `⚡ Cambio de Fase: ${etapaLabel}`,
      descripcion: metaParts.join(' • '),
      fecha: h.fecha_inicio || h.created_at || new Date().toISOString(),
      contacto_id: deal?.contacto_id || null,
      negocio_id: h.negocio_id || h.proyecto_id || null,
      contacto: contact,
      negocio: deal,
      rawItem: h,
      editable: false,
    });
  });

  // 6. Notas internas, minutas manuales y seguimientos
  allNotas.forEach(n => {
    const tipo = n.tipo || 'nota';
    if (['email', 'reunion', 'tarea', 'documento', 'cambio_etapa'].includes(tipo)) {
      return;
    }
    const lowerTitle = (n.titulo || '').toLowerCase();
    if (
      lowerTitle.startsWith('📧 correo automático') ||
      lowerTitle.startsWith('ℹ️ notificación') ||
      lowerTitle.startsWith('⚡ trigger')
    ) {
      return;
    }

    events.push({
      id: `nota_${n.id}`,
      source: 'nota',
      rawId: n.id,
      tipo,
      titulo: n.titulo,
      descripcion: n.descripcion,
      fecha: n.fecha || n.created_at,
      contacto_id: n.contacto_id,
      negocio_id: n.negocio_id || n.proyecto_id,
      contacto: n.contacto || (n.contacto_id ? contactosMap.get(n.contacto_id) || null : null),
      negocio:
        n.negocio ||
        (n.negocio_id ? negociosMap.get(n.negocio_id) || null : n.proyecto_id ? negociosMap.get(n.proyecto_id) || null : null),
      rawItem: n,
      editable: true,
    });
  });

  // Deduplicación inteligente
  const seenEventKeys = new Set<string>();
  const deduplicatedEvents: UnifiedTimelineEvent[] = [];

  for (const evt of events) {
    const keyId = `${evt.source}_${evt.rawId}`;

    let contentKey: string | null = null;
    if (evt.tipo === 'reunion' || evt.source === 'reunion') {
      const dateMinute = toSafeISOMinute(evt.fecha);
      const normTitle = normalizeString(evt.titulo).replace(/[^a-z0-9]/g, '');
      contentKey = dateMinute ? `meeting_${evt.contacto_id || 'no_contact'}_${dateMinute}_${normTitle}` : null;
    } else if (evt.tipo === 'llamada') {
      const dateMinute = toSafeISOMinute(evt.fecha);
      contentKey = dateMinute ? `call_${evt.contacto_id || 'no_contact'}_${dateMinute}` : null;
    }

    if (seenEventKeys.has(keyId)) continue;
    if (contentKey && seenEventKeys.has(contentKey)) continue;

    seenEventKeys.add(keyId);
    if (contentKey) seenEventKeys.add(contentKey);
    deduplicatedEvents.push(evt);
  }

  const timestampById = new Map<string, number>();
  for (const evt of deduplicatedEvents) {
    const ts = new Date(evt.fecha).getTime();
    timestampById.set(evt.id, isNaN(ts) ? 0 : ts);
  }

  deduplicatedEvents.sort((a, b) => (timestampById.get(b.id) ?? 0) - (timestampById.get(a.id) ?? 0));

  return deduplicatedEvents;
}

export function computeTimelineStats(unifiedEvents: UnifiedTimelineEvent[]) {
  const total = unifiedEvents.length;
  let notasLlamadas = 0;
  let emails = 0;
  let reunionesDocs = 0;
  let tareas = 0;
  let triggers = 0;

  for (const a of unifiedEvents) {
    if (a.tipo === 'nota' || a.tipo === 'llamada' || a.tipo === 'seguimiento') {
      notasLlamadas++;
    } else if (a.tipo === 'email') {
      emails++;
    } else if (a.tipo === 'reunion' || a.tipo === 'documento') {
      reunionesDocs++;
    } else if (a.tipo === 'tarea') {
      tareas++;
    }

    if (
      a.tipo === 'cambio_etapa' ||
      a.titulo.toLowerCase().includes('trigger') ||
      a.titulo.toLowerCase().includes('automático')
    ) {
      triggers++;
    }
  }

  return { total, notasLlamadas, emails, reunionesDocs, tareas, triggers };
}

export function filterTimelineEvents(
  unifiedEvents: UnifiedTimelineEvent[],
  params: {
    tipoFilter: string;
    searchTerm: string;
    dateFrom: string;
    dateTo: string;
    contactosMap: Map<string, Contacto>;
    negociosMap: Map<string, TimelineEntity>;
  }
): UnifiedTimelineEvent[] {
  const { tipoFilter, searchTerm, dateFrom, dateTo, contactosMap, negociosMap } = params;
  const term = searchTerm ? normalizeString(searchTerm) : '';

  let fromMs: number | null = null;
  if (dateFrom) {
    const from = parseLocalDate(dateFrom);
    if (from) {
      from.setHours(0, 0, 0, 0);
      fromMs = from.getTime();
    }
  }

  let toMs: number | null = null;
  if (dateTo) {
    const to = parseLocalDate(dateTo);
    if (to) {
      to.setHours(0, 0, 0, 0);
      toMs = to.getTime();
    }
  }

  const hasDateFilter = Boolean(dateFrom || dateTo);

  return unifiedEvents.filter(a => {
    if (tipoFilter !== 'todos') {
      if (tipoFilter === 'triggers') {
        const lowerTitle = a.titulo.toLowerCase();
        const isTrigger =
          a.tipo === 'cambio_etapa' ||
          lowerTitle.includes('trigger') ||
          lowerTitle.includes('automático');
        if (!isTrigger) return false;
      } else if (a.tipo !== tipoFilter) {
        return false;
      }
    }

    if (hasDateFilter) {
      const itemDate = parseLocalDate(a.fecha);
      if (!itemDate) return false;
      itemDate.setHours(0, 0, 0, 0);
      const itemMs = itemDate.getTime();
      if (fromMs !== null && itemMs < fromMs) return false;
      if (toMs !== null && itemMs > toMs) return false;
    }

    if (!searchTerm) return true;
    const inTitle = normalizeString(a.titulo).includes(term);
    const inDesc = normalizeString(a.descripcion || '').includes(term);
    const inType = normalizeString(a.tipo).includes(term);
    const contact = a.contacto || (a.contacto_id ? contactosMap.get(a.contacto_id) : null);
    const inContact = contact ? normalizeString(contact.nombre).includes(term) : false;
    const deal = a.negocio || (a.negocio_id ? negociosMap.get(a.negocio_id) : null);
    const inDeal = deal ? normalizeString(deal.nombre_proyecto).includes(term) : false;

    return inTitle || inDesc || inType || inContact || inDeal;
  });
}
