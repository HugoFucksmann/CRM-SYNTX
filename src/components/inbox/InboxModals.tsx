import React, { useMemo } from 'react';
import {
  UserPlus,
  X,
  Search,
  Code2,
  Mail,
  ChevronRight,
  Plus,
  CheckSquare,
  StickyNote,
} from 'lucide-react';
import { Contacto, Negocio, PrioridadTarea, Proyecto, TipoNota } from '../../types/crm';
import { ColorBadge } from '../shared/ColorBadge';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

type InboxEntity = UnifiedProyectoNegocio | Negocio | Proyecto;

interface InboxModalsProps {
  isContactPickerOpen: boolean;
  contactSearchQuery: string;
  filteredContactsForPicker: Contacto[];
  selectedContactoId: string | null;
  allProyectosYNegocios: InboxEntity[];
  canWrite: boolean;
  onCloseContactPicker: () => void;
  onChangeContactSearchQuery: (val: string) => void;
  onSelectContact: (c: Contacto) => void;
  onCreateContactFromPicker: () => void;
  taskModalOpen: boolean;
  taskModalData: {
    titulo: string;
    descripcion: string;
    prioridad: PrioridadTarea;
    fecha_vencimiento: string;
    mensajeId?: string;
  };
  isSavingTarea: boolean;
  activeContact: Contacto | null;
  activeProyecto: InboxEntity | null;
  onCloseTaskModal: () => void;
  onChangeTaskModalData: React.Dispatch<
    React.SetStateAction<{
      titulo: string;
      descripcion: string;
      prioridad: PrioridadTarea;
      fecha_vencimiento: string;
      mensajeId?: string;
    }>
  >;
  onSaveTaskFromMessage: (e: React.FormEvent) => void;
  noteModalOpen: boolean;
  noteModalData: {
    titulo: string;
    contenido: string;
    tipo: TipoNota;
    mensajeId?: string;
  };
  isSavingNota: boolean;
  onCloseNoteModal: () => void;
  onChangeNoteModalData: React.Dispatch<
    React.SetStateAction<{
      titulo: string;
      contenido: string;
      tipo: TipoNota;
      mensajeId?: string;
    }>
  >;
  onSaveNoteFromMessage: (e: React.FormEvent) => void;
}

export const InboxModals = React.memo(function InboxModals({
  isContactPickerOpen,
  contactSearchQuery,
  filteredContactsForPicker,
  selectedContactoId,
  allProyectosYNegocios,
  canWrite,
  onCloseContactPicker,
  onChangeContactSearchQuery,
  onSelectContact,
  onCreateContactFromPicker,
  taskModalOpen,
  taskModalData,
  isSavingTarea,
  activeContact,
  activeProyecto,
  onCloseTaskModal,
  onChangeTaskModalData,
  onSaveTaskFromMessage,
  noteModalOpen,
  noteModalData,
  isSavingNota,
  onCloseNoteModal,
  onChangeNoteModalData,
  onSaveNoteFromMessage,
}: InboxModalsProps) {
  const proyectoCountByContacto = useMemo(() => {
    const counts = new Map<string, number>();
    if (!isContactPickerOpen) return counts;
    for (const p of allProyectosYNegocios) {
      if (p.contacto_id) {
        counts.set(p.contacto_id, (counts.get(p.contacto_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [isContactPickerOpen, allProyectosYNegocios]);

  const {
    visibleItems: visibleContactsForPicker,
    visibleCount: visiblePickerCount,
    totalCount: totalPickerCount,
    hasMore: hasMorePickerContacts,
    showMore: showMorePickerContacts,
  } = useProgressiveList(filteredContactsForPicker, {
    initialLimit: 40,
    step: 40,
    resetKey: `${isContactPickerOpen}:${contactSearchQuery}`,
  });

  return (
    <>
      {isContactPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-surface border border-line dark:border-line-strong rounded-lg shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between bg-inset dark:bg-page">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-raised border border-line text-accent flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Seleccionar Destinatario</h3>
                  <p className="text-2xs text-muted">
                    Elige un cliente para redactar mensajes vinculados a sus proyectos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseContactPicker}
                className="text-faint hover:text-slate-900 dark:hover:text-white p-1.5 rounded-md hover:bg-raised cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 border-b border-line bg-inset/70 dark:bg-page">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={contactSearchQuery}
                  onChange={e => onChangeContactSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre, email o empresa..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-md bg-surface dark:bg-page border border-line dark:border-line-strong text-slate-900 dark:text-white text-xs placeholder:text-faint focus:outline-hidden focus:border-accent/70"
                />
                {contactSearchQuery && (
                  <button
                    type="button"
                    onClick={() => onChangeContactSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {filteredContactsForPicker.length === 0 ? (
                <div className="p-4 text-center space-y-2.5">
                  <p className="text-xs text-muted">No se encontraron contactos</p>
                  <button
                    type="button"
                    disabled={!canWrite}
                    title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                    onClick={onCreateContactFromPicker}
                    className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
                  >
                    + Crear Nuevo Contacto
                  </button>
                </div>
              ) : (
                <>
                  {visibleContactsForPicker.map(c => {
                    const hasEmail = Boolean(c.email);
                    const isCurrentlySelected = c.id === selectedContactoId;
                    const cProyectosCount = proyectoCountByContacto.get(c.id) ?? 0;

                    return (
                      <div
                        key={c.id}
                        className={`p-2 rounded-md border transition-colors flex items-center justify-between gap-2.5 ${
                          isCurrentlySelected
                            ? 'bg-inset border-accent/60'
                            : 'bg-surface dark:bg-page border-line hover:border-line-strong hover:bg-inset dark:hover:bg-surface-hover'
                        }`}
                      >
                        <div
                          onClick={() => onSelectContact(c)}
                          className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">{c.nombre}</span>
                              {c.empresa && (
                                <ColorBadge tone="sky" className="truncate">
                                  {c.empresa}
                                </ColorBadge>
                              )}
                              {cProyectosCount > 0 && (
                                <ColorBadge
                                  tone="accent"
                                  icon={<Code2 className="w-2.5 h-2.5" />}
                                  className="tabular-nums"
                                >
                                  {cProyectosCount} {cProyectosCount === 1 ? 'proyecto' : 'proyectos'}
                                </ColorBadge>
                              )}
                            </div>
                            <div className="text-2xs text-muted flex items-center gap-2 truncate mt-0.5">
                              {c.email && <span className="truncate">{c.email}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {hasEmail && (
                            <button
                              type="button"
                              onClick={() => onSelectContact(c)}
                              className="px-2 py-1 rounded-md bg-raised hover:bg-accent text-slate-700 dark:text-zinc-200 hover:text-white border border-line text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                              title="Redactar correo a este contacto"
                            >
                              <Mail className="w-3 h-3" />
                              <span className="hidden sm:inline">Email</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onSelectContact(c)}
                            className="p-1.5 rounded-md bg-raised dark:bg-inset text-muted hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover transition-colors cursor-pointer"
                            title="Seleccionar contacto"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <LoadMoreBar
                    compact
                    onlyWhenHasMore
                    loadedCount={visiblePickerCount}
                    totalCount={totalPickerCount}
                    hasMore={hasMorePickerContacts}
                    onLoadMore={showMorePickerContacts}
                    itemLabel="contactos"
                  />
                </>
              )}
            </div>

            <div className="px-3 py-2.5 border-t border-line bg-inset dark:bg-page flex items-center justify-between text-xs">
              <span className="text-2xs text-muted tabular-nums">
                {filteredContactsForPicker.length} contactos disponibles
              </span>
              <button
                type="button"
                disabled={!canWrite}
                title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                onClick={onCreateContactFromPicker}
                className="text-2xs font-semibold text-accent hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
              >
                <Plus className="w-3 h-3" />
                <span>Crear nuevo contacto</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-surface border border-line dark:border-line-strong rounded-lg max-w-md w-full p-3.5 shadow-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-raised border border-line text-accent">
                  <CheckSquare className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Crear Tarea desde Mensaje</h3>
              </div>
              <button
                type="button"
                onClick={onCloseTaskModal}
                className="text-faint hover:text-slate-900 dark:hover:text-white p-1 rounded-md hover:bg-raised cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSaveTaskFromMessage} className="space-y-2.5">
              <div>
                <label className="block text-2xs font-medium text-muted mb-1">Título de la Tarea *</label>
                <input
                  type="text"
                  required
                  value={taskModalData.titulo}
                  onChange={e => onChangeTaskModalData(prev => ({ ...prev, titulo: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs outline-none focus:border-accent/70"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-2xs font-medium text-muted mb-1">Prioridad</label>
                  <select
                    value={taskModalData.prioridad}
                    onChange={e => onChangeTaskModalData(prev => ({ ...prev, prioridad: e.target.value as PrioridadTarea }))}
                    className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs outline-none focus:border-accent/70"
                  >
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-2xs font-medium text-muted mb-1">Vencimiento</label>
                  <input
                    type="date"
                    value={taskModalData.fecha_vencimiento}
                    onChange={e => onChangeTaskModalData(prev => ({ ...prev, fecha_vencimiento: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs tabular-nums outline-none focus:border-accent/70"
                  />
                </div>
              </div>

              <div>
                <label className="block text-2xs font-medium text-muted mb-1">Detalles / Contexto</label>
                <textarea
                  rows={3}
                  value={taskModalData.descripcion}
                  onChange={e => onChangeTaskModalData(prev => ({ ...prev, descripcion: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs outline-none focus:border-accent/70"
                />
              </div>

              {activeContact && (
                <div className="p-2 rounded-md bg-raised dark:bg-inset border border-line text-2xs text-muted">
                  <span>Asociada a: </span>
                  <span className="font-semibold text-slate-900 dark:text-white">{activeContact.nombre}</span>
                  {activeProyecto && <span> • Proyecto: {activeProyecto.nombre_proyecto}</span>}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={onCloseTaskModal}
                  className="px-3 py-1.5 rounded-md bg-raised hover:bg-surface-hover border border-line text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingTarea}
                  className="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isSavingTarea ? 'Guardando...' : 'Crear Tarea'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-surface border border-line dark:border-line-strong rounded-lg max-w-md w-full p-3.5 shadow-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-500">
                  <StickyNote className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Guardar Nota de Actividad</h3>
              </div>
              <button
                type="button"
                onClick={onCloseNoteModal}
                className="text-faint hover:text-slate-900 dark:hover:text-white p-1 rounded-md hover:bg-raised cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSaveNoteFromMessage} className="space-y-2.5">
              <div>
                <label className="block text-2xs font-medium text-muted mb-1">Título de la Nota *</label>
                <input
                  type="text"
                  required
                  value={noteModalData.titulo}
                  onChange={e => onChangeNoteModalData(prev => ({ ...prev, titulo: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs outline-none focus:border-accent/70"
                />
              </div>

              <div>
                <label className="block text-2xs font-medium text-muted mb-1">Tipo de Actividad</label>
                <select
                  value={noteModalData.tipo}
                  onChange={e => onChangeNoteModalData(prev => ({ ...prev, tipo: e.target.value as TipoNota }))}
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs outline-none focus:border-accent/70"
                >
                  <option value="nota">Nota Interna</option>
                  <option value="llamada">Llamada telefónica</option>
                  <option value="seguimiento">Seguimiento</option>
                </select>
              </div>

              <div>
                <label className="block text-2xs font-medium text-muted mb-1">Contenido *</label>
                <textarea
                  rows={4}
                  required
                  value={noteModalData.contenido}
                  onChange={e => onChangeNoteModalData(prev => ({ ...prev, contenido: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-xs outline-none focus:border-accent/70"
                />
              </div>

              {activeContact && (
                <div className="p-2 rounded-md bg-raised dark:bg-inset border border-line text-2xs text-muted">
                  <span>Guardar en historial de: </span>
                  <span className="font-semibold text-slate-900 dark:text-white">{activeContact.nombre}</span>
                  {activeProyecto && <span> • {activeProyecto.nombre_proyecto}</span>}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={onCloseNoteModal}
                  className="px-3 py-1.5 rounded-md bg-raised hover:bg-surface-hover border border-line text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingNota}
                  className="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isSavingNota ? 'Guardando...' : 'Guardar Nota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
});
