import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Layers,
  FileText,
  CheckCircle2,
  History,
} from 'lucide-react';
import { useProyectoDetalle, useProyectos } from '../../hooks/useProyectos';
import { useNegocios } from '../../hooks/useNegocios';
import { useDocumentos } from '../../hooks/useDocumentos';
import { useContactos } from '../../hooks/useContactos';
import { useTareas } from '../../hooks/useTareas';
import { useNotas } from '../../hooks/useNotas';
import { useReuniones } from '../../hooks/useReuniones';
import { useHistorial } from '../../hooks/useHistorial';
import { usePerfiles } from '../../hooks/usePerfiles';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { EtapaNegocio, Documento, Negocio, StageGateConfirmPayload, HistorialEtapa } from '../../types/crm';
import { ETAPAS_VENTAS_ORDEN, ETAPAS_DESARROLLO_ORDEN, getStageSLAStatus, getStageReferenceDate } from '../../constants/pipelines';
import { formatCurrency, formatCurrencyTotals, isTaskOpen, sanitizeUUID } from '../../lib/utils';
import { isDocumentoAprobado, calculateTaskCompletionRate } from '../../lib/documentMetrics';
import { NegocioHeaderCard, NegocioEditFormState } from './NegocioHeaderCard';
import { NegocioGeneralTab, QuickActivityPayload } from './NegocioGeneralTab';
import {
  NegocioDocumentosTab,
  NegocioTareasTab,
  NegocioReunionesTab,
  NegocioHistorialTab,
} from './NegocioSecondaryTabs';
import { NegocioDetalleModals } from './NegocioDetalleModals';
import {
  INITIAL_NEGOCIO_EDIT_STATE,
  buildNegocioEditState,
  buildNegocioUpdatePayload,
} from './negocioEditHelpers';

const EMPTY_HISTORIAL: HistorialEtapa[] = [];

export function NegocioDetalle() {
  const { id } = useParams<{ id: string }>();
  return <NegocioDetalleContent key={id || 'none'} id={id} />;
}

function NegocioDetalleContent({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { openQuickCreate, setSelectedContacto, setSelectedDeal } = useCRMActions();
  const { user, canWrite, canDeleteRecord } = useAuth();

  const { data: negocio, isLoading, error } = useProyectoDetalle(id);
  const isVentas = negocio?.pipeline === 'ventas';
  const ventasHook = useNegocios({ enabled: false });
  const desarrolloHook = useProyectos({ enabled: isVentas });

  const linkedEntityIds = React.useMemo(() => {
    const ids = new Set<string>();
    if (id) ids.add(id);
    if (negocio?.id) ids.add(negocio.id);
    if (negocio?.negocio_id) ids.add(negocio.negocio_id);
    if (isVentas && negocio?.id) {
      desarrolloHook.allProyectos
        .filter(p => p.negocio_id === negocio.id)
        .forEach(p => ids.add(p.id));
    }
    return Array.from(ids);
  }, [id, negocio, isVentas, desarrolloHook.allProyectos]);

  const updateNegocio = isVentas ? ventasHook.updateNegocio : desarrolloHook.updateProyecto;
  const deleteNegocio = isVentas ? ventasHook.deleteNegocio : desarrolloHook.deleteProyecto;
  const toggleArchivado = isVentas ? ventasHook.toggleArchivado : desarrolloHook.toggleArchivado;
  const changeEtapa = isVentas ? ventasHook.changeEtapa : desarrolloHook.changeEtapa;
  const convertirPresupuestoEnGanado = desarrolloHook.convertirPresupuestoEnGanado;
  const iniciarDesarrollo = desarrolloHook.iniciarDesarrollo;
  const isUpdating = ventasHook.isUpdating || desarrolloHook.isUpdating;
  const isChangingEtapa = ventasHook.isChangingEtapa || desarrolloHook.isChangingEtapa;
  const isConvertingPresupuesto = desarrolloHook.isConvertingPresupuesto;
  const isIniciandoDesarrollo = desarrolloHook.isIniciandoDesarrollo;
  const isTogglingArchivado = ventasHook.isTogglingArchivado || desarrolloHook.isTogglingArchivado;

  const [activeTab, setActiveTab] = useState<'general' | 'documentos' | 'tareas' | 'reuniones' | 'historial'>('general');

  const [isEditing, setIsEditing] = useState(false);
  const [editState, setEditState] = useState<NegocioEditFormState>(INITIAL_NEGOCIO_EDIT_STATE);
  const setEditField = useCallback(<K extends keyof NegocioEditFormState>(key: K, value: NegocioEditFormState[K]) => {
    setEditState(prev => ({ ...prev, [key]: value }));
  }, []);

  const [showStartDevModal, setShowStartDevModal] = useState(false);
  const [showSwitchPipelineModal, setShowSwitchPipelineModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Documento | null>(null);
  const [previewDoc, setPreviewDoc] = useState<Documento | null>(null);
  const [docToDelete, setDocToDelete] = useState<Documento | null>(null);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);

  const [stageGateModalOpen, setStageGateModalOpen] = useState(false);
  const [targetStageToMove, setTargetStageToMove] = useState<EtapaNegocio | null>(null);

  const { contactos } = useContactos('', { enabled: isEditing || stageGateModalOpen });
  const { documentos, saveDocumento, deleteDocumento, isSaving: isSavingDoc } = useDocumentos({
    entityIds: linkedEntityIds,
    includeRelations: false,
  });
  const { tareas, toggleComplete } = useTareas({ entityIds: linkedEntityIds });
  const { notas, saveNota: saveActividad } = useNotas({ entityIds: linkedEntityIds });
  const { reuniones } = useReuniones({ entityIds: linkedEntityIds });
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const { data: historial = EMPTY_HISTORIAL } = useHistorial(linkedEntityIds);
  const { perfiles, isLoading: isLoadingPerfiles, isError: isErrorPerfiles } = usePerfiles();

  const startEditing = useCallback(() => {
    if (!negocio) return;
    setEditState(buildNegocioEditState(negocio, perfiles, isVentas));
    setIsEditing(true);
  }, [negocio, perfiles, isVentas]);

  const handleCancelEdit = useCallback(() => setIsEditing(false), []);

  const handleRequestStageChange = useCallback(
    (st: EtapaNegocio) => {
      if (!negocio || negocio.etapa === st) return;
      setTargetStageToMove(st);
      setStageGateModalOpen(true);
    },
    [negocio]
  );

  const handleSave = useCallback(async () => {
    if (!negocio || !editState.nombre) return;
    const stageChanged = editState.etapa !== negocio.etapa;
    try {
      await updateNegocio(buildNegocioUpdatePayload(negocio, editState, perfiles, isVentas, user));
      if (!isMountedRef.current) return;
      setIsEditing(false);
      if (stageChanged) {
        handleRequestStageChange(editState.etapa);
      }
    } catch {
      // Toast handled by update mutation
    }
  }, [negocio, editState, updateNegocio, perfiles, isVentas, user, handleRequestStageChange]);

  const handleConfirmStartDev = useCallback(async () => {
    if (!negocio) return;
    try {
      const createdProyecto = await iniciarDesarrollo({
        negocioId: negocio.id,
        notas: 'Transición formal a Desarrollo iniciada desde el detalle del proyecto.',
      });
      if (!isMountedRef.current) return;
      setShowStartDevModal(false);
      setActiveTab('general');
      if (createdProyecto?.id && createdProyecto.id !== negocio.id) {
        navigate(`/negocios/${createdProyecto.id}`);
      }
    } catch {
      // Toast handled by iniciarDesarrollo mutation
    }
  }, [negocio, iniciarDesarrollo, navigate]);

  const handleConfirmSwitchPipeline = useCallback(async () => {
    if (!negocio) return;
    if (negocio.pipeline === 'ventas') {
      try {
        const createdProyecto = await iniciarDesarrollo({
          negocioId: negocio.id,
          notas: 'Cambio de pipeline a Desarrollo desde detalle del proyecto.',
        });
        if (!isMountedRef.current) return;
        setShowSwitchPipelineModal(false);
        if (createdProyecto?.id && createdProyecto.id !== negocio.id) {
          navigate(`/negocios/${createdProyecto.id}`);
        }
      } catch {
        // Toast handled by iniciarDesarrollo mutation
      }
      return;
    }

    setShowSwitchPipelineModal(false);
    if (negocio.negocio_id) {
      navigate(`/negocios/${negocio.negocio_id}`);
    }
  }, [negocio, iniciarDesarrollo, navigate]);

  const handleConfirmStageGate = useCallback(
    async (payload: StageGateConfirmPayload) => {
      const targetId = payload.negocioId || payload.proyectoId || negocio?.id;
      if (!targetId) return;

      const updateData: Partial<Negocio> & { id: string } = { id: targetId };
      let hasUpdates = false;
      if (payload.contactoId && payload.contactoId !== negocio?.contacto_id) {
        updateData.contacto_id = payload.contactoId;
        hasUpdates = true;
      }
      if (payload.nombreProyectoNuevo && payload.nombreProyectoNuevo !== negocio?.nombre_proyecto) {
        updateData.nombre_proyecto = payload.nombreProyectoNuevo;
        hasUpdates = true;
      }
      if (payload.valorEstimado !== undefined) {
        updateData.valor_estimado = payload.valorEstimado;
        hasUpdates = true;
      }
      if (payload.moneda) {
        updateData.moneda = payload.moneda;
        hasUpdates = true;
      }
      if (hasUpdates) {
        await updateNegocio(updateData);
      }

      await changeEtapa({
        negocioId: targetId,
        nuevaEtapa: payload.nuevaEtapa,
        etapaAnterior: payload.etapaAnterior,
        motivo: payload.motivoTransicion || payload.motivoPerdida,
        contactoId: payload.contactoId,
        valorEstimado: payload.valorEstimado,
        moneda: payload.moneda,
        fechaInicio: payload.fechaInicio,
        motivoPerdida: payload.motivoPerdida,
        documentoId: payload.documentoId,
        presupuestoId: payload.presupuestoId,
        nombreProyectoNuevo: payload.nombreProyectoNuevo,
        crearDocumentoPresupuesto: payload.crearDocumentoPresupuesto,
        customEmailOptions: payload.customEmailOptions,
      });
    },
    [negocio, updateNegocio, changeEtapa]
  );

  const handleConvertBudgetToWon = useCallback(
    async (doc: Documento) => {
      if (!negocio) return;
      try {
        await convertirPresupuestoEnGanado({
          negocioId: negocio.id,
          documentoId: doc.id,
          montoTotal: doc.total ?? negocio.valor_estimado ?? undefined,
          moneda: doc.moneda || negocio.moneda || 'USD',
          fechaInicio: negocio.fecha_inicio || new Date().toISOString().split('T')[0],
        });
      } catch {
        // Toast handled by mutation onError
      }
    },
    [negocio, convertirPresupuestoEnGanado]
  );

  const handleDelete = useCallback(async () => {
    if (!negocio) return;
    const targetPath = negocio.pipeline === 'desarrollo' ? '/pipeline-desarrollo' : '/pipeline-ventas';
    try {
      await deleteNegocio(negocio.id);
      if (!isMountedRef.current) return;
      setShowDeleteModal(false);
      navigate(targetPath);
    } catch {
      // Toast handled by delete mutation
    }
  }, [negocio, deleteNegocio, navigate]);

  const handleAddQuickActivity = useCallback(
    async ({ tipo, direccion, texto }: QuickActivityPayload) => {
      if (!negocio || !texto.trim()) return;
      await saveActividad({
        negocio_id: negocio.pipeline === 'desarrollo' ? (negocio.negocio_id || null) : negocio.id,
        proyecto_id: negocio.pipeline === 'desarrollo' ? negocio.id : null,
        contacto_id: negocio.contacto_id || null,
        tipo,
        direccion: tipo === 'llamada' ? direccion : null,
        titulo:
          tipo === 'nota'
            ? 'Nota en proyecto'
            : tipo === 'llamada'
            ? `Llamada ${direccion === 'entrante' ? 'entrante' : 'saliente'} con cliente`
            : 'Seguimiento de entrega',
        descripcion: texto.trim(),
        responsable: user?.email || null,
        responsable_id: sanitizeUUID(user?.id),
      });
    },
    [negocio, saveActividad, user]
  );

  const approvedBudgetText = useMemo(() => {
    if (!negocio) return '';
    const approvedBudgetDocs = documentos.filter(
      d => ['presupuesto', 'propuesta'].includes(d.tipo) && isDocumentoAprobado(d.estado)
    );
    return approvedBudgetDocs.length > 0
      ? formatCurrencyTotals(
          approvedBudgetDocs.map(d => ({ amount: d.total, currency: d.moneda })),
          negocio.moneda || 'USD'
        )
      : formatCurrency(0, negocio.moneda || 'USD');
  }, [documentos, negocio]);

  const { tareasCompletadas, tareasPendientesCount, progresoTareas } = useMemo(() => {
    let completadas = 0;
    let pendientes = 0;
    for (const t of tareas) {
      if (t.estado === 'completada') completadas++;
      if (isTaskOpen(t)) pendientes++;
    }
    return {
      tareasCompletadas: completadas,
      tareasPendientesCount: pendientes,
      progresoTareas: calculateTaskCompletionRate(tareas),
    };
  }, [tareas]);

  const { slaStatus, daysExceeded } = useMemo(() => {
    if (!negocio) {
      return {
        slaStatus: { daysInStage: 0, slaLimit: null, isExceeded: false, isWarning: false, timeLabel: '' },
        daysExceeded: 0,
      };
    }
    const status = getStageSLAStatus(negocio.etapa, getStageReferenceDate(negocio));
    return {
      slaStatus: status,
      daysExceeded: Math.max(0, status.daysInStage - (status.slaLimit || 0)),
    };
  }, [negocio]);

  const openNewDoc = useCallback(() => {
    setEditingDoc(null);
    setIsDocModalOpen(true);
  }, []);

  const openContextualQuickCreate = useCallback(
    (type: 'nota' | 'tarea' | 'reunion') => {
      if (!negocio) return;
      const contactId = negocio.contacto_id || undefined;
      setSelectedContacto?.(contactId);
      setSelectedDeal?.(negocio.id);
      openQuickCreate(type, {
        dealId: negocio.id,
        contactId,
      });
    },
    [negocio, setSelectedContacto, setSelectedDeal, openQuickCreate]
  );

  const handleOpenStartDev = useCallback(() => setShowStartDevModal(true), []);
  const handleOpenSwitchPipeline = useCallback(() => setShowSwitchPipelineModal(true), []);
  const handleOpenDelete = useCallback(() => setShowDeleteModal(true), []);
  const handleToggleArchivado = useCallback(
    (archivado: boolean) => {
      if (!negocio) return;
      void toggleArchivado({ id: negocio.id, archivado, archivarTareas: true });
    },
    [negocio, toggleArchivado]
  );
  const handleOpenQuickCreateNota = useCallback(() => openContextualQuickCreate('nota'), [openContextualQuickCreate]);
  const handleOpenQuickCreateTarea = useCallback(() => openContextualQuickCreate('tarea'), [openContextualQuickCreate]);
  const handleOpenQuickCreateReunion = useCallback(() => openContextualQuickCreate('reunion'), [openContextualQuickCreate]);
  const handleEditDoc = useCallback((doc: Documento) => {
    setEditingDoc(doc);
    setIsDocModalOpen(true);
  }, []);
  const handlePreviewDoc = useCallback((doc: Documento) => setPreviewDoc(doc), []);
  const handleDeleteDoc = useCallback((doc: Documento) => setDocToDelete(doc), []);
  const handleCloseStageGate = useCallback(() => {
    setStageGateModalOpen(false);
    setTargetStageToMove(null);
  }, []);
  const handleCloseDocModal = useCallback(() => {
    setIsDocModalOpen(false);
    setEditingDoc(null);
  }, []);
  const handleClosePreviewDoc = useCallback(() => setPreviewDoc(null), []);
  const handleCloseDeleteDoc = useCallback(() => setDocToDelete(null), []);
  const handleConfirmDeleteDoc = useCallback(async () => {
    if (!docToDelete) return;
    setIsDeletingDoc(true);
    try {
      await deleteDocumento(docToDelete.id);
      if (!isMountedRef.current) return;
      setDocToDelete(null);
    } catch {
      // Toast handled by deleteDocumento mutation
    } finally {
      if (isMountedRef.current) {
        setIsDeletingDoc(false);
      }
    }
  }, [docToDelete, deleteDocumento]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <div className="w-7 h-7 rounded-full border-2 border-accent border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error || !negocio) {
    return (
      <div className="p-4 text-center bg-surface rounded-lg border border-line">
        <p className="text-xs text-rose-500 dark:text-rose-400 mb-3">No se pudo encontrar el proyecto solicitado.</p>
        <Link
          to="/pipeline-ventas"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-white bg-raised dark:bg-inset border border-line rounded-md hover:border-line-strong transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al Pipeline</span>
        </Link>
      </div>
    );
  }

  const currentStages = negocio.pipeline === 'desarrollo' ? ETAPAS_DESARROLLO_ORDEN : ETAPAS_VENTAS_ORDEN;
  const isVentasGanado = negocio.pipeline === 'ventas' && negocio.etapa === 'ganado';
  const canDeleteProject = canDeleteRecord(negocio.created_by);

  return (
    <div className="space-y-3">
      <NegocioHeaderCard
        negocio={negocio}
        isVentas={isVentas}
        isVentasGanado={isVentasGanado}
        approvedBudgetText={approvedBudgetText}
        slaStatus={slaStatus}
        daysExceeded={daysExceeded}
        currentStages={currentStages}
        canWrite={canWrite}
        canDeleteProject={canDeleteProject}
        isUpdating={isUpdating}
        isTogglingArchivado={isTogglingArchivado}
        isEditing={isEditing}
        editState={editState}
        setEditField={setEditField}
        contactos={contactos}
        perfiles={perfiles}
        isLoadingPerfiles={isLoadingPerfiles}
        isErrorPerfiles={isErrorPerfiles}
        currentUserId={user?.id}
        currentUserEmail={user?.email}
        onStartEditing={startEditing}
        onSaveEdit={handleSave}
        onCancelEdit={handleCancelEdit}
        onOpenStartDev={handleOpenStartDev}
        onOpenNewDoc={openNewDoc}
        onOpenSwitchPipeline={handleOpenSwitchPipeline}
        onToggleArchivado={handleToggleArchivado}
        onOpenDelete={handleOpenDelete}
        onRequestStageChange={handleRequestStageChange}
      />

      <div className="flex items-center gap-1 border-b border-line pb-px overflow-x-auto">
        {(
          [
            { key: 'general', label: 'Visión General', icon: Layers },
            { key: 'documentos', label: `Presupuestos (${documentos.length})`, icon: FileText },
            { key: 'tareas', label: `Tareas (${tareas.length})`, icon: CheckCircle2 },
            { key: 'reuniones', label: `Reuniones (${reuniones.length})`, icon: Calendar },
            { key: 'historial', label: `Historial (${historial.length})`, icon: History },
          ] as const
        ).map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                active
                  ? 'border-accent text-slate-900 dark:text-white bg-raised/60 dark:bg-surface/60'
                  : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-accent' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'general' && (
        <NegocioGeneralTab
          negocio={negocio}
          isVentasGanado={isVentasGanado}
          canWrite={canWrite}
          notas={notas}
          progresoTareas={progresoTareas}
          tareasCompletadas={tareasCompletadas}
          tareasPendientesCount={tareasPendientesCount}
          onAddQuickActivity={handleAddQuickActivity}
          onOpenStartDev={handleOpenStartDev}
          onOpenQuickCreateNota={handleOpenQuickCreateNota}
          onStartEditing={startEditing}
        />
      )}

      {activeTab === 'documentos' && (
        <NegocioDocumentosTab
          negocio={negocio}
          documentos={documentos}
          canWrite={canWrite}
          isConvertingPresupuesto={isConvertingPresupuesto}
          canDeleteRecord={canDeleteRecord}
          onNewDoc={openNewDoc}
          onEditDoc={handleEditDoc}
          onPreviewDoc={handlePreviewDoc}
          onDeleteDoc={handleDeleteDoc}
          onConvertBudgetToWon={handleConvertBudgetToWon}
        />
      )}

      {activeTab === 'tareas' && (
        <NegocioTareasTab
          tareas={tareas}
          canWrite={canWrite}
          onNewTarea={handleOpenQuickCreateTarea}
          onToggleComplete={toggleComplete}
        />
      )}

      {activeTab === 'reuniones' && (
        <NegocioReunionesTab
          reuniones={reuniones}
          canWrite={canWrite}
          onNewReunion={handleOpenQuickCreateReunion}
        />
      )}

      {activeTab === 'historial' && <NegocioHistorialTab historial={historial} />}

      <NegocioDetalleModals
        negocio={negocio}
        contactos={contactos}
        canWrite={canWrite}
        showStartDevModal={showStartDevModal}
        setShowStartDevModal={setShowStartDevModal}
        onConfirmStartDev={handleConfirmStartDev}
        isIniciandoDesarrollo={isIniciandoDesarrollo}
        showSwitchPipelineModal={showSwitchPipelineModal}
        setShowSwitchPipelineModal={setShowSwitchPipelineModal}
        onConfirmSwitchPipeline={handleConfirmSwitchPipeline}
        showDeleteModal={showDeleteModal}
        setShowDeleteModal={setShowDeleteModal}
        onConfirmDeleteProject={handleDelete}
        stageGateModalOpen={stageGateModalOpen}
        targetStageToMove={targetStageToMove}
        onCloseStageGate={handleCloseStageGate}
        onConfirmStageGate={handleConfirmStageGate}
        isChangingEtapa={isChangingEtapa}
        isDocModalOpen={isDocModalOpen}
        editingDoc={editingDoc}
        onCloseDocModal={handleCloseDocModal}
        saveDocumento={saveDocumento}
        isSavingDoc={isSavingDoc}
        previewDoc={previewDoc}
        onClosePreviewDoc={handleClosePreviewDoc}
        docToDelete={docToDelete}
        onCloseDeleteDoc={handleCloseDeleteDoc}
        onConfirmDeleteDoc={handleConfirmDeleteDoc}
        isDeletingDoc={isDeletingDoc}
      />
    </div>
  );
}
