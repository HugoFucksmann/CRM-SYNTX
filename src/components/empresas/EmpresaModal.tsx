import React, { useState } from 'react';
import { Empresa } from '../../types/crm';
import { useEmpresas } from '../../hooks/useEmpresas';
import {
  X,
  Building2,
  Globe,
  Phone,
  Tag,
  FileText,
  Check,
  Mail,
  MapPin,
  Hash,
  Users,
  Briefcase,
} from 'lucide-react';

interface EmpresaModalProps {
  isOpen: boolean;
  onClose: () => void;
  empresa?: Empresa | null;
}

const COMMON_INDUSTRIAS = [
  'Tecnología / SaaS',
  'FinTech / Banca',
  'E-Commerce / Retail',
  'Consultoría & Servicios',
  'Salud & Biotech',
  'Educación / EdTech',
  'Inmobiliaria & Real Estate',
  'Marketing & Media',
  'Industrial & Manufactura',
  'Logística & Transporte',
];

const TAMANOS_EMPRESA = [
  '1-10 empleados',
  '11-50 empleados',
  '51-200 empleados',
  '201-500 empleados',
  '500+ empleados',
];

export function EmpresaModal({ isOpen, onClose, empresa }: EmpresaModalProps) {
  if (!isOpen) return null;
  const formKey = `${empresa?.id ?? 'new'}:${empresa?.updated_at ?? ''}`;
  return <EmpresaModalContent key={formKey} onClose={onClose} empresa={empresa} />;
}

function EmpresaModalContent({
  onClose,
  empresa,
}: Omit<EmpresaModalProps, 'isOpen'>) {
  const { createEmpresa, updateEmpresa, isCreating, isUpdating } = useEmpresas();

  const [formData, setFormData] = useState(() => ({
    nombre: empresa?.nombre || '',
    industria: empresa?.industria || '',
    sector: empresa?.sector || '',
    tamano: empresa?.tamano || '',
    cif_nif: empresa?.cif_nif || '',
    dominio: empresa?.dominio || '',
    sitio_web: empresa?.sitio_web || '',
    email_general: empresa?.email_general || '',
    telefono: empresa?.telefono || '',
    direccion: empresa?.direccion || '',
    ciudad: empresa?.ciudad || '',
    pais: empresa?.pais || '',
    notas: empresa?.notas || '',
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;

    const cleanDomain = formData.dominio
      ? formData.dominio.trim().replace(/^https?:\/\//, '').split('/')[0]
      : null;

    const payload = {
      nombre: formData.nombre.trim(),
      industria: formData.industria.trim() || null,
      sector: formData.sector.trim() || null,
      tamano: formData.tamano.trim() || null,
      cif_nif: formData.cif_nif.trim() || null,
      dominio: cleanDomain || null,
      sitio_web: formData.sitio_web.trim() || null,
      email_general: formData.email_general.trim() || null,
      telefono: formData.telefono.trim() || null,
      direccion: formData.direccion.trim() || null,
      ciudad: formData.ciudad.trim() || null,
      pais: formData.pais.trim() || null,
      notas: formData.notas.trim() || null,
    };

    try {
      if (empresa?.id) {
        await updateEmpresa({
          id: empresa.id,
          ...payload,
        });
      } else {
        await createEmpresa(payload);
      }
      onClose();
    } catch {
      // Error toast handled in useEmpresas; keep modal open
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#262833] rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1f1f24] flex items-center justify-between bg-slate-50/70 dark:bg-[#18181c]/70">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#ff5500]/10 text-[#ff5500] border border-[#ff5500]/20">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {empresa ? 'Editar Cuenta / Empresa' : 'Nueva Cuenta / Empresa'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Organización comercial, datos fiscales y ubicación corporativa
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Nombre */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center justify-between">
                <span>Nombre de la Empresa *</span>
                {formData.nombre && (
                  <span className="text-2xs text-slate-400 ">
                    Iniciales: {formData.nombre.substring(0, 2).toUpperCase()}
                  </span>
                )}
              </label>
              <div className="relative">
                <Building2 className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Ej. Acme Global Corp"
                  value={formData.nombre}
                  onChange={e => setFormData({ ...formData, nombre: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Industria */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Industria
              </label>
              <div className="relative">
                <Tag className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  list="industrias-list"
                  placeholder="Ej. FinTech, SaaS, Retail"
                  value={formData.industria}
                  onChange={e => setFormData({ ...formData, industria: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
                <datalist id="industrias-list">
                  {COMMON_INDUSTRIAS.map(sec => (
                    <option key={sec} value={sec} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Sector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Sector / Nicho
              </label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Ej. B2B Enterprise, Salud Digital"
                  value={formData.sector}
                  onChange={e => setFormData({ ...formData, sector: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Tamaño */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Tamaño de Empresa
              </label>
              <div className="relative">
                <Users className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  list="tamanos-list"
                  placeholder="Ej. 11-50 empleados"
                  value={formData.tamano}
                  onChange={e => setFormData({ ...formData, tamano: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
                <datalist id="tamanos-list">
                  {TAMANOS_EMPRESA.map(t => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* CIF / NIF */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                CIF / NIF / CUIT / Tax ID
              </label>
              <div className="relative">
                <Hash className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Ej. B12345678 / 30-12345678-9"
                  value={formData.cif_nif}
                  onChange={e => setFormData({ ...formData, cif_nif: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Dominio */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Dominio Corporativo
              </label>
              <div className="relative">
                <Globe className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="empresa.com"
                  value={formData.dominio}
                  onChange={e => setFormData({ ...formData, dominio: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Sitio Web */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Sitio Web (URL)
              </label>
              <div className="relative">
                <Globe className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="url"
                  placeholder="https://www.empresa.com"
                  value={formData.sitio_web}
                  onChange={e => setFormData({ ...formData, sitio_web: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Email General */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Email General / Administración
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  placeholder="contacto@empresa.com"
                  value={formData.email_general}
                  onChange={e => setFormData({ ...formData, email_general: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Teléfono */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Teléfono Corporativo
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="tel"
                  placeholder="+34 912 345 678"
                  value={formData.telefono}
                  onChange={e => setFormData({ ...formData, telefono: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Dirección */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Dirección Fiscal / Oficina
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Av. Principal 123, Piso 4"
                  value={formData.direccion}
                  onChange={e => setFormData({ ...formData, direccion: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>

            {/* Ciudad */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Ciudad
              </label>
              <input
                type="text"
                placeholder="Ej. Madrid / Buenos Aires"
                value={formData.ciudad}
                onChange={e => setFormData({ ...formData, ciudad: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
              />
            </div>

            {/* País */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                País
              </label>
              <input
                type="text"
                placeholder="Ej. España / Argentina / México"
                value={formData.pais}
                onChange={e => setFormData({ ...formData, pais: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
              />
            </div>

            {/* Notas */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Notas y Perfil Estratégico
              </label>
              <div className="relative">
                <FileText className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <textarea
                  rows={3}
                  placeholder="Detalles sobre el modelo de negocio, tecnología usada, stakeholders clave..."
                  value={formData.notas}
                  onChange={e => setFormData({ ...formData, notas: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-200 dark:border-[#1f1f24] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-surface-hover rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isCreating || isUpdating}
              className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-xl shadow-xs transition-all disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{empresa ? 'Guardar Cambios' : 'Crear Empresa'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
