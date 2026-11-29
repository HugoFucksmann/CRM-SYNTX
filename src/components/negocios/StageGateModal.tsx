import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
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

export const StageGateModal = React.memo(function StageGateModal(props: StageGateModalProps) {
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
});

const StageGateModalContent = React.memo(function StageGateModalContent({
  onClose,
  negocio,
  targetEtapa,
  sourceEtapa,
  allContactos,
  onConfirm,
  isSubmitting = false,
}: Omit<StageGateModalProps, 'isOpen'>) {
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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

  // Fetch documents for this contact / deal without triggering redundant full-table relation hooks
  const { documentos: clientDocumentos } = useDocumentos({
    contactoId: selectedContactoId || negocio.contacto_id || undefined,
    includeRelations: false,
  });

  const availablePresupuestos = useMemo(
    () => clientDocumentos.filter(d => d.tipo === 'presupuesto' || d.tipo === 'propuesta'),
    [clientDocumentos]
  );

  const contactosMap = useMemo(() => {
    const map = new Map<string, Contacto>();
    for (const c of allContactos) {
      map.set(c.id, c);
    }
    return map;
  }, [allContactos]);

  // Current active contact
  const activeContact = useMemo(
    () => contactosMap.get(selectedContactoId || negocio.contacto_id || '') || negocio.contacto,
    [contactosMap, selectedContactoId, negocio.contacto_id, negocio.contacto]
  );

  const defaultEmailPreview = useMemo(
    () =>
      computeStageEmailPreview(
        activeContact,
        nombreProyectoNuevo.trim() || negocio.nombre_proyecto,
        targetEtapa,
        negocio.pipeline
      ),
    [activeContact, nombreProyectoNuevo, negocio.nombre_proyecto, targetEtapa, negocio.pipeline]
  );

  // Email Preview and Controls (auto-tracks defaultEmailPreview unless user manually overrides)
  const [customSendEmail, setCustomSendEmail] = useState<boolean | null>(null);
  const [isEditingEmail, setIsEditingEmail] = useState<boolean>(false);
  const [customEmailSubject, setCustomEmailSubject] = useState<string | null>(null);
  const [customEmailBody, setCustomEmailBody] = useState<string | null>(null);

  const hasEmailTemplate = defaultEmailPreview.hasTemplate;
  const emailSubject = customEmailSubject ?? defaultEmailPreview.subject;
  const emailBody = customEmailBody ?? defaultEmailPreview.body;
  const sendEmail = activeContact?.email ? (customSendEmail ?? defaultEmailPreview.send) : false;

  const handleContactoChange = useCallback((nextContactId: string) => {
    setSelectedContactoId(nextContactId);
    setCustomSendEmail(null);
    setCustomEmailSubject(null);
    setCustomEmailBody(null);
  }, []);

  const handleProjectNameChange = useCallback((nextName: string) => {
    setNombreProyectoNuevo(nextName);
    setCustomEmailSubject(null);
    setCustomEmailBody(null);
  }, []);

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

  const handleSelectBudgetDoc = useCallback(
    (docId: string) => {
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
    },
    [availablePresupuestos]
  );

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

      if (isMountedRef.current) {
        onClose();
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error ? err.message : 'Error al confirmar la transición de etapa. Intenta nuevamente.';
      setFormErrors([message]);
    } finally {
      if (isMountedRef.current) {
        setLocalSubmitting(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-surface border border-line rounded-lg w-full max-w-3xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-inset shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-accent/10 border border-accent/25 flex items-center justify-center text-accent shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Validación Stage-Gate
                </h3>
                {isTransitionToDev ? (
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium border border-emerald-500/25">
                    Creación de Proyecto de Desarrollo
                  </span>
                ) : (
                  <span className="text-xs px-2 py-0.5 rounded bg-raised text-slate-600 dark:text-zinc-300 font-medium border border-line">
                    Gobernanza CRM
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-muted mt-0.5">
                {isTransitionToDev
                  ? 'Formalizando acuerdo y creando proyecto con presupuesto aprobado'
                  : `Confirmando avance de: ${negocio.nombre_proyecto}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 dark:text-muted hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Transition Summary Bar */}
        <div className="px-6 py-2.5 bg-raised/60 dark:bg-page border-b border-line flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-muted">Etapa actual:</span>
            <span className="px-2.5 py-0.5 rounded bg-surface-hover dark:bg-inset text-slate-700 dark:text-zinc-300 font-medium border border-line">
              {sourceConfig.label}
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 dark:text-muted" />
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-muted">Nueva etapa:</span>
            <span
              className="px-2.5 py-0.5 rounded font-semibold border"
              style={{
                backgroundColor: `${targetConfig.color}18`,
                color: targetConfig.color,
                borderColor: `${targetConfig.color}38`,
              }}
            >
              {targetConfig.label}
            </span>
          </div>
        </div>

        {/* Scrollable Form Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
          {/* Transition to Dev Info Banner */}
          {isTransitionToDev && (
            <div className="p-3.5 rounded-md bg-emerald-500/8 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-sm text-emerald-700 dark:text-emerald-400">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Condición de Inicio: Todo Proyecto requiere Presupuesto Aprobado</span>
              </div>
              <p className="text-xs text-emerald-900/80 dark:text-zinc-300 leading-relaxed">
                Al mover a <strong>{targetConfig.label}</strong>, el trato comercial concluye exitosamente y se activa el <strong>Pipeline de Desarrollo</strong>. El presupuesto y alcance quedan formalmente vinculados.
              </p>
            </div>
          )}

          {/* Error Banner if any */}
          {formErrors.length > 0 && (
            <div className="p-3.5 rounded-md bg-rose-500/8 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Requisitos obligatorios no cumplidos:</span>
              </div>
              <ul className="list-disc list-inside space-y-1 pl-1 text-xs">
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Project Name (Especially when transitioning to development) */}
          <div className="space-y-1.5 not-first:border-t not-first:border-line not-first:pt-4">
            <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-slate-400 dark:text-muted" />
              <span>{isTransitionToDev ? 'Nombre Oficial del Proyecto de Desarrollo' : 'Nombre de la Oportunidad / Proyecto'}</span>
              <span className="text-accent">*</span>
            </label>
            <input
              type="text"
              value={nombreProyectoNuevo}
              onChange={e => handleProjectNameChange(e.target.value)}
              placeholder="Ej. Rediseño App Móvil & Webhook API"
              className="w-full bg-surface dark:bg-page border border-line-strong text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 focus:outline-hidden focus:border-accent/70 font-sans font-medium"
            />
            {isTransitionToDev && (
              <p className="text-xs text-slate-500 dark:text-muted">
                Define el nombre con el que el equipo de desarrollo y el cliente identificarán este proyecto en el Kanban.
              </p>
            )}
          </div>

          {/* 1. Stage-Gate: Contact validation */}
          <div className="space-y-2 not-first:border-t not-first:border-line not-first:pt-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <User className="w-4 h-4 text-slate-400 dark:text-muted" />
                <span>Contacto Asociado (Cliente / Decisor)</span>
                {requiresContact && <span className="text-accent">*</span>}
              </label>
              {activeContact ? (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Validado
                </span>
              ) : (
                <span className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Pendiente
                </span>
              )}
            </div>

            <select
              value={selectedContactoId}
              onChange={e => handleContactoChange(e.target.value)}
              className={`w-full bg-surface dark:bg-page border text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 focus:outline-hidden focus:border-accent/70 font-sans ${
                hasMissingContact ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-line-strong'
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
              <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Para pasar a "{targetConfig.label}" es obligatorio asignar un contacto.</span>
              </p>
            )}
          </div>

          {/* 2. Stage-Gate: Budget / Financial validation & Presupuestos Link */}
          {requiresPresupuesto && (
            <div className="space-y-3 not-first:border-t not-first:border-line not-first:pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Presupuesto Aprobado / Valor del Proyecto</span>
                  <span className="text-accent">*</span>
                </label>
                {hasValidPresupuesto ? (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {formatCurrency(parsedValor, moneda)}
                  </span>
                ) : (
                  <span className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Requerido
                  </span>
                )}
              </div>

              {/* Document selector if contact has pre-existing budgets */}
              {availablePresupuestos.length > 0 && (
                <div className="p-3 rounded-md bg-surface dark:bg-page border border-line space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-muted">
                    <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                    <span>Vincular Documento de Cotización existente:</span>
                  </div>
                  <select
                    value={selectedDocId}
                    onChange={e => handleSelectBudgetDoc(e.target.value)}
                    className="w-full bg-inset dark:bg-surface border border-line-strong text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 focus:outline-hidden focus:border-accent/70"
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

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="text-xs text-slate-500 dark:text-muted block mb-1.5">Monto Presupuestado</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Monto acordado (ej. 4500)"
                    value={valorEstimado}
                    onChange={e => setValorEstimado(e.target.value)}
                    className={`w-full bg-surface dark:bg-page border text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 tabular-nums focus:outline-hidden focus:border-accent/70 ${
                      hasMissingPresupuesto ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-line-strong'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 dark:text-muted block mb-1.5">Moneda</label>
                  <select
                    value={moneda}
                    onChange={e => setMoneda(e.target.value as 'USD' | 'EUR' | 'ARS')}
                    className="w-full bg-surface dark:bg-page border border-line-strong text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 focus:outline-hidden focus:border-accent/70"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="ARS">ARS ($)</option>
                  </select>
                </div>
              </div>
              {hasMissingPresupuesto && (
                <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Ingresa el presupuesto formal acordado antes de continuar a desarrollo.</span>
                </p>
              )}

              {targetEtapa === 'propuesta_presupuesto' && !selectedDocId && (
                <label className="flex items-center gap-2 pt-1 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={crearDocumentoPresupuesto}
                    onChange={e => setCrearDocumentoPresupuesto(e.target.checked)}
                    className="rounded border-line-strong accent-accent"
                  />
                  <span>Generar documento borrador de presupuesto automáticamente</span>
                </label>
              )}
            </div>
          )}

          {/* 3. Stage-Gate: Start date (Ganado / Inicio Proyecto) */}
          {requiresStartDate && (
            <div className="space-y-1.5 not-first:border-t not-first:border-line not-first:pt-4">
              <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400 dark:text-muted" />
                <span>Fecha Estimada de Inicio de Desarrollo (Sprint 1)</span>
                <span className="text-accent">*</span>
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                className={`w-full bg-surface dark:bg-page border text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 tabular-nums focus:outline-hidden focus:border-accent/70 ${
                  hasMissingStartDate ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-line-strong'
                }`}
              />
            </div>
          )}

          {/* 4. Stage-Gate: Motivo de pérdida (Perdido) */}
          {requiresReason && (
            <div className="p-4 rounded-md bg-rose-500/6 dark:bg-inset border border-rose-500/25 space-y-3">
              <label className="text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Motivo de Cierre / Pérdida</span>
                <span className="text-accent">*</span>
              </label>

              <select
                value={motivoPreset}
                onChange={e => setMotivoPreset(e.target.value)}
                className="w-full bg-surface dark:bg-page border border-line-strong text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 focus:outline-hidden focus:border-accent/70"
              >
                <option value="">-- Seleccionar motivo estándar --</option>
                {MOTIVOS_PERDIDA_PRESET.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <textarea
                rows={3}
                placeholder="Detalle adicional o notas de la pérdida..."
                value={motivoPerdida}
                onChange={e => setMotivoPerdida(e.target.value)}
                className={`w-full bg-surface dark:bg-page border text-sm text-slate-900 dark:text-white rounded-md p-3 focus:outline-hidden focus:border-accent/70 leading-relaxed ${
                  hasMissingReason ? 'border-rose-500/60 ring-1 ring-rose-500/30' : 'border-line-strong'
                }`}
              />
            </div>
          )}

          {/* 5. Automated Email Previsualization & Confirmation */}
          {hasEmailTemplate ? (
            <div className="space-y-3 not-first:border-t not-first:border-line not-first:pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-muted" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">Notificación al Cliente por Email</span>
                </div>

                {activeContact?.email ? (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <span className="text-xs text-slate-500 dark:text-muted">
                      {sendEmail ? 'Enviar Correo' : 'Omitir Envío'}
                    </span>
                    <input
                      type="checkbox"
                      checked={sendEmail}
                      onChange={e => setCustomSendEmail(e.target.checked)}
                      className="sr-only"
                    />
                    <div
                      className={`w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5 ${
                        sendEmail ? 'bg-accent' : 'bg-raised border border-line-strong'
                      }`}
                    >
                      <div
                        className={`w-3 h-3 rounded-full bg-surface transition-transform ${
                          sendEmail ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </label>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-muted">
                    (Contacto sin email registrado)
                  </span>
                )}
              </div>

              {sendEmail && activeContact?.email && (
                <div className="space-y-2">
                  <div className="p-3.5 rounded-md bg-surface dark:bg-page border border-line space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-muted pb-2 border-b border-line">
                      <span>Destinatario: <strong className="text-slate-900 dark:text-white">{activeContact.nombre}</strong> &lt;{activeContact.email}&gt;</span>
                      <button
                        type="button"
                        onClick={() => setIsEditingEmail(prev => !prev)}
                        className="text-xs text-accent hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>{isEditingEmail ? 'Vista previa' : 'Personalizar texto'}</span>
                      </button>
                    </div>

                    {isEditingEmail ? (
                      <div className="space-y-3">
                        <div>
                          <label className="text-xs text-slate-500 dark:text-muted">Asunto</label>
                          <input
                            type="text"
                            value={emailSubject}
                            onChange={e => setCustomEmailSubject(e.target.value)}
                            className="w-full bg-inset dark:bg-surface border border-line-strong text-sm text-slate-900 dark:text-white rounded-md px-3.5 py-2.5 mt-1 focus:outline-hidden focus:border-accent/70"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 dark:text-muted">Cuerpo del Mensaje</label>
                          <textarea
                            rows={5}
                            value={emailBody}
                            onChange={e => setCustomEmailBody(e.target.value)}
                            className="w-full bg-inset dark:bg-surface border border-line-strong text-sm text-slate-900 dark:text-white rounded-md p-3 mt-1 focus:outline-hidden focus:border-accent/70 font-sans leading-relaxed"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm space-y-2">
                        <p className="font-semibold text-slate-900 dark:text-white">{emailSubject}</p>
                        <p className="text-slate-600 dark:text-zinc-400 whitespace-pre-line text-xs bg-inset dark:bg-surface p-3 rounded border border-line leading-relaxed">
                          {emailBody}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-md bg-inset dark:bg-surface border border-line flex items-center justify-between text-xs text-slate-500 dark:text-muted">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400 dark:text-faint" />
                <span>Notificación por email no configurada para esta etapa (transición interna silenciosa).</span>
              </div>
              <span className="text-xs text-slate-400 dark:text-faint">Silencioso</span>
            </div>
          )}
        </form>

        {/* Footer Buttons */}
        <div className="px-6 py-3.5 border-t border-line bg-inset flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md border border-line-strong bg-surface text-sm font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || localSubmitting}
            className="px-5 py-2 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors shadow-2xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting || localSubmitting ? (
              <span>Validando y Guardando...</span>
            ) : isTransitionToDev ? (
              <>
                <span>Crear Proyecto & Iniciar Desarrollo</span>
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>Aprobar y Cambiar a {targetConfig.label}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
});
