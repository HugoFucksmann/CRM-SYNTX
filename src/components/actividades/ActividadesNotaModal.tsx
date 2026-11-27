import React from 'react';
import { FileText, Phone, CheckCircle2, PhoneOutgoing, PhoneIncoming } from 'lucide-react';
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
      <div className="w-full max-w-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl shadow-2xl overflow-hidden p-5">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1f1f24] pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingNota ? 'Editar Nota / Minuta' : 'Registrar Nota o Minuta de Llamada'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
            >
              ✕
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
                className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
                  formTipo === 'nota'
                    ? 'bg-[#ff5500]/10 border-[#ff5500] text-[#ff5500]'
                    : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>Nota</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTipo('llamada')}
                className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
                  formTipo === 'llamada'
                    ? 'bg-purple-500/10 border-purple-500 text-purple-500'
                    : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
                }`}
              >
                <Phone className="w-3 h-3" />
                <span>Llamada</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTipo('seguimiento')}
                className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
                  formTipo === 'seguimiento'
                    ? 'bg-emerald-500/10 border-emerald-500 text-emerald-500'
                    : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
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
                  className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                    formDireccion === 'saliente'
                      ? 'bg-purple-500/15 border-purple-500 text-purple-600 dark:text-purple-300'
                      : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <PhoneOutgoing className="w-3 h-3" />
                  <span>Saliente</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDireccion('entrante')}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                    formDireccion === 'entrante'
                      ? 'bg-purple-500/15 border-purple-500 text-purple-600 dark:text-purple-300'
                      : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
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
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                Cliente / Contacto
              </label>
              <select
                value={formContactoId}
                onChange={e => onChangeContactoId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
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
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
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
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 bg-slate-100 dark:bg-[#14161e] rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
