import React, { useState } from 'react';
import { useTareas } from '../../../hooks/useTareas';
import { useContactos } from '../../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../../hooks/useUnifiedProyectos';
import { usePerfiles } from '../../../hooks/usePerfiles';
import { useAuth } from '../../../context/AuthContext';
import { sanitizeUUID, parseLocalDate } from '../../../lib/utils';
import { EstadoTarea, PrioridadTarea } from '../../../types/crm';

interface QuickCreateTaskFormProps {
  onClose: () => void;
  defaultContactId?: string;
  defaultDealId?: string;
}

export function QuickCreateTaskForm({
  onClose,
  defaultContactId,
  defaultDealId,
}: QuickCreateTaskFormProps) {
  const { user } = useAuth();
  const { saveTarea, isSaving } = useTareas();
  const { contactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();
  const { perfiles, isLoading: isLoadingPerfiles, isError: isErrorPerfiles } = usePerfiles();

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [contactoId, setContactoId] = useState(defaultContactId || '');
  const [negocioId, setNegocioId] = useState(defaultDealId || '');
  const [estado] = useState<EstadoTarea>('pendiente');
  const [prioridad, setPrioridad] = useState<PrioridadTarea>('media');
  const [responsableKey, setResponsableKey] = useState('');
  const [vencimiento, setVencimiento] = useState('');

  const defaultResponsableKey =
    perfiles.find(p => p.id === user?.id)?.id ||
    perfiles[0]?.id ||
    user?.id ||
    '';
  const effectiveResponsableKey = responsableKey || defaultResponsableKey;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    const selectedPerfil = perfiles.find(p => p.id === effectiveResponsableKey);
    const resolvedRespId = selectedPerfil
      ? sanitizeUUID(selectedPerfil.id)
      : sanitizeUUID(effectiveResponsableKey);
    const resolvedRespNombre = selectedPerfil
      ? selectedPerfil.nombre_completo || selectedPerfil.email
      : effectiveResponsableKey && effectiveResponsableKey === user?.id
      ? user.email || null
      : null;

    const linkIds = resolveEntityLinkIds(negocioId, allProyectosYNegocios);
    const parsedDue = vencimiento ? parseLocalDate(vencimiento) : null;
    if (parsedDue) {
      parsedDue.setHours(12, 0, 0, 0);
    }
    await saveTarea({
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || null,
      contacto_id: contactoId || null,
      ...linkIds,
      estado,
      prioridad,
      responsable: resolvedRespNombre,
      responsable_id: resolvedRespId,
      responsable_nombre: resolvedRespNombre,
      fecha_vencimiento: parsedDue ? parsedDue.toISOString() : null,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-4">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
        Nueva Tarea
      </h3>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
          Título de la tarea *
        </label>
        <input
          type="text"
          required
          value={titulo}
          onChange={e => setTitulo(e.target.value)}
          placeholder="Ej. Enviar propuesta presupuestaria revisada"
          className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
            Prioridad
          </label>
          <select
            value={prioridad}
            onChange={e => setPrioridad(e.target.value as PrioridadTarea)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
          >
            <option value="baja">Baja</option>
            <option value="media">Media</option>
            <option value="alta">Alta</option>
            <option value="urgente">Urgente 🔥</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
            Fecha Vencimiento
          </label>
          <input
            type="date"
            value={vencimiento}
            onChange={e => setVencimiento(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
          />
        </div>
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
            Proyecto Asociado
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
          Responsable Asignado
        </label>
        <select
          value={effectiveResponsableKey}
          onChange={e => setResponsableKey(e.target.value)}
          disabled={isLoadingPerfiles}
          className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500] disabled:opacity-60"
        >
          {isLoadingPerfiles ? (
            <option value="">Cargando responsables...</option>
          ) : (
            <>
              <option value="">-- Sin responsable --</option>
              {perfiles.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombre_completo || p.email} ({p.rol || 'agent'}){p.id === user?.id ? ' • Tú' : ''}
                </option>
              ))}
              {perfiles.length === 0 && user?.id && (
                <option value={user.id}>
                  {user.email || 'Usuario actual'} (Tú)
                </option>
              )}
            </>
          )}
        </select>
        {isErrorPerfiles && (
          <p className="mt-1 text-2xs text-amber-600 dark:text-amber-400">
            No se pudieron cargar perfiles; se usará tu usuario o sin asignar.
          </p>
        )}
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
          Descripción / Instrucciones
        </label>
        <textarea
          rows={2}
          value={descripcion}
          onChange={e => setDescripcion(e.target.value)}
          placeholder="Detalles sobre lo que se debe hacer..."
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
          {isSaving ? 'Guardando...' : 'Crear Tarea'}
        </button>
      </div>
    </form>
  );
}
