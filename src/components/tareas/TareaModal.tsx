import React, { useState } from 'react';
import { Tarea, EstadoTarea, PrioridadTarea, TipoTarea, Contacto, Negocio } from '../../types/crm';
import { useAuth } from '../../context/AuthContext';
import { resolveEntityLinkIds, UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';
import { parseLocalDate, toDateInputValue, sanitizeUUID } from '../../lib/utils';
import { X, CheckSquare, Calendar, User, Target, FileText } from 'lucide-react';

interface TareaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (tarea: Partial<Tarea>) => Promise<unknown>;
  initialData?: Tarea | null;
  contactos: Contacto[];
  negocios: Array<Negocio | UnifiedProyectoNegocio>;
  isSaving?: boolean;
}

function getInitialNegocioId(
  initialData: Tarea | null | undefined,
  negocios: Array<Negocio | UnifiedProyectoNegocio>
): string {
  if (!initialData) return '';
  const projId = initialData.proyecto_id;
  const negId = initialData.negocio_id;
  return (
    (projId && negocios.some(e => e.id === projId) ? projId : null) ||
    (negId && negocios.some(e => e.id === negId) ? negId : null) ||
    projId ||
    negId ||
    ''
  );
}

export function TareaModal(props: TareaModalProps) {
  if (!props.isOpen) return null;
  const key = `${props.initialData?.id ?? 'new'}:${props.initialData?.updated_at ?? ''}`;
  return (
    <TareaModalContent
      key={key}
      onClose={props.onClose}
      onSave={props.onSave}
      initialData={props.initialData}
      contactos={props.contactos}
      negocios={props.negocios}
      isSaving={props.isSaving}
    />
  );
}

function TareaModalContent({
  onClose,
  onSave,
  initialData,
  contactos,
  negocios,
  isSaving = false,
}: Omit<TareaModalProps, 'isOpen'>) {
  const { user } = useAuth();
  const [titulo, setTitulo] = useState(initialData?.titulo || '');
  const [descripcion, setDescripcion] = useState(initialData?.descripcion || '');
  const [estado, setEstado] = useState<EstadoTarea>(initialData?.estado || 'pendiente');
  const [prioridad, setPrioridad] = useState<PrioridadTarea>(initialData?.prioridad || 'media');
  const [tipoTarea, setTipoTarea] = useState<'comercial' | 'desarrollo' | 'general'>(
    initialData?.tipo_tarea || 'general'
  );
  const [fechaVencimiento, setFechaVencimiento] = useState(() =>
    initialData ? toDateInputValue(initialData.fecha_vencimiento) : ''
  );
  const [contactoId, setContactoId] = useState(initialData?.contacto_id || '');
  const [negocioId, setNegocioId] = useState(() => getInitialNegocioId(initialData, negocios));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;

    const linkIds = resolveEntityLinkIds(
      negocioId,
      negocios,
      initialData ? { negocio_id: initialData.negocio_id, proyecto_id: initialData.proyecto_id } : undefined
    );

    const parsedDue = fechaVencimiento ? parseLocalDate(fechaVencimiento) : null;
    if (parsedDue) {
      parsedDue.setHours(12, 0, 0, 0);
    }

    await onSave({
      ...(initialData?.id ? { id: initialData.id } : {}),
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      estado,
      prioridad,
      tipo_tarea: tipoTarea,
      responsable: initialData?.responsable || user?.email || null,
      responsable_id: sanitizeUUID(initialData?.responsable_id ?? user?.id),
      fecha_vencimiento: parsedDue ? parsedDue.toISOString() : null,
      contacto_id: contactoId || null,
      ...linkIds,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="w-full max-w-xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-inset/50 dark:bg-page/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-accent/10 border border-accent/20 text-accent">
              <CheckSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {initialData ? 'Editar Tarea' : 'Nueva Tarea'}
              </h2>
              <p className="text-2xs text-muted">
                {initialData
                  ? 'Actualiza los detalles, descripción y estado'
                  : 'Define las actividades y mensajes asociados a tu flujo'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="p-3.5 overflow-y-auto space-y-3 custom-scrollbar flex-1">
          {/* Titulo */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
              Título de la Tarea <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={titulo}
              onChange={e => setTitulo(e.target.value)}
              placeholder="Ej: Preparar propuesta comercial, enviar brief técnico..."
              className="w-full px-3 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white placeholder:text-faint focus:outline-hidden focus:border-accent/70"
            />
          </div>

          {/* Mensaje / Descripción adjunta */}
          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-accent" />
                Mensaje / Descripción Adjunta
              </span>
              <span className="text-2xs font-normal text-faint">
                Visible en cards y detalles
              </span>
            </label>
            <textarea
              rows={3}
              value={descripcion}
              onChange={e => setDescripcion(e.target.value)}
              placeholder="Escribe el mensaje, notas clave, requerimientos o contexto detallado para esta tarea..."
              className="w-full px-3 py-2 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white placeholder:text-faint focus:outline-hidden focus:border-accent/70 leading-relaxed resize-y min-h-[80px]"
            />
          </div>

          {/* Tipo de Tarea, Prioridad y Estado */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Tipo de Tarea
              </label>
              <select
                value={tipoTarea}
                onChange={e => setTipoTarea(e.target.value as TipoTarea)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
              >
                <option value="general">General</option>
                <option value="comercial">Comercial / Ventas</option>
                <option value="desarrollo">Desarrollo / Dev</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Prioridad
              </label>
              <select
                value={prioridad}
                onChange={e => setPrioridad(e.target.value as PrioridadTarea)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
              >
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Estado
              </label>
              <select
                value={estado}
                onChange={e => setEstado(e.target.value as EstadoTarea)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
              >
                <option value="pendiente">Pendiente</option>
                <option value="en_progreso">En Progreso</option>
                <option value="completada">Completada</option>
                <option value="cancelada">Cancelada</option>
              </select>
            </div>
          </div>

          {/* Fecha de Vencimiento */}
          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-faint" />
              Fecha Límite / Vencimiento
            </label>
            <input
              type="date"
              value={fechaVencimiento}
              onChange={e => setFechaVencimiento(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white tabular-nums focus:outline-hidden focus:border-accent/70"
            />
          </div>

          {/* Vinculación: Contacto y Negocio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-faint" />
                Contacto Asociado (Opcional)
              </label>
              <select
                value={contactoId}
                onChange={e => setContactoId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
              >
                <option value="">-- Sin contacto --</option>
                {contactos.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-faint" />
                Proyecto Asociado (Opcional)
              </label>
              <select
                value={negocioId}
                onChange={e => setNegocioId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface dark:bg-page border border-line text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
              >
                <option value="">-- Sin proyecto --</option>
                {negocios.map(n => (
                  <option key={n.id} value={n.id}>
                    {n.nombre_proyecto} ({n.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-muted hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !titulo.trim()}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer flex items-center gap-1.5"
            >
              {isSaving ? (
                <>
                  <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <span>{initialData ? 'Guardar Cambios' : 'Crear Tarea'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
