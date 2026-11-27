import React from 'react';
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
import { getAvatarColor, getInitials } from '../../lib/utils';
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

export function InboxModals({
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
  return (
    <>
      {isContactPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0e1017] border border-slate-200 dark:border-[#26262c] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between bg-slate-50 dark:bg-[#0b0b0d]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#ff5500]/15 text-[#ff5500] flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Seleccionar Destinatario</h3>
                  <p className="text-2xs text-slate-500 dark:text-zinc-400">
                    Elige un cliente para redactar mensajes vinculados a sus proyectos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseContactPicker}
                className="text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 dark:border-[#1f1f24] bg-slate-50/70 dark:bg-[#0b0d13]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={contactSearchQuery}
                  onChange={e => onChangeContactSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre, email o empresa..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-hidden focus:border-[#ff5500]"
                />
                {contactSearchQuery && (
                  <button
                    type="button"
                    onClick={() => onChangeContactSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
              {filteredContactsForPicker.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-xs text-slate-400 dark:text-zinc-500 ">No se encontraron contactos</p>
                  <button
                    type="button"
                    disabled={!canWrite}
                    title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                    onClick={onCreateContactFromPicker}
                    className="px-3.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#ff5500]"
                  >
                    + Crear Nuevo Contacto
                  </button>
                </div>
              ) : (
                filteredContactsForPicker.map(c => {
                  const hasEmail = Boolean(c.email);
                  const isCurrentlySelected = c.id === selectedContactoId;
                  const cProyectos = allProyectosYNegocios.filter(p => p.contacto_id === c.id);

                  return (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrentlySelected
                          ? 'bg-orange-50 dark:bg-[#18181c] border-[#ff5500] shadow-xs'
                          : 'bg-white dark:bg-[#0b0b0d] border-slate-200 dark:border-[#1a1c26] hover:border-slate-300 dark:hover:border-[#2a2f42] hover:bg-slate-50 dark:hover:bg-surface-hover'
                      }`}
                    >
                      <div
                        onClick={() => onSelectContact(c)}
                        className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                      >
                        <div
                          className={`w-9 h-9 rounded-lg bg-gradient-to-tr ${getAvatarColor(
                            c.nombre
                          )} flex items-center justify-center text-white text-xs font-bold shrink-0`}
                        >
                          {getInitials(c.nombre)}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{c.nombre}</span>
                            {c.empresa && (
                              <span className="text-2xs text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-[#18181c] px-1.5 py-0.5 rounded border border-slate-200 dark:border-[#1f1f24] truncate">
                                {c.empresa}
                              </span>
                            )}
                            {cProyectos.length > 0 && (
                              <span className="text-2xs text-[#ff5500] bg-[#ff5500]/10 px-1 py-0.5 rounded font-semibold flex items-center gap-0.5">
                                <Code2 className="w-2.5 h-2.5" />
                                <span>{cProyectos.length} {cProyectos.length === 1 ? 'proyecto' : 'proyectos'}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-2xs text-slate-500 dark:text-zinc-400 flex items-center gap-2 truncate mt-0.5 ">
                            {c.email && <span className="truncate">{c.email}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasEmail && (
                          <button
                            type="button"
                            onClick={() => onSelectContact(c)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#ff5500]/15 hover:bg-[#ff5500] text-[#ff5500] hover:text-white border border-[#ff5500]/30 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                            title="Redactar correo a este contacto"
                          >
                            <Mail className="w-3 h-3" />
                            <span className="hidden sm:inline">Email</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectContact(c)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-surface-hover transition-colors cursor-pointer"
                          title="Seleccionar contacto"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 border-t border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#0b0b0d] flex items-center justify-between text-xs">
              <span className="text-2xs text-slate-400 dark:text-zinc-500">
                {filteredContactsForPicker.length} contactos disponibles
              </span>
              <button
                type="button"
                disabled={!canWrite}
                title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                onClick={onCreateContactFromPicker}
                className="text-2xs font-bold text-[#ff5500] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
              >
                <Plus className="w-3 h-3" />
                <span>Crear nuevo contacto</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-100">
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#1f1f24]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-[#ff5500]/10 text-[#ff5500]">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Crear Tarea desde Mensaje</h3>
              </div>
              <button
                type="button"
                onClick={onCloseTaskModal}
                className="text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSaveTaskFromMessage} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Título de la Tarea *</label>
                <input
                  type="text"
                  required
                  value={taskModalData.titulo}
                  onChange={e => onChangeTaskModalData(prev => ({ ...prev, titulo: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Prioridad</label>
                  <select
                    value={taskModalData.prioridad}
                    onChange={e => onChangeTaskModalData(prev => ({ ...prev, prioridad: e.target.value as PrioridadTarea }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                  >
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Vencimiento</label>
                  <input
                    type="date"
                    value={taskModalData.fecha_vencimiento}
                    onChange={e => onChangeTaskModalData(prev => ({ ...prev, fecha_vencimiento: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Detalles / Contexto</label>
                <textarea
                  rows={3}
                  value={taskModalData.descripcion}
                  onChange={e => onChangeTaskModalData(prev => ({ ...prev, descripcion: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                />
              </div>

              {activeContact && (
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#18181c] text-2xs text-slate-600 dark:text-zinc-400">
                  <span>Asociada a: </span>
                  <span className="font-bold text-slate-900 dark:text-white">{activeContact.nombre}</span>
                  {activeProyecto && <span> • Proyecto: {activeProyecto.nombre_proyecto}</span>}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1f1f24]">
                <button
                  type="button"
                  onClick={onCloseTaskModal}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#282d40] text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingTarea}
                  className="px-4 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {isSavingTarea ? 'Guardando...' : 'Crear Tarea'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-100">
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#26262c] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#1f1f24]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
                  <StickyNote className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Guardar Nota de Actividad</h3>
              </div>
              <button
                type="button"
                onClick={onCloseNoteModal}
                className="text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSaveNoteFromMessage} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Título de la Nota *</label>
                <input
                  type="text"
                  required
                  value={noteModalData.titulo}
                  onChange={e => onChangeNoteModalData(prev => ({ ...prev, titulo: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Tipo de Actividad</label>
                <select
                  value={noteModalData.tipo}
                  onChange={e => onChangeNoteModalData(prev => ({ ...prev, tipo: e.target.value as TipoNota }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                >
                  <option value="nota">Nota Interna</option>
                  <option value="llamada">Llamada telefónica</option>
                  <option value="seguimiento">Seguimiento</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">Contenido *</label>
                <textarea
                  rows={4}
                  required
                  value={noteModalData.contenido}
                  onChange={e => onChangeNoteModalData(prev => ({ ...prev, contenido: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs outline-none focus:border-[#ff5500]"
                />
              </div>

              {activeContact && (
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#18181c] text-2xs text-slate-600 dark:text-zinc-400">
                  <span>Guardar en historial de: </span>
                  <span className="font-bold text-slate-900 dark:text-white">{activeContact.nombre}</span>
                  {activeProyecto && <span> • {activeProyecto.nombre_proyecto}</span>}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1f1f24]">
                <button
                  type="button"
                  onClick={onCloseNoteModal}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#282d40] text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingNota}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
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
}
