import { EtapaVentas, EtapaDesarrollo, PipelineTipo } from '../types/crm';

export interface StageConfig {
  id: string;
  label: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  description: string;
  slaDays?: number; // Days before considered stagnant
  requiresContact?: boolean;
  requiresPresupuesto?: boolean;
  requiresStartDate?: boolean;
  requiresReason?: boolean;
}

export const ETAPAS_VENTAS_ORDEN: EtapaVentas[] = [
  'consulta',
  'reunion_agendada',
  'propuesta_presupuesto',
  'en_negociacion',
  'ganado',
  'perdido',
];

export const ETAPAS_VENTAS_CONFIG: Record<EtapaVentas, StageConfig> = {
  consulta: {
    id: 'consulta',
    label: 'Consulta Inicial',
    color: '#0284c7',
    badgeBg: '',
    badgeText: 'text-sky-800 dark:text-sky-300 font-semibold',
    borderColor: 'border-sky-300 dark:border-sky-500/30',
    description: 'Primer contacto recibido o lead interesado',
    slaDays: 2,
    requiresContact: false,
  },
  reunion_agendada: {
    id: 'reunion_agendada',
    label: 'Reunión Agendada',
    color: '#9333ea',
    badgeBg: '',
    badgeText: 'text-purple-800 dark:text-purple-300 font-semibold',
    borderColor: 'border-purple-300 dark:border-purple-500/30',
    description: 'Cita coordinada vía Cal.com o manual',
    slaDays: 3,
    requiresContact: true,
  },
  propuesta_presupuesto: {
    id: 'propuesta_presupuesto',
    label: 'Propuesta / Presupuesto',
    color: '#f97316',
    badgeBg: '',
    badgeText: 'text-accent-700 dark:text-accent-300 font-semibold',
    borderColor: 'border-accent-300 dark:border-accent-500/30',
    description: 'Cotización o propuesta enviada al cliente',
    slaDays: 4,
    requiresContact: true,
    requiresPresupuesto: true,
  },
  en_negociacion: {
    id: 'en_negociacion',
    label: 'En Negociación',
    color: '#d97706',
    badgeBg: '',
    badgeText: 'text-amber-900 dark:text-amber-300 font-semibold',
    borderColor: 'border-amber-300 dark:border-amber-500/30',
    description: 'Ajuste de términos, alcance y condiciones',
    slaDays: 5,
    requiresContact: true,
    requiresPresupuesto: true,
  },
  ganado: {
    id: 'ganado',
    label: 'Ganado',
    color: '#e3a672',
    badgeBg: '',
    badgeText: 'text-emerald-800 dark:text-emerald-300 font-semibold',
    borderColor: 'border-emerald-300 dark:border-emerald-500/30',
    description: 'Cierre exitoso listo para desarrollo',
    requiresContact: true,
    requiresPresupuesto: true,
    requiresStartDate: true,
  },
  perdido: {
    id: 'perdido',
    label: 'Perdido',
    color: '#64748b',
    badgeBg: '',
    badgeText: 'text-slate-800 dark:text-zinc-300 font-semibold',
    borderColor: 'border-slate-300 dark:border-zinc-700',
    description: 'Oportunidad descartada o no concretada',
    requiresReason: true,
  },
};

export const ETAPAS_DESARROLLO_ORDEN: EtapaDesarrollo[] = [
  'inicio_proyecto',
  'planificacion',
  'desarrollo',
  'revision_cliente',
  'ajustes',
  'revision_final',
  'entrega',
  'finalizado',
];

export const ETAPAS_DESARROLLO_CONFIG: Record<EtapaDesarrollo, StageConfig> = {
  inicio_proyecto: {
    id: 'inicio_proyecto',
    label: 'Inicio de Proyecto',
    color: '#f97316',
    badgeBg: '',
    badgeText: 'text-accent-700 dark:text-accent-300 font-semibold',
    borderColor: 'border-accent-300 dark:border-accent-500/30',
    description: 'Kick-off y recolección de requerimientos',
    slaDays: 3,
    requiresContact: true,
  },
  planificacion: {
    id: 'planificacion',
    label: 'Planificación & Diseño',
    color: '#4f46e5',
    badgeBg: '',
    badgeText: 'text-indigo-800 dark:text-indigo-300 font-semibold',
    borderColor: 'border-indigo-300 dark:border-indigo-500/30',
    description: 'Wireframes, arquitectura y cronograma',
    slaDays: 5,
    requiresContact: true,
  },
  desarrollo: {
    id: 'desarrollo',
    label: 'En Desarrollo',
    color: '#0891b2',
    badgeBg: '',
    badgeText: 'text-cyan-800 dark:text-cyan-300 font-semibold',
    borderColor: 'border-cyan-300 dark:border-cyan-500/30',
    description: 'Construcción activa del producto',
    slaDays: 10,
    requiresContact: true,
  },
  revision_cliente: {
    id: 'revision_cliente',
    label: 'Revisión Cliente',
    color: '#ca8a04',
    badgeBg: '',
    badgeText: 'text-yellow-900 dark:text-yellow-300 font-semibold',
    borderColor: 'border-yellow-300 dark:border-yellow-500/30',
    description: 'Entrega de sprint para feedback del cliente',
    slaDays: 3,
    requiresContact: true,
  },
  ajustes: {
    id: 'ajustes',
    label: 'Ajustes & Correcciones',
    color: '#9333ea',
    badgeBg: '',
    badgeText: 'text-purple-800 dark:text-purple-300 font-semibold',
    borderColor: 'border-purple-300 dark:border-purple-500/30',
    description: 'Implementación de cambios solicitados',
    slaDays: 3,
    requiresContact: true,
  },
  revision_final: {
    id: 'revision_final',
    label: 'Revisión Final (QA)',
    color: '#0d9488',
    badgeBg: '',
    badgeText: 'text-teal-800 dark:text-teal-300 font-semibold',
    borderColor: 'border-teal-300 dark:border-teal-500/30',
    description: 'Testing final y aprobación de puesta en marcha',
    slaDays: 2,
    requiresContact: true,
  },
  entrega: {
    id: 'entrega',
    label: 'Entrega & Despliegue',
    color: '#e3a672',
    badgeBg: '',
    badgeText: 'text-emerald-800 dark:text-emerald-300 font-semibold',
    borderColor: 'border-emerald-300 dark:border-emerald-500/30',
    description: 'Puesta en producción y entrega de accesos',
    slaDays: 2,
    requiresContact: true,
  },
  finalizado: {
    id: 'finalizado',
    label: 'Finalizado',
    color: '#2563eb',
    badgeBg: '',
    badgeText: 'text-blue-800 dark:text-blue-300 font-semibold',
    borderColor: 'border-blue-300 dark:border-blue-500/30',
    description: 'Proyecto culminado con éxito y archivado',
    requiresContact: true,
  },
};

export function getPipelineForEtapa(etapa: string): PipelineTipo {
  if (ETAPAS_DESARROLLO_ORDEN.includes(etapa as EtapaDesarrollo)) {
    return 'desarrollo';
  }
  return 'ventas';
}

export function getEtapaConfig(etapa: string): StageConfig {
  if (ETAPAS_VENTAS_CONFIG[etapa as EtapaVentas]) {
    return ETAPAS_VENTAS_CONFIG[etapa as EtapaVentas];
  }
  if (ETAPAS_DESARROLLO_CONFIG[etapa as EtapaDesarrollo]) {
    return ETAPAS_DESARROLLO_CONFIG[etapa as EtapaDesarrollo];
  }
  return {
    id: etapa,
    label: etapa.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    color: '#64748b',
    badgeBg: '',
    badgeText: 'text-slate-800 dark:text-zinc-300 font-semibold',
    borderColor: 'border-slate-300 dark:border-zinc-700',
    description: 'Etapa personalizada',
  };
}

export interface SLAStatus {
  isExceeded: boolean;
  isWarning: boolean;
  daysInStage: number;
  hoursInStage: number;
  minutesInStage: number;
  timeLabel: string;
  slaLimit: number | null;
  timestamp: string | null;
}

export function getStageReferenceDate(item?: {
  fecha_cambio_etapa?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
} | null): string | null {
  if (!item) return null;
  return item.fecha_cambio_etapa || item.updated_at || item.created_at || null;
}

export function getStageSLAStatus(etapa: string, fechaEtapaOrCreated?: string | null): SLAStatus {
  const config = getEtapaConfig(etapa);
  const rawDate = fechaEtapaOrCreated || null;
  const now = new Date();
  const parsedDate = rawDate ? new Date(rawDate) : now;
  const dateToUse = isNaN(parsedDate.getTime()) ? now : parsedDate;
  const diffMs = Math.max(0, now.getTime() - dateToUse.getTime());
  
  const minutesInStage = Math.floor(diffMs / (1000 * 60));
  const hoursInStage = Math.floor(diffMs / (1000 * 60 * 60));
  const daysInStage = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let timeLabel: string;
  if (minutesInStage < 60) {
    timeLabel = minutesInStage <= 1 ? 'Hace 1m' : `Hace ${minutesInStage}m`;
  } else if (hoursInStage < 24) {
    timeLabel = `Hace ${hoursInStage}h`;
  } else if (daysInStage === 1) {
    timeLabel = '1 día en etapa';
  } else {
    timeLabel = `${daysInStage}d en etapa`;
  }

  if (!config.slaDays) {
    return {
      isExceeded: false,
      isWarning: false,
      daysInStage,
      hoursInStage,
      minutesInStage,
      timeLabel,
      slaLimit: null,
      timestamp: rawDate,
    };
  }

  const isExceeded = daysInStage > config.slaDays;
  const isWarning = !isExceeded && daysInStage >= Math.max(1, config.slaDays - 1);

  return {
    isExceeded,
    isWarning,
    daysInStage,
    hoursInStage,
    minutesInStage,
    timeLabel,
    slaLimit: config.slaDays,
    timestamp: rawDate,
  };
}
