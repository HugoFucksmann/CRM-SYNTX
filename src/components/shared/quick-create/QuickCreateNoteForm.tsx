import React, { useState, useRef, useEffect } from 'react';
import { useNotas } from '../../../hooks/useNotas';
import { useContactos } from '../../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../../hooks/useUnifiedProyectos';
import { useAuth } from '../../../context/AuthContext';
import { sanitizeUUID } from '../../../lib/utils';
import { TipoNota } from '../../../types/crm';
import { FileText, Phone, CheckCircle2, PhoneIncoming, PhoneOutgoing } from 'lucide-react';

interface QuickCreateNoteFormProps {
  onClose: () => void;
  defaultContactId?: string;
  defaultDealId?: string;
  initialType?: TipoNota;
}

export function QuickCreateNoteForm({
  onClose,
  defaultContactId,
  defaultDealId,
  initialType = 'nota',
}: QuickCreateNoteFormProps) {
  const { user } = useAuth();
  const { saveNota, isSaving } = useNotas();
  const { contactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();

  const [tipo, setTipo] = useState<TipoNota>(initialType);
  const [direccion, setDireccion] = useState<'entrante' | 'saliente'>('saliente');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [contactoId, setContactoId] = useState(defaultContactId || '');
  const [negocioId, setNegocioId] = useState(defaultDealId || '');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;

    const linkIds = resolveEntityLinkIds(negocioId, allProyectosYNegocios);

    try {
      await saveNota({
        tipo,
        direccion: tipo === 'llamada' ? direccion : null,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        contacto_id: contactoId || null,
        ...linkIds,
        responsable: user?.email || null,
        responsable_id: sanitizeUUID(user?.id),
        fecha: new Date().toISOString(),
        completada: true,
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
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            Registrar Nota o Llamada
          </h3>
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Bitácora rápida
          </span>
        </div>

        {/* Type Selector (Nota vs Llamada vs Seguimiento) */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Tipo de registro
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setTipo('nota')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                tipo === 'nota'
                  ? 'bg-accent/10 border-accent text-accent'
                  : 'bg-inset dark:bg-surface border-line text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Nota Interna</span>
            </button>

            <button
              type="button"
              onClick={() => setTipo('llamada')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                tipo === 'llamada'
                  ? 'bg-purple-500/10 border-purple-500 text-purple-600 dark:text-purple-400'
                  : 'bg-inset dark:bg-surface border-line text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Phone className="w-4 h-4" />
              <span>Llamada</span>
            </button>

            <button
              type="button"
              onClick={() => setTipo('seguimiento')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                tipo === 'seguimiento'
                  ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                  : 'bg-inset dark:bg-surface border-line text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Seguimiento</span>
            </button>
          </div>
        </div>

        {/* Direction Selector when tipo === 'llamada' */}
        {tipo === 'llamada' && (
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Dirección de la llamada
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDireccion('saliente')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                  direccion === 'saliente'
                    ? 'bg-purple-500/10 border-purple-500 text-purple-600 dark:text-purple-300'
                    : 'bg-inset dark:bg-surface border-line text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PhoneOutgoing className="w-4 h-4" />
                <span>Saliente (Outbound)</span>
              </button>
              <button
                type="button"
                onClick={() => setDireccion('entrante')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                  direccion === 'entrante'
                    ? 'bg-purple-500/10 border-purple-500 text-purple-600 dark:text-purple-300'
                    : 'bg-inset dark:bg-surface border-line text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PhoneIncoming className="w-4 h-4" />
                <span>Entrante (Inbound)</span>
              </button>
            </div>
          </div>
        )}

        {/* Asunto / Título */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            {tipo === 'llamada' ? 'Motivo o Asunto de la Llamada *' : 'Título o Asunto de la Nota *'}
          </label>
          <input
            type="text"
            required
            value={titulo}
            onChange={e => setTitulo(e.target.value)}
            placeholder={
              tipo === 'llamada'
                ? 'Ej. Llamada de feedback con el CTO sobre presupuesto'
                : 'Ej. Acuerdos de reunión técnica y requerimientos'
            }
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>

        {/* Relaciones (Contacto & Proyecto) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Cliente / Contacto
            </label>
            <select
              value={contactoId}
              onChange={e => setContactoId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
            >
              <option value="">-- Sin asignar (General) --</option>
              {contactos.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Proyecto / Negocio
            </label>
            <select
              value={negocioId}
              onChange={e => setNegocioId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
            >
              <option value="">-- Sin vincular --</option>
              {allProyectosYNegocios.map(n => (
                <option key={n.id} value={n.id}>
                  {n.nombre_proyecto} {n.pipeline === 'desarrollo' ? '(Dev)' : '(Ventas)'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Descripción / Minuta */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            {tipo === 'llamada' ? 'Minuta de la llamada / Conclusiones' : 'Contenido de la nota'}
          </label>
          <textarea
            rows={4}
            value={descripcion}
            onChange={e => setDescripcion(e.target.value)}
            placeholder={
              tipo === 'llamada'
                ? 'El cliente confirmó que aprobarán la propuesta el viernes si incluimos soporte 24/7...'
                : 'Detalles, ideas clave, acuerdos con el equipo o notas del cliente...'
            }
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70 leading-relaxed"
          />
        </div>
      </div>

      {/* Actions */}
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
          {isSaving ? 'Guardando...' : tipo === 'llamada' ? 'Registrar Llamada' : 'Guardar Nota'}
        </button>
      </div>
    </form>
  );
}
