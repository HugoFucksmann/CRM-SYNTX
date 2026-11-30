import React, { useState, useMemo, useCallback } from 'react';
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
import { useProgressiveList } from '../../hooks/useProgressiveList';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { safeGetStorage, safeSetStorage } from '../../lib/utils';
import { Plus, Columns2, Columns, ShieldCheck } from 'lucide-react';

const DraggableComponent = Draggable as unknown as React.ComponentType<DraggableProps>;
const EMPTY_STAGE_LIST: Array<Negocio | Proyecto> = [];

interface KanbanStageColumnProps {
  stageId: EtapaNegocio;
  stageNegocios: Array<Negocio | Proyecto>;
  isDoubleColumn: boolean;
  canWrite: boolean;
  onQuickCreate: () => void;
}

const KanbanStageColumn = React.memo(function KanbanStageColumn({
  stageId,
  stageNegocios,
  isDoubleColumn,
  canWrite,
  onQuickCreate,
}: KanbanStageColumnProps) {
  const config = getEtapaConfig(stageId);
  const {
    visibleItems: visibleStageNegocios,
    hasMore,
    remainingCount,
    showMore,
  } = useProgressiveList(stageNegocios, {
    initialLimit: 25,
    step: 25,
    resetKey: stageId,
  });

  return (
    <div
      className={`bg-raised/70 dark:bg-page border border-line rounded-lg flex flex-col max-h-[calc(100vh-160px)] shrink-0 transition-all duration-200 ${
        isDoubleColumn
          ? 'w-[410px] min-w-[380px] max-w-[470px]'
          : 'flex-1 min-w-[232px] max-w-[310px]'
      }`}
    >
      {/* Column Header */}
      <div className="px-2.5 py-2 border-b border-line flex items-center justify-between bg-surface/60 dark:bg-transparent rounded-t-lg">
        <div className="flex items-center gap-1.5 truncate">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: config.color }} />
          <span className="font-semibold text-xs text-slate-900 dark:text-white tracking-tight truncate">
            {config.label}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-1.5 py-0.5 rounded text-3xs font-medium bg-surface dark:bg-inset text-slate-600 dark:text-zinc-300 border border-line tabular-nums">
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
            className={`flex-1 p-2 overflow-y-auto custom-scrollbar min-h-[120px] transition-colors rounded-b-lg ${
              isDoubleColumn
                ? 'grid grid-cols-2 gap-1.5 content-start'
                : 'space-y-1.5'
            } ${
              snapshot.isDraggingOver ? 'bg-accent/5 border-accent/30' : ''
            }`}
          >
            {visibleStageNegocios.map((negocio, index) => (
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
            ))}
            {provided.placeholder}

            {hasMore && (
              <button
                type="button"
                onClick={showMore}
                className={`w-full py-1.5 rounded-md bg-surface/80 hover:bg-surface border border-line text-2xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer tabular-nums ${
                  isDoubleColumn ? 'col-span-2' : ''
                }`}
              >
                Ver más (+{remainingCount})
              </button>
            )}

            {stageNegocios.length === 0 && !snapshot.isDraggingOver && (
              <div
                className={`py-6 text-center text-2xs text-slate-400 dark:text-faint border border-dashed border-line rounded-md ${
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
      <div className="p-1 border-t border-line bg-surface/40 dark:bg-transparent rounded-b-lg">
        <button
          onClick={onQuickCreate}
          disabled={!canWrite}
          title={canWrite ? 'Crear proyecto' : 'Solo lectura: tu rol no permite modificar datos'}
          className="w-full py-1 flex items-center justify-center gap-1 text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover/50 dark:hover:bg-surface-hover rounded-md transition-colors font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        >
          <Plus className="w-3 h-3 text-accent" />
          <span>Proyecto</span>
        </button>
      </div>
    </div>
  );
});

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
  const ventasHook = useNegocios({ enabled: isVentas });
  const desarrolloHook = useProyectos({ enabled: !isVentas });

  const negocios: Array<Negocio | Proyecto> = isVentas ? ventasHook.negocios : desarrolloHook.proyectos;
  const changeEtapa = isVentas ? ventasHook.changeEtapa : desarrolloHook.changeEtapa;
  const updateItem = isVentas ? ventasHook.updateNegocio : desarrolloHook.updateProyecto;
  const isChangingEtapa = isVentas ? ventasHook.isChangingEtapa : desarrolloHook.isChangingEtapa;
  const isError = isVentas ? ventasHook.isError : desarrolloHook.isError;
  const error = isVentas ? ventasHook.error : desarrolloHook.error;
  const refetch = isVentas ? ventasHook.refetch : desarrolloHook.refetch;
  const { openQuickCreate } = useCRMActions();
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

  const { allContactos } = useContactos('', { enabled: stageGateModalState.isOpen });

  const [internalDoubleColumns, setInternalDoubleColumns] = useState<boolean>(() => {
    return safeGetStorage('crm_kanban_double_columns') === 'true';
  });

  const isDoubleColumn = externalDoubleColumns !== undefined ? externalDoubleColumns : internalDoubleColumns;

  const handleToggle = useCallback(() => {
    const newVal = !isDoubleColumn;
    setInternalDoubleColumns(newVal);
    safeSetStorage('crm_kanban_double_columns', String(newVal));
    if (onToggleDoubleColumns) {
      onToggleDoubleColumns(newVal);
    }
  }, [isDoubleColumn, onToggleDoubleColumns]);

  const handleQuickCreateInColumn = useCallback(() => {
    openQuickCreate(isVentas ? 'negocio' : 'proyecto');
  }, [openQuickCreate, isVentas]);

  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const stages = isVentas ? ETAPAS_VENTAS_ORDEN : ETAPAS_DESARROLLO_ORDEN;

  const negociosByStage = useMemo(() => {
    const grouped = new Map<string, Array<Negocio | Proyecto>>();
    for (const n of negocios) {
      const list = grouped.get(n.etapa);
      if (list) {
        list.push(n);
      } else {
        grouped.set(n.etapa, [n]);
      }
    }
    return grouped;
  }, [negocios]);

  const negociosById = useMemo(() => {
    const map = new Map<string, Negocio | Proyecto>();
    for (const n of negocios) {
      map.set(n.id, n);
    }
    return map;
  }, [negocios]);

  const onDragEnd = useCallback(
    (result: DropResult) => {
      if (!canWrite) return;
      const { source, destination, draggableId } = result;
      if (!destination) return;
      if (source.droppableId === destination.droppableId && source.index === destination.index) return;

      const sourceStage = source.droppableId as EtapaNegocio;
      const destStage = destination.droppableId as EtapaNegocio;
      const negocio = negociosById.get(draggableId);

      if (!negocio) return;

      // Open StageGate modal to enforce validations & previsualize email
      setStageGateModalState({
        isOpen: true,
        negocio,
        targetEtapa: destStage,
        sourceEtapa: sourceStage,
      });
    },
    [canWrite, negociosById]
  );

  const handleCloseStageGate = useCallback(() => {
    setStageGateModalState({ isOpen: false, negocio: null, targetEtapa: null, sourceEtapa: '' });
  }, []);

  const handleConfirmStageGate = useCallback(
    async (payload: StageGateConfirmPayload) => {
      const targetId = payload.negocioId || payload.proyectoId;
      if (!targetId) return;

      const currentNegocio = negociosById.get(targetId);

      // Only update fields that actually changed to avoid redundant DB PATCH + duplicate toast
      const updateData: Partial<Negocio & Proyecto> & { id: string } = { id: targetId };
      let hasUpdates = false;
      if (payload.contactoId && payload.contactoId !== currentNegocio?.contacto_id) {
        updateData.contacto_id = payload.contactoId;
        hasUpdates = true;
      }
      if (payload.nombreProyectoNuevo && payload.nombreProyectoNuevo !== currentNegocio?.nombre_proyecto) {
        updateData.nombre_proyecto = payload.nombreProyectoNuevo;
        hasUpdates = true;
      }
      if (
        payload.valorEstimado !== undefined &&
        payload.valorEstimado !== Number(currentNegocio?.valor_estimado ?? 0)
      ) {
        updateData.valor_estimado = payload.valorEstimado;
        hasUpdates = true;
      }
      if (payload.moneda && payload.moneda !== (currentNegocio?.moneda || 'USD')) {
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
    },
    [changeEtapa, updateItem, negociosById]
  );

  return (
    <div className="space-y-2 w-full">
      {/* Sub-header / Board controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-400">
          <span className="text-2xs">
            Total en tablero: <strong className="text-slate-900 dark:text-white font-semibold tabular-nums">{negocios.length}</strong> proyectos
          </span>
          <span className="text-line-strong">·</span>
          <span className="inline-flex items-center gap-1 text-2xs text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Stage-Gates activos</span>
          </span>
        </div>

        {/* 2-Column switch toggle button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggle}
            id="kanban-double-column-toggle"
            className={`flex items-center gap-2 px-2.5 py-1 rounded-md border transition-colors cursor-pointer select-none font-medium text-xs ${
              isDoubleColumn
                ? 'bg-raised dark:bg-inset border-line-strong text-slate-900 dark:text-white'
                : 'bg-surface border-line text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-inset dark:hover:bg-surface-hover'
            }`}
            title="Optimiza el espacio vertical dividiendo cada columna en 2 sub-columnas de tarjetas"
          >
            {isDoubleColumn ? (
              <Columns2 className="w-3.5 h-3.5 text-accent" />
            ) : (
              <Columns className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            )}
            <span>2 Columnas por etapa</span>

            {/* Switch pill */}
            <div
              className={`w-6 h-3.5 rounded-full transition-colors relative flex items-center p-0.5 ml-0.5 ${
                isDoubleColumn ? 'bg-accent' : 'bg-line-strong'
              }`}
            >
              <div
                className={`w-2.5 h-2.5 rounded-full bg-surface transition-transform ${
                  isDoubleColumn ? 'translate-x-2.5' : 'translate-x-0'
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
          onRetry={handleRetry}
        />
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-2.5 overflow-x-auto pb-3 pt-0.5 custom-scrollbar min-h-[calc(100vh-160px)] items-start w-full">
          {stages.map(stageId => (
            <KanbanStageColumn
              key={stageId}
              stageId={stageId}
              stageNegocios={negociosByStage.get(stageId) || EMPTY_STAGE_LIST}
              isDoubleColumn={isDoubleColumn}
              canWrite={canWrite}
              onQuickCreate={handleQuickCreateInColumn}
            />
          ))}
        </div>
      </DragDropContext>

      {/* Stage-Gate & Email Previsualization Modal */}
      {stageGateModalState.isOpen && stageGateModalState.negocio && stageGateModalState.targetEtapa && (
        <StageGateModal
          isOpen={stageGateModalState.isOpen}
          onClose={handleCloseStageGate}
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
