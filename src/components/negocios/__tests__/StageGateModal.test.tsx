import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StageGateModal } from '../StageGateModal';
import type { Contacto, Negocio } from '../../../types/crm';

const mockDocumentosList = vi.hoisted(() => [
  {
    id: 'doc-null-total',
    numero_documento: 'PRES-009',
    titulo: 'Cotización Sin Monto',
    tipo: 'presupuesto' as const,
    moneda: 'EUR' as const,
    total: null as unknown as number,
    estado: 'borrador' as const,
    items: [],
    created_at: '2026-11-10T00:00:00Z',
  },
]);

vi.mock('../../../hooks/useDocumentos', () => ({
  useDocumentos: () => ({
    documentos: mockDocumentosList,
    allDocumentos: mockDocumentosList,
    isLoading: false,
  }),
}));

const contactosMock: Contacto[] = [
  {
    id: 'contact-1',
    nombre: 'Ana Gómez',
    email: 'ana@acme.com',
    empresa: 'Acme Corp',
    recibir_emails_etapas: true,
    created_at: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 'contact-2',
    nombre: 'Carlos Ruiz',
    email: 'carlos@beta.io',
    empresa: 'Beta Labs',
    recibir_emails_etapas: false,
    created_at: '2026-11-02T10:00:00.000Z',
  },
];

const dealWithoutContact: Negocio = {
  id: 'deal-no-contact',
  nombre_proyecto: 'Portal Clientes',
  etapa: 'consulta',
  contacto_id: null,
  valor: 0,
  valor_estimado: 0,
  moneda: 'USD',
  created_at: '2026-11-10T10:00:00.000Z',
};

describe('StageGateModal (V2-C1)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('preserves selected contact and typed fields when assigning a contact to a deal without contacto_id', async () => {
    const onConfirm = vi.fn().mockResolvedValue({ ok: true });
    const onClose = vi.fn();

    render(
      <StageGateModal
        isOpen={true}
        onClose={onClose}
        negocio={dealWithoutContact}
        targetEtapa="propuesta_presupuesto"
        sourceEtapa="consulta"
        allContactos={contactosMock}
        onConfirm={onConfirm}
      />
    );

    const projectInput = screen.getByPlaceholderText('Ej. Rediseño App Móvil & Webhook API') as HTMLInputElement;
    const budgetInput = screen.getByPlaceholderText('Monto acordado (ej. 4500)') as HTMLInputElement;
    const contactSelect = screen.getAllByRole('combobox')[0] as HTMLSelectElement;

    fireEvent.change(projectInput, { target: { value: 'Portal Clientes v2' } });
    fireEvent.change(budgetInput, { target: { value: '8500' } });
    fireEvent.change(contactSelect, { target: { value: 'contact-1' } });

    expect(contactSelect.value).toBe('contact-1');
    expect(projectInput.value).toBe('Portal Clientes v2');
    expect(budgetInput.value).toBe('8500');
    expect(screen.getByText('Validado')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Aprobar y Cambiar a/i }));

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        negocioId: 'deal-no-contact',
        nuevaEtapa: 'propuesta_presupuesto',
        etapaAnterior: 'consulta',
        contactoId: 'contact-1',
        nombreProyectoNuevo: 'Portal Clientes v2',
        valorEstimado: 8500,
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the modal open and shows error banner if onConfirm rejects', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('Permiso denegado en Supabase'));
    const onClose = vi.fn();

    render(
      <StageGateModal
        isOpen={true}
        onClose={onClose}
        negocio={{ ...dealWithoutContact, contacto_id: 'contact-1', contacto: contactosMock[0], valor_estimado: 5000 }}
        targetEtapa="reunion_agendada"
        sourceEtapa="consulta"
        allContactos={contactosMock}
        onConfirm={onConfirm}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Aprobar y Cambiar a/i }));

    await waitFor(() => {
      expect(screen.getByText('Permiso denegado en Supabase')).toBeTruthy();
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('allows toggling crearDocumentoPresupuesto to false when moving to propuesta_presupuesto (V2-M5)', async () => {
    const onConfirm = vi.fn().mockResolvedValue({ ok: true });
    const onClose = vi.fn();

    render(
      <StageGateModal
        isOpen={true}
        onClose={onClose}
        negocio={{ ...dealWithoutContact, contacto_id: 'contact-1', contacto: contactosMock[0], valor_estimado: 4500 }}
        targetEtapa="propuesta_presupuesto"
        sourceEtapa="consulta"
        allContactos={contactosMock}
        onConfirm={onConfirm}
      />
    );

    const checkbox = screen.getByLabelText(/Generar documento borrador de presupuesto automáticamente/i) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Aprobar y Cambiar a/i }));

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(
        expect.objectContaining({
          nuevaEtapa: 'propuesta_presupuesto',
          crearDocumentoPresupuesto: false,
        })
      );
    });
  });

  it('does not populate "null" string when linking a budget document with null total', async () => {
    const onConfirm = vi.fn().mockResolvedValue({ ok: true });
    render(
      <StageGateModal
        isOpen={true}
        onClose={vi.fn()}
        negocio={{ ...dealWithoutContact, contacto_id: 'contact-1', contacto: contactosMock[0], valor_estimado: 0 }}
        targetEtapa="propuesta_presupuesto"
        sourceEtapa="consulta"
        allContactos={contactosMock}
        onConfirm={onConfirm}
      />
    );

    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[];
    const docSelect = selects[1];
    fireEvent.change(docSelect, { target: { value: 'doc-null-total' } });

    const budgetInput = screen.getByPlaceholderText('Monto acordado (ej. 4500)') as HTMLInputElement;
    expect(budgetInput.value).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /Aprobar y Cambiar a/i }));
    expect(screen.getByText(/Todo proyecto requiere un valor de presupuesto asociado/i)).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('requires a closure reason for perdido and formats preset with detail notes', async () => {
    const onConfirm = vi.fn().mockResolvedValue({ ok: true });
    const onClose = vi.fn();

    render(
      <StageGateModal
        isOpen={true}
        onClose={onClose}
        negocio={{ ...dealWithoutContact, contacto_id: 'contact-1', contacto: contactosMock[0] }}
        targetEtapa="perdido"
        sourceEtapa="en_negociacion"
        allContactos={contactosMock}
        onConfirm={onConfirm}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Aprobar y Cambiar a/i }));
    expect(screen.getByText(/Debes seleccionar o escribir el motivo de pérdida/i)).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();

    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[];
    const reasonSelect = selects[1];
    fireEvent.change(reasonSelect, { target: { value: 'Plazos incompatibles' } });
    fireEvent.change(screen.getByPlaceholderText(/Detalle adicional o notas de la pérdida/i), {
      target: { value: 'Necesitaban entrega en 2 semanas' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Aprobar y Cambiar a/i }));
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(
        expect.objectContaining({
          nuevaEtapa: 'perdido',
          motivoPerdida: 'Plazos incompatibles: Necesitaban entrega en 2 semanas',
        })
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
