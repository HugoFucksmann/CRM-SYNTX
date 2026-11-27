import {
  CustomEmailOptions,
  KickoffTareaPlantilla,
  Negocio,
  Proyecto,
  Contacto,
} from '../types/crm';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { convertirNegocioAProyectoStorage, tryIniciarDesarrolloRpc } from '../services/proyectosService';
import { saveTareaStorage } from '../services/tareasService';
import { handleStageEmailAutomation } from './automations';
import {
  DEFAULT_INICIO_PROYECTO_KICKOFF_TAREAS,
  ensurePlantillasAutomaticasLoaded,
  getPlantillasAutomaticasStorage,
} from '../hooks/usePlantillasAutomaticas';
import { renderTemplateText } from '../hooks/usePlantillas';

export interface ConvertDealToProjectWorkflowParams {
  deal: Negocio;
  documentoId?: string;
  customPayload?: Partial<Proyecto>;
  montoTotal?: number;
  moneda?: string;
  fechaInicio?: string;
  notas?: string;
  customEmailOptions?: CustomEmailOptions;
  contactOverride?: Contacto | null;
  markDealGanado?: boolean;
}

export interface ConvertDealToProjectWorkflowResult {
  proyecto: Proyecto;
  alreadyExisted: boolean;
  tasksCreated: number;
  emailWarning?: string;
}

function resolveKickoffTasksTemplate(): KickoffTareaPlantilla[] {
  const allTemplates = getPlantillasAutomaticasStorage();
  const inicioTemplate =
    allTemplates.find(t => t.etapa === 'inicio_proyecto' && t.pipeline === 'desarrollo') ||
    allTemplates.find(t => t.etapa === 'inicio_proyecto');

  if (Array.isArray(inicioTemplate?.tareas_kickoff)) {
    return inicioTemplate.tareas_kickoff;
  }
  return DEFAULT_INICIO_PROYECTO_KICKOFF_TAREAS;
}

function renderKickoffTasksForConversion(
  kickoffTemplates: KickoffTareaPlantilla[],
  resolvedContact: Contacto | null,
  deal: Negocio,
  projectName: string
): Array<{ titulo: string; prioridad: string; dias_vencimiento?: number; fecha_vencimiento: string | null }> {
  const templateVars = {
    nombre: resolvedContact?.nombre || 'Cliente',
    empresa: resolvedContact?.empresa || deal.empresa?.nombre || 'Empresa',
    proyecto: projectName,
    fecha: new Date().toLocaleDateString('es-ES'),
  };

  const today = new Date();
  const rendered: Array<{
    titulo: string;
    prioridad: string;
    dias_vencimiento?: number;
    fecha_vencimiento: string | null;
  }> = [];
  for (const taskTpl of kickoffTemplates) {
    const renderedTitle = renderTemplateText(taskTpl.titulo, templateVars).trim();
    if (!renderedTitle) continue;
    const dueDays =
      typeof taskTpl.dias_vencimiento === 'number' && Number.isFinite(taskTpl.dias_vencimiento)
        ? Math.max(0, taskTpl.dias_vencimiento)
        : undefined;
    const dueDate =
      dueDays !== undefined
        ? new Date(today.getTime() + dueDays * 24 * 60 * 60 * 1000).toISOString()
        : null;
    rendered.push({
      titulo: renderedTitle,
      prioridad: taskTpl.prioridad || 'alta',
      ...(dueDays !== undefined ? { dias_vencimiento: dueDays } : {}),
      fecha_vencimiento: dueDate,
    });
  }
  return rendered;
}

export async function convertDealToProjectWorkflow({
  deal,
  documentoId,
  customPayload,
  montoTotal,
  moneda,
  fechaInicio,
  notas,
  customEmailOptions,
  contactOverride,
  markDealGanado = false,
}: ConvertDealToProjectWorkflowParams): Promise<ConvertDealToProjectWorkflowResult> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const resolvedContact = contactOverride || deal.contacto || null;
  const candidateProjectName =
    customPayload?.nombre || customPayload?.nombre_proyecto || deal.nombre_proyecto || 'Proyecto';

  // ARQ-01: Transactional RPC conversion when available in Postgres
  if (typeof supabase.rpc === 'function') {
    await ensurePlantillasAutomaticasLoaded?.();
    const kickoffTemplates = resolveKickoffTasksTemplate();
    const renderedKickoff = renderKickoffTasksForConversion(
      kickoffTemplates,
      resolvedContact,
      deal,
      candidateProjectName
    );

    const rpcResult = await tryIniciarDesarrolloRpc({
      deal,
      markDealGanado,
      documentoId,
      customPayload,
      montoTotal,
      moneda,
      fechaInicio,
      notas,
      progresoInicial: 5,
      kickoffTasks: renderedKickoff.map(t => ({
        titulo: t.titulo,
        prioridad: t.prioridad as KickoffTareaPlantilla['prioridad'],
        ...(t.dias_vencimiento !== undefined ? { dias_vencimiento: t.dias_vencimiento } : {}),
        ...(t.fecha_vencimiento ? { fecha_vencimiento: t.fecha_vencimiento } : {}),
      })) as KickoffTareaPlantilla[],
    });

    if (rpcResult) {
      if (rpcResult.alreadyExisted) {
        return {
          proyecto: rpcResult.proyecto,
          alreadyExisted: true,
          tasksCreated: 0,
          emailWarning: undefined,
        };
      }

      const projectName =
        rpcResult.proyecto.nombre || rpcResult.proyecto.nombre_proyecto || candidateProjectName;
      let emailWarning: string | undefined;
      if (resolvedContact) {
        try {
          const autoRes = await handleStageEmailAutomation({
            etapa: 'inicio_proyecto',
            pipeline: 'desarrollo',
            contacto: resolvedContact,
            proyectoNombre: projectName,
            proyectoId: rpcResult.proyecto.id,
            negocio: {
              ...rpcResult.proyecto,
              negocio_id: deal.id,
              nombre_proyecto: projectName,
            },
            empresaNombre: resolvedContact.empresa || deal.empresa?.nombre,
            customOptions: customEmailOptions,
            skipAutoTask: true,
          });
          if (autoRes?.emailWarning) {
            emailWarning = autoRes.emailWarning;
          }
        } catch {
          // Non-fatal warning handled cleanly
        }
      }

      return {
        proyecto: rpcResult.proyecto,
        alreadyExisted: false,
        tasksCreated: rpcResult.tasksCreated,
        emailWarning,
      };
    }
  }

  // Fallback path when RPC is not yet deployed on Postgres
  const nowIso = new Date().toISOString();

  if (markDealGanado) {
    const { error: negErr } = await supabase
      .from('negocios')
      .update({
        etapa: 'ganado',
        fecha_cambio_etapa: nowIso,
        updated_at: nowIso,
      })
      .eq('id', deal.id);

    if (negErr) {
      throw new Error(negErr.message || 'Error al actualizar oportunidad a ganado en Supabase');
    }
  }

  if (documentoId) {
    const { error: docErr } = await supabase
      .from('crm_documentos')
      .update({
        estado: 'aprobado',
        updated_at: nowIso,
      })
      .eq('id', documentoId);

    if (docErr) {
      throw new Error(docErr.message || 'Error al aprobar documento en Supabase');
    }
  }

  // D-03.2: progreso inicial del proyecto = 5%
  const { proyecto: createdProj, alreadyExisted } = await convertirNegocioAProyectoStorage({
    deal,
    customPayload,
    montoTotal,
    moneda,
    fechaInicio,
    notas,
    progresoInicial: 5,
  });

  if (alreadyExisted) {
    return {
      proyecto: createdProj,
      alreadyExisted: true,
      tasksCreated: 0,
      emailWarning: undefined,
    };
  }

  // D-03.3: Tareas de kickoff configurables desde crm_plantillas_automaticas
  await ensurePlantillasAutomaticasLoaded?.();
  const kickoffTemplates = resolveKickoffTasksTemplate();
  const projectName = createdProj.nombre || createdProj.nombre_proyecto || deal.nombre_proyecto || 'Proyecto';

  const renderedTasks = renderKickoffTasksForConversion(
    kickoffTemplates,
    resolvedContact,
    deal,
    projectName
  );

  let tasksCreated = 0;
  for (const taskItem of renderedTasks) {
    await saveTareaStorage({
      proyecto_id: createdProj.id,
      negocio_id: deal.id,
      contacto_id: deal.contacto_id || resolvedContact?.id || null,
      titulo: taskItem.titulo,
      prioridad: taskItem.prioridad as KickoffTareaPlantilla['prioridad'],
      estado: 'pendiente',
      ...(taskItem.fecha_vencimiento ? { fecha_vencimiento: taskItem.fecha_vencimiento } : {}),
    });
    tasksCreated += 1;
  }

  // Unified kickoff email automation (only once per new conversion)
  let emailWarning: string | undefined;
  if (resolvedContact) {
    try {
      const autoRes = await handleStageEmailAutomation({
        etapa: 'inicio_proyecto',
        pipeline: 'desarrollo',
        contacto: resolvedContact,
        proyectoNombre: projectName,
        proyectoId: createdProj.id,
        negocio: {
          ...createdProj,
          negocio_id: deal.id,
          nombre_proyecto: projectName,
        },
        empresaNombre: resolvedContact.empresa || deal.empresa?.nombre,
        customOptions: customEmailOptions,
        skipAutoTask: true,
      });
      if (autoRes?.emailWarning) {
        emailWarning = autoRes.emailWarning;
      }
    } catch {
      // Non-fatal warning handled cleanly
    }
  }

  return {
    proyecto: createdProj,
    alreadyExisted: false,
    tasksCreated,
    emailWarning,
  };
}
