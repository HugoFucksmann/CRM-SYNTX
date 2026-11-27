import React, { useState } from 'react';
import { Negocio, Proyecto, EtapaNegocio, Contacto, StageGateConfirmPayload } from '../../types/crm';
import { getEtapaConfig } from '../../constants/pipelines';
import { getStageEmailDetails } from '../../lib/automations';
import { useDocumentos } from '../../hooks/useDocumentos';
import { formatCurrency, toDateInputValue } from '../../lib/utils';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Mail,
  User,
  DollarSign,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Sliders,
  XCircle,
  FileText,
  Briefcase,
  Sparkles,
} from 'lucide-react';

interface StageGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  negocio: Negocio | Proyecto;
  targetEtapa: EtapaNegocio;
  sourceEtapa: string;
  allContactos: Contacto[];
  onConfirm: (payload: StageGateConfirmPayload) => Promise<unknown>;
  isSubmitting?: boolean;
}

const MOTIVOS_PERDIDA_PRESET = [
  'Presupuesto insuficiente del cliente',
  'Eligió a un competidor',
  'Proyecto congelado o cancelado internamente',
  'Falta de respuesta / Lead frío',
  'No se ajusta al perfil técnico de SYNTX',
  'Plazos incompatibles',
  'Otro motivo específico',
];

function computeStageEmailPreview(
  activeContact: Contacto | null | undefined,
  projectName: string,
  targetEtapa: EtapaNegocio,
  pipeline: Negocio['pipeline']
) {
  if (activeContact && activeContact.email) {
    const previewEtapa: EtapaNegocio = targetEtapa === 'ganado' ? 'inicio_proyecto' : targetEtapa;
    const previewPipeline = targetEtapa === 'ganado' ? 'desarrollo' : pipeline;
    const emailDetails = getStageEmailDetails(activeContact, projectName, previewEtapa, previewPipeline);
    return {
      subject: emailDetails.subject,
      body: emailDetails.body,
      hasTemplate: emailDetails.enabled,
      send: emailDetails.enabled && activeContact.recibir_emails_etapas !== false,
    };
  }
  return {
    subject: '',
    body: '',
    hasTemplate: false,
    send: false,
  };
}

export function StageGateModal(props: StageGateModalProps) {
  if (!props.isOpen) return null;
  const key = `${props.negocio.id}:${props.targetEtapa}:${props.sourceEtapa}`;
  return (
    <StageGateModalContent
      key={key}
      onClose={props.onClose}
      negocio={props.negocio}
      targetEtapa={props.targetEtapa}
      sourceEtapa={props.sourceEtapa}
      allContactos={props.allContactos}
      onConfirm={props.onConfirm}
      isSubmitting={props.isSubmitting}
    />
  );
}

function StageGateModalContent({
  onClose,
  negocio,
  targetEtapa,
  sourceEtapa,
  allContactos,
  onConfirm,
  isSubmitting = false,
}: Omit<StageGateModalProps, 'isOpen'>) {
  const targetConfig = getEtapaConfig(targetEtapa);
  const sourceConfig = getEtapaConfig(sourceEtapa);

  // Form State
  const [selectedContactoId, setSelectedContactoId] = useState<string>(negocio.contacto_id || '');
  const [nombreProyectoNuevo, setNombreProyectoNuevo] = useState<string>(negocio.nombre_proyecto || '');
  const [valorEstimado, setValorEstimado] = useState<string>(
    negocio.valor_estimado !== null && negocio.valor_estimado !== undefined && Number(negocio.valor_estimado) > 0
      ? String(negocio.valor_estimado)
      : ''
  );
  const [moneda, setMoneda] = useState<'USD' | 'EUR' | 'ARS'>(
    (negocio.moneda as 'USD' | 'EUR' | 'ARS') || 'USD'
  );
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [crearDocumentoPresupuesto, setCrearDocumentoPresupuesto] = useState<boolean>(true);
  const [fechaInicio, setFechaInicio] = useState<string>(
    toDateInputValue(negocio.fecha_inicio) || toDateInputValue(new Date().toISOString())
  );
  const [motivoPerdida, setMotivoPerdida] = useState<string>(negocio.motivo_perdida || '');
  const [motivoPreset, setMotivoPreset] = useState<string>('');

  // Fetch documents for this contact / deal
  const { documentos: clientDocumentos } = useDocumentos({
    contactoId: selectedContactoId || negocio.contacto_id || undefined,
  });

  const availablePresupuestos = clientDocumentos.filter(
    d => d.tipo === 'presupuesto' || d.tipo === 'propuesta'
  );

  // Current active contact
  const activeContact =
    allContactos.find(c => c.id === (selectedContactoId || negocio.contacto_id)) || negocio.contacto;

  const initialEmailPreview = computeStageEmailPreview(
    activeContact,
    nombreProyectoNuevo.trim() || negocio.nombre_proyecto,
    targetEtapa,
    negocio.pipeline
  );

  // Email Preview and Controls (re-synced during render when contact/project name changes)
  const [emailSyncKey, setEmailSyncKey] = useState(
    () => `${activeContact?.id || ''}:${activeContact?.email || ''}:${nombreProyectoNuevo}`
  );
  const [sendEmail, setSendEmail] = useState<boolean>(initialEmailPreview.send);
  const [isEditingEmail, setIsEditingEmail] = useState<boolean>(false);
  const [emailSubject, setEmailSubject] = useState<string>(initialEmailPreview.subject);
  const [emailBody, setEmailBody] = useState<string>(initialEmailPreview.body);
  const hasEmailTemplate = initialEmailPreview.hasTemplate;

  const nextEmailSyncKey = `${activeContact?.id || ''}:${activeContact?.email || ''}:${nombreProyectoNuevo}`;
  if (emailSyncKey !== nextEmailSyncKey) {
    setEmailSyncKey(nextEmailSyncKey);
    const updatedPreview = computeStageEmailPreview(
      activeContact,
      nombreProyectoNuevo.trim() || negocio.nombre_proyecto,
      targetEtapa,
      negocio.pipeline
    );
    setEmailSubject(updatedPreview.subject);
    setEmailBody(updatedPreview.body);
    setSendEmail(updatedPreview.send);
  }

  // Validation state
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [localSubmitting, setLocalSubmitting] = useState<boolean>(false);

  // Determine stage requirements
  const isTransitionToDev = targetEtapa === 'ganado' || targetEtapa === 'inicio_proyecto';
  const requiresContact = targetConfig.requiresContact || ['reunion_agendada', 'propuesta_presupuesto', 'en_negociacion', 'ganado', 'inicio_proyecto'].includes(targetEtapa);
  const requiresPresupuesto = targetConfig.requiresPresupuesto || ['propuesta_presupuesto', 'en_negociacion', 'ganado', 'inicio_proyecto'].includes(targetEtapa) || isTransitionToDev;
  const requiresStartDate = targetConfig.requiresStartDate || isTransitionToDev;
  const requiresReason = targetConfig.requiresReason || targetEtapa === 'perdido';

  const parsedValor = Number(valorEstimado);
  const hasValidPresupuesto = valorEstimado.trim() !== '' && Number.isFinite(parsedValor) && parsedValor > 0;
  const hasMissingContact = requiresContact && !selectedContactoId && !negocio.contacto_id;
  const hasMissingPresupuesto = requiresPresupuesto && !hasValidPresupuesto;
  const hasMissingStartDate = requiresStartDate && !fechaInicio;
  const hasMissingReason = requiresReason && !motivoPerdida.trim() && !motivoPreset;

  const handleSelectBudgetDoc = (docId: string) => {
    setSelectedDocId(docId);
    if (docId) {
      setCrearDocumentoPresupuesto(false);
      const doc = availablePresupuestos.find(d => d.id === docId);
      if (doc) {
        setValorEstimado(doc.total !== null && doc.total !== undefined ? String(doc.total) : '');
        setMoneda((doc.moneda as 'USD' | 'EUR' | 'ARS') || 'USD');
      }
    } else {
      setCrearDocumentoPresupuesto(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || localSubmitting) return;

    const errors: string[] = [];

    if (hasMissingContact) {
      errors.push('Debes asociar un contacto responsable antes de avanzar a esta etapa.');
    }
    if (hasMissingPresupuesto) {
      errors.push('Todo proyecto requiere un valor de presupuesto asociado antes de avanzar.');
    }
    if (hasMissingStartDate) {
      errors.push('Debes especificar la fecha estimada de inicio de desarrollo.');
    }
    if (hasMissingReason) {
      errors.push('Debes seleccionar o escribir el motivo de pérdida.');
    }

    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    const finalMotivoPerdida = motivoPreset && motivoPreset !== 'Otro motivo específico'
      ? (motivoPerdida ? `${motivoPreset}: ${motivoPerdida}` : motivoPreset)
      : motivoPerdida;

    setFormErrors([]);
    setLocalSubmitting(true);
    try {
      await onConfirm({
        negocioId: negocio.id,
        nuevaEtapa: targetEtapa,
        etapaAnterior: sourceEtapa,
        contactoId: selectedContactoId || undefined,
        valorEstimado: valorEstimado.trim() !== '' && Number.isFinite(parsedValor) ? parsedValor : undefined,
        moneda,
        fechaInicio: requiresStartDate ? fechaInicio : undefined,
        motivoPerdida: finalMotivoPerdida || undefined,
        documentoId: selectedDocId || undefined,
        presupuestoId: selectedDocId || undefined,
        nombreProyectoNuevo: nombreProyectoNuevo.trim() || undefined,
        crearDocumentoPresupuesto: isTransitionToDev ? true : crearDocumentoPresupuesto,
        customEmailOptions: hasEmailTemplate ? {
          subject: emailSubject,
          body: emailBody,
          skipEmail: !sendEmail,
        } : undefined,
      });

      onClose();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al confirmar la transición de etapa. Intenta nuevamente.';
      setFormErrors([message]);
    } finally {
      setLocalSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="bg-white dark:bg-[#0e1017] border border-slate-200 dark:border-[#1f1f24] rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between bg-slate-50 dark:bg-[#121520]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#ff5500]/15 border border-[#ff5500]/30 flex items-center justify-center text-[#ff5500]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Validación Stage-Gate
                </h3>
                {isTransitionToDev ? (
                  <span className="text-2xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30">
                    🚀 Creación de Proyecto de Desarrollo
                  </span>
                ) : (
                  <span className="text-2xs px-2 py-0.5 rounded-full bg-[#ff5500]/15 text-[#ff5500] font-bold">
                    Gobernanza CRM
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {isTransitionToDev
                  ? 'Formalizando acuerdo y creando proyecto con presupuesto aprobado'
                  : `Confirmando avance de: ${negocio.nombre_proyecto}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Transition Summary Bar */}
        <div className="px-5 py-2.5 bg-slate-100 dark:bg-[#0a0b0e] border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between text-xs ">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-zinc-500">Etapa actual:</span>
            <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-semibold">
              {sourceConfig.label}
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-[#ff5500]" />
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-zinc-500">Nueva etapa:</span>
            <span
              className="px-2 py-0.5 rounded font-bold border"
              style={{
                backgroundColor: `${targetConfig.color}20`,
                color: targetConfig.color,
                borderColor: `${targetConfig.color}40`,
              }}
            >
              {targetConfig.label}
            </span>
          </div>
        </div>

        {/* Scrollable Form Content */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          {/* Transition to Dev Info Banner */}
          {isTransitionToDev && (
            <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-400">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Condición de Inicio: Todo Proyecto requiere Presupuesto Aprobado</span>
              </div>
              <p className="text-2xs text-emerald-900/80 dark:text-zinc-300 leading-relaxed">
                Al mover a <strong>{targetConfig.label}</strong>, el trato comercial concluye exitosamente y se activa el <strong>Pipeline de Desarrollo</strong>. El presupuesto y alcance quedan formalmente vinculados.
              </p>
            </div>
          )}

          {/* Error Banner if any */}
          {formErrors.length > 0 && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Requisitos obligatorios no cumplidos:</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 pl-1">
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Project Name (Especially when transitioning to development) */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141620] border border-slate-200 dark:border-[#1f1f24] space-y-2">
            <label className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#ff5500]" />
              <span>{isTransitionToDev ? 'Nombre Oficial del Proyecto de Desarrollo' : 'Nombre de la Oportunidad / Proyecto'}</span>
              <span className="text-[#ff5500]">*</span>
            </label>
            <input
              type="text"
              value={nombreProyectoNuevo}
              onChange={e => setNombreProyectoNuevo(e.target.value)}
              placeholder="Ej. Rediseño App Móvil & Webhook API"
              className="w-full bg-white dark:bg-[#0a0c10] border border-slate-300 dark:border-[#26262c] text-xs text-slate-900 dark:text-white rounded-lg px-3 py-2 focus:outline-hidden focus:border-[#ff5500] font-sans font-medium"
            />
            {isTransitionToDev && (
              <p className="text-2xs text-slate-500 dark:text-zinc-400">
                Define el nombre con el que el equipo de desarrollo y el cliente identificarán este proyecto en el Kanban.
              </p>
            )}
          </div>

          {/* 1. Stage-Gate: Contact validation */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141620] border border-slate-200 dark:border-[#1f1f24] space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#ff5500]" />
                <span>Contacto Asociado (Cliente / Decisor)</span>
                {requiresContact && <span className="text-[#ff5500]">*</span>}
              </label>
              {activeContact ? (
                <span className="text-2xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Validado
                </span>
              ) : (
                <span className="text-2xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Pendiente
                </span>
              )}
            </div>

            <select
              value={selectedContactoId}
              onChange={e => setSelectedContactoId(e.target.value)}
              className={`w-full bg-white dark:bg-[#0a0c10] border text-xs text-slate-900 dark:text-white rounded-lg px-3 py-2 focus:outline-hidden focus:border-[#ff5500] font-sans ${
                hasMissingContact ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-slate-300 dark:border-[#26262c]'
              }`}
            >
              <option value="">-- Seleccionar Contacto --</option>
              {allContactos.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.empresa ? `(${c.empresa})` : ''} - {c.email}
                </option>
              ))}
            </select>
            {hasMissingContact && (
              <p className="text-2xs text-rose-600 dark:text-rose-400">
                ⚠️ Para pasar a "{targetConfig.label}" es obligatorio asignar un contacto.
              </p>
            )}
          </div>

          {/* 2. Stage-Gate: Budget / Financial validation & Presupuestos Link */}
          {requiresPresupuesto && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141620] border border-slate-200 dark:border-[#1f1f24] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Presupuesto Aprobado / Valor del Proyecto</span>
                  <span className="text-[#ff5500]">*</span>
                </label>
                {hasValidPresupuesto ? (
                  <span className="text-2xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {formatCurrency(parsedValor, moneda)}
                  </span>
                ) : (
                  <span className="text-2xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Requerido
                  </span>
                )}
              </div>

              {/* Document selector if contact has pre-existing budgets */}
              {availablePresupuestos.length > 0 && (
                <div className="p-2.5 rounded bg-white dark:bg-[#0a0c10] border border-slate-200 dark:border-[#1f1f24] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-2xs text-slate-600 dark:text-zinc-400 ">
                    <FileText className="w-3 h-3 text-[#ff5500]" />
                    <span>Vincular Documento de Cotización existente:</span>
                  </div>
                  <select
                    value={selectedDocId}
                    onChange={e => handleSelectBudgetDoc(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#12141c] border border-slate-300 dark:border-[#26262c] text-xs text-slate-900 dark:text-white rounded px-2.5 py-1.5 focus:outline-hidden focus:border-[#ff5500]"
                  >
                    <option value="">-- Ingresar monto manual / Crear nuevo presupuesto --</option>
                    {availablePresupuestos.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.numero_documento} • {d.titulo} ({formatCurrency(d.total, d.moneda)}) - Estado: {d.estado}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-2xs text-slate-500 dark:text-zinc-400 block mb-1">Monto Presupuestado</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Monto acordado (ej. 4500)"
                    value={valorEstimado}
                    onChange={e => setValorEstimado(e.target.value)}
                    className={`w-full bg-white dark:bg-[#0a0c10] border text-xs text-slate-900 dark:text-white rounded-lg px-3 py-2 focus:outline-hidden focus:border-[#ff5500]  ${
                      hasMissingPresupuesto ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-slate-300 dark:border-[#26262c]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-2xs text-slate-500 dark:text-zinc-400 block mb-1">Moneda</label>
                  <select
                    value={moneda}
                    onChange={e => setMoneda(e.target.value as 'USD' | 'EUR' | 'ARS')}
                    className="w-full bg-white dark:bg-[#0a0c10] border border-slate-300 dark:border-[#26262c] text-xs text-slate-900 dark:text-white rounded-lg px-3 py-2 focus:outline-hidden focus:border-[#ff5500] "
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="ARS">ARS ($)</option>
                  </select>
                </div>
              </div>
              {hasMissingPresupuesto && (
                <p className="text-2xs text-rose-600 dark:text-rose-400">
                  ⚠️ Ingresa el presupuesto formal acordado antes de continuar a desarrollo.
                </p>
              )}

              {targetEtapa === 'propuesta_presupuesto' && !selectedDocId && (
                <label className="flex items-center gap-2 pt-1 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={crearDocumentoPresupuesto}
                    onChange={e => setCrearDocumentoPresupuesto(e.target.checked)}
                    className="rounded border-slate-300 dark:border-[#2a2e3d] text-[#ff5500] focus:ring-[#ff5500]"
                  />
                  <span>Generar documento borrador de presupuesto automáticamente</span>
                </label>
              )}
            </div>
          )}

          {/* 3. Stage-Gate: Start date (Ganado / Inicio Proyecto) */}
          {requiresStartDate && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141620] border border-slate-200 dark:border-[#1f1f24] space-y-2.5">
              <label className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Fecha Estimada de Inicio de Desarrollo (Sprint 1)</span>
                <span className="text-[#ff5500]">*</span>
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                className={`w-full bg-white dark:bg-[#0a0c10] border text-xs text-slate-900 dark:text-white rounded-lg px-3 py-2 focus:outline-hidden focus:border-[#ff5500]  ${
                  hasMissingStartDate ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-slate-300 dark:border-[#26262c]'
                }`}
              />
            </div>
          )}

          {/* 4. Stage-Gate: Motivo de pérdida (Perdido) */}
          {requiresReason && (
            <div className="p-3.5 rounded-lg bg-rose-50/50 dark:bg-[#141620] border border-rose-200 dark:border-rose-900/40 space-y-2.5">
              <label className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Motivo de Cierre / Pérdida</span>
                <span className="text-[#ff5500]">*</span>
              </label>

              <select
                value={motivoPreset}
                onChange={e => setMotivoPreset(e.target.value)}
                className="w-full bg-white dark:bg-[#0a0c10] border border-slate-300 dark:border-[#26262c] text-xs text-slate-900 dark:text-white rounded-lg px-3 py-2 focus:outline-hidden focus:border-[#ff5500]"
              >
                <option value="">-- Seleccionar motivo estándar --</option>
                {MOTIVOS_PERDIDA_PRESET.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <textarea
                rows={2}
                placeholder="Detalle adicional o notas de la pérdida..."
                value={motivoPerdida}
                onChange={e => setMotivoPerdida(e.target.value)}
                className={`w-full bg-white dark:bg-[#0a0c10] border text-xs text-slate-900 dark:text-white rounded-lg p-2.5 focus:outline-hidden focus:border-[#ff5500] ${
                  hasMissingReason ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-slate-300 dark:border-[#26262c]'
                }`}
              />
            </div>
          )}

          {/* 5. Automated Email Previsualization & Confirmation */}
          {hasEmailTemplate ? (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141620] border border-slate-200 dark:border-[#1f1f24] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#ff5500]" />
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">Notificación al Cliente por Email</span>
                </div>

                {activeContact?.email ? (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <span className="text-2xs text-slate-500 dark:text-zinc-400">
                      {sendEmail ? 'Enviar Correo' : 'Omitir Envío'}
                    </span>
                    <input
                      type="checkbox"
                      checked={sendEmail}
                      onChange={e => setSendEmail(e.target.checked)}
                      className="sr-only"
                    />
                    <div
                      className={`w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5 ${
                        sendEmail ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-3 h-3 rounded-full bg-white transition-transform ${
                          sendEmail ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </label>
                ) : (
                  <span className="text-2xs text-slate-500 dark:text-zinc-500">
                    (Contacto sin email registrado)
                  </span>
                )}
              </div>

              {sendEmail && activeContact?.email && (
                <div className="space-y-2 pt-1">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#0a0c10] border border-slate-200 dark:border-[#1f1f24] space-y-2">
                    <div className="flex items-center justify-between text-2xs text-slate-500 dark:text-zinc-400 pb-1 border-b border-slate-200 dark:border-[#1f1f24]">
                      <span>Destinatario: <strong className="text-slate-900 dark:text-white">{activeContact.nombre}</strong> &lt;{activeContact.email}&gt;</span>
                      <button
                        type="button"
                        onClick={() => setIsEditingEmail(!isEditingEmail)}
                        className="text-2xs text-[#ff5500] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-2.5 h-2.5" />
                        <span>{isEditingEmail ? 'Vista previa' : 'Personalizar texto'}</span>
                      </button>
                    </div>

                    {isEditingEmail ? (
                      <div className="space-y-2">
                        <div>
                          <label className="text-2xs text-slate-500 dark:text-zinc-500">Asunto</label>
                          <input
                            type="text"
                            value={emailSubject}
                            onChange={e => setEmailSubject(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-[#12141c] border border-slate-300 dark:border-[#26262c] text-xs text-slate-900 dark:text-white rounded px-2 py-1.5 mt-0.5 focus:outline-hidden focus:border-[#ff5500]"
                          />
                        </div>
                        <div>
                          <label className="text-2xs text-slate-500 dark:text-zinc-500">Cuerpo del Mensaje</label>
                          <textarea
                            rows={4}
                            value={emailBody}
                            onChange={e => setEmailBody(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-[#12141c] border border-slate-300 dark:border-[#26262c] text-xs text-slate-900 dark:text-white rounded p-2 mt-0.5 focus:outline-hidden focus:border-[#ff5500] font-sans"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs space-y-1.5">
                        <p className="font-bold text-slate-900 dark:text-white">{emailSubject}</p>
                        <p className="text-slate-600 dark:text-zinc-400 whitespace-pre-line text-2xs bg-slate-50 dark:bg-[#12141c] p-2 rounded border border-slate-200 dark:border-[#1f1f24]">
                          {emailBody}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#11131b] border border-slate-200 dark:border-[#1a1d28] flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
                <span className="text-2xs">Notificación por email no configurada para esta etapa (transición interna silenciosa).</span>
              </div>
              <span className="text-2xs text-slate-400 dark:text-zinc-500">Silencioso</span>
            </div>
          )}
        </form>

        {/* Footer Buttons */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#121520] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#26262c] text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || localSubmitting}
            className="px-5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#e04b00] text-white text-xs font-bold transition-all shadow-md shadow-[#ff5500]/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting || localSubmitting ? (
              <span>Validando y Guardando...</span>
            ) : isTransitionToDev ? (
              <>
                <span>🚀 Crear Proyecto & Iniciar Desarrollo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>Aprobar y Cambiar a {targetConfig.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
