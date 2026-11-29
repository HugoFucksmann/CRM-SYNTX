import React, { useCallback } from 'react';
import { Contacto, Documento, EtapaNegocio, Proyecto, StageGateConfirmPayload } from '../../types/crm';
import { DocumentoModal } from '../documentos/DocumentoModal';
import { PDFPreviewModal } from '../documentos/PDFPreviewModal';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { StageGateModal } from './StageGateModal';

interface NegocioDetalleModalsProps {
  negocio: Proyecto;
  contactos: Contacto[];
  canWrite: boolean;
  showStartDevModal: boolean;
  setShowStartDevModal: (open: boolean) => void;
  onConfirmStartDev: () => void;
  isIniciandoDesarrollo: boolean;
  showSwitchPipelineModal: boolean;
  setShowSwitchPipelineModal: (open: boolean) => void;
  onConfirmSwitchPipeline: () => void;
  showDeleteModal: boolean;
  setShowDeleteModal: (open: boolean) => void;
  onConfirmDeleteProject: () => void;
  stageGateModalOpen: boolean;
  targetStageToMove: EtapaNegocio | null;
  onCloseStageGate: () => void;
  onConfirmStageGate: (payload: StageGateConfirmPayload) => Promise<void>;
  isChangingEtapa: boolean;
  isDocModalOpen: boolean;
  editingDoc: Documento | null;
  onCloseDocModal: () => void;
  saveDocumento: (doc: Partial<Documento>) => Promise<unknown>;
  isSavingDoc: boolean;
  previewDoc: Documento | null;
  onClosePreviewDoc: () => void;
  docToDelete: Documento | null;
  onCloseDeleteDoc: () => void;
  onConfirmDeleteDoc: () => void;
  isDeletingDoc: boolean;
}

export const NegocioDetalleModals: React.FC<NegocioDetalleModalsProps> = React.memo(({
  negocio,
  contactos,
  canWrite,
  showStartDevModal,
  setShowStartDevModal,
  onConfirmStartDev,
  isIniciandoDesarrollo,
  showSwitchPipelineModal,
  setShowSwitchPipelineModal,
  onConfirmSwitchPipeline,
  showDeleteModal,
  setShowDeleteModal,
  onConfirmDeleteProject,
  stageGateModalOpen,
  targetStageToMove,
  onCloseStageGate,
  onConfirmStageGate,
  isChangingEtapa,
  isDocModalOpen,
  editingDoc,
  onCloseDocModal,
  saveDocumento,
  isSavingDoc,
  previewDoc,
  onClosePreviewDoc,
  docToDelete,
  onCloseDeleteDoc,
  onConfirmDeleteDoc,
  isDeletingDoc,
}) => {
  const handleCloseStartDev = useCallback(() => setShowStartDevModal(false), [setShowStartDevModal]);
  const handleCloseSwitchPipeline = useCallback(
    () => setShowSwitchPipelineModal(false),
    [setShowSwitchPipelineModal]
  );
  const handleCloseDelete = useCallback(() => setShowDeleteModal(false), [setShowDeleteModal]);
  const handleSaveDocumento = useCallback(
    async (docData: Partial<Documento>) => {
      const fallbackLinks =
        negocio.pipeline === 'desarrollo'
          ? { proyecto_id: negocio.id, negocio_id: negocio.negocio_id || null }
          : { negocio_id: negocio.id, proyecto_id: null };
      await saveDocumento({
        ...docData,
        negocio_id: docData.negocio_id !== undefined ? docData.negocio_id : fallbackLinks.negocio_id,
        proyecto_id: docData.proyecto_id !== undefined ? docData.proyecto_id : fallbackLinks.proyecto_id,
        contacto_id: docData.contacto_id || negocio.contacto_id || null,
      });
    },
    [negocio, saveDocumento]
  );

  return (
    <>
      <ConfirmationModal
        isOpen={showStartDevModal}
        onClose={handleCloseStartDev}
        onConfirm={onConfirmStartDev}
        title="¿Iniciar Desarrollo del Proyecto?"
        message={`Esta acción moverá formalmente el proyecto "${negocio.nombre_proyecto}" al Pipeline de Desarrollo en la etapa inicial "Inicio de Proyecto", preservando todo el historial comercial y documentos.`}
        confirmText="Confirmar e Iniciar Desarrollo"
        variant="primary"
        isLoading={isIniciandoDesarrollo}
      />

      <ConfirmationModal
        isOpen={showSwitchPipelineModal}
        onClose={handleCloseSwitchPipeline}
        onConfirm={onConfirmSwitchPipeline}
        title={negocio.pipeline === 'ventas' ? '¿Mover Proyecto a Desarrollo?' : '¿Ir a la Oportunidad en Ventas?'}
        message={
          negocio.pipeline === 'ventas'
            ? `Esta acción convertirá la oportunidad "${negocio.nombre_proyecto}" al pipeline de Desarrollo y te llevará al nuevo proyecto.`
            : `Esta acción abrirá la oportunidad comercial vinculada a "${negocio.nombre_proyecto}" en el pipeline de Ventas.`
        }
        confirmText={negocio.pipeline === 'ventas' ? 'Mover a Desarrollo' : 'Ir a Ventas'}
        variant="warning"
        isLoading={negocio.pipeline === 'ventas' ? isIniciandoDesarrollo : false}
      />

      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={handleCloseDelete}
        onConfirm={onConfirmDeleteProject}
        title="¿Eliminar Proyecto?"
        message={`Esta acción eliminará de forma permanente el proyecto "${negocio.nombre_proyecto}".`}
        confirmText="Eliminar Definitivamente"
        variant="danger"
      />

      {stageGateModalOpen && targetStageToMove && (
        <StageGateModal
          isOpen={stageGateModalOpen}
          onClose={onCloseStageGate}
          negocio={negocio}
          targetEtapa={targetStageToMove}
          sourceEtapa={negocio.etapa}
          allContactos={contactos}
          onConfirm={onConfirmStageGate}
          isSubmitting={isChangingEtapa}
        />
      )}

      <DocumentoModal
        isOpen={isDocModalOpen}
        onClose={onCloseDocModal}
        onSave={handleSaveDocumento}
        initialData={editingDoc}
        defaultTipo="presupuesto"
        defaultNegocioId={negocio.id}
        defaultContactoId={negocio.contacto_id || undefined}
        isSaving={isSavingDoc}
        canWrite={canWrite}
      />

      <PDFPreviewModal
        isOpen={!!previewDoc}
        onClose={onClosePreviewDoc}
        documento={previewDoc}
        canWrite={canWrite}
      />

      <ConfirmationModal
        isOpen={Boolean(docToDelete)}
        onClose={onCloseDeleteDoc}
        onConfirm={onConfirmDeleteDoc}
        title="¿Eliminar documento?"
        message={`¿Estás seguro de eliminar el documento "${docToDelete?.titulo || ''}"? Esta acción no se puede deshacer.`}
        confirmText="Eliminar Documento"
        variant="danger"
        isLoading={isDeletingDoc}
      />
    </>
  );
});
