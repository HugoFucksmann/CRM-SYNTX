import React, { useState, useCallback, useRef, useEffect } from 'react';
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

const INPUT_BASE_CLASS =
  'w-full px-3.5 py-2.5 text-sm bg-inset border border-line-strong rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted focus:outline-none focus:border-accent/70';
const INPUT_WITH_ICON_CLASS =
  'w-full pl-10 pr-3.5 py-2.5 text-sm bg-inset border border-line-strong rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted focus:outline-none focus:border-accent/70';
const LABEL_CLASS = 'block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5';

export const EmpresaModal = React.memo(function EmpresaModal({ isOpen, onClose, empresa }: EmpresaModalProps) {
  if (!isOpen) return null;
  const formKey = `${empresa?.id ?? 'new'}:${empresa?.updated_at ?? ''}`;
  return <EmpresaModalContent key={formKey} onClose={onClose} empresa={empresa} />;
});

const EmpresaModalContent = React.memo(function EmpresaModalContent({
  onClose,
  empresa,
}: Omit<EmpresaModalProps, 'isOpen'>) {
  const { createEmpresa, updateEmpresa, isCreating, isUpdating } = useEmpresas('', { enabled: false });
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
      if (isMountedRef.current) {
        onClose();
      }
    } catch {
      // Error toast handled in useEmpresas; keep modal open
    }
  };

  const updateField = useCallback(
    <K extends keyof typeof formData>(field: K, value: string) => {
      setFormData(prev => ({ ...prev, [field]: value }));
    },
    []
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="bg-surface border border-line dark:border-line-strong rounded-lg w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-inset shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-accent/10 text-accent border border-accent/25 flex items-center justify-center shrink-0">
              <Building2 className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {empresa ? 'Editar Cuenta / Empresa' : 'Nueva Cuenta / Empresa'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-muted">
                Organización comercial, datos fiscales y ubicación corporativa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Form Body + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
            {/* Sección 1: Identidad Corporativa */}
            <section className="space-y-4">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-muted">
                Identidad Corporativa
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center justify-between mb-1.5">
                    <span>Nombre de la Empresa *</span>
                    {formData.nombre && (
                      <span className="text-2xs text-slate-400 dark:text-faint">
                        Iniciales: {formData.nombre.substring(0, 2).toUpperCase()}
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      required
                      placeholder="Ej. Acme Global Corp"
                      value={formData.nombre}
                      onChange={e => updateField('nombre', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Industria</label>
                  <div className="relative">
                    <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      list="industrias-list"
                      placeholder="Ej. FinTech, SaaS, Retail"
                      value={formData.industria}
                      onChange={e => updateField('industria', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                    <datalist id="industrias-list">
                      {COMMON_INDUSTRIAS.map(sec => (
                        <option key={sec} value={sec} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Sector / Nicho</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      placeholder="Ej. B2B Enterprise, Salud Digital"
                      value={formData.sector}
                      onChange={e => updateField('sector', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Tamaño de Empresa</label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      list="tamanos-list"
                      placeholder="Ej. 11-50 empleados"
                      value={formData.tamano}
                      onChange={e => updateField('tamano', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                    <datalist id="tamanos-list">
                      {TAMANOS_EMPRESA.map(t => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>CIF / NIF / CUIT / Tax ID</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      placeholder="Ej. B12345678 / 30-12345678-9"
                      value={formData.cif_nif}
                      onChange={e => updateField('cif_nif', e.target.value)}
                      className={`${INPUT_WITH_ICON_CLASS} tabular-nums`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Sección 2: Canales Digitales y Contacto */}
            <section className="pt-5 border-t border-line space-y-4">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-muted">
                Canales Digitales y Contacto
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>Dominio Corporativo</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      placeholder="empresa.com"
                      value={formData.dominio}
                      onChange={e => updateField('dominio', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Sitio Web (URL)</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="url"
                      placeholder="https://www.empresa.com"
                      value={formData.sitio_web}
                      onChange={e => updateField('sitio_web', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Email General / Administración</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="email"
                      placeholder="contacto@empresa.com"
                      value={formData.email_general}
                      onChange={e => updateField('email_general', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Teléfono Corporativo</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="tel"
                      placeholder="+34 912 345 678"
                      value={formData.telefono}
                      onChange={e => updateField('telefono', e.target.value)}
                      className={`${INPUT_WITH_ICON_CLASS} tabular-nums`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Sección 3: Ubicación y Notas */}
            <section className="pt-5 border-t border-line space-y-4">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-muted">
                Ubicación y Notas Estratégicas
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={LABEL_CLASS}>Dirección Fiscal / Oficina</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-faint" />
                    <input
                      type="text"
                      placeholder="Av. Principal 123, Piso 4"
                      value={formData.direccion}
                      onChange={e => updateField('direccion', e.target.value)}
                      className={INPUT_WITH_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Ciudad</label>
                  <input
                    type="text"
                    placeholder="Ej. Madrid / Buenos Aires"
                    value={formData.ciudad}
                    onChange={e => updateField('ciudad', e.target.value)}
                    className={INPUT_BASE_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>País</label>
                  <input
                    type="text"
                    placeholder="Ej. España / Argentina / México"
                    value={formData.pais}
                    onChange={e => updateField('pais', e.target.value)}
                    className={INPUT_BASE_CLASS}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={LABEL_CLASS}>Notas y Perfil Estratégico</label>
                  <div className="relative">
                    <FileText className="absolute left-3 top-3 w-4 h-4 text-slate-400 dark:text-faint" />
                    <textarea
                      rows={4}
                      placeholder="Detalles sobre el modelo de negocio, tecnología usada, stakeholders clave..."
                      value={formData.notas}
                      onChange={e => updateField('notas', e.target.value)}
                      className={`${INPUT_WITH_ICON_CLASS} leading-relaxed resize-y`}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Sticky Footer */}
          <div className="px-6 py-3.5 border-t border-line bg-inset/50 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-zinc-300 hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isCreating || isUpdating}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-md shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{empresa ? 'Guardar Cambios' : 'Crear Empresa'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
