import { useMemo, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PlantillaAutomaticaEtapa,
  KickoffTareaPlantilla,
  EtapaNegocio,
  PipelineTipo,
  PrioridadTarea,
} from '../types/crm';
import { useToast } from '../context/ToastContext';
import { generateUUID, normalizeString } from '../lib/utils';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isValidUUID = (val?: string | null): val is string => Boolean(val && UUID_REGEX.test(val));

export const DEFAULT_INICIO_PROYECTO_KICKOFF_TAREAS: KickoffTareaPlantilla[] = [
  {
    titulo: 'Configurar repositorio de código y accesos Git para {{proyecto}}',
    prioridad: 'alta',
    dias_vencimiento: 2,
  },
  {
    titulo: 'Crear entorno de Staging y variables de entorno iniciales',
    prioridad: 'alta',
    dias_vencimiento: 3,
  },
  {
    titulo: 'Subir arquitectura técnica base y diagrama de base de datos',
    prioridad: 'alta',
    dias_vencimiento: 4,
  },
];

export const DEFAULT_PLANTILLAS_AUTOMATICAS: PlantillaAutomaticaEtapa[] = [
  // ----------------- PIPELINE VENTAS -----------------
  {
    id: 'auto-consulta',
    etapa: 'consulta',
    pipeline: 'ventas',
    nombreEtapa: 'Consulta Inicial / Lead',
    canal: 'email',
    disparador: 'Al registrar o mover el negocio a "Consulta"',
    descripcion: 'Acuse de recibo inicial al prospecto (Desactivado por defecto).',
    activa: false,
    asunto: 'Hemos recibido tu consulta: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Hemos recibido y registrado correctamente tu consulta acerca del proyecto "{{proyecto}}".

Nuestro equipo técnico y de arquitectura está analizando los requerimientos preliminares para preparar un diagnóstico adecuado a los objetivos de {{empresa}}.

Nos pondremos en contacto contigo a la brevedad para coordinar los siguientes pasos.

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: false,
    tarea_titulo: 'Contactar al lead y calificar alcance de "{{proyecto}}"',
    tarea_descripcion: 'Realizar primer contacto por teléfono o email para validar presupuesto y fecha estimada.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 1,
  },
  {
    id: 'auto-reunion_agendada',
    etapa: 'reunion_agendada',
    pipeline: 'ventas',
    nombreEtapa: 'Reunión / Discovery Agendado',
    canal: 'email',
    disparador: 'Al mover el negocio a "Reunión Agendada"',
    descripcion: 'Confirmación de reunión de relevamiento técnico (Desactivado por defecto).',
    activa: false,
    asunto: 'Coordinación de reunión técnica: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Tu proyecto "{{proyecto}}" ha avanzado a la etapa de Reunión de Diagnóstico.

Estaremos revisando los antecedentes y preparando el temario de la sesión de trabajo para analizar el alcance técnico, arquitectura y plazos estimados.

¡Quedamos a tu total disposición para cualquier consulta previa!

Atentamente,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Preparar temario y link de reunión para "{{proyecto}}"',
    tarea_descripcion: 'Revisar antecedentes del cliente, definir objetivos de la llamada y verificar sala virtual.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 1,
  },
  {
    id: 'auto-propuesta_presupuesto',
    etapa: 'propuesta_presupuesto',
    pipeline: 'ventas',
    nombreEtapa: 'Propuesta & Presupuesto',
    canal: 'email',
    disparador: 'Al mover el negocio a "Propuesta / Presupuesto"',
    descripcion: 'Notificación de elaboración de presupuesto (Desactivado por defecto).',
    activa: false,
    asunto: 'Propuesta técnica y presupuesto en preparación: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Estamos estructurando la propuesta técnica formal y presupuesto detallado para "{{proyecto}}".

El documento incluirá el desglose modular, cronograma de sprints, arquitectura cloud recomendada e inversión requerida. En breve te lo haremos llegar para tu análisis.

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Elaborar y enviar presupuesto formal PDF para "{{proyecto}}"',
    tarea_descripcion: 'Definir desglose de módulos, alcance técnico, costos y plazos de entrega en el generador de presupuestos.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 2,
  },
  {
    id: 'auto-en_negociacion',
    etapa: 'en_negociacion',
    pipeline: 'ventas',
    nombreEtapa: 'En Negociación',
    canal: 'email',
    disparador: 'Al mover el negocio a "En Negociación"',
    descripcion: 'Ajuste de términos y condiciones (Desactivado por defecto).',
    activa: false,
    asunto: 'Revisión de términos y acuerdos: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Hemos recibido tus comentarios sobre la propuesta para "{{proyecto}}". Nos encontramos ajustando los últimos detalles y condiciones para formalizar el inicio del desarrollo con total claridad técnica.

Quedamos atentos a cualquier duda adicional.

Atentamente,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Seguimiento comercial y cierre de acuerdos para "{{proyecto}}"',
    tarea_descripcion: 'Contactar al decisor para resolver objeciones, afinar términos comerciales o acordar fecha de inicio.',
    tarea_prioridad: 'media',
    tarea_dias_vencimiento: 3,
  },
  {
    id: 'auto-ganado',
    etapa: 'ganado',
    pipeline: 'ventas',
    nombreEtapa: 'Negocio Ganado / Cierre',
    canal: 'email',
    disparador: 'Al marcar el negocio como "Ganado"',
    descripcion: 'Confirmación de cierre comercial (Desactivado por defecto; se envía en el Kickoff de desarrollo).',
    activa: false,
    asunto: '¡Acuerdo formalizado con éxito! {{proyecto}} - SYNTX SOFTWARE',
    contenido: `¡Hola {{nombre}}! 🎉

Es un gran placer confirmarte que hemos formalizado con éxito el acuerdo comercial para "{{proyecto}}".

A partir de este momento, preparamos la transición hacia nuestro pipeline de desarrollo, donde configuraremos el entorno de trabajo, repositorios y el cronograma de sprints.

¡Muchas gracias por confiar en nosotros!

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Kickoff: Solicitar accesos, repositorios y brief de "{{proyecto}}"',
    tarea_descripcion: 'Confirmar pago inicial o contrato y solicitar requerimientos técnicos para iniciar desarrollo.',
    tarea_prioridad: 'urgente',
    tarea_dias_vencimiento: 1,
  },
  {
    id: 'auto-perdido',
    etapa: 'perdido',
    pipeline: 'ventas',
    nombreEtapa: 'Oportunidad Pausada / Perdida',
    canal: 'email',
    disparador: 'Al marcar el negocio como "Perdido"',
    descripcion: 'Agradecimiento por evaluar la propuesta (Desactivado por defecto).',
    activa: false,
    asunto: 'Seguimiento de oportunidad: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Agradecemos mucho el tiempo dedicado a evaluar nuestra propuesta para "{{proyecto}}".

Entendemos que por el momento las prioridades o tiempos pueden diferir. Mantenemos tus requerimientos en archivo y quedamos a tu entera disposición para cuando decidan retomar la iniciativa o requieran asesoramiento técnico en {{empresa}}.

Un cordial saludo,
Equipo SYNTX SOFTWARE`,
    tarea_activa: false,
    tarea_titulo: 'Registrar motivo de pérdida y archivar oportunidad',
    tarea_descripcion: 'Dejar nota sobre razones de pérdida para recontacto futuro.',
    tarea_prioridad: 'baja',
    tarea_dias_vencimiento: 7,
  },

  // ----------------- PIPELINE DESARROLLO -----------------
  {
    id: 'auto-inicio_proyecto',
    etapa: 'inicio_proyecto',
    pipeline: 'desarrollo',
    nombreEtapa: 'Inicio de Proyecto (Kickoff)',
    canal: 'email',
    disparador: 'Al presionar "Iniciar Desarrollo" o mover a "Inicio de Proyecto"',
    descripcion: 'Notifica al cliente el inicio formal del desarrollo, repositorios y entornos de trabajo.',
    activa: true,
    asunto: '🚀 ¡Inicio formal de desarrollo!: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `¡Hola {{nombre}}! 🚀

Te informamos que tu proyecto "{{proyecto}}" ha iniciado formalmente la etapa de Desarrollo en SYNTX SOFTWARE.

Nuestro equipo de ingeniería ha comenzado con la configuración de repositorios de código, entornos de staging y definición de variables de arquitectura base.

Te mantendremos al tanto del progreso continuo en cada hito del desarrollo.

Atentamente,
Equipo de Ingeniería SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Setup inicial: Repositorio Git, arquitectura y Staging para "{{proyecto}}"',
    tarea_descripcion: 'Crear repositorio de código, configurar pipelines CI/CD y desplegar entorno de pruebas.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 2,
    tareas_kickoff: DEFAULT_INICIO_PROYECTO_KICKOFF_TAREAS,
  },
  {
    id: 'auto-planificacion',
    etapa: 'planificacion',
    pipeline: 'desarrollo',
    nombreEtapa: 'Planificación & Arquitectura',
    canal: 'email',
    disparador: 'Al mover el negocio a "Planificación"',
    descripcion: 'Estructuración interna de arquitectura (Desactivado por defecto).',
    activa: false,
    asunto: 'Fase de Arquitectura y Planificación: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Tu proyecto "{{proyecto}}" ha ingresado a la etapa de Planificación & Arquitectura Técnica.

Estamos estructurando el esquema de base de datos, flujo de APIs y el backlog detallado de desarrollo para asegurar un código robusto y escalable.

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: false,
    tarea_titulo: 'Diagramar arquitectura, esquemas de BD y backlog para "{{proyecto}}"',
    tarea_descripcion: 'Definir endpoints, esquemas relacionales y sprints técnicos.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 3,
  },
  {
    id: 'auto-desarrollo',
    etapa: 'desarrollo',
    pipeline: 'desarrollo',
    nombreEtapa: 'Desarrollo Activo (Sprints)',
    canal: 'email',
    disparador: 'Al mover el negocio a "Desarrollo"',
    descripcion: 'Sprints continuos de desarrollo (Desactivado por defecto).',
    activa: false,
    asunto: 'Desarrollo activo en progreso: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Te informamos que el equipo se encuentra programando activamente en los sprints de desarrollo para "{{proyecto}}".

Estamos construyendo las interfaces de usuario (Frontend), la lógica de negocio (Backend) y las integraciones correspondientes.

Cualquier novedad relevante te la notificaremos por este medio.

Atentamente,
Equipo de Desarrollo SYNTX SOFTWARE`,
    tarea_activa: false,
    tarea_titulo: 'Sprint de desarrollo activo y pruebas de integración para "{{proyecto}}"',
    tarea_descripcion: 'Desarrollo de módulos funcionales según especificaciones.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 7,
  },
  {
    id: 'auto-revision_cliente',
    etapa: 'revision_cliente',
    pipeline: 'desarrollo',
    nombreEtapa: 'Revisión Cliente (Demo Staging)',
    canal: 'email',
    disparador: 'Al mover el negocio a "Revisión Cliente"',
    descripcion: 'Envío de demo interactiva en staging e invitación para que el cliente valide los flujos y provea feedback.',
    activa: true,
    asunto: '🔍 Demo lista para tu revisión: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `¡Hola {{nombre}}! 🔍

Hemos completado el despliegue de la versión demo de "{{proyecto}}" en nuestro entorno de pruebas (staging).

Te invitamos a navegar las pantallas, probar los flujos implementados y hacernos llegar tus observaciones o comentarios para aplicar los ajustes necesarios.

¡Quedamos atentos a tu feedback!

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Enviar link de Demo interactivo y recopilar feedback para "{{proyecto}}"',
    tarea_descripcion: 'Compartir URL de staging con el cliente y programar llamada de revisión de entregables.',
    tarea_prioridad: 'alta',
    tarea_dias_vencimiento: 1,
  },
  {
    id: 'auto-ajustes',
    etapa: 'ajustes',
    pipeline: 'desarrollo',
    nombreEtapa: 'Ajustes y Refinamientos',
    canal: 'email',
    disparador: 'Al mover el negocio a "Ajustes"',
    descripcion: 'Ajustes internos acordados (Desactivado por defecto).',
    activa: false,
    asunto: 'Implementando ajustes acordados: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Hemos recibido tus comentarios sobre la demo de "{{proyecto}}". El equipo ya se encuentra aplicando los ajustes y refinamientos de interfaz y funcionalidad acordados.

Te avisaremos apenas estén listos para una nueva validación.

Atentamente,
Equipo SYNTX SOFTWARE`,
    tarea_activa: false,
    tarea_titulo: 'Resolver observaciones y feedback del cliente en "{{proyecto}}"',
    tarea_descripcion: 'Aplicar correcciones solicitadas en la sesión de revisión.',
    tarea_prioridad: 'media',
    tarea_dias_vencimiento: 3,
  },
  {
    id: 'auto-revision_final',
    etapa: 'revision_final',
    pipeline: 'desarrollo',
    nombreEtapa: 'Control de Calidad (QA) & Revisión Final',
    canal: 'email',
    disparador: 'Al mover el negocio a "Revisión Final"',
    descripcion: 'Auditoría interna de calidad y seguridad (Desactivado por defecto).',
    activa: false,
    asunto: 'Auditoría final de calidad (QA): {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

Tu proyecto "{{proyecto}}" ha alcanzado la etapa de Revisión Final y Control de Calidad (QA).

Estamos ejecutando pruebas de carga, verificación de seguridad, certificados SSL y optimización de velocidad en múltiples dispositivos antes del lanzamiento oficial.

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Checklist de QA, seguridad, variables de entorno y testing final para "{{proyecto}}"',
    tarea_descripcion: 'Verificar certificados SSL, responsive design, optimización de velocidad y pruebas de integración.',
    tarea_prioridad: 'urgente',
    tarea_dias_vencimiento: 1,
  },
  {
    id: 'auto-entrega',
    etapa: 'entrega',
    pipeline: 'desarrollo',
    nombreEtapa: 'Entrega Final & Despliegue',
    canal: 'email',
    disparador: 'Al mover el negocio a "Entrega"',
    descripcion: 'Puesta en producción oficial, entrega de accesos definitivos y acta de entrega.',
    activa: true,
    asunto: '📦 ¡Proyecto listo para Entrega y Producción!: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `¡Hola {{nombre}}! 📦

Nos complace anunciarte que "{{proyecto}}" está listo para su Entrega Final y puesta en producción.

Estaremos transfiriendo los accesos administrativos definitivos, documentación del sistema y el acta de conformidad.

¡Felicitaciones a todo el equipo de {{empresa}} por este gran hito!

Atentamente,
Equipo SYNTX SOFTWARE`,
    tarea_activa: true,
    tarea_titulo: 'Despliegue a Producción, entrega de credenciales y acta de cierre para "{{proyecto}}"',
    tarea_descripcion: 'Handoff de código, entrega de documentación técnica y migración de DNS a producción.',
    tarea_prioridad: 'urgente',
    tarea_dias_vencimiento: 1,
  },
  {
    id: 'auto-finalizado',
    etapa: 'finalizado',
    pipeline: 'desarrollo',
    nombreEtapa: 'Proyecto Finalizado & Garantía',
    canal: 'email',
    disparador: 'Al mover el negocio a "Finalizado"',
    descripcion: 'Cierre formal y archivo del proyecto (Desactivado por defecto).',
    activa: false,
    asunto: '¡Proyecto concluido exitosamente!: {{proyecto}} - SYNTX SOFTWARE',
    contenido: `Hola {{nombre}},

El proyecto "{{proyecto}}" ha sido marcado como Concluido con éxito.

Queremos agradecerte la confianza depositada en SYNTX SOFTWARE. Recuerda que cuentas con nuestro soporte técnico y garantía post-lanzamiento según lo estipulado en nuestro acuerdo.

¡Éxitos con el nuevo sistema!

Saludos cordiales,
Equipo SYNTX SOFTWARE`,
    tarea_activa: false,
    tarea_titulo: 'Archivar proyecto, cerrar repositorios y programar revisión de garantía',
    tarea_descripcion: 'Verificar estado final y agendar control a los 30 días.',
    tarea_prioridad: 'baja',
    tarea_dias_vencimiento: 30,
  },
];

const getTemplateKey = (pipeline?: string | null, etapa?: string | null) =>
  `${pipeline || 'ventas'}::${etapa || ''}`;

const cloneTemplate = (p: PlantillaAutomaticaEtapa): PlantillaAutomaticaEtapa => ({
  ...p,
  ...(Array.isArray(p.tareas_kickoff)
    ? { tareas_kickoff: p.tareas_kickoff.map(t => ({ ...t })) }
    : {}),
});

let plantillasAutomaticasMemory: PlantillaAutomaticaEtapa[] | null = null;
let plantillasAutomaticasFetchPromise: Promise<PlantillaAutomaticaEtapa[]> | null = null;

export function setPlantillasAutomaticasMemory(
  plantillas: PlantillaAutomaticaEtapa[]
): PlantillaAutomaticaEtapa[] {
  plantillasAutomaticasMemory = plantillas.map(cloneTemplate);
  return plantillasAutomaticasMemory.map(cloneTemplate);
}

export function clearPlantillasAutomaticasMemory(): void {
  plantillasAutomaticasMemory = null;
  plantillasAutomaticasFetchPromise = null;
}

export async function ensurePlantillasAutomaticasLoaded(): Promise<PlantillaAutomaticaEtapa[]> {
  if (plantillasAutomaticasMemory) {
    return plantillasAutomaticasMemory.map(cloneTemplate);
  }
  if (!isSupabaseConfigured) {
    return DEFAULT_PLANTILLAS_AUTOMATICAS.map(cloneTemplate);
  }
  if (!plantillasAutomaticasFetchPromise) {
    plantillasAutomaticasFetchPromise = fetchPlantillasAutomaticasStorage()
      .catch(() => DEFAULT_PLANTILLAS_AUTOMATICAS.map(cloneTemplate))
      .finally(() => {
        plantillasAutomaticasFetchPromise = null;
      });
  }
  return plantillasAutomaticasFetchPromise;
}

export function getPlantillasAutomaticasStorage(): PlantillaAutomaticaEtapa[] {
  if (!plantillasAutomaticasMemory || plantillasAutomaticasMemory.length === 0) {
    return DEFAULT_PLANTILLAS_AUTOMATICAS.map(cloneTemplate);
  }

  const map = new Map<string, PlantillaAutomaticaEtapa>();
  for (const def of DEFAULT_PLANTILLAS_AUTOMATICAS) {
    map.set(getTemplateKey(def.pipeline, def.etapa), cloneTemplate(def));
  }
  for (const p of plantillasAutomaticasMemory) {
    if (!p || typeof p !== 'object') continue;
    const key = getTemplateKey(p.pipeline, p.etapa);
    if (map.has(key)) {
      map.set(key, cloneTemplate({ ...map.get(key)!, ...p }));
    } else {
      map.set(key, cloneTemplate(p));
    }
  }

  return Array.from(map.values());
}

export function savePlantillaAutomaticaStorage(plantilla: PlantillaAutomaticaEtapa): PlantillaAutomaticaEtapa {
  const current = getPlantillasAutomaticasStorage();
  const index = current.findIndex(
    p => p.id === plantilla.id || (p.pipeline === plantilla.pipeline && p.etapa === plantilla.etapa)
  );
  const updated = cloneTemplate({
    ...plantilla,
    updated_at: new Date().toISOString(),
  });

  if (index >= 0) {
    current[index] = cloneTemplate({ ...current[index], ...updated });
  } else {
    current.push(updated);
  }

  setPlantillasAutomaticasMemory(current);
  return updated;
}

export function resetPlantillasAutomaticasStorage(): PlantillaAutomaticaEtapa[] {
  return setPlantillasAutomaticasMemory(DEFAULT_PLANTILLAS_AUTOMATICAS);
}

const DEFAULT_TAREA_ACTIVA = false;

function getDefaultTareaActiva(pipeline?: string | null, etapa?: string | null, base?: PlantillaAutomaticaEtapa): boolean {
  if (typeof base?.tarea_activa === 'boolean') return base.tarea_activa;
  const stageDef = DEFAULT_PLANTILLAS_AUTOMATICAS.find(
    d => d.pipeline === (pipeline || 'ventas') && d.etapa === etapa
  );
  return typeof stageDef?.tarea_activa === 'boolean' ? stageDef.tarea_activa : DEFAULT_TAREA_ACTIVA;
}

function normalizePrioridad(value: unknown): PrioridadTarea {
  if (value === 'baja' || value === 'media' || value === 'alta' || value === 'urgente') {
    return value;
  }
  return 'alta';
}

function normalizeKickoffTareas(value: unknown): KickoffTareaPlantilla[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map(item => ({
      titulo: String(item.titulo || '').trim(),
      prioridad: normalizePrioridad(item.prioridad),
      dias_vencimiento: Number.isFinite(Number(item.dias_vencimiento))
        ? Math.max(0, Number(item.dias_vencimiento))
        : 2,
    }))
    .filter(item => item.titulo.length > 0);
}

export interface PlantillaAutomaticaDbRow {
  id?: string | null;
  plantilla_id?: string | null;
  pipeline?: PipelineTipo | string | null;
  trigger_etapa?: string | null;
  activo?: boolean | null;
  dias_espera?: number | null;
  updated_at?: string | null;
  condiciones?: Record<string, unknown> | null;
}

export function mapDbRowToPlantilla(
  row: PlantillaAutomaticaDbRow,
  base?: PlantillaAutomaticaEtapa
): PlantillaAutomaticaEtapa {
  const cond = row?.condiciones && typeof row.condiciones === 'object' ? row.condiciones : {};
  const etapa = (row.trigger_etapa || base?.etapa || 'consulta') as EtapaNegocio;
  const pipeline = (row.pipeline || base?.pipeline || 'ventas') as PipelineTipo;
  const condKickoff = normalizeKickoffTareas(cond.tareas_kickoff);
  const resolvedKickoff =
    condKickoff !== undefined
      ? condKickoff
      : base?.tareas_kickoff
        ? base.tareas_kickoff.map(t => ({ ...t }))
        : undefined;

  return {
    id: row.id || base?.id || `auto-${etapa}`,
    plantilla_id: row.plantilla_id ?? base?.plantilla_id ?? null,
    etapa,
    pipeline,
    nombreEtapa: (typeof cond.nombreEtapa === 'string' && cond.nombreEtapa) || base?.nombreEtapa || String(etapa),
    canal: 'email',
    disparador: (typeof cond.disparador === 'string' && cond.disparador) || base?.disparador || `Al mover a "${etapa}"`,
    descripcion: (typeof cond.descripcion === 'string' && cond.descripcion) || base?.descripcion || '',
    activa: typeof row.activo === 'boolean' ? row.activo : (base?.activa ?? false),
    asunto: typeof cond.asunto === 'string' ? cond.asunto : (base?.asunto ?? ''),
    contenido: typeof cond.contenido === 'string' ? cond.contenido : (base?.contenido ?? ''),
    dias_espera: typeof row.dias_espera === 'number' ? row.dias_espera : (base?.dias_espera ?? 0),
    condiciones: cond,
    updated_at: row.updated_at || base?.updated_at,
    tarea_activa:
      typeof cond.tarea_activa === 'boolean'
        ? cond.tarea_activa
        : getDefaultTareaActiva(pipeline, etapa, base),
    tarea_titulo: typeof cond.tarea_titulo === 'string' ? cond.tarea_titulo : (base?.tarea_titulo ?? ''),
    tarea_descripcion: typeof cond.tarea_descripcion === 'string' ? cond.tarea_descripcion : (base?.tarea_descripcion ?? ''),
    tarea_prioridad: normalizePrioridad(cond.tarea_prioridad || base?.tarea_prioridad || 'alta'),
    tarea_dias_vencimiento:
      typeof cond.tarea_dias_vencimiento === 'number'
        ? cond.tarea_dias_vencimiento
        : (base?.tarea_dias_vencimiento ?? 1),
    ...(resolvedKickoff !== undefined ? { tareas_kickoff: resolvedKickoff } : {}),
  };
}

export function buildDbPayloadFromPlantilla(plantilla: PlantillaAutomaticaEtapa, existingId?: string) {
  const dbId = isValidUUID(plantilla.id)
    ? plantilla.id
    : isValidUUID(existingId)
      ? existingId
      : generateUUID();

  const resolvedTareaActiva =
    typeof plantilla.tarea_activa === 'boolean'
      ? plantilla.tarea_activa
      : getDefaultTareaActiva(plantilla.pipeline, plantilla.etapa);

  const normalizedKickoff = normalizeKickoffTareas(plantilla.tareas_kickoff);

  return {
    id: dbId,
    pipeline: plantilla.pipeline,
    trigger_etapa: plantilla.etapa,
    plantilla_id: isValidUUID(plantilla.plantilla_id) ? plantilla.plantilla_id : null,
    activo: Boolean(plantilla.activa),
    dias_espera: Number(plantilla.dias_espera ?? 0),
    condiciones: {
      nombreEtapa: plantilla.nombreEtapa,
      disparador: plantilla.disparador,
      descripcion: plantilla.descripcion,
      canal: plantilla.canal || 'email',
      asunto: plantilla.asunto,
      contenido: plantilla.contenido,
      tarea_activa: resolvedTareaActiva,
      tarea_titulo: plantilla.tarea_titulo || '',
      tarea_descripcion: plantilla.tarea_descripcion || '',
      tarea_prioridad: plantilla.tarea_prioridad || 'alta',
      tarea_dias_vencimiento: Number(plantilla.tarea_dias_vencimiento ?? 1),
      ...(normalizedKickoff !== undefined ? { tareas_kickoff: normalizedKickoff } : {}),
    },
    updated_at: new Date().toISOString(),
  };
}

export async function fetchPlantillasAutomaticasStorage(): Promise<PlantillaAutomaticaEtapa[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data, error } = await supabase
    .from('crm_plantillas_automaticas')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Error al cargar plantillas automáticas desde Supabase');
  }

  const map = new Map<string, PlantillaAutomaticaEtapa>();
  for (const def of DEFAULT_PLANTILLAS_AUTOMATICAS) {
    map.set(getTemplateKey(def.pipeline, def.etapa), cloneTemplate(def));
  }
  for (const row of data || []) {
    const key = getTemplateKey(row.pipeline, row.trigger_etapa);
    const base = map.get(key);
    map.set(key, mapDbRowToPlantilla(row, base));
  }

  const merged = Array.from(map.values());
  return setPlantillasAutomaticasMemory(merged);
}

export async function savePlantillaAutomaticaAsync(
  plantilla: PlantillaAutomaticaEtapa
): Promise<PlantillaAutomaticaEtapa> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  let existingId: string | undefined;
  if (!isValidUUID(plantilla.id)) {
    const { data: existing } = await supabase
      .from('crm_plantillas_automaticas')
      .select('id')
      .eq('pipeline', plantilla.pipeline)
      .eq('trigger_etapa', plantilla.etapa)
      .maybeSingle();
    existingId = existing?.id;
  }

  const dbPayload = buildDbPayloadFromPlantilla(plantilla, existingId);
  const { data, error } = await supabase
    .from('crm_plantillas_automaticas')
    .upsert(dbPayload, { onConflict: 'pipeline,trigger_etapa' })
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Error al guardar plantilla automática en Supabase');
  }

  const mapped = mapDbRowToPlantilla(data || dbPayload, plantilla);
  return savePlantillaAutomaticaStorage(mapped);
}

export async function resetPlantillasAutomaticasAsync(): Promise<PlantillaAutomaticaEtapa[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data: existingRows, error: fetchError } = await supabase
    .from('crm_plantillas_automaticas')
    .select('id, pipeline, trigger_etapa');

  if (fetchError) {
    throw new Error(fetchError.message || 'Error al consultar plantillas automáticas en Supabase');
  }

  const existingByKey = new Map<string, string>();
  for (const row of existingRows || []) {
    if (row.trigger_etapa && row.id) {
      existingByKey.set(getTemplateKey(row.pipeline, row.trigger_etapa), row.id);
    }
  }

  const payloads = DEFAULT_PLANTILLAS_AUTOMATICAS.map(def =>
    buildDbPayloadFromPlantilla(def, existingByKey.get(getTemplateKey(def.pipeline, def.etapa)))
  );

  const { data, error } = await supabase
    .from('crm_plantillas_automaticas')
    .upsert(payloads, { onConflict: 'pipeline,trigger_etapa' })
    .select();

  if (error) {
    throw new Error(error.message || 'Error al restaurar plantillas automáticas en Supabase');
  }

  const rowMap = new Map<string, PlantillaAutomaticaDbRow>();
  for (const row of (data || payloads) as PlantillaAutomaticaDbRow[]) {
    rowMap.set(getTemplateKey(row.pipeline, row.trigger_etapa), row);
  }

  const merged = DEFAULT_PLANTILLAS_AUTOMATICAS.map(def => {
    const row = rowMap.get(getTemplateKey(def.pipeline, def.etapa));
    return row ? mapDbRowToPlantilla(row, def) : cloneTemplate(def);
  });

  return setPlantillasAutomaticasMemory(merged);
}

export function usePlantillasAutomaticas(filters?: {
  pipeline?: PipelineTipo | 'todos';
  searchTerm?: string;
}) {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const query = useQuery({
    queryKey: ['plantillas_automaticas'],
    queryFn: fetchPlantillasAutomaticasStorage,
    staleTime: 1000 * 60,
  });

  const allPlantillas = query.data || DEFAULT_PLANTILLAS_AUTOMATICAS;
  const filterPipeline = filters?.pipeline;
  const filterSearchTerm = filters?.searchTerm;

  const filteredPlantillas = useMemo(() => {
    const term = filterSearchTerm && filterSearchTerm.trim() !== '' ? normalizeString(filterSearchTerm) : '';
    return allPlantillas.filter(p => {
      if (filterPipeline && filterPipeline !== 'todos' && p.pipeline !== filterPipeline) {
        return false;
      }
      if (term) {
        const inName = normalizeString(p.nombreEtapa).includes(term);
        const inSubject = normalizeString(p.asunto).includes(term);
        const inContent = normalizeString(p.contenido).includes(term);
        const inDesc = normalizeString(p.descripcion).includes(term);
        const inTrigger = normalizeString(p.disparador).includes(term);
        return inName || inSubject || inContent || inDesc || inTrigger;
      }
      return true;
    });
  }, [allPlantillas, filterPipeline, filterSearchTerm]);

  const saveMutation = useMutation({
    mutationFn: async ({ plantilla }: { plantilla: PlantillaAutomaticaEtapa; successMessage?: string }) => {
      return savePlantillaAutomaticaAsync(plantilla);
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['plantillas_automaticas'] });
      success(variables.successMessage || `Plantilla automática para "${data.nombreEtapa}" guardada.`);
    },
    onError: (err: Error) => {
      error(`Error al guardar plantilla: ${err.message}`);
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      return resetPlantillasAutomaticasAsync();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plantillas_automaticas'] });
      success('Plantillas automáticas restauradas a los valores predeterminados.');
    },
    onError: (err: Error) => {
      error(`Error al restaurar plantillas: ${err.message}`);
    },
  });

  const saveMutateAsync = saveMutation.mutateAsync;

  const savePlantillaAutomatica = useCallback(
    async (plantilla: PlantillaAutomaticaEtapa) => {
      return saveMutateAsync({ plantilla });
    },
    [saveMutateAsync]
  );

  const toggleActiva = useCallback(
    async (etapa: EtapaNegocio, pipeline?: PipelineTipo) => {
      const target = allPlantillas.find(
        p => p.etapa === etapa && (!pipeline || p.pipeline === pipeline)
      );
      if (!target) return;
      const updated: PlantillaAutomaticaEtapa = {
        ...target,
        activa: !target.activa,
        updated_at: new Date().toISOString(),
      };
      await saveMutateAsync({
        plantilla: updated,
        successMessage: `Envío automático de email para "${target.nombreEtapa}" ${updated.activa ? 'activado' : 'pausado'}`,
      });
    },
    [allPlantillas, saveMutateAsync]
  );

  const toggleTareaActiva = useCallback(
    async (etapa: EtapaNegocio, pipeline?: PipelineTipo) => {
      const target = allPlantillas.find(
        p => p.etapa === etapa && (!pipeline || p.pipeline === pipeline)
      );
      if (!target) return;
      const updated: PlantillaAutomaticaEtapa = {
        ...target,
        tarea_activa: target.tarea_activa === false ? true : false,
        updated_at: new Date().toISOString(),
      };
      await saveMutateAsync({
        plantilla: updated,
        successMessage: `Tarea automática para "${target.nombreEtapa}" ${updated.tarea_activa ? 'activada' : 'pausada'}`,
      });
    },
    [allPlantillas, saveMutateAsync]
  );

  const resetPlantillasAutomaticas = resetMutation.mutateAsync;

  return useMemo(
    () => ({
      plantillas: filteredPlantillas,
      allPlantillas,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: query.refetch,
      savePlantillaAutomatica,
      isSaving: saveMutation.isPending,
      resetPlantillasAutomaticas,
      isResetting: resetMutation.isPending,
      toggleActiva,
      toggleTareaActiva,
    }),
    [
      filteredPlantillas,
      allPlantillas,
      query.isLoading,
      query.isError,
      query.error,
      query.refetch,
      savePlantillaAutomatica,
      saveMutation.isPending,
      resetPlantillasAutomaticas,
      resetMutation.isPending,
      toggleActiva,
      toggleTareaActiva,
    ]
  );
}
