import React, { useState, useRef, useEffect } from 'react';
import { useReuniones } from '../../../hooks/useReuniones';
import { useContactos } from '../../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../../hooks/useUnifiedProyectos';
import { useAuth } from '../../../context/AuthContext';
import { sanitizeUUID } from '../../../lib/utils';

interface QuickCreateMeetingFormProps {
  onClose: () => void;
  defaultContactId?: string;
  defaultDealId?: string;
}

export function QuickCreateMeetingForm({
  onClose,
  defaultContactId,
  defaultDealId,
}: QuickCreateMeetingFormProps) {
  const { user } = useAuth();
  const { saveReunion, isSaving } = useReuniones({ enabled: false });
  const { contactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();

  const [titulo, setTitulo] = useState('');
  const [contactoId, setContactoId] = useState(defaultContactId || '');
  const [negocioId, setNegocioId] = useState(defaultDealId || '');
  const [fechaInicio, setFechaInicio] = useState('');
  const [link, setLink] = useState('');
  const [notas, setNotas] = useState('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !fechaInicio) return;
    const linkIds = resolveEntityLinkIds(negocioId, allProyectosYNegocios);
    const parsedStart = new Date(fechaInicio);
    const fechaInicioISO = !isNaN(parsedStart.getTime()) ? parsedStart.toISOString() : fechaInicio;
    try {
      await saveReunion({
        titulo: titulo.trim(),
        contacto_id: contactoId || null,
        ...linkIds,
        fecha_inicio: fechaInicioISO,
        link: link.trim() || null,
        notas: notas.trim() || null,
        organizador: user?.email || 'Equipo SYNTX',
        responsable_id: sanitizeUUID(user?.id),
        tipo: 'manual',
      });
      if (isMountedRef.current) {
        onClose();
      }
    } catch {
      // Toast manejado por el hook; mantenemos el modal abierto para reintentar
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
          Agendar Reunión
        </h3>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Título de la reunión *
          </label>
          <input
            type="text"
            required
            value={titulo}
            onChange={e => setTitulo(e.target.value)}
            placeholder="Ej. Demo técnica de la plataforma"
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Fecha y Hora *
          </label>
          <input
            type="datetime-local"
            required
            value={fechaInicio}
            onChange={e => setFechaInicio(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm tabular-nums focus:outline-hidden focus:border-accent/70"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Contacto
            </label>
            <select
              value={contactoId}
              onChange={e => setContactoId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
            >
              <option value="">-- Opcional --</option>
              {contactos.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Proyecto
            </label>
            <select
              value={negocioId}
              onChange={e => setNegocioId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
            >
              <option value="">-- Opcional --</option>
              {allProyectosYNegocios.map(n => (
                <option key={n.id} value={n.id}>
                  {n.nombre_proyecto} {n.pipeline === 'desarrollo' ? '(Dev)' : '(Ventas)'}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Link de videoconferencia (Meet / Zoom / Cal.com)
          </label>
          <input
            type="url"
            value={link}
            onChange={e => setLink(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Agenda / Notas de preparación
          </label>
          <textarea
            rows={3}
            value={notas}
            onChange={e => setNotas(e.target.value)}
            placeholder="Objetivos a cubrir, participantes..."
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70 leading-relaxed"
          />
        </div>
      </div>

      <div className="px-6 py-3.5 flex justify-end gap-2.5 border-t border-line bg-inset shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-surface border border-line rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-md disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isSaving ? 'Guardando...' : 'Agendar Reunión'}
        </button>
      </div>
    </form>
  );
}
