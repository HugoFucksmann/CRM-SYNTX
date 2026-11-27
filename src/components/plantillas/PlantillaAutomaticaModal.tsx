import React, { useState } from 'react';
import { KickoffTareaPlantilla, PlantillaAutomaticaEtapa, PrioridadTarea } from '../../types/crm';
import { useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { renderTemplateText } from '../../hooks/usePlantillas';
import { StageBadge } from '../shared/StageBadge';
import {
  X,
  Mail,
  Zap,
  Info,
  Check,
  Eye,
  CheckSquare,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';

interface PlantillaAutomaticaModalProps {
  isOpen: boolean;
  onClose: () => void;
  plantilla: PlantillaAutomaticaEtapa | null;
  onSave: (plantilla: PlantillaAutomaticaEtapa) => Promise<void>;
  isSaving: boolean;
  defaultTab?: 'email' | 'tarea' | 'preview';
}

const AVAILABLE_TAGS = [
  { tag: '{{nombre}}', label: 'Nombre Cliente', example: 'Martín Rodríguez' },
  { tag: '{{proyecto}}', label: 'Nombre Proyecto', example: 'Desarrollo App Móvil' },
  { tag: '{{empresa}}', label: 'Empresa', example: 'Apex Labs' },
  { tag: '{{fecha}}', label: 'Fecha Actual', example: new Date().toLocaleDateString('es-ES') },
];

export function PlantillaAutomaticaModal({
  isOpen,
  onClose,
  plantilla,
  onSave,
  isSaving,
  defaultTab = 'email',
}: PlantillaAutomaticaModalProps) {
  if (!isOpen || !plantilla) return null;
  const key = `${plantilla.etapa}:${defaultTab}:${plantilla.updated_at ?? ''}`;
  return (
    <PlantillaAutomaticaModalContent
      key={key}
      onClose={onClose}
      plantilla={plantilla}
      onSave={onSave}
      isSaving={isSaving}
      defaultTab={defaultTab}
    />
  );
}

function PlantillaAutomaticaModalContent({
  onClose,
  plantilla,
  onSave,
  isSaving,
  defaultTab = 'email',
}: Omit<PlantillaAutomaticaModalProps, 'isOpen'> & { plantilla: PlantillaAutomaticaEtapa }) {
  const { contactos } = useContactos();
  const { negocios } = useNegocios();
  const { allProyectos } = useProyectos();

  const [asunto, setAsunto] = useState(plantilla.asunto || '');
  const [contenido, setContenido] = useState(plantilla.contenido || '');
  const [activa, setActiva] = useState(plantilla.activa !== false);

  // Tarea Automática State
  const [tareaActiva, setTareaActiva] = useState(plantilla.tarea_activa === true);
  const [tareaTitulo, setTareaTitulo] = useState(plantilla.tarea_titulo || '');
  const [tareaDescripcion, setTareaDescripcion] = useState(plantilla.tarea_descripcion || '');
  const [tareaPrioridad, setTareaPrioridad] = useState<'baja' | 'media' | 'alta' | 'urgente'>(
    plantilla.tarea_prioridad || 'alta'
  );
  const [tareaDiasVencimiento, setTareaDiasVencimiento] = useState(plantilla.tarea_dias_vencimiento ?? 2);
  const [tareasKickoff, setTareasKickoff] = useState<KickoffTareaPlantilla[]>(() =>
    Array.isArray(plantilla.tareas_kickoff) ? plantilla.tareas_kickoff.map(t => ({ ...t })) : []
  );

  const [activeTab, setActiveTab] = useState<'email' | 'tarea' | 'preview'>(defaultTab);
  const [selectedContactId, setSelectedContactId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveSelectedContactId = selectedContactId || contactos[0]?.id || '';
  const previewContact = contactos.find(c => c.id === effectiveSelectedContactId) || contactos[0];
  const allDealsAndProjects = [...negocios, ...allProyectos];
  const previewDeal =
    allDealsAndProjects.find(
      item =>
        item.contacto_id === previewContact?.id ||
        item.cliente_id === previewContact?.id
    ) ||
    negocios[0] ||
    allProyectos[0];

  const renderedSubject = renderTemplateText(asunto, {
    nombre: previewContact?.nombre || 'Martín Rodríguez',
    empresa: previewContact?.empresa || 'Apex Labs',
    proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App Móvil & Web',
  });

  const renderedBody = renderTemplateText(contenido, {
    nombre: previewContact?.nombre || 'Martín Rodríguez',
    empresa: previewContact?.empresa || 'Apex Labs',
    proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App Móvil & Web',
  });

  const renderedTaskTitle = renderTemplateText(tareaTitulo, {
    nombre: previewContact?.nombre || 'Martín Rodríguez',
    empresa: previewContact?.empresa || 'Apex Labs',
    proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App Móvil & Web',
  });

  const renderedTaskDesc = renderTemplateText(tareaDescripcion, {
    nombre: previewContact?.nombre || 'Martín Rodríguez',
    empresa: previewContact?.empresa || 'Apex Labs',
    proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App Móvil & Web',
  });

  const handleInsertTag = (tag: string, target: 'asunto' | 'contenido' | 'tareaTitulo' | 'tareaDesc') => {
    if (target === 'asunto') {
      setAsunto(prev => prev + ' ' + tag);
    } else if (target === 'contenido') {
      setContenido(prev => prev + ' ' + tag);
    } else if (target === 'tareaTitulo') {
      setTareaTitulo(prev => prev + ' ' + tag);
    } else if (target === 'tareaDesc') {
      setTareaDescripcion(prev => prev + ' ' + tag);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!asunto.trim() || !contenido.trim()) {
      setActiveTab('email');
      setFormError('Completa el asunto y el cuerpo del correo antes de guardar.');
      return;
    }

    const cleanedKickoff = tareasKickoff
      .map(item => ({
        titulo: item.titulo.trim(),
        prioridad: item.prioridad || 'alta',
        dias_vencimiento: Number(item.dias_vencimiento ?? 2),
      }))
      .filter(item => item.titulo.length > 0);

    try {
      await onSave({
        ...plantilla,
        asunto: asunto.trim(),
        contenido: contenido.trim(),
        activa,
        tarea_activa: tareaActiva,
        tarea_titulo: tareaTitulo.trim(),
        tarea_descripcion: tareaDescripcion.trim(),
        tarea_prioridad: tareaPrioridad,
        tarea_dias_vencimiento: Number(tareaDiasVencimiento) || 1,
        ...(plantilla.etapa === 'inicio_proyecto' || plantilla.tareas_kickoff !== undefined || cleanedKickoff.length > 0
          ? { tareas_kickoff: cleanedKickoff }
          : {}),
      });
      onClose();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar la automatización.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between bg-slate-50/70 dark:bg-[#11131a]/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-orange-500/10 text-[#ff5500] border border-orange-500/20">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {plantilla.nombreEtapa}
                </h2>
                <StageBadge etapa={plantilla.etapa} size="sm" />
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Automatización por Etapa • Pipeline {plantilla.pipeline === 'ventas' ? 'Ventas' : 'Desarrollo'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informational Callout */}
        <div className="px-6 py-3 bg-amber-500/5 dark:bg-[#171922] border-b border-amber-500/10 dark:border-[#1f1f24] flex items-start gap-2.5 text-xs text-slate-600 dark:text-zinc-300">
          <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-900 dark:text-white">Disparador de etapa: </span>
            <span>{plantilla.disparador}</span>
          </div>
        </div>

        {/* Tab switch */}
        <div className="px-6 pt-3 flex items-center justify-between border-b border-slate-200 dark:border-[#1f1f24] overflow-x-auto">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('email')}
              className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'email'
                  ? 'border-[#ff5500] text-[#ff5500]'
                  : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Plantilla de Email</span>
              <span className={`w-2 h-2 rounded-full ${activa ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tarea')}
              className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'tarea'
                  ? 'border-[#ff5500] text-[#ff5500]'
                  : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Tarea Automática</span>
              <span className={`w-2 h-2 rounded-full ${tareaActiva ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'preview'
                  ? 'border-[#ff5500] text-[#ff5500]'
                  : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Vista Previa en Vivo</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          {/* TAB 1: EMAIL CONFIG */}
          {activeTab === 'email' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Active Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24]">
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white block">
                    Envío Automático de Correo
                  </span>
                  <span className="text-2xs text-slate-500 dark:text-zinc-400">
                    Enviar este correo al cliente automáticamente al entrar a esta etapa
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiva(!activa)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    activa ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      activa ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Subject Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Asunto del Correo Electrónico *
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-2xs text-slate-400 dark:text-zinc-500 mr-1">Insertar:</span>
                    {AVAILABLE_TAGS.slice(0, 2).map(item => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => handleInsertTag(item.tag, 'asunto')}
                        className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-2xs text-[#ff5500] hover:bg-[#ff5500]/10 transition-colors cursor-pointer"
                        title={`Insertar ${item.label}`}
                      >
                        {item.tag}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={asunto}
                  onChange={e => setAsunto(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500] font-medium"
                  placeholder="Ej. Actualización de proyecto: {{proyecto}} • Inicio de Desarrollo"
                />
              </div>

              {/* Body Content */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Cuerpo del Mensaje (Email) *
                  </label>
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-2xs text-slate-400 dark:text-zinc-500 mr-1">Variables:</span>
                    {AVAILABLE_TAGS.map(item => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => handleInsertTag(item.tag, 'contenido')}
                        className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-2xs text-[#ff5500] hover:bg-[#ff5500]/10 transition-colors cursor-pointer"
                        title={`Insertar ${item.label} (Ej: ${item.example})`}
                      >
                        {item.tag}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={7}
                  required
                  value={contenido}
                  onChange={e => setContenido(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500] leading-relaxed font-sans"
                  placeholder="Escribe el cuerpo del correo que se enviará automáticamente al cliente..."
                />
              </div>
            </div>
          )}

          {/* TAB 2: TAREA CONFIG */}
          {activeTab === 'tarea' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Tarea Activa Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24]">
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white block">
                    Generación Automática de Tarea Interna
                  </span>
                  <span className="text-2xs text-slate-500 dark:text-zinc-400">
                    Crea una tarea pendiente asignada al proyecto cuando avanza a esta etapa
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTareaActiva(!tareaActiva)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    tareaActiva ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      tareaActiva ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Task Title */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Título de la Tarea *
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-2xs text-slate-400 dark:text-zinc-500 mr-1">Insertar:</span>
                    {AVAILABLE_TAGS.slice(0, 2).map(item => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => handleInsertTag(item.tag, 'tareaTitulo')}
                        className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-2xs text-[#ff5500] hover:bg-[#ff5500]/10 transition-colors cursor-pointer"
                      >
                        {item.tag}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={tareaTitulo}
                  onChange={e => setTareaTitulo(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500] font-medium"
                  placeholder='Ej. Preparar temario y link de reunión para "{{proyecto}}"'
                />
              </div>

              {/* Task Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Descripción / Instrucciones de la Tarea
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-2xs text-slate-400 dark:text-zinc-500 mr-1">Insertar:</span>
                    {AVAILABLE_TAGS.slice(0, 2).map(item => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => handleInsertTag(item.tag, 'tareaDesc')}
                        className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-2xs text-[#ff5500] hover:bg-[#ff5500]/10 transition-colors cursor-pointer"
                      >
                        {item.tag}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={tareaDescripcion}
                  onChange={e => setTareaDescripcion(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500] leading-relaxed font-sans"
                  placeholder="Instrucciones para el miembro del equipo que deba resolver esta tarea..."
                />
              </div>

              {/* Priority and Due Date Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                    Prioridad Predeterminada
                  </label>
                  <select
                    value={tareaPrioridad}
                    onChange={e => setTareaPrioridad(e.target.value as PrioridadTarea)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs font-medium focus:border-[#ff5500] outline-none"
                  >
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                    Plazo de Vencimiento (Días)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={tareaDiasVencimiento}
                      onChange={e => setTareaDiasVencimiento(parseInt(e.target.value) || 1)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs font-medium focus:border-[#ff5500] outline-none"
                    />
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {/* Checklist editable de Kickoff (D-03.3) */}
              {(plantilla.etapa === 'inicio_proyecto' || plantilla.tareas_kickoff !== undefined) && (
                <div className="pt-3 border-t border-slate-200 dark:border-[#1f1f24] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-white block">
                        Checklist de Kickoff al convertir a Desarrollo
                      </span>
                      <span className="text-2xs text-slate-500 dark:text-zinc-400">
                        Tareas iniciales creadas automáticamente al ganar un negocio o iniciar desarrollo (admite {'{{proyecto}}'}).
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setTareasKickoff(prev => [
                          ...prev,
                          { titulo: '', prioridad: 'alta', dias_vencimiento: 2 },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#ff5500]/10 hover:bg-[#ff5500]/20 text-[#ff5500] text-2xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Agregar tarea</span>
                    </button>
                  </div>

                  {tareasKickoff.length === 0 ? (
                    <p className="text-2xs text-slate-400 dark:text-zinc-500 italic p-3 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24]">
                      Sin tareas de kickoff configuradas. Agrega al menos una si deseas crear checklist automático al iniciar proyecto.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {tareasKickoff.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                        >
                          <input
                            type="text"
                            value={item.titulo}
                            onChange={e => {
                              const val = e.target.value;
                              setTareasKickoff(prev =>
                                prev.map((t, i) => (i === idx ? { ...t, titulo: val } : t))
                              );
                            }}
                            placeholder="Título de la tarea de kickoff (usa {{proyecto}})"
                            className="sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11131a] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                          />
                          <select
                            value={item.prioridad || 'alta'}
                            onChange={e => {
                              const prio = e.target.value as PrioridadTarea;
                              setTareasKickoff(prev =>
                                prev.map((t, i) => (i === idx ? { ...t, prioridad: prio } : t))
                              );
                            }}
                            className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-white dark:bg-[#11131a] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white outline-none"
                          >
                            <option value="baja">Baja</option>
                            <option value="media">Media</option>
                            <option value="alta">Alta</option>
                            <option value="urgente">Urgente</option>
                          </select>
                          <input
                            type="number"
                            min="0"
                            max="60"
                            value={item.dias_vencimiento ?? 2}
                            onChange={e => {
                              const days = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTareasKickoff(prev =>
                                prev.map((t, i) => (i === idx ? { ...t, dias_vencimiento: days } : t))
                              );
                            }}
                            title="Plazo en días"
                            className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-white dark:bg-[#11131a] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setTareasKickoff(prev => prev.filter((_, i) => i !== idx))
                            }
                            className="sm:col-span-1 p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                            title="Quitar tarea de kickoff"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LIVE PREVIEW */}
          {activeTab === 'preview' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24]">
                <div className="text-xs">
                  <span className="font-semibold text-slate-700 dark:text-zinc-300 block">
                    Simular variables con contacto:
                  </span>
                  <span className="text-2xs text-slate-500 dark:text-zinc-400">
                    Selecciona un contacto para visualizar el renderizado
                  </span>
                </div>
                <select
                  value={effectiveSelectedContactId}
                  onChange={e => setSelectedContactId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white font-medium focus:border-[#ff5500] outline-none"
                >
                  {contactos.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.empresa || 'Sin Empresa'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Task Preview */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-slate-50/50 dark:bg-[#0e1017] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-2xs font-bold text-slate-500 flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-[#ff5500]" />
                    Tarea que se creará:
                  </span>
                  <span className={`px-2 py-0.5 rounded text-2xs font-bold  ${
                    tareaActiva ? 'bg-emerald-500/20 text-emerald-600' : 'bg-slate-200 text-slate-500'
                  }`}>
                    {tareaActiva ? `Vence en ${tareaDiasVencimiento} días` : 'Tarea Desactivada'}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {renderedTaskTitle || 'Sin título de tarea configurado'}
                </h4>
                {renderedTaskDesc && (
                  <p className="text-xs text-slate-600 dark:text-zinc-400">
                    {renderedTaskDesc}
                  </p>
                )}
              </div>

              {/* Simulated Email Card */}
              <div className="border border-slate-200 dark:border-[#26262c] rounded-xl overflow-hidden shadow-xs bg-white text-slate-900">
                <div className="bg-slate-100 border-b border-slate-200 px-4 py-3 text-xs space-y-1">
                  <div>
                    <span className="font-semibold text-slate-500">Para: </span>
                    <span className="font-medium text-slate-800">
                      {previewContact?.nombre || 'Martín Rodríguez'} &lt;{previewContact?.email || 'cliente@empresa.com'}&gt;
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">De: </span>
                    <span className="font-medium text-slate-800">SYNTX SOFTWARE &lt;notificaciones@syntx.dev&gt;</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Asunto: </span>
                    <span className="font-bold text-slate-900">{renderedSubject}</span>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="border-b-2 border-[#ff5500] pb-2">
                    <h3 className="text-sm font-bold text-[#ff5500] m-0">SYNTX Software</h3>
                    <p className="text-2xs text-slate-500 m-0">Notificación de avance de proyecto</p>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 m-0">{renderedSubject}</h4>
                  <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {renderedBody}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#1f1f24]">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">
              Disparador: {plantilla.disparador}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-[#ff5500]/10 transition-all cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Guardando...' : 'Guardar Automatización'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
