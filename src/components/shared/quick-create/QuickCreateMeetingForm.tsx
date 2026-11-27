import React, { useState } from 'react';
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
  const { saveReunion, isSaving } = useReuniones();
  const { contactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();

  const [titulo, setTitulo] = useState('');
  const [contactoId, setContactoId] = useState(defaultContactId || '');
  const [negocioId, setNegocioId] = useState(defaultDealId || '');
  const [fechaInicio, setFechaInicio] = useState('');
  const [link, setLink] = useState('');
  const [notas, setNotas] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !fechaInicio) return;
    const linkIds = resolveEntityLinkIds(negocioId, allProyectosYNegocios);
    const parsedStart = new Date(fechaInicio);
    const fechaInicioISO = !isNaN(parsedStart.getTime()) ? parsedStart.toISOString() : fechaInicio;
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
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-4">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
        Agendar Reunión
      </h3>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
          Título de la reunión *
        </label>
        <input
          type="text"
          required
          value={titulo}
          onChange={e => setTitulo(e.target.value)}
          placeholder="Ej. Demo técnica de la plataforma"
          className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
          Fecha y Hora *
        </label>
        <input
          type="datetime-local"
          required
          value={fechaInicio}
          onChange={e => setFechaInicio(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
            Contacto
          </label>
          <select
            value={contactoId}
            onChange={e => setContactoId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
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
          <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
            Proyecto
          </label>
          <select
            value={negocioId}
            onChange={e => setNegocioId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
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
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
          Link de videoconferencia (Meet / Zoom / Cal.com)
        </label>
        <input
          type="url"
          value={link}
          onChange={e => setLink(e.target.value)}
          placeholder="https://meet.google.com/abc-defg-hij"
          className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
          Agenda / Notas de preparación
        </label>
        <textarea
          rows={2}
          value={notas}
          onChange={e => setNotas(e.target.value)}
          placeholder="Objetivos a cubrir, participantes..."
          className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#14161e] border border-slate-200 dark:border-[#1f1f24] rounded-lg hover:bg-slate-200 dark:hover:bg-surface-hover transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isSaving ? 'Guardando...' : 'Agendar Reunión'}
        </button>
      </div>
    </form>
  );
}
