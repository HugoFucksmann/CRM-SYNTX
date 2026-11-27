export type CanalMensaje = 'email' | 'llamada';
export type DireccionMensaje = 'inbound' | 'outbound';

// ----------------- PERFILES & EQUIPO -----------------
export interface Perfil {
  id: string; // auth.users.id UUID
  email: string;
  nombre_completo?: string | null;
  rol?: 'admin' | 'agent' | 'viewer' | string | null;
  avatar_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

// ----------------- EMPRESAS -----------------
export interface Empresa {
  id: string;
  nombre: string;
  dominio?: string | null;
  industria?: string | null;
  sector?: string | null;
  tamano?: string | null;
  cif_nif?: string | null;
  sitio_web?: string | null;
  email_general?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  pais?: string | null;
  telefono?: string | null;
  notas?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at?: string;
}

// ----------------- CONTACTOS & IDENTIDADES -----------------
export interface ContactoIdentidad {
  id: string;
  contacto_id: string;
  proveedor: string;
  identificador_externo: string;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
}

export interface Contacto {
  id: string;
  empresa_id?: string | null;
  nombre: string;
  email: string;
  telefono?: string | null;
  cargo?: string | null;
  empresa?: string | null; // Cached company name or manual text
  fuente?: string | null;
  responsable?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  archivado?: boolean | null;
  archived_at?: string | null;
  created_at: string;
  updated_at?: string;
  // Relational / computed
  empresa_rel?: Empresa | null;
  recibir_emails_etapas?: boolean;
  responsable_nombre?: string | null;
}

// ----------------- PIPELINES & ETAPAS -----------------
export type PipelineTipo = 'ventas' | 'desarrollo';

export type EtapaVentas =
  | 'consulta'
  | 'reunion_agendada'
  | 'propuesta_presupuesto'
  | 'en_negociacion'
  | 'ganado'
  | 'perdido';

export type EtapaDesarrollo =
  | 'inicio_proyecto'
  | 'planificacion'
  | 'desarrollo'
  | 'revision_cliente'
  | 'ajustes'
  | 'revision_final'
  | 'entrega'
  | 'finalizado';

export type EtapaNegocio = EtapaVentas | EtapaDesarrollo;
export type EtapaProyecto = EtapaNegocio;

// ----------------- NEGOCIOS (Comercial / Pipeline de Ventas) -----------------
export interface Negocio {
  id: string;
  contacto_id?: string | null;
  empresa_id?: string | null;
  nombre_proyecto: string;
  etapa: EtapaVentas | string;
  valor?: number | null;
  moneda?: 'USD' | 'EUR' | 'ARS' | string | null;
  probabilidad?: number | null; // 0 - 100
  responsable?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  motivo_perdida?: string | null;
  link_reunion?: string | null;
  notas?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  fecha_cambio_etapa?: string | null;
  archivado?: boolean | null;
  archived_at?: string | null;
  created_at: string;
  updated_at?: string;

  // Joined relations
  contacto?: Contacto | null;
  empresa?: Empresa | null;

  // Compatibility aliases
  nombre?: string;
  cliente_id?: string | null;
  cliente?: Contacto | null;
  valor_estimado?: number | null;
  pipeline?: PipelineTipo;
  responsable_nombre?: string | null;
  titulo_reunion?: string | null;
  descripcion?: string | null;
  tareas_pendientes_count?: number;
  proxima_reunion?: string | null;
  documentos_count?: number;
  presupuesto_total?: number | null;
  progreso_desarrollo?: number | null;
  figma_url?: string | null;
  repositorio_url?: string | null;
  staging_url?: string | null;
  produccion_url?: string | null;
  anticipo_monto?: number | null;
  anticipo_porcentaje?: number | null;
  saldo_monto?: number | null;
}

// ----------------- PROYECTOS (Delivery / Pipeline de Desarrollo) -----------------
export interface Proyecto {
  id: string;
  negocio_id?: string | null;
  contacto_id?: string | null;
  empresa_id?: string | null;
  nombre: string;
  descripcion?: string | null;
  etapa: EtapaDesarrollo | string;
  progreso?: number | null; // 0 - 100
  responsable?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  presupuesto_total?: number | null;
  anticipo_monto?: number | null;
  anticipo_porcentaje?: number | null;
  anticipo_cobrado?: boolean | null;
  saldo_pendiente?: number | null;
  moneda?: 'USD' | 'EUR' | 'ARS' | string | null;
  figma_url?: string | null;
  repositorio_url?: string | null;
  staging_url?: string | null;
  produccion_url?: string | null;
  fecha_inicio?: string | null;
  fecha_fin_estimada?: string | null;
  fecha_entrega_real?: string | null;
  fecha_cambio_etapa?: string | null;
  archivado?: boolean | null;
  archived_at?: string | null;
  created_at: string;
  updated_at?: string;

  // Joined relations
  contacto?: Contacto | null;
  empresa?: Empresa | null;
  negocio?: Negocio | null;

  // Compatibility aliases
  nombre_proyecto: string; // fallback alias to `nombre`
  cliente_id?: string | null;
  cliente?: Contacto | null;
  pipeline?: PipelineTipo;
  responsable_nombre?: string | null;
  titulo_reunion?: string | null;
  notas?: string | null;
  link_reunion?: string | null;
  valor_estimado?: number | null;
  tareas_pendientes_count?: number;
  proxima_reunion?: string | null;
  documentos_count?: number;
  saldo_monto?: number | null;
  progreso_desarrollo?: number | null;
  fecha_fin?: string | null;
  motivo_perdida?: string | null;
}

// ----------------- MENSAJES -----------------
export interface Mensaje {
  id: string;
  contacto_id?: string | null;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  canal: CanalMensaje | string;
  direccion: DireccionMensaje | string;
  asunto?: string | null;
  contenido: string;
  leido?: boolean | null;
  metadata?: {
    asunto?: string;
    resend_id?: string;
    envio_real?: boolean;
    error_entrega?: string;
    duracion_minutos?: number;
    telefono?: string;
    email?: string;
    proyecto_id?: string;
    negocio_id?: string;
    nombre_proyecto?: string;
    [key: string]: unknown;
  } | null;
  created_by?: string | null;
  created_at: string;

  // Joined
  contacto?: Contacto | null;
  negocio?: Negocio | null;
  proyecto?: Proyecto | null;
  cliente_id?: string | null;
  status?: 'enviado' | 'entregado' | 'leido';
}

// ----------------- TAREAS -----------------
export type EstadoTarea = 'pendiente' | 'en_progreso' | 'completada' | 'cancelada';
export type PrioridadTarea = 'baja' | 'media' | 'alta' | 'urgente';
export type TipoTarea = 'comercial' | 'desarrollo' | 'general';

export interface Tarea {
  id: string;
  contacto_id?: string | null;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  titulo: string;
  descripcion?: string | null;
  estado: EstadoTarea;
  prioridad: PrioridadTarea;
  responsable?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  fecha_vencimiento?: string | null;
  completed_at?: string | null;
  archivado?: boolean | null;
  archived_at?: string | null;
  created_at: string;
  updated_at?: string;

  // Joined
  contacto?: Contacto | null;
  negocio?: Negocio | null;
  proyecto?: Proyecto | null;

  // Compatibility
  cliente_id?: string | null;
  tipo_tarea?: TipoTarea;
  fecha_completado?: string | null;
  responsable_nombre?: string | null;
  origen_tipo?: string | null;
}

// ----------------- ACTIVIDADES Y NOTAS -----------------
export type TipoActividad = 'llamada' | 'reunion' | 'nota' | 'seguimiento' | 'email' | 'cambio_etapa';
export type TipoNota = 'nota' | 'llamada' | 'seguimiento';

export interface Actividad {
  id: string;
  contacto_id?: string | null;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  tipo: TipoActividad | string;
  direccion?: 'entrante' | 'saliente' | 'inbound' | 'outbound' | string | null;
  titulo: string;
  descripcion?: string | null;
  responsable?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  fecha: string;
  created_at: string;
  updated_at?: string;
  is_pinned?: boolean;

  // Joined
  contacto?: Contacto | null;
  negocio?: Negocio | null;
  proyecto?: Proyecto | null;

  // Compatibility
  cliente_id?: string | null;
  completada?: boolean;
}

export type Nota = Actividad;

// ----------------- REUNIONES -----------------
export interface Reunion {
  id: string;
  contacto_id?: string | null;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  titulo: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  link?: string | null;
  notas?: string | null;
  organizador?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at?: string;

  // Joined
  contacto?: Contacto | null;
  negocio?: Negocio | Proyecto | null;
  proyecto?: Proyecto | Negocio | null;

  // Compatibility
  cliente_id?: string | null;
  tipo?: 'calcom' | 'manual';
  fuente?: string | null;
  link_reunion?: string | null;
  descripcion?: string | null;
}

// ----------------- HISTORIAL DE ETAPAS (crm_historial_etapas) -----------------
export interface HistorialEtapa {
  id: string;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  pipeline: PipelineTipo | string;
  etapa: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  duracion_dias?: number | null;
  responsable?: string | null;
  responsable_id?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;

  // Joined
  negocio?: Negocio | null;
  proyecto?: Proyecto | null;

  // Compatibility
  etapa_anterior?: string;
  etapa_nueva?: string;
  transicion?: string;
  notas?: string;
  motivo?: string;
}

export interface CrmNegocio {
  proyecto_id?: string;
  negocio_id?: string;
  pipeline: PipelineTipo | string;
  created_at?: string;
  updated_at?: string;
}

export interface ConversacionInbox {
  contactoId: string | null;
  contacto: Contacto | null;
  negocioId?: string | null;
  proyectoId?: string | null;
  proyecto?: Proyecto | null;
  negocio?: Negocio | null;
  ultimoMensaje: Mensaje;
  totalMensajes: number;
  pendienteRespuesta: boolean;
  canales: CanalMensaje[];
}

export interface KPICardData {
  contactosTotales: number;
  proyectosAbiertosVentas: number;
  proyectosAbiertosDesarrollo: number;
  proyectosGanados: number;
  proyectosPerdidos: number;
  negociosAbiertosVentas?: number;
  negociosAbiertosDesarrollo?: number;
  negociosGanados?: number;
  negociosPerdidos?: number;
  proximasReuniones: number;
  tareasPendientes: number;
  tareasVencidas: number;
  conversacionesPendientesRespuesta: number;
}

// ----------------- PLANTILLAS (crm_plantillas) -----------------
export type CategoriaPlantilla =
  | 'email'
  | 'propuesta'
  | 'seguimiento'
  | 'reunion'
  | 'cierre'
  | 'soporte';

export interface Plantilla {
  id: string;
  titulo: string;
  canal: CanalMensaje | 'general' | string;
  categoria?: CategoriaPlantilla | string | null;
  asunto?: string | null;
  cuerpo: string;
  tags?: string[] | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at?: string;

  // Compatibility
  contenido?: string;
  atajo?: string;
}

// ----------------- PLANTILLAS AUTOMÁTICAS (crm_plantillas_automaticas) -----------------
export interface PlantillaAutomatica {
  id: string;
  plantilla_id?: string | null;
  pipeline: PipelineTipo | string;
  trigger_etapa: string;
  dias_espera?: number | null;
  activo?: boolean | null;
  condiciones?: Record<string, unknown> | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at?: string;

  plantilla?: Plantilla | null;
}

export interface KickoffTareaPlantilla {
  titulo: string;
  prioridad?: PrioridadTarea;
  dias_vencimiento?: number;
}

export interface PlantillaAutomaticaEtapa {
  id: string;
  plantilla_id?: string | null;
  etapa: EtapaNegocio;
  pipeline: PipelineTipo;
  nombreEtapa: string;
  canal: 'email';
  asunto: string;
  contenido: string;
  cuerpo?: string;
  descripcion: string;
  disparador: string;
  activa: boolean;
  dias_espera?: number;
  condiciones?: Record<string, unknown> | null;
  updated_at?: string;

  // Configuración de Tarea Automática opcional por etapa
  tarea_activa?: boolean;
  tarea_titulo?: string;
  tarea_descripcion?: string;
  tarea_prioridad?: 'baja' | 'media' | 'alta' | 'urgente';
  tarea_dias_vencimiento?: number;

  // Checklist editable de tareas de kickoff (D-03.3)
  tareas_kickoff?: KickoffTareaPlantilla[];
}

// ----------------- DOCUMENTOS (crm_documentos) -----------------
export type TipoDocumento =
  | 'presupuesto'
  | 'propuesta'
  | 'propuesta_mantenimiento'
  | 'acta_entrega'
  | 'nda'
  | 'brief'
  | 'contrato'
  | 'factura'
  | 'adjunto_supabase'
  | 'adjunto_drive'
  | 'enlace';

export interface DocumentoItem {
  id: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  total: number;
}

export interface Documento {
  id: string;
  contacto_id?: string | null;
  negocio_id?: string | null;
  proyecto_id?: string | null;
  numero_documento: string;
  titulo: string;
  tipo: TipoDocumento | string;
  moneda: 'USD' | 'EUR' | 'ARS' | string;
  descuento_porcentaje?: number | null;
  subtotal?: number | null;
  total?: number | null;
  items: DocumentoItem[];
  estado: 'borrador' | 'enviado' | 'aprobado' | 'rechazado' | string;
  url_externa?: string | null;
  servicio_cloud?: 'supabase' | 'figma' | 'notion' | 'dropbox' | 'google_drive' | 'otro' | string | null;
  notas?: string | null;
  terminos_condiciones?: string | null;
  fecha_emision?: string | null;
  fecha_vencimiento?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at?: string;

  // Joined
  contacto?: Contacto | null;
  negocio?: Negocio | null;
  proyecto?: Proyecto | null;

  // Compatibility
  cliente_id?: string | null;
  cliente?: Contacto | null;
  storage_path?: string | null;
  storage_bucket?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
  local_folder_path?: string | null;
  archivo_nombre?: string | null;
}

export type CrmDocumento = Documento;

export interface AlertaNotificacion {
  id: string;
  tipo: 'tarea_vencida' | 'tarea_hoy' | 'reunion_hoy' | 'negocio_estancado' | 'presupuesto_pendiente' | 'automatizacion_trigger';
  titulo: string;
  descripcion: string;
  fecha: string;
  prioridad: 'baja' | 'media' | 'alta' | 'urgente';
  leida: boolean;
  link?: string;
  metadata?: Record<string, unknown> & {
    tareaId?: string;
    linkVideollamada?: string | null;
  };
}

// ----------------- TRANSICIONES Y STAGE-GATES -----------------
export interface CustomEmailOptions {
  subject?: string;
  body?: string;
  skipEmail?: boolean;
}

export interface StageGateConfirmPayload {
  proyectoId?: string;
  negocioId?: string;
  nuevaEtapa: EtapaProyecto;
  etapaAnterior: string;
  contactoId?: string;
  clienteId?: string;
  valorEstimado?: number;
  moneda?: 'USD' | 'EUR' | 'ARS';
  fechaInicio?: string;
  motivoPerdida?: string;
  motivoTransicion?: string;
  documentoId?: string;
  presupuestoId?: string;
  nombreProyectoNuevo?: string;
  crearDocumentoPresupuesto?: boolean;
  customEmailOptions?: CustomEmailOptions;
}

export interface ChangeEtapaParams {
  proyectoId?: string;
  negocioId?: string;
  nuevaEtapa: EtapaProyecto;
  etapaAnterior?: string;
  motivo?: string;
  contactoId?: string;
  clienteId?: string;
  valorEstimado?: number;
  moneda?: 'USD' | 'EUR' | 'ARS';
  fechaInicio?: string;
  motivoPerdida?: string;
  motivoTransicion?: string;
  documentoId?: string;
  presupuestoId?: string;
  nombreProyectoNuevo?: string;
  crearDocumentoPresupuesto?: boolean;
  customEmailOptions?: CustomEmailOptions;
}


