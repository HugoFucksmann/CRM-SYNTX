import React, { useState, useRef, useEffect } from 'react';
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
  const { saveTarea, isSaving } = useTareas({ enabled: false });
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
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
    try {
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
          Nueva Tarea
        </h3>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Título de la tarea *
          </label>
          <input
            type="text"
            required
            value={titulo}
            onChange={e => setTitulo(e.target.value)}
            placeholder="Ej. Enviar propuesta presupuestaria revisada"
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Prioridad
            </label>
            <select
              value={prioridad}
              onChange={e => setPrioridad(e.target.value as PrioridadTarea)}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
            >
              <option value="baja">Baja</option>
              <option value="media">Media</option>
              <option value="alta">Alta</option>
              <option value="urgente">Urgente</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Fecha Vencimiento
            </label>
            <input
              type="date"
              value={vencimiento}
              onChange={e => setVencimiento(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm tabular-nums focus:outline-hidden focus:border-accent/70"
            />
          </div>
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
              Proyecto Asociado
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
            Responsable Asignado
          </label>
          <select
            value={effectiveResponsableKey}
            onChange={e => setResponsableKey(e.target.value)}
            disabled={isLoadingPerfiles}
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70 disabled:opacity-60"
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
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              No se pudieron cargar perfiles; se usará tu usuario o sin asignar.
            </p>
          )}
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Descripción / Instrucciones
          </label>
          <textarea
            rows={3}
            value={descripcion}
            onChange={e => setDescripcion(e.target.value)}
            placeholder="Detalles sobre lo que se debe hacer..."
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
          {isSaving ? 'Guardando...' : 'Crear Tarea'}
        </button>
      </div>
    </form>
  );
}
