import React, { useState, useCallback } from 'react';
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

export const PlantillaModal = React.memo(function PlantillaModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  isSaving,
  onPreview,
}: PlantillaModalProps) {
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
});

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

  const handleInsertVariable = useCallback((variableTag: string) => {
    setContenido(prev => prev + ' ' + variableTag);
  }, []);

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

  const fieldClass =
    'w-full px-3.5 py-2.5 rounded-md bg-inset border border-line-strong text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div
        id="plantilla-modal-dialog"
        className="w-full max-w-3xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-inset shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-accent/10 flex items-center justify-center border border-accent/25 text-accent shrink-0">
              <Wand2 className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {initialData ? 'Editar Plantilla de Respuesta' : 'Nueva Plantilla / Snippet'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Automatiza respuestas comerciales para Email y seguimiento de proyectos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Título de la Plantilla <span className="text-accent">*</span>
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={e => setTitulo(e.target.value)}
                placeholder="Ej: Presentación Pitch Desarrollo Web o Link Cal.com"
                className={fieldClass}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Categoría</label>
                <select
                  value={categoria}
                  onChange={e => setCategoria(e.target.value as CategoriaPlantilla)}
                  className={fieldClass}
                >
                  {CATEGORIAS.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Canal de Uso</label>
                <select
                  value={canal}
                  onChange={e => setCanal(e.target.value as CanalMensaje | 'general')}
                  className={fieldClass}
                >
                  {CANALES.map(ch => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Atajo rápido <span className="text-slate-400 dark:text-muted">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={atajo}
                  onChange={e => setAtajo(e.target.value)}
                  placeholder="/intro o /calcom"
                  className={`${fieldClass} font-mono`}
                />
              </div>
            </div>

            {/* Asunto (para correos) */}
            {(canal === 'email' || canal === 'general') && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Asunto del Correo <span className="text-slate-400 dark:text-muted">(admite variables)</span>
                </label>
                <input
                  type="text"
                  value={asunto}
                  onChange={e => setAsunto(e.target.value)}
                  placeholder="Ej: Propuesta Técnica y Presupuesto: {{proyecto}} - SYNTX"
                  className={fieldClass}
                />
              </div>
            )}

            {/* Variable quick insertion chips */}
            <div className="pt-2 border-t border-line">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-accent" />
                <span>Variables dinámicas disponibles (clic para insertar):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VARIABLES_DISPONIBLES.map(v => (
                  <button
                    key={v.tag}
                    type="button"
                    onClick={() => handleInsertVariable(v.tag)}
                    className="px-2.5 py-1 bg-inset hover:bg-accent/10 hover:text-accent hover:border-accent/40 border border-line rounded text-xs font-mono text-slate-700 dark:text-zinc-300 transition-colors flex items-center gap-1 cursor-pointer"
                    title={v.desc}
                  >
                    <span>{v.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Contenido */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Cuerpo del Mensaje <span className="text-accent">*</span>
                </label>
                <span className="text-2xs text-slate-400 dark:text-muted tabular-nums">
                  {contenido.length} caracteres
                </span>
              </div>
              <textarea
                required
                rows={8}
                value={contenido}
                onChange={e => setContenido(e.target.value)}
                placeholder="Hola {{nombre}}, te escribo desde SYNTX para compartirte..."
                className={`${fieldClass} resize-y font-sans leading-relaxed`}
              />
            </div>
          </div>

          {/* Footer actions */}
          <div className="px-6 py-3.5 border-t border-line bg-inset/40 flex items-center justify-end gap-2.5 shrink-0">
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview({ titulo, asunto, cuerpo: contenido })}
                disabled={!contenido.trim()}
                title="Ver cómo queda este borrador en el mail"
                className="mr-auto px-3.5 py-2 rounded-md bg-accent/10 hover:bg-accent text-accent hover:text-white border border-accent/25 hover:border-transparent disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Vista previa del mail</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-inset hover:bg-surface-hover border border-line text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !titulo.trim() || !contenido.trim()}
              className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 text-white text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? 'Guardando...' : initialData ? 'Actualizar Plantilla' : 'Crear Plantilla'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
