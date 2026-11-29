import React, { useState } from 'react';
import { FileText, Phone, CheckCircle2, PhoneOutgoing, PhoneIncoming, X } from 'lucide-react';
import { Contacto, Nota, TipoNota } from '../../types/crm';
import { TimelineEntity } from './timelineBuilder';

export interface ActividadesNotaFormValues {
  tipo: TipoNota;
  direccion: 'entrante' | 'saliente';
  titulo: string;
  descripcion: string;
  contactoId: string;
  negocioId: string;
}

interface ActividadesNotaModalProps {
  isOpen: boolean;
  editingNota: Nota | null;
  initialTipo?: TipoNota;
  activeContactos: Contacto[];
  allProyectosYNegocios: TimelineEntity[];
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: ActividadesNotaFormValues) => void | Promise<void>;
}

const FIELD_CLASS =
  'w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70';

function resolveInitialNegocioId(editingNota: Nota | null, allProyectosYNegocios: TimelineEntity[]): string {
  if (!editingNota) return '';
  const projId = editingNota.proyecto_id;
  const negId = editingNota.negocio_id;
  return (
    (projId && allProyectosYNegocios.some(e => e.id === projId) ? projId : null) ||
    (negId && allProyectosYNegocios.some(e => e.id === negId) ? negId : null) ||
    projId ||
    negId ||
    ''
  );
}

export function ActividadesNotaModal({
  isOpen,
  editingNota,
  initialTipo = 'nota',
  activeContactos,
  allProyectosYNegocios,
  isSaving,
  onClose,
  onSubmit,
}: ActividadesNotaModalProps) {
  const [formTipo, setFormTipo] = useState<TipoNota>(
    () => (editingNota?.tipo as TipoNota) || initialTipo
  );
  const [formDireccion, setFormDireccion] = useState<'entrante' | 'saliente'>(() =>
    editingNota?.direccion === 'entrante' || editingNota?.direccion === 'inbound'
      ? 'entrante'
      : 'saliente'
  );
  const [formTitulo, setFormTitulo] = useState(() => editingNota?.titulo || '');
  const [formDescripcion, setFormDescripcion] = useState(() => editingNota?.descripcion || '');
  const [formContactoId, setFormContactoId] = useState(() => editingNota?.contacto_id || '');
  const [formNegocioId, setFormNegocioId] = useState(() =>
    resolveInitialNegocioId(editingNota, allProyectosYNegocios)
  );

  if (!isOpen) return null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitulo.trim()) return;
    void onSubmit({
      tipo: formTipo,
      direccion: formDireccion,
      titulo: formTitulo,
      descripcion: formDescripcion,
      contactoId: formContactoId,
      negocioId: formNegocioId,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 flex items-center justify-between border-b border-line bg-inset/50 shrink-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {editingNota ? 'Editar Nota / Minuta' : 'Registrar Nota o Minuta de Llamada'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-faint hover:text-slate-700 dark:hover:text-white hover:bg-raised cursor-pointer transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Tipo de registro
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormTipo('nota')}
                  className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formTipo === 'nota'
                      ? 'bg-accent/10 border-accent/60 text-accent'
                      : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Nota</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormTipo('llamada')}
                  className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formTipo === 'llamada'
                      ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-400'
                      : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  <span>Llamada</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormTipo('seguimiento')}
                  className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formTipo === 'seguimiento'
                      ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                      : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Seguimiento</span>
                </button>
              </div>
            </div>

            {formTipo === 'llamada' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Dirección de la llamada
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormDireccion('saliente')}
                    className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formDireccion === 'saliente'
                        ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                        : 'border-line text-muted'
                    }`}
                  >
                    <PhoneOutgoing className="w-4 h-4" />
                    <span>Saliente</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormDireccion('entrante')}
                    className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formDireccion === 'entrante'
                        ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                        : 'border-line text-muted'
                    }`}
                  >
                    <PhoneIncoming className="w-4 h-4" />
                    <span>Entrante</span>
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Título / Asunto *
              </label>
              <input
                type="text"
                required
                value={formTitulo}
                onChange={e => setFormTitulo(e.target.value)}
                placeholder="Ej. Resumen de llamada telefónica o minuta técnica"
                className={FIELD_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Cliente / Contacto
                </label>
                <select
                  value={formContactoId}
                  onChange={e => setFormContactoId(e.target.value)}
                  className={FIELD_CLASS}
                >
                  <option value="">-- General (Sin contacto) --</option>
                  {activeContactos.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Proyecto
                </label>
                <select
                  value={formNegocioId}
                  onChange={e => setFormNegocioId(e.target.value)}
                  className={FIELD_CLASS}
                >
                  <option value="">-- Sin proyecto --</option>
                  {allProyectosYNegocios.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nombre_proyecto} {p.pipeline === 'desarrollo' ? '(Dev)' : '(Ventas)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Contenido / Acuerdos
              </label>
              <textarea
                rows={5}
                value={formDescripcion}
                onChange={e => setFormDescripcion(e.target.value)}
                placeholder="Detalles, apuntes o conclusiones clave..."
                className={`${FIELD_CLASS} leading-relaxed resize-y`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 px-6 py-3.5 border-t border-line bg-inset/40 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-muted hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset rounded-md cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-md cursor-pointer disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
