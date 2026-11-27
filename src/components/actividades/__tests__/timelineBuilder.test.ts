import { describe, it, expect } from 'vitest';
import {
  buildUnifiedTimelineEvents,
  computeTimelineStats,
  filterTimelineEvents,
  TimelineEntity,
} from '../timelineBuilder';
import { Contacto, Documento, HistorialEtapa, Mensaje, Nota, Reunion, Tarea } from '../../../types/crm';

describe('actividades timelineBuilder (ARQ-02)', () => {
  const contacto: Contacto = {
    id: 'c-1',
    nombre: 'Sofía Martínez',
    email: 'sofia@acme.com',
    created_at: '2026-11-01T10:00:00Z',
  };

  const negocio: TimelineEntity = {
    id: 'n-1',
    nombre_proyecto: 'Portal Clientes Acme',
    etapa: 'desarrollo',
    created_at: '2026-11-01T10:00:00Z',
  };

  const contactosMap = new Map<string, Contacto>([[contacto.id, contacto]]);
  const negociosMap = new Map<string, TimelineEntity>([[negocio.id, negocio]]);

  it('deduplicates meetings and calls at the same minute, filters auto triggers from notas, and sorts descending', () => {
    const mensajes: Mensaje[] = [
      {
        id: 'm-1',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        canal: 'llamada',
        direccion: 'outbound',
        contenido: 'Llamada de seguimiento registrada en inbox',
        metadata: { duracion_minutos: 12 },
        created_at: '2026-11-20T14:30:10Z',
      },
      {
        id: 'm-2',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        canal: 'email',
        direccion: 'inbound',
        contenido: 'Ok, avancemos con la propuesta',
        metadata: { asunto: 'Re: Propuesta Portal' },
        created_at: '2026-11-21T09:00:00Z',
      },
    ];

    const allNotas: Nota[] = [
      {
        id: 'a-call-dup',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        tipo: 'llamada',
        titulo: 'Llamada saliente duplicada en mismo minuto',
        descripcion: 'Duplicado de actividad',
        fecha: '2026-11-20T14:30:45Z',
        created_at: '2026-11-20T14:30:45Z',
      },
      {
        id: 'a-auto-skip',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        tipo: 'nota',
        titulo: '📧 Correo automático enviado al cliente',
        descripcion: 'Debe ignorarse para evitar duplicar email',
        fecha: '2026-11-21T10:00:00Z',
        created_at: '2026-11-21T10:00:00Z',
      },
      {
        id: 'a-manual',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        tipo: 'nota',
        titulo: 'Minuta interna de arquitectura',
        descripcion: 'Definido esquema de despliegue',
        fecha: '2026-11-22T11:00:00Z',
        created_at: '2026-11-22T11:00:00Z',
      },
    ];

    const reuniones: Reunion[] = [
      {
        id: 'r-1',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        titulo: 'Kickoff Técnico',
        fecha_inicio: '2026-11-19T16:00:00Z',
        created_at: '2026-11-19T15:00:00Z',
      },
      {
        id: 'r-2',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        titulo: 'Kickoff Técnico',
        fecha_inicio: '2026-11-19T16:00:30Z',
        created_at: '2026-11-19T15:05:00Z',
      },
    ];

    const allDocumentos: Documento[] = [
      {
        id: 'd-1',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        numero_documento: 'PRE-001',
        titulo: 'Presupuesto MVP',
        tipo: 'presupuesto',
        moneda: 'USD',
        items: [],
        total: 4500,
        estado: 'aprobado',
        created_at: '2026-11-18T12:00:00Z',
      },
    ];

    const tareas: Tarea[] = [
      {
        id: 't-1',
        contacto_id: 'c-1',
        negocio_id: 'n-1',
        titulo: 'Configurar dominio staging',
        estado: 'pendiente',
        prioridad: 'alta',
        fecha_vencimiento: '2026-11-23T08:00:00Z',
        created_at: '2026-11-18T08:00:00Z',
      },
    ];

    const historialEtapas: HistorialEtapa[] = [
      {
        id: 'h-1',
        negocio_id: 'n-1',
        pipeline: 'ventas',
        etapa: 'ganado',
        fecha_inicio: '2026-11-21T15:00:00Z',
        created_at: '2026-11-21T15:00:00Z',
      },
    ];

    const events = buildUnifiedTimelineEvents({
      allNotas,
      allMensajes: mensajes,
      reuniones,
      allDocumentos,
      tareas,
      historialEtapas,
      contactosMap,
      negociosMap,
    });

    const ids = events.map(e => e.id);
    expect(ids).toEqual(['tar_t-1', 'nota_a-manual', 'etapa_h-1', 'msg_m-2', 'msg_m-1', 'reu_r-1', 'doc_d-1']);
    expect(ids).not.toContain('nota_a-call-dup');
    expect(ids).not.toContain('nota_a-auto-skip');
    expect(ids).not.toContain('reu_r-2');

    const stats = computeTimelineStats(events);
    expect(stats).toEqual({
      total: 7,
      notasLlamadas: 2,
      emails: 1,
      reunionesDocs: 2,
      tareas: 1,
      triggers: 1,
    });
  });

  it('filters unified events by tipo, trigger category, search term, and date range', () => {
    const events = buildUnifiedTimelineEvents({
      allNotas: [
        {
          id: 'n-1',
          contacto_id: 'c-1',
          negocio_id: 'n-1',
          tipo: 'nota',
          titulo: 'Revisión de contrato',
          descripcion: 'Cliente solicitó cláusula SLA',
          fecha: '2026-11-20T12:00:00Z',
          created_at: '2026-11-20T12:00:00Z',
        },
      ],
      allMensajes: [],
      reuniones: [],
      allDocumentos: [],
      tareas: [],
      historialEtapas: [
        {
          id: 'h-1',
          negocio_id: 'n-1',
          pipeline: 'desarrollo',
          etapa: 'desarrollo',
          fecha_inicio: '2026-11-22T12:00:00Z',
          created_at: '2026-11-22T12:00:00Z',
        },
      ],
      contactosMap,
      negociosMap,
    });

    const onlyTriggers = filterTimelineEvents(events, {
      tipoFilter: 'triggers',
      searchTerm: '',
      dateFrom: '',
      dateTo: '',
      contactosMap,
      negociosMap,
    });
    expect(onlyTriggers).toHaveLength(1);
    expect(onlyTriggers[0].tipo).toBe('cambio_etapa');

    const byContactName = filterTimelineEvents(events, {
      tipoFilter: 'todos',
      searchTerm: 'Sofia',
      dateFrom: '2026-11-19',
      dateTo: '2026-11-21',
      contactosMap,
      negociosMap,
    });
    expect(byContactName).toHaveLength(1);
    expect(byContactName[0].id).toBe('nota_n-1');
  });
});
