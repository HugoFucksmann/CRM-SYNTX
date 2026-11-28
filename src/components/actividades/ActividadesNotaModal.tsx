import React from 'react';
import { FileText, Phone, CheckCircle2, PhoneOutgoing, PhoneIncoming, X } from 'lucide-react';
import { Contacto, Nota, TipoNota } from '../../types/crm';
import { TimelineEntity } from './timelineBuilder';

interface ActividadesNotaModalProps {
  isOpen: boolean;
  editingNota: Nota | null;
  formTipo: TipoNota;
  formDireccion: 'entrante' | 'saliente';
  formTitulo: string;
  formDescripcion: string;
  formContactoId: string;
  formNegocioId: string;
  activeContactos: Contacto[];
  allProyectosYNegocios: TimelineEntity[];
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onChangeTipo: (tipo: TipoNota) => void;
  onChangeDireccion: (dir: 'entrante' | 'saliente') => void;
  onChangeTitulo: (val: string) => void;
  onChangeDescripcion: (val: string) => void;
  onChangeContactoId: (val: string) => void;
  onChangeNegocioId: (val: string) => void;
}

export function ActividadesNotaModal({
  isOpen,
  editingNota,
  formTipo,
  formDireccion,
  formTitulo,
  formDescripcion,
  formContactoId,
  formNegocioId,
  activeContactos,
  allProyectosYNegocios,
  isSaving,
  onClose,
  onSubmit,
  onChangeTipo,
  onChangeDireccion,
  onChangeTitulo,
  onChangeDescripcion,
  onChangeContactoId,
  onChangeNegocioId,
}: ActividadesNotaModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-surface border border-line rounded-lg shadow-xl overflow-hidden p-3.5">
        <form onSubmit={onSubmit} className="space-y-2.5">
          <div className="flex items-center justify-between border-b border-line pb-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {editingNota ? 'Editar Nota / Minuta' : 'Registrar Nota o Minuta de Llamada'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-white hover:bg-raised cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
              Tipo de registro
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onChangeTipo('nota')}
                className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  formTipo === 'nota'
                    ? 'bg-accent/10 border-accent/60 text-accent'
                    : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>Nota</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTipo('llamada')}
                className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  formTipo === 'llamada'
                    ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-400'
                    : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Phone className="w-3 h-3" />
                <span>Llamada</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTipo('seguimiento')}
                className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  formTipo === 'seguimiento'
                    ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                    : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Seguimiento</span>
              </button>
            </div>
          </div>

          {formTipo === 'llamada' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Dirección de la llamada
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeDireccion('saliente')}
                  className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formDireccion === 'saliente'
                      ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                      : 'border-line text-muted'
                  }`}
                >
                  <PhoneOutgoing className="w-3 h-3" />
                  <span>Saliente</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDireccion('entrante')}
                  className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formDireccion === 'entrante'
                      ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                      : 'border-line text-muted'
                  }`}
                >
                  <PhoneIncoming className="w-3 h-3" />
                  <span>Entrante</span>
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
              Título / Asunto *
            </label>
            <input
              type="text"
              required
              value={formTitulo}
              onChange={e => onChangeTitulo(e.target.value)}
              placeholder="Ej. Resumen de llamada telefónica o minuta técnica"
              className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Cliente / Contacto
              </label>
              <select
                value={formContactoId}
                onChange={e => onChangeContactoId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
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
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Proyecto
              </label>
              <select
                value={formNegocioId}
                onChange={e => onChangeNegocioId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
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
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
              Contenido / Acuerdos
            </label>
            <textarea
              rows={4}
              value={formDescripcion}
              onChange={e => onChangeDescripcion(e.target.value)}
              placeholder="Detalles, apuntes o conclusiones clave..."
              className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-muted hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset rounded-md cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md cursor-pointer disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
