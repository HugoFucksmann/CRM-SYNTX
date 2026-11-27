import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../hooks/useContactos', () => ({
  useContactos: () => ({
    contactos: [
      { id: 'c-1', nombre: 'Ana Pérez', email: 'ana@uno.com', created_at: '2026-11-01T00:00:00Z' },
      { id: 'c-2', nombre: 'Luis Gómez', email: 'luis@dos.com', created_at: '2026-11-01T00:00:00Z' },
    ],
  }),
}));

vi.mock('../../hooks/useUnifiedProyectos', () => ({
  useUnifiedProyectos: () => ({
    allProyectosYNegocios: [
      {
        id: 'neg-2',
        nombre: 'App Dos',
        nombre_proyecto: 'App Dos',
        contacto_id: 'c-2',
        pipeline: 'ventas',
        etapa: 'propuesta_presupuesto',
      },
    ],
  }),
  resolveEntityLinkIds: (id: string) => ({
    negocio_id: id || null,
    proyecto_id: null,
  }),
}));

vi.mock('../../hooks/useNegocios', () => ({
  useNegocios: () => ({ negocios: [] }),
}));

vi.mock('../../hooks/useProyectos', () => ({
  useProyectos: () => ({ allProyectos: [] }),
}));

const mockDownloadDocumentoPDF = vi.hoisted(() => vi.fn());
const mockPrintDocumento = vi.hoisted(() => vi.fn());
const mockGetSignedStorageUrl = vi.hoisted(() => vi.fn());

vi.mock('../../lib/pdfGenerator', () => ({
  downloadDocumentoPDF: (...args: unknown[]) => mockDownloadDocumentoPDF(...args),
  printDocumento: (...args: unknown[]) => mockPrintDocumento(...args),
}));

vi.mock('../../lib/supabaseStorage', () => ({
  getSignedStorageUrl: (...args: unknown[]) => mockGetSignedStorageUrl(...args),
}));

import { TareasCollection } from '../tareas/TareasCollection';
import { NegocioHeaderCard, NegocioEditFormState } from '../negocios/NegocioHeaderCard';
import { DocumentoModal } from '../documentos/DocumentoModal';
import { PDFPreviewModal } from '../documentos/PDFPreviewModal';
import { PlantillaAutomaticaModal } from '../plantillas/PlantillaAutomaticaModal';
import { PlantillaModal } from '../plantillas/PlantillaModal';
import type { Documento, PlantillaAutomaticaEtapa, Proyecto, Tarea } from '../../types/crm';

describe('UI Consistency Audit Fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not render cancelled past-due tasks as overdue in TareasCollection', () => {
    const cancelledTask: Tarea = {
      id: 't-cancel',
      titulo: 'Tarea cancelada antigua',
      estado: 'cancelada',
      prioridad: 'alta',
      fecha_vencimiento: '2020-01-01',
      created_at: '2020-01-01T00:00:00Z',
    };

    render(
      <MemoryRouter>
        <TareasCollection
          viewMode="grid"
          tareas={[cancelledTask]}
          contactosMap={new Map()}
          negociosMap={new Map()}
          selectedTaskIds={new Set()}
          canWrite={true}
          canDeleteRecord={() => true}
          canBulkDelete={true}
          isUpdatingMultiple={false}
          onToggleSelect={vi.fn()}
          onToggleComplete={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
          onBulkPostpone={vi.fn()}
          onBulkComplete={vi.fn()}
          onOpenBulkDelete={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText(/Vencido el/i)).toBeNull();
    expect(screen.getByText(/Vence el/i)).toBeTruthy();
  });

  it('advances SLA button sequentially to next stage rather than backwards in NegocioHeaderCard', () => {
    const onRequestStageChange = vi.fn();
    const negocio: Proyecto = {
      id: 'neg-1',
      nombre: 'E-commerce B2B',
      nombre_proyecto: 'E-commerce B2B',
      etapa: 'en_negociacion',
      pipeline: 'ventas',
      created_at: '2026-11-01T00:00:00Z',
    };

    const dummyEditState: NegocioEditFormState = {
      nombre: 'E-commerce B2B',
      contactoId: '',
      responsableId: '',
      valorEstimado: '',
      moneda: 'USD',
      etapa: 'en_negociacion',
      fechaInicio: '',
      fechaFin: '',
      linkReunion: '',
      repositorioUrl: '',
      stagingUrl: '',
      produccionUrl: '',
      figmaUrl: '',
      anticipoPorcentaje: '50',
      notas: '',
    };

    render(
      <MemoryRouter>
        <NegocioHeaderCard
          negocio={negocio}
          isVentas={true}
          isVentasGanado={false}
          approvedBudgetText="$0"
          slaStatus={{ isExceeded: true, daysInStage: 10, slaLimit: 5 }}
          daysExceeded={5}
          currentStages={['consulta', 'reunion_agendada', 'propuesta_presupuesto', 'en_negociacion', 'ganado', 'perdido']}
          canWrite={true}
          canDeleteProject={true}
          isUpdating={false}
          isTogglingArchivado={false}
          isEditing={false}
          editState={dummyEditState}
          setEditField={vi.fn()}
          contactos={[]}
          perfiles={[]}
          isLoadingPerfiles={false}
          isErrorPerfiles={false}
          onStartEditing={vi.fn()}
          onSaveEdit={vi.fn()}
          onCancelEdit={vi.fn()}
          onOpenStartDev={vi.fn()}
          onOpenNewDoc={vi.fn()}
          onOpenSwitchPipeline={vi.fn()}
          onToggleArchivado={vi.fn()}
          onOpenDelete={vi.fn()}
          onRequestStageChange={onRequestStageChange}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Avanzar Etapa' }));
    expect(onRequestStageChange).toHaveBeenCalledWith('ganado');
  });

  it('syncs defaultNegocioId owner contact and clears incompatible project when changing contact in DocumentoModal', async () => {
    const onSave = vi.fn().mockResolvedValue({});
    render(
      <MemoryRouter>
        <DocumentoModal
          isOpen={true}
          onClose={vi.fn()}
          onSave={onSave}
          defaultNegocioId="neg-2"
        />
      </MemoryRouter>
    );

    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[];
    const contactSelect = selects[0];
    const projectSelect = selects[1];

    expect(contactSelect.value).toBe('c-2');
    expect(projectSelect.value).toBe('neg-2');

    // Switching contact to c-1 should clear neg-2 because neg-2 belongs to c-2
    fireEvent.change(contactSelect, { target: { value: 'c-1' } });
    expect(projectSelect.value).toBe('');
  });

  it('surfaces email validation errors and handles rejected onSave without closing PlantillaAutomaticaModal', async () => {
    const onClose = vi.fn();
    const onSave = vi.fn().mockRejectedValue(new Error('Fallo de red'));
    const plantilla: PlantillaAutomaticaEtapa = {
      id: 'tpl-1',
      pipeline: 'ventas',
      etapa: 'consulta',
      nombreEtapa: 'Consulta Inicial',
      canal: 'email',
      asunto: '',
      contenido: '',
      descripcion: 'Desc',
      disparador: 'stage_change:consulta',
      activa: true,
    };

    render(
      <PlantillaAutomaticaModal
        isOpen={true}
        onClose={onClose}
        plantilla={plantilla}
        onSave={onSave}
        isSaving={false}
        defaultTab="tarea"
      />
    );

    // Submitting from tarea tab with empty asunto/contenido shows validation feedback instead of silently returning
    fireEvent.click(screen.getByRole('button', { name: /Guardar Automatización/i }));
    expect(screen.getByText(/Completa el asunto y el cuerpo del correo/i)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();

    // Fill email fields and trigger rejected onSave
    fireEvent.change(screen.getByPlaceholderText(/Actualización de proyecto/i), {
      target: { value: 'Hola {{nombre}}' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Escribe el cuerpo del correo/i), {
      target: { value: 'Contenido válido' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Automatización/i }));

    await waitFor(() => {
      expect(screen.getByText('Fallo de red')).toBeTruthy();
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('surfaces inline error in PDFPreviewModal when download fails or signed storage URL is unavailable', async () => {
    mockDownloadDocumentoPDF.mockRejectedValueOnce(new Error('Fallo al generar PDF'));
    mockGetSignedStorageUrl.mockResolvedValueOnce(null);

    const doc: Documento = {
      id: 'doc-pdf-1',
      numero_documento: 'PRES-777',
      titulo: 'Propuesta Técnica',
      tipo: 'presupuesto',
      moneda: 'USD',
      estado: 'borrador',
      items: [],
      storage_path: 'cliente/archivo.pdf',
      storage_bucket: 'documentos',
      created_at: '2026-11-15T00:00:00Z',
    };

    render(
      <MemoryRouter>
        <PDFPreviewModal isOpen={true} onClose={vi.fn()} documento={doc} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Descargar PDF/i }));
    await waitFor(() => {
      expect(screen.getByText('Fallo al generar PDF')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Abrir Archivo/i }));
    await waitFor(() => {
      expect(screen.getByText(/No se pudo obtener el enlace seguro/i)).toBeTruthy();
    });
  });

  it('keeps PlantillaModal open cleanly when onSave rejects', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('Error en servidor'));
    const onClose = vi.fn();

    render(<PlantillaModal isOpen={true} onClose={onClose} onSave={onSave} />);

    fireEvent.change(screen.getByPlaceholderText(/Presentación Pitch Desarrollo Web/i), {
      target: { value: 'Plantilla Test' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Hola \{\{nombre\}\}, te escribo/i), {
      target: { value: 'Contenido de prueba' },
    });

    fireEvent.submit(screen.getByRole('button', { name: /Crear Plantilla/i }).closest('form')!);

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    expect(onClose).not.toHaveBeenCalled();
  });
});
