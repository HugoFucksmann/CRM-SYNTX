import React, { useState } from 'react';
import { Plantilla, CategoriaPlantilla, CanalMensaje } from '../../types/crm';
import { X, Sparkles, Wand2, Eye } from 'lucide-react';

interface PlantillaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (plantilla: Partial<Plantilla>) => Promise<unknown>;
  initialData?: Plantilla | null;
  isSaving?: boolean;
  /** Abre la vista previa del mail con el borrador actual (sin guardar). */
  onPreview?: (draft: { titulo: string; asunto: string; cuerpo: string }) => void;
}

const CATEGORIAS: { id: CategoriaPlantilla; label: string }[] = [
  { id: 'propuesta', label: 'Propuesta / Comercial' },
  { id: 'reunion', label: 'Reunión / Cal.com' },
  { id: 'seguimiento', label: 'Seguimiento' },
  { id: 'cierre', label: 'Cierre de Venta' },
  { id: 'email', label: 'Email Formal' },
  { id: 'soporte', label: 'Brief / Soporte' },
];

const CANALES: { id: CanalMensaje | 'general'; label: string }[] = [
  { id: 'general', label: 'General / Todos' },
  { id: 'email', label: 'Email (Resend)' },
];

const VARIABLES_DISPONIBLES = [
  { tag: '{{nombre}}', desc: 'Nombre del contacto' },
  { tag: '{{empresa}}', desc: 'Empresa o marca' },
  { tag: '{{proyecto}}', desc: 'Nombre del proyecto' },
  { tag: '{{calcom_link}}', desc: 'Link de Cal.com' },
  { tag: '{{link_reunion}}', desc: 'Link sala de Meet' },
  { tag: '{{storage_link}}', desc: 'Enlace a Supabase Storage' },
  { tag: '{{email}}', desc: 'Correo electrónico' },
  { tag: '{{fecha}}', desc: 'Fecha actual' },
];

export function PlantillaModal({ isOpen, onClose, onSave, initialData, isSaving, onPreview }: PlantillaModalProps) {
  if (!isOpen) return null;
  const key = `${initialData?.id ?? 'new'}:${initialData?.updated_at ?? ''}`;
  return (
    <PlantillaModalContent
      key={key}
      onClose={onClose}
      onSave={onSave}
      initialData={initialData}
      isSaving={isSaving}
      onPreview={onPreview}
    />
  );
}

function PlantillaModalContent({
  onClose,
  onSave,
  initialData,
  isSaving,
  onPreview,
}: Omit<PlantillaModalProps, 'isOpen'>) {
  const [titulo, setTitulo] = useState(initialData?.titulo || '');
  const [categoria, setCategoria] = useState<CategoriaPlantilla>(
    (initialData?.categoria as CategoriaPlantilla) || 'propuesta'
  );
  const [canal, setCanal] = useState<CanalMensaje | 'general'>(
    (initialData?.canal as CanalMensaje | 'general') || 'general'
  );
  const [atajo, setAtajo] = useState(initialData?.atajo || '');
  const [asunto, setAsunto] = useState(initialData?.asunto || '');
  const [contenido, setContenido] = useState(initialData?.contenido || '');

  const handleInsertVariable = (variableTag: string) => {
    setContenido(prev => prev + ' ' + variableTag);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !contenido.trim()) return;

    try {
      await onSave({
        id: initialData?.id,
        titulo: titulo.trim(),
        categoria,
        canal,
        atajo: atajo.trim() ? (atajo.startsWith('/') ? atajo.trim() : `/${atajo.trim()}`) : undefined,
        asunto: canal === 'email' || canal === 'general' ? asunto.trim() : undefined,
        contenido: contenido.trim(),
      });

      onClose();
    } catch {
      // Error toast handled by usePlantillas mutation
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        id="plantilla-modal-dialog"
        className="w-full max-w-2xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#222227] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-[#222227] flex items-center justify-between bg-slate-50 dark:bg-[#0b0b0d]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#ff5500]/15 flex items-center justify-center border border-[#ff5500]/30 text-[#ff5500]">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {initialData ? 'Editar Plantilla de Respuesta' : 'Nueva Plantilla / Snippet'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Automatiza respuestas comerciales para Email y seguimiento de proyectos.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Título de la Plantilla <span className="text-[#ff5500]">*</span>
            </label>
            <input
              type="text"
              required
              value={titulo}
              onChange={e => setTitulo(e.target.value)}
              placeholder="Ej: Presentación Pitch Desarrollo Web o Link Cal.com"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Categoría</label>
              <select
                value={categoria}
                onChange={e => setCategoria(e.target.value as CategoriaPlantilla)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-[#ff5500]"
              >
                {CATEGORIAS.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Canal de Uso</label>
              <select
                value={canal}
                onChange={e => setCanal(e.target.value as CanalMensaje | 'general')}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-[#ff5500]"
              >
                {CANALES.map(ch => (
                  <option key={ch.id} value={ch.id}>
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Atajo rápido <span className="text-slate-400 dark:text-zinc-500 ">(opcional)</span>
              </label>
              <input
                type="text"
                value={atajo}
                onChange={e => setAtajo(e.target.value)}
                placeholder="/intro o /calcom"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>
          </div>

          {/* Asunto (para correos) */}
          {(canal === 'email' || canal === 'general') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Asunto del Correo <span className="text-slate-400 dark:text-zinc-500 ">(admite variables)</span>
              </label>
              <input
                type="text"
                value={asunto}
                onChange={e => setAsunto(e.target.value)}
                placeholder="Ej: Propuesta Técnica y Presupuesto: {{proyecto}} - SYNTX"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>
          )}

          {/* Variable quick insertion chips */}
          <div className="bg-slate-50 dark:bg-[#12141c] p-2.5 rounded-lg border border-slate-200 dark:border-[#1d202b]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#ff5500]" />
              <span>Variables dinámicas disponibles (clic para insertar):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {VARIABLES_DISPONIBLES.map(v => (
                <button
                  key={v.tag}
                  type="button"
                  onClick={() => handleInsertVariable(v.tag)}
                  className="px-2 py-1 bg-white dark:bg-[#1b1b20] hover:bg-[#ff5500]/15 hover:text-[#ff5500] hover:border-[#ff5500]/40 border border-slate-200 dark:border-[#282d3c] rounded text-2xs text-slate-700 dark:text-zinc-300 transition-all flex items-center gap-1 cursor-pointer"
                  title={v.desc}
                >
                  <span>{v.tag}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Contenido */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Cuerpo del Mensaje <span className="text-[#ff5500]">*</span>
              </label>
              <span className="text-2xs text-slate-400 dark:text-zinc-500">
                {contenido.length} caracteres
              </span>
            </div>
            <textarea
              required
              rows={7}
              value={contenido}
              onChange={e => setContenido(e.target.value)}
              placeholder="Hola {{nombre}}, te escribo desde SYNTX para compartirte..."
              className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500] resize-y font-sans leading-relaxed"
            />
          </div>

          {/* Footer actions */}
          <div className="pt-2 border-t border-slate-200 dark:border-[#222227] flex items-center justify-end gap-2">
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview({ titulo, asunto, cuerpo: contenido })}
                disabled={!contenido.trim()}
                title="Ver cómo queda este borrador en el mail"
                className="mr-auto px-3 py-2 rounded-lg bg-[#ff5500]/10 hover:bg-[#ff5500] text-[#ff5500] hover:text-white border border-[#ff5500]/30 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Vista previa del mail</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !titulo.trim() || !contenido.trim()}
              className="px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? 'Guardando...' : initialData ? 'Actualizar Plantilla' : 'Crear Plantilla'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
