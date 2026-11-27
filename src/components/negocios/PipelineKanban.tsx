import React, { useState } from 'react';
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
  type DraggableProps,
  type DraggableProvided,
  type DraggableStateSnapshot,
} from '@hello-pangea/dnd';
import { Negocio, Proyecto, EtapaNegocio, PipelineTipo, StageGateConfirmPayload } from '../../types/crm';
import { ETAPAS_VENTAS_ORDEN, ETAPAS_DESARROLLO_ORDEN, getEtapaConfig } from '../../constants/pipelines';
import { NegocioCard } from './NegocioCard';
import { StageGateModal } from './StageGateModal';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useContactos } from '../../hooks/useContactos';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { safeGetStorage, safeSetStorage } from '../../lib/utils';
import { Plus, Columns2, Columns, ShieldCheck } from 'lucide-react';

interface PipelineKanbanProps {
  pipeline: PipelineTipo;
  doubleColumns?: boolean;
  onToggleDoubleColumns?: (val: boolean) => void;
}

export function PipelineKanban({
  pipeline,
  doubleColumns: externalDoubleColumns,
  onToggleDoubleColumns,
}: PipelineKanbanProps) {
  const isVentas = pipeline === 'ventas';
  const ventasHook = useNegocios();
  const desarrolloHook = useProyectos();

  const negocios: Array<Negocio | Proyecto> = isVentas ? ventasHook.negocios : desarrolloHook.proyectos;
  const changeEtapa = isVentas ? ventasHook.changeEtapa : desarrolloHook.changeEtapa;
  const updateItem = isVentas ? ventasHook.updateNegocio : desarrolloHook.updateProyecto;
  const isChangingEtapa = isVentas ? ventasHook.isChangingEtapa : desarrolloHook.isChangingEtapa;
  const isError = isVentas ? ventasHook.isError : desarrolloHook.isError;
  const error = isVentas ? ventasHook.error : desarrolloHook.error;
  const refetch = isVentas ? ventasHook.refetch : desarrolloHook.refetch;
  const { allContactos } = useContactos();
  const { openQuickCreate } = useCRM();
  const { canWrite } = useAuth();

  // Stage Gate Modal state
  const [stageGateModalState, setStageGateModalState] = useState<{
    isOpen: boolean;
    negocio: Negocio | Proyecto | null;
    targetEtapa: EtapaNegocio | null;
    sourceEtapa: string;
  }>({
    isOpen: false,
    negocio: null,
    targetEtapa: null,
    sourceEtapa: '',
  });

  const [internalDoubleColumns, setInternalDoubleColumns] = useState<boolean>(() => {
    return safeGetStorage('crm_kanban_double_columns') === 'true';
  });

  const isDoubleColumn = externalDoubleColumns !== undefined ? externalDoubleColumns : internalDoubleColumns;

  const handleToggle = (newVal: boolean) => {
    setInternalDoubleColumns(newVal);
    safeSetStorage('crm_kanban_double_columns', String(newVal));
    if (onToggleDoubleColumns) {
      onToggleDoubleColumns(newVal);
    }
  };

  const stages = pipeline === 'ventas' ? ETAPAS_VENTAS_ORDEN : ETAPAS_DESARROLLO_ORDEN;

  const onDragEnd = (result: DropResult) => {
    if (!canWrite) return;
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const sourceStage = source.droppableId as EtapaNegocio;
    const destStage = destination.droppableId as EtapaNegocio;
    const negocio = negocios.find(n => n.id === draggableId);

    if (!negocio) return;

    // Open StageGate modal to enforce validations & previsualize email
    setStageGateModalState({
      isOpen: true,
      negocio,
      targetEtapa: destStage,
      sourceEtapa: sourceStage,
    });
  };

  const handleConfirmStageGate = async (payload: StageGateConfirmPayload) => {
    const targetId = payload.negocioId || payload.proyectoId;
    if (!targetId) return;

    // If contact, project name, value or currency were updated during stage gate, sync them
    const updateData: Partial<Negocio & Proyecto> & { id: string } = { id: targetId };
    let hasUpdates = false;
    if (payload.contactoId) {
      updateData.contacto_id = payload.contactoId;
      hasUpdates = true;
    }
    if (payload.nombreProyectoNuevo) {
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
      await updateItem(updateData);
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
  };

  return (
    <div className="space-y-2 w-full">
      {/* Sub-header / Board controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-400">
          <span className=" text-2xs text-slate-600 dark:text-zinc-400">
            Total en tablero: <strong className="text-slate-900 dark:text-white font-bold">{negocios.length}</strong> proyectos
          </span>
          <span className="text-zinc-400">•</span>
          <span className="inline-flex items-center gap-1 text-2xs text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Validaciones Stage-Gates activas</span>
          </span>
        </div>

        {/* 2-Column switch toggle button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleToggle(!isDoubleColumn)}
            id="kanban-double-column-toggle"
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all cursor-pointer select-none font-medium text-xs ${
              isDoubleColumn
                ? 'bg-[#ff5500]/15 border-[#ff5500]/40 text-[#ff5500] shadow-xs'
                : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] text-slate-700 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-surface-hover'
            }`}
            title="Optimiza el espacio vertical dividiendo cada columna en 2 sub-columnas de tarjetas"
          >
            {isDoubleColumn ? (
              <Columns2 className="w-4 h-4 text-[#ff5500]" />
            ) : (
              <Columns className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
            )}
            <span>2 Columnas por etapa</span>

            {/* Switch pill */}
            <div
              className={`w-7 h-4 rounded-full transition-colors relative flex items-center p-0.5 ml-1 ${
                isDoubleColumn ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-[#1e2230]'
              }`}
            >
              <div
                className={`w-3 h-3 rounded-full bg-white transition-transform shadow-xs ${
                  isDoubleColumn ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title={isVentas ? 'No se pudieron cargar las oportunidades.' : 'No se pudieron cargar los proyectos.'}
          error={error}
          onRetry={() => refetch()}
        />
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4 pt-1 custom-scrollbar min-h-[calc(100vh-170px)] items-start w-full">
          {stages.map(stageId => {
            const config = getEtapaConfig(stageId);
            const stageNegocios = negocios.filter(n => n.etapa === stageId);

            return (
              <div
                key={stageId}
                className={`bg-slate-100/70 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] rounded-xl flex flex-col max-h-[calc(100vh-170px)] shadow-xs shrink-0 transition-all duration-200 ${
                  isDoubleColumn
                    ? 'w-[420px] min-w-[390px] max-w-[490px]'
                    : 'flex-1 min-w-[236px] max-w-[320px]'
                }`}
              >
                {/* Column Header */}
                <div className="px-3 py-2.5 border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between bg-white/60 dark:bg-transparent rounded-t-xl">
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: config.color }} />
                    <span className="font-bold text-xs text-slate-900 dark:text-white tracking-tight truncate">
                      {config.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-white dark:bg-[#18181c] text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-transparent">
                      {stageNegocios.length}
                    </span>
                  </div>
                </div>

                {/* Droppable Stage Area */}
                <Droppable droppableId={stageId}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 p-2 overflow-y-auto custom-scrollbar min-h-[140px] transition-colors rounded-b-xl ${
                        isDoubleColumn
                          ? 'grid grid-cols-2 gap-2 content-start'
                          : 'space-y-2'
                      } ${
                        snapshot.isDraggingOver ? 'bg-[#ff5500]/5 border-[#ff5500]/30' : ''
                      }`}
                    >
                      {stageNegocios.map((negocio, index) => {
                        const DraggableComponent = Draggable as unknown as React.ComponentType<DraggableProps>;
                        return (
                          <DraggableComponent key={negocio.id} draggableId={negocio.id} index={index} isDragDisabled={!canWrite}>
                            {(dragProvided: DraggableProvided, dragSnapshot: DraggableStateSnapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                                className={isDoubleColumn ? 'col-span-1' : ''}
                              >
                                <NegocioCard
                                  negocio={negocio}
                                  isDragging={dragSnapshot.isDragging}
                                  compact={isDoubleColumn}
                                />
                              </div>
                            )}
                          </DraggableComponent>
                        );
                      })}
                      {provided.placeholder}

                      {stageNegocios.length === 0 && !snapshot.isDraggingOver && (
                        <div
                          className={`py-8 text-center text-2xs  text-slate-400 dark:text-zinc-600 border border-dashed border-slate-300 dark:border-[#1f1f24] rounded-lg ${
                            isDoubleColumn ? 'col-span-2' : ''
                          }`}
                        >
                          Sin proyectos en esta etapa
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>

                {/* Column Footer / Quick Add */}
                <div className="p-1.5 border-t border-slate-200 dark:border-[#1f1f24] bg-white/40 dark:bg-transparent rounded-b-xl">
                  <button
                    onClick={() => openQuickCreate('negocio')}
                    disabled={!canWrite}
                    title={canWrite ? 'Crear proyecto' : 'Solo lectura: tu rol no permite modificar datos'}
                    className="w-full py-1.5 flex items-center justify-center gap-1 text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-surface-hover rounded-lg transition-colors font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <Plus className="w-3 h-3 text-[#ff5500]" />
                    <span>Proyecto</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      {/* Stage-Gate & Email Previsualization Modal */}
      {stageGateModalState.isOpen && stageGateModalState.negocio && stageGateModalState.targetEtapa && (
        <StageGateModal
          isOpen={stageGateModalState.isOpen}
          onClose={() =>
            setStageGateModalState({ isOpen: false, negocio: null, targetEtapa: null, sourceEtapa: '' })
          }
          negocio={stageGateModalState.negocio}
          targetEtapa={stageGateModalState.targetEtapa}
          sourceEtapa={stageGateModalState.sourceEtapa}
          allContactos={allContactos}
          onConfirm={handleConfirmStageGate}
          isSubmitting={isChangingEtapa}
        />
      )}
    </div>
  );
}
