import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useInboxComposer } from '../useInboxComposer';
import type { Contacto, Plantilla } from '../../../types/crm';

const contactMock: Contacto = {
  id: 'contact-1',
  nombre: 'Laura Méndez',
  email: 'laura@acme.com',
  empresa: 'Acme Corp',
  created_at: '2026-11-01T00:00:00Z',
};

const templatesMock: Plantilla[] = [
  {
    id: 'tpl-intro',
    titulo: 'Saludo Inicial',
    categoria: 'propuesta',
    canal: 'email',
    atajo: '/intro',
    asunto: 'Propuesta para {{empresa}}',
    cuerpo: 'Hola {{nombre}}, avance de {{proyecto}}.',
    contenido: 'Hola {{nombre}}, avance de {{proyecto}}.',
    created_at: '2026-11-01T00:00:00Z',
  },
  {
    id: 'tpl-cal',
    titulo: 'Link Cal.com',
    categoria: 'reunion',
    canal: 'general',
    atajo: '/cal',
    cuerpo: 'Agenda aquí: {{calcom_link}}',
    contenido: 'Agenda aquí: {{calcom_link}}',
    created_at: '2026-11-01T00:00:00Z',
  },
];

describe('useInboxComposer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters slash templates, applies selected shortcut on Enter, and expands shortcut on space', () => {
    const sendEmail = vi.fn().mockResolvedValue({});
    const { result } = renderHook(() =>
      useInboxComposer({
        templatesPool: templatesMock,
        activeContact: contactMock,
        fallbackProyecto: {
          id: 'proj-1',
          nombre: 'Portal Web',
          nombre_proyecto: 'Portal Web',
          pipeline: 'ventas',
          etapa: 'consulta',
          created_at: '2026-11-01T00:00:00Z',
        },
        canWrite: true,
        selectedContactoId: 'contact-1',
        selectedProyectoId: 'proj-1',
        onRequireContactPicker: vi.fn(),
        sendEmail,
      })
    );

    act(() => {
      result.current.handleTextareaChange({
        target: { value: '/intr', selectionStart: 5 },
      } as React.ChangeEvent<HTMLTextAreaElement>);
    });

    expect(result.current.slashQuery).toBe('intr');
    expect(result.current.matchingSlashTemplates).toHaveLength(1);
    expect(result.current.matchingSlashTemplates[0].id).toBe('tpl-intro');

    act(() => {
      result.current.handleKeyDown({
        key: 'Enter',
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
    });

    expect(result.current.contenido).toBe('Hola Laura Méndez, avance de Portal Web.');
    expect(result.current.asunto).toBe('Propuesta para Acme Corp');
    expect(result.current.slashQuery).toBeNull();

    // Auto-expand exact slash shortcut when followed by space
    act(() => {
      result.current.handleTextareaChange({
        target: { value: '/cal ', selectionStart: 5 },
      } as React.ChangeEvent<HTMLTextAreaElement>);
    });

    expect(result.current.contenido).toContain('Agenda aquí:');
    expect(result.current.slashQuery).toBeNull();
  });

  it('opens contact picker when no contact is selected and preserves draft on sendEmail failure', async () => {
    const onRequireContactPicker = vi.fn();
    const sendEmail = vi.fn().mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({});

    const { result, rerender } = renderHook(
      ({ contactoId }: { contactoId: string | null }) =>
        useInboxComposer({
          templatesPool: templatesMock,
          activeContact: contactoId ? contactMock : null,
          fallbackProyecto: null,
          canWrite: true,
          selectedContactoId: contactoId,
          selectedProyectoId: null,
          onRequireContactPicker,
          sendEmail,
        }),
      { initialProps: { contactoId: null as string | null } }
    );

    act(() => {
      result.current.handleTextareaChange({
        target: { value: 'Mensaje pendiente', selectionStart: 17 },
      } as React.ChangeEvent<HTMLTextAreaElement>);
    });

    await act(async () => {
      await result.current.handleSendMessage();
    });
    expect(onRequireContactPicker).toHaveBeenCalledTimes(1);
    expect(sendEmail).not.toHaveBeenCalled();

    rerender({ contactoId: 'contact-1' });
    act(() => {
      result.current.setAsunto('Asunto importante');
    });

    // Rejected send preserves subject and message body
    await act(async () => {
      await result.current.handleSendMessage();
    });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(result.current.contenido).toBe('Mensaje pendiente');
    expect(result.current.asunto).toBe('Asunto importante');

    // Successful send clears subject and message body
    await act(async () => {
      await result.current.handleSendMessage();
    });
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(result.current.contenido).toBe('');
    expect(result.current.asunto).toBe('');
  });

  it('keeps a separate draft per contact and suggests a reply subject for chats without draft', () => {
    const { result, rerender } = renderHook(
      ({ contactoId, replySubject }: { contactoId: string | null; replySubject: string | null }) =>
        useInboxComposer({
          templatesPool: templatesMock,
          activeContact: contactoId ? contactMock : null,
          fallbackProyecto: null,
          canWrite: true,
          selectedContactoId: contactoId,
          selectedProyectoId: null,
          replySubject,
          onRequireContactPicker: vi.fn(),
          sendEmail: vi.fn().mockResolvedValue({}),
        }),
      { initialProps: { contactoId: 'contact-1' as string | null, replySubject: null as string | null } }
    );

    act(() => {
      result.current.handleTextareaChange({
        target: { value: 'Borrador para Laura', selectionStart: 19 },
      } as React.ChangeEvent<HTMLTextAreaElement>);
      result.current.setAsunto('Asunto Laura');
    });

    // Otro contacto: no hereda el borrador y recibe el asunto sugerido
    rerender({ contactoId: 'contact-2', replySubject: 'Re: Avance' });
    expect(result.current.contenido).toBe('');
    expect(result.current.asunto).toBe('Re: Avance');

    // Volver al primero restaura su borrador
    rerender({ contactoId: 'contact-1', replySubject: null });
    expect(result.current.contenido).toBe('Borrador para Laura');
    expect(result.current.asunto).toBe('Asunto Laura');
  });
});
