import React, { useState } from 'react';
import { useEmpresas } from '../../../hooks/useEmpresas';
import { useCRM } from '../../../context/CRMContext';
import { Building2, Tag, Globe, Phone } from 'lucide-react';

interface QuickCreateEmpresaFormProps {
  onClose?: () => void;
}

export function QuickCreateEmpresaForm({ onClose }: QuickCreateEmpresaFormProps) {
  const { createEmpresa, isCreating } = useEmpresas();
  const { closeQuickCreate } = useCRM();
  const handleClose = onClose || closeQuickCreate;

  const [nombre, setNombre] = useState('');
  const [industria, setIndustria] = useState('');
  const [dominio, setDominio] = useState('');
  const [telefono, setTelefono] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const cleanDomain = dominio.trim()
      ? dominio.trim().replace(/^https?:\/\//, '').split('/')[0]
      : undefined;

    await createEmpresa({
      nombre: nombre.trim(),
      industria: industria.trim() || undefined,
      dominio: cleanDomain,
      telefono: telefono.trim() || undefined,
    });

    handleClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-3.5 overflow-y-auto">
      <div className="space-y-1">
        <label className="text-2xs font-semibold text-slate-700 dark:text-zinc-300">
          Nombre de Empresa / Razón Social *
        </label>
        <div className="relative">
          <Building2 className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            required
            placeholder="Ej. Acme Studios SL"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="text-2xs font-semibold text-slate-700 dark:text-zinc-300">Industria</label>
          <div className="relative">
            <Tag className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Fintech, SaaS..."
              value={industria}
              onChange={e => setIndustria(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-2xs font-semibold text-slate-700 dark:text-zinc-300">Teléfono</label>
          <div className="relative">
            <Phone className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="tel"
              placeholder="+34 912 345 678"
              value={telefono}
              onChange={e => setTelefono(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
            />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-2xs font-semibold text-slate-700 dark:text-zinc-300">Dominio / Sitio Web</label>
        <div className="relative">
          <Globe className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="empresa.com"
            value={dominio}
            onChange={e => setDominio(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
          />
        </div>
      </div>

      <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#1f1f24]">
        <button
          type="button"
          onClick={handleClose}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover rounded-lg transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isCreating}
          className="px-4 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
        >
          {isCreating ? 'Creando...' : 'Crear Empresa'}
        </button>
      </div>
    </form>
  );
}
