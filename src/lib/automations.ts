import { Negocio, EtapaNegocio, Contacto } from '../types/crm';
import { saveTareaStorage } from '../services/tareasService';
import { saveActividadStorage } from '../services/actividadesService';
import { saveMensajeStorage } from '../services/mensajesService';
import { invokeSendEmailEdge } from '../services/emailService';
import { supabase } from './supabaseClient';
import { getEtapaConfig, ETAPAS_DESARROLLO_ORDEN } from '../constants/pipelines';
import {
  getPlantillasAutomaticasStorage,
  ensurePlantillasAutomaticasLoaded,
} from '../hooks/usePlantillasAutomaticas';
import { renderTemplateText } from '../hooks/usePlantillas';
import { generateUUID } from './utils';
import { logger } from './logger';

export interface StageAutomationResult {
  triggered: boolean;
  tasksCreated: string[];
  activitiesCreated: string[];
  message: string;
  emailSent?: boolean;
  emailWarning?: string;
}

export interface AutomationLogEntry {
  id: string;
  timestamp: string;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  nombre_proyecto?: string | null;
  etapa_anterior?: string;
  etapa_nueva?: string;
  email_enviado?: boolean | null;
  email_warning?: string | null;
  mensaje?: string;
  tareas_creadas?: string[];
  [key: string]: unknown;
}

let automationLogsMemory: AutomationLogEntry[] = [];

export function getAutomationLogs(): AutomationLogEntry[] {
  return [...automationLogsMemory];
}

export function clearAutomationLogsMemory(): void {
  automationLogsMemory = [];
}

export function saveAutomationLog(log: Omit<AutomationLogEntry, 'id' | 'timestamp'>) {
  const entry: AutomationLogEntry = {
    id: `auto-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...log,
  };
  automationLogsMemory = [entry, ...automationLogsMemory].slice(0, 50);
}

export function getStageEmailDetails(
  contacto: Contacto,
  proyecto: string,
  etapa: EtapaNegocio,
  pipeline?: string
) {
  const allTemplates = getPlantillasAutomaticasStorage();
  const resolvedPipeline =
    pipeline || ((ETAPAS_DESARROLLO_ORDEN as readonly string[]).includes(etapa) ? 'desarrollo' : 'ventas');
  const template =
    allTemplates.find(t => t.etapa === etapa && t.pipeline === resolvedPipeline) ||
    allTemplates.find(t => t.etapa === etapa);

  if (template) {
    if (template.activa === false) {
      return { enabled: false, subject: '', body: '' };
    }
    const vars = {
      nombre: contacto.nombre || 'Estimado/a Cliente',
      empresa: contacto.empresa || 'su empresa',
      email: contacto.email || '',
      proyecto: proyecto || 'Proyecto de Software',
      fecha: new Date().toLocaleDateString('es-ES'),
    };
    const subject = renderTemplateText(template.asunto, vars);
    const body = renderTemplateText(template.contenido, vars);
    return { enabled: true, subject, body };
  }

  // Only key development stages generate an automated email by default
  const activeDevelopmentMilestones: EtapaNegocio[] = ['inicio_proyecto', 'revision_cliente', 'entrega'];
  if (!activeDevelopmentMilestones.includes(etapa)) {
    return { enabled: false, subject: '', body: '' };
  }

  const vars = {
    nombre: contacto.nombre || 'Estimado/a Cliente',
    empresa: contacto.empresa || 'su empresa',
    email: contacto.email || '',
    proyecto: proyecto || 'Proyecto de Software',
    fecha: new Date().toLocaleDateString('es-ES'),
  };

  const cfg = getEtapaConfig(etapa);
  const subject = `Actualización de proyecto: ${proyecto} • ${cfg.label}`;
  const body = `Hola ${vars.nombre},\n\nTe informamos que tu proyecto "${proyecto}" ha avanzado a la etapa "${cfg.label}".\n\nAtentamente,\nEquipo SYNTX SOFTWARE`;

  return { enabled: true, subject, body };
}

export interface StageAutomationEntityRef {
  id?: string;
  negocio_id?: string | null;
  nombre_proyecto?: string;
  nombre?: string;
  contacto_id?: string | null;
  contacto?: Contacto | null;
  empresa?: { nombre?: string | null } | null;
  pipeline?: string;
}

export interface StageAutomationParams {
  negocio?: Negocio | StageAutomationEntityRef | null;
  nuevaEtapa?: EtapaNegocio | string;
  etapa?: EtapaNegocio | string;
  etapaAnterior?: string;
  customEmailOptions?: {
    subject?: string;
    body?: string;
    skipEmail?: boolean;
  };
  customOptions?: {
    subject?: string;
    body?: string;
    skipEmail?: boolean;
  };
  pipeline?: string;
  contacto?: Contacto | null;
  proyectoNombre?: string;
  proyectoId?: string;
  empresaNombre?: string;
  skipAutoTask?: boolean;
}

export async function runStageAutomations(params: StageAutomationParams): Promise<StageAutomationResult> {
  const {
    etapaAnterior,
  } = params;
  const customEmailOptions = params.customEmailOptions || params.customOptions;

  const nuevaEtapa = (params.nuevaEtapa || params.etapa || 'consulta') as EtapaNegocio;
  const negocio: StageAutomationEntityRef = params.negocio || {
    id: params.proyectoId || generateUUID(),
    nombre_proyecto: params.proyectoNombre || 'Proyecto',
    contacto_id: params.contacto?.id,
    contacto: params.contacto,
    pipeline: params.pipeline,
  };
  const resolvedProjectName = negocio.nombre_proyecto || negocio.nombre || params.proyectoNombre || 'Proyecto';

  const isDevPipeline =
    params.pipeline === 'desarrollo' ||
    negocio.pipeline === 'desarrollo' ||
    (ETAPAS_DESARROLLO_ORDEN as readonly string[]).includes(nuevaEtapa);
  const resolvedProyectoId = isDevPipeline ? (params.proyectoId || negocio.id || null) : null;
  const resolvedNegocioId = isDevPipeline
    ? (negocio.negocio_id || null)
    : (params.proyectoId || negocio.id || null);

  const result: StageAutomationResult = {
    triggered: false,
    tasksCreated: [],
    activitiesCreated: [],
    message: '',
  };

  const today = new Date();
  const addDays = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return d.toISOString();
  };

  try {
    // 1. Fetch dynamic automation template configuration for this stage & pipeline (preloaded from Supabase)
    await ensurePlantillasAutomaticasLoaded?.();
    const resolvedPipeline = isDevPipeline ? 'desarrollo' : 'ventas';
    const allTemplates = getPlantillasAutomaticasStorage();
    const stageTemplate =
      allTemplates.find(t => t.etapa === nuevaEtapa && t.pipeline === resolvedPipeline) ||
      allTemplates.find(t => t.etapa === nuevaEtapa);

    // If task is configured and active for this stage (INC-03.a: explicit true required; default fallback is false)
    if (
      !params.skipAutoTask &&
      stageTemplate &&
      stageTemplate.tarea_activa === true &&
      stageTemplate.tarea_titulo
    ) {
      const vars = {
        nombre: params.contacto?.nombre || negocio.contacto?.nombre || 'Cliente',
        empresa: params.empresaNombre || negocio.empresa?.nombre || 'Empresa',
        proyecto: negocio.nombre_proyecto || params.proyectoNombre || 'Proyecto',
        fecha: new Date().toLocaleDateString('es-ES'),
      };

      const taskTitle = renderTemplateText(stageTemplate.tarea_titulo, vars);
      const taskDesc = stageTemplate.tarea_descripcion ? renderTemplateText(stageTemplate.tarea_descripcion, vars) : '';
      const taskDays = stageTemplate.tarea_dias_vencimiento ?? 2;
      const taskPriority = stageTemplate.tarea_prioridad || 'alta';

      await saveTareaStorage({
        negocio_id: resolvedNegocioId,
        proyecto_id: resolvedProyectoId,
        contacto_id: negocio.contacto_id || params.contacto?.id,
        titulo: taskTitle,
        descripcion: taskDesc,
        prioridad: taskPriority,
        fecha_vencimiento: addDays(taskDays),
        estado: 'pendiente',
      });
      result.tasksCreated.push(taskTitle);
      result.triggered = true;
      result.message = `Tarea "${taskTitle}" generada automáticamente.`;
    }

    // Handle automated stage email notifications if contact exists
    let contacto: Contacto | null | undefined = negocio.contacto || params.contacto;
    if (!contacto && negocio.contacto_id) {
      try {
        const { data: dbContacto } = await supabase
          .from('contactos')
          .select('*')
          .eq('id', negocio.contacto_id)
          .maybeSingle();
        if (dbContacto) contacto = dbContacto as Contacto;
      } catch {
        // fallback
      }
    }

    if (contacto && contacto.email) {
      const emailEnabled = contacto.recibir_emails_etapas !== false;

      if (customEmailOptions?.skipEmail) {
        // Explicitly skipped by user in stage confirmation modal
        await saveActividadStorage({
          negocio_id: resolvedNegocioId,
          proyecto_id: resolvedProyectoId,
          contacto_id: contacto.id,
          tipo: 'nota',
          titulo: 'ℹ️ Notificación por email omitida por el usuario',
          descripcion: `Se avanzó a "${getEtapaConfig(nuevaEtapa).label}". El usuario decidió no enviar el correo automático en este cambio.`,
          fecha: new Date().toISOString(),
          completada: true,
        });
        result.activitiesCreated.push(`Notificación por email omitida manualmente`);
      } else {
        const defaultStageEmail = getStageEmailDetails(
          contacto,
          resolvedProjectName,
          nuevaEtapa,
          resolvedPipeline
        );

        const subject = customEmailOptions?.subject || defaultStageEmail.subject;
        const body = customEmailOptions?.body || defaultStageEmail.body;
        const isEnabled = defaultStageEmail.enabled || Boolean(customEmailOptions?.subject);

        if (emailEnabled && isEnabled) {
          // Invoke Supabase Edge Function via shared emailService (HTML rendered strictly server-side)
          const projectDisplayName = resolvedProjectName || null;
          const { emailSent, resendId, edgeErrorDetail } = await invokeSendEmailEdge({
            contacto_id: contacto.id,
            recipientEmail: contacto.email,
            recipientName: contacto.nombre,
            proyectoId: resolvedProyectoId,
            negocioId: resolvedNegocioId,
            nombreProyecto: projectDisplayName,
            asunto: subject,
            contenido: body,
            metadata: {
              etapa: nuevaEtapa,
              autoSent: true,
            },
          });
          const detailedErrorMsg = edgeErrorDetail || '';

          // Record outbound email attempt in database / local cache with honest delivery status
          try {
            await saveMensajeStorage({
              contacto_id: contacto.id,
              proyecto_id: resolvedProyectoId,
              negocio_id: resolvedNegocioId,
              asunto: subject,
              canal: 'email',
              direccion: 'outbound',
              contenido: body,
              metadata: {
                asunto: subject,
                etapa: nuevaEtapa,
                proyecto: negocio.nombre_proyecto,
                proyecto_id: resolvedProyectoId,
                negocio_id: resolvedNegocioId,
                autoSent: true,
                envio_real: emailSent,
                ...(resendId ? { resend_id: resendId } : {}),
                ...(detailedErrorMsg ? { error_entrega: detailedErrorMsg } : {}),
              },
            });
          } catch (saveMsgErr) {
            logger.warn('automations', 'No se pudo registrar el mensaje de automatización en historial', saveMsgErr);
          }

          result.emailSent = emailSent;
          result.triggered = true;

          if (emailSent) {
            result.activitiesCreated.push(`Email enviado a ${contacto.email}`);
            result.message = result.message
              ? `${result.message} • 📧 Notificación por email enviada a ${contacto.email}`
              : `📧 Notificación por email enviada a ${contacto.email}`;
          } else {
            const reason = detailedErrorMsg || 'Error desconocido en send-email';
            result.emailWarning = `La etapa avanzó, pero el email automático a ${contacto.email} no se envió (${reason}).`;
            result.activitiesCreated.push(`Email automático no enviado a ${contacto.email}: ${reason}`);
            result.message = result.message
              ? `${result.message} • ⚠️ Email automático registrado sin entrega externa`
              : `⚠️ Email automático registrado en historial sin entrega externa (${reason})`;
          }
        } else {
          // Switch is OFF - notifications disabled for this contact
          result.activitiesCreated.push(`Notificación por email omitida (desactivada por usuario)`);
        }
      }
    }

    if (result.triggered) {
      saveAutomationLog({
        negocio_id: resolvedNegocioId || negocio.id,
        proyecto_id: resolvedProyectoId,
        nombre_proyecto: negocio.nombre_proyecto,
        etapa_anterior: etapaAnterior,
        etapa_nueva: nuevaEtapa,
        email_enviado: result.emailSent ?? null,
        email_warning: result.emailWarning || null,
        mensaje: result.message,
        tareas_creadas: result.tasksCreated,
      });
    }
  } catch (e) {
    logger.error('automations', 'Error al ejecutar automatizaciones de etapa', e);
  }

  return result;
}

export const handleStageEmailAutomation = runStageAutomations;
