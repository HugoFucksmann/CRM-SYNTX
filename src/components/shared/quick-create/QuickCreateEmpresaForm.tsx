import React, { useState, useRef, useEffect } from 'react';
import { useEmpresas } from '../../../hooks/useEmpresas';
import { useCRMActions } from '../../../context/CRMContext';
import { Building2, Tag, Globe, Phone } from 'lucide-react';

interface QuickCreateEmpresaFormProps {
  onClose?: () => void;
}

export function QuickCreateEmpresaForm({ onClose }: QuickCreateEmpresaFormProps) {
  const { createEmpresa, isCreating } = useEmpresas('', { enabled: false });
  const { closeQuickCreate } = useCRMActions();
  const handleClose = onClose || closeQuickCreate;

  const [nombre, setNombre] = useState('');
  const [industria, setIndustria] = useState('');
  const [dominio, setDominio] = useState('');
  const [telefono, setTelefono] = useState('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const cleanDomain = dominio.trim()
      ? dominio.trim().replace(/^https?:\/\//, '').split('/')[0]
      : undefined;

    try {
      await createEmpresa({
        nombre: nombre.trim(),
        industria: industria.trim() || undefined,
        dominio: cleanDomain,
        telefono: telefono.trim() || undefined,
      });

      if (isMountedRef.current) {
        handleClose();
      }
    } catch {
      // Toast manejado por el hook; mantenemos el modal abierto para reintentar
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
            Nombre de Empresa / Razón Social *
          </label>
          <div className="relative">
            <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              required
              placeholder="Ej. Acme Studios SL"
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-inset border border-line rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-accent/70"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">Industria</label>
            <div className="relative">
              <Tag className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Fintech, SaaS..."
                value={industria}
                onChange={e => setIndustria(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-inset border border-line rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-accent/70"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">Teléfono</label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                placeholder="+34 912 345 678"
                value={telefono}
                onChange={e => setTelefono(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-inset border border-line rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-accent/70"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">Dominio / Sitio Web</label>
          <div className="relative">
            <Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="empresa.com"
              value={dominio}
              onChange={e => setDominio(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-inset border border-line rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-accent/70"
            />
          </div>
        </div>
      </div>

      <div className="px-6 py-3.5 flex items-center justify-end gap-2.5 border-t border-line bg-inset shrink-0">
        <button
          type="button"
          onClick={handleClose}
          className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-surface border border-line rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isCreating}
          className="px-5 py-2 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isCreating ? 'Creando...' : 'Crear Empresa'}
        </button>
      </div>
    </form>
  );
}
