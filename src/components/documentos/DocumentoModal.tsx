import React, { useState } from 'react';
import { Documento, DocumentoItem, TipoDocumento } from '../../types/crm';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds, UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';
import { generateUUID, formatCurrency } from '../../lib/utils';
import { normalizeDocumentoEstado, DocumentoEstadoCanonical } from '../../lib/documentMetrics';
import {
  X,
  FileText,
  Plus,
  Trash2,
  Building,
  User,
  Link as LinkIcon,
} from 'lucide-react';

interface DocumentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (doc: Partial<Documento>) => Promise<unknown>;
  initialData?: Documento | null;
  defaultTipo?: TipoDocumento;
  defaultContactoId?: string;
  defaultNegocioId?: string;
  isSaving?: boolean;
  canWrite?: boolean;
}

const TIPOS_DOC: { id: TipoDocumento; label: string; icon: string; desc: string }[] = [
  { id: 'presupuesto', label: 'Presupuesto / Cotización', icon: '💰', desc: 'Desglose de servicios, precios y condiciones' },
  { id: 'propuesta', label: 'Propuesta Técnica', icon: '📄', desc: 'Alcance técnico y arquitectura de solución' },
  { id: 'contrato', label: 'Contrato de Servicios', icon: '📜', desc: 'Acuerdo de desarrollo y términos legales' },
  { id: 'brief', label: 'Brief de Requerimientos', icon: '📝', desc: 'Objetivos, especificaciones y requerimientos' },
  { id: 'factura', label: 'Factura / Cobro', icon: '🧾', desc: 'Comprobante de pago o hito cumplido' },
  { id: 'enlace', label: 'Enlace Externo / Adjunto', icon: '🔗', desc: 'URL externa (Figma, Notion, almacenamiento cloud o archivo)' },
];

function getInitialNegocioId(
  initialData: Documento | null | undefined,
  defaultNegocioId: string | undefined,
  allProyectosYNegocios: UnifiedProyectoNegocio[]
): string {
  if (!initialData) return defaultNegocioId || '';
  const projId = initialData.proyecto_id;
  const negId = initialData.negocio_id;
  return (
    (projId && allProyectosYNegocios.some(e => e.id === projId) ? projId : null) ||
    (negId && allProyectosYNegocios.some(e => e.id === negId) ? negId : null) ||
    projId ||
    negId ||
    defaultNegocioId ||
    ''
  );
}

function getDefaultDocNumber(tipo: TipoDocumento): string {
  const prefix = tipo === 'presupuesto' ? 'COT' : tipo === 'propuesta' ? 'PROP' : tipo === 'contrato' ? 'CTR' : 'DOC';
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
}

export function DocumentoModal(props: DocumentoModalProps) {
  if (!props.isOpen) return null;
  const key = `${props.initialData?.id ?? 'new'}:${props.initialData?.updated_at ?? ''}:${props.defaultTipo ?? 'presupuesto'}:${props.defaultContactoId ?? ''}:${props.defaultNegocioId ?? ''}`;
  return (
    <DocumentoModalContent
      key={key}
      onClose={props.onClose}
      onSave={props.onSave}
      initialData={props.initialData}
      defaultTipo={props.defaultTipo}
      defaultContactoId={props.defaultContactoId}
      defaultNegocioId={props.defaultNegocioId}
      isSaving={props.isSaving}
      canWrite={props.canWrite}
    />
  );
}

function DocumentoModalContent({
  onClose,
  onSave,
  initialData,
  defaultTipo = 'presupuesto',
  defaultContactoId,
  defaultNegocioId,
  isSaving,
  canWrite = true,
}: Omit<DocumentoModalProps, 'isOpen'>) {
  const { contactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();

  const [tipo, setTipo] = useState<TipoDocumento>(
    () => (initialData ? (initialData.tipo as TipoDocumento) || 'presupuesto' : defaultTipo)
  );
  const [titulo, setTitulo] = useState(() => {
    if (initialData) return initialData.titulo || '';
    if (defaultTipo === 'enlace') return 'Enlace de Proyecto';
    return defaultTipo === 'presupuesto' ? 'Presupuesto de Desarrollo & Servicios' : 'Propuesta Comercial';
  });
  const [numeroDocumento, setNumeroDocumento] = useState(() =>
    initialData ? initialData.numero_documento || '' : getDefaultDocNumber(defaultTipo)
  );
  const [contactoId, setContactoId] = useState<string>(() => {
    if (initialData) return initialData.contacto_id || defaultContactoId || '';
    if (defaultContactoId) return defaultContactoId;
    if (defaultNegocioId) {
      const matchedDeal = allProyectosYNegocios.find(n => n.id === defaultNegocioId);
      if (matchedDeal?.contacto_id) return matchedDeal.contacto_id;
    }
    return contactos.length > 0 ? contactos[0].id : '';
  });
  const [negocioId, setNegocioId] = useState<string>(() =>
    getInitialNegocioId(initialData, defaultNegocioId, allProyectosYNegocios)
  );
  const [fechaEmision, setFechaEmision] = useState<string>(() =>
    initialData?.fecha_emision || new Date().toISOString().split('T')[0]
  );
  const [fechaVencimiento, setFechaVencimiento] = useState<string>(() =>
    initialData
      ? initialData.fecha_vencimiento || ''
      : new Date(Date.now() + 86400000 * 15).toISOString().split('T')[0]
  );
  const [moneda, setMoneda] = useState<'USD' | 'EUR' | 'ARS'>(
    () => (initialData?.moneda as 'USD' | 'EUR' | 'ARS') || 'USD'
  );
  const [descuentoPorcentaje, setDescuentoPorcentaje] = useState<number>(
    () => initialData?.descuento_porcentaje || 0
  );
  const [notas, setNotas] = useState<string>(() =>
    initialData
      ? initialData.notas || ''
      : 'Incluye garantía post-lanzamiento, código fuente documentado y soporte técnico.'
  );
  const [terminosCondiciones, setTerminosCondiciones] = useState<string>(() =>
    initialData
      ? initialData.terminos_condiciones || ''
      : '50% de anticipo al inicio, 30% contra entrega de versión beta y 20% en puesta en producción.'
  );
  const [estado, setEstado] = useState<DocumentoEstadoCanonical>(() =>
    initialData ? normalizeDocumentoEstado(initialData.estado) : 'borrador'
  );

  // External links
  const [urlExterna, setUrlExterna] = useState(() => initialData?.url_externa || '');
  const [servicioCloud, setServicioCloud] = useState<'figma' | 'notion' | 'dropbox' | 'otro'>(
    () => (initialData?.servicio_cloud as 'figma' | 'notion' | 'dropbox' | 'otro') || 'otro'
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Line items
  const [items, setItems] = useState<DocumentoItem[]>(() => {
    if (initialData) {
      return initialData.items && initialData.items.length > 0
        ? initialData.items
        : [{ id: generateUUID(), descripcion: 'Desarrollo de Software', cantidad: 1, precio_unitario: 1500, total: 1500 }];
    }
    return [
      { id: generateUUID(), descripcion: 'Diseño UI/UX y Prototipado Interactivo', cantidad: 1, precio_unitario: 800, total: 800 },
      { id: generateUUID(), descripcion: 'Desarrollo Frontend & Backend Cloud API', cantidad: 1, precio_unitario: 2400, total: 2400 },
    ];
  });

  const selectedContacto = contactos.find(c => c.id === contactoId);
  const filteredProyectos = contactoId
    ? allProyectosYNegocios.filter(n => n.contacto_id === contactoId)
    : allProyectosYNegocios;

  // Calculation helpers
  const handleItemChange = (id: string, field: 'descripcion' | 'cantidad' | 'precio_unitario', val: string | number) => {
    setItems(prev =>
      prev.map(it => {
        if (it.id !== id) return it;
        const updated = { ...it, [field]: val };
        if (field === 'cantidad' || field === 'precio_unitario') {
          const qty = field === 'cantidad' ? Number(val) || 0 : it.cantidad;
          const price = field === 'precio_unitario' ? Number(val) || 0 : it.precio_unitario;
          updated.total = qty * price;
        }
        return updated;
      })
    );
  };

  const handleAddItem = () => {
    setItems(prev => [
      ...prev,
      { id: generateUUID(), descripcion: 'Nuevo concepto / módulo', cantidad: 1, precio_unitario: 500, total: 500 },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter(it => it.id !== id));
  };

  const subtotal = items.reduce((acc, it) => acc + (it.total || it.cantidad * it.precio_unitario || 0), 0);
  const total = subtotal * (1 - (descuentoPorcentaje || 0) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!canWrite || !titulo.trim() || !numeroDocumento.trim()) return;

    if (fechaEmision && fechaVencimiento && fechaVencimiento < fechaEmision) {
      setFormError('La fecha de vencimiento no puede ser anterior a la fecha de emisión.');
      return;
    }

    const linkIds = resolveEntityLinkIds(
      negocioId,
      allProyectosYNegocios,
      initialData ? { negocio_id: initialData.negocio_id, proyecto_id: initialData.proyecto_id } : undefined
    );

    try {
      await onSave({
        id: initialData?.id,
        titulo: titulo.trim(),
        numero_documento: numeroDocumento.trim(),
        tipo,
        contacto_id: contactoId || null,
        ...linkIds,
        fecha_emision: fechaEmision,
        fecha_vencimiento: fechaVencimiento || null,
        moneda,
        items: tipo === 'enlace' ? [] : items,
        subtotal,
        descuento_porcentaje: Number(descuentoPorcentaje) || 0,
        total: tipo === 'enlace' ? 0 : Math.round(total * 100) / 100,
        notas: notas.trim() || null,
        terminos_condiciones: terminosCondiciones.trim() || null,
        url_externa: urlExterna.trim() || null,
        servicio_cloud: servicioCloud,
        estado: normalizeDocumentoEstado(estado),
      });

      onClose();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el documento.');
    }
  };

  const isExternalLink = tipo === 'enlace';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div
        id="documento-modal-dialog"
        className="w-full max-w-3xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#222227] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#222227] flex items-center justify-between bg-slate-50/70 dark:bg-[#090a0e]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ff5500]/15 flex items-center justify-center border border-[#ff5500]/30 text-[#ff5500] shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {initialData ? 'Editar Cotización / Documento' : 'Nueva Cotización & Presupuesto'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Genera propuestas comerciales vinculadas a tus clientes con cálculo automático de totales y descarga en PDF.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          {/* Document Type Cards */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-2">
              Tipo de Documento
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TIPOS_DOC.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTipo(t.id)}
                  className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    tipo === t.id
                      ? 'bg-[#ff5500]/10 border-[#ff5500] text-slate-900 dark:text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-[#13151d] border-slate-200 dark:border-[#20232e] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover'
                  }`}
                >
                  <span className="text-lg leading-none mt-0.5">{t.icon}</span>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold block truncate">{t.label}</span>
                    <span className="text-2xs text-slate-400 dark:text-zinc-500 block truncate">{t.desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Contact / Client and Deal Association */}
          <div className="bg-slate-50/80 dark:bg-[#12141c] p-4 rounded-xl border border-slate-200 dark:border-[#1e222e] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#ff5500]" />
                  <span>Cliente / Contacto Vinculado <span className="text-[#ff5500]">*</span></span>
                </label>
                <select
                  required
                  value={contactoId}
                  onChange={e => {
                    const nextCid = e.target.value;
                    setContactoId(nextCid);
                    if (negocioId && nextCid) {
                      const selectedProj = allProyectosYNegocios.find(n => n.id === negocioId);
                      if (selectedProj && selectedProj.contacto_id && selectedProj.contacto_id !== nextCid) {
                        setNegocioId('');
                      }
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                >
                  <option value="">-- Selecciona un Cliente --</option>
                  {contactos.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} {c.empresa ? `(${c.empresa})` : ''} - {c.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-[#ff5500]" />
                  <span>Proyecto Asociado</span>
                </label>
                <select
                  value={negocioId}
                  onChange={e => setNegocioId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                >
                  <option value="">-- Sin Proyecto Asignado --</option>
                  {filteredProyectos.map(n => (
                    <option key={n.id} value={n.id}>
                      {n.nombre_proyecto} ({n.pipeline === 'desarrollo' ? 'Desarrollo' : 'Ventas'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedContacto && (
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-[#1e222e] text-2xs text-slate-600 dark:text-zinc-400">
                <span className="font-semibold text-slate-900 dark:text-white">Cliente:</span>
                <span>{selectedContacto.nombre}</span>
                {selectedContacto.empresa && <span className="text-slate-400 dark:text-zinc-500">• {selectedContacto.empresa}</span>}
                {selectedContacto.email && <span className="text-slate-400 dark:text-zinc-500">• {selectedContacto.email}</span>}
              </div>
            )}
          </div>

          {/* Title & Document Number */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Título del Documento <span className="text-[#ff5500]">*</span>
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={e => setTitulo(e.target.value)}
                placeholder="Ej: Presupuesto Desarrollo Web & App Móvil"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Nº Documento <span className="text-[#ff5500]">*</span>
              </label>
              <input
                type="text"
                required
                value={numeroDocumento}
                onChange={e => setNumeroDocumento(e.target.value)}
                placeholder="COT-2026-001"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>
          </div>

          {/* Dates & Currency & Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Fecha Emisión</label>
              <input
                type="date"
                value={fechaEmision}
                onChange={e => setFechaEmision(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Válido Hasta</label>
              <input
                type="date"
                value={fechaVencimiento}
                onChange={e => setFechaVencimiento(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Moneda</label>
              <select
                value={moneda}
                onChange={e => setMoneda(e.target.value as 'USD' | 'EUR' | 'ARS')}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="ARS">ARS ($)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Estado</label>
              <select
                value={estado}
                onChange={e => setEstado(normalizeDocumentoEstado(e.target.value))}
                disabled={!canWrite}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500] disabled:opacity-50"
              >
                <option value="borrador">Borrador</option>
                <option value="enviado">Enviado</option>
                <option value="aprobado">Aprobado</option>
                <option value="rechazado">Rechazado</option>
              </select>
            </div>
          </div>

          {/* External link view or Items breakdown */}
          {isExternalLink ? (
            <div className="bg-slate-50 dark:bg-[#12141c] p-4 rounded-xl border border-slate-200 dark:border-[#1e222e] space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <LinkIcon className="w-4 h-4 text-[#ff5500]" />
                <span>Enlace Web o Documento Externo</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Plataforma</label>
                  <select
                    value={servicioCloud}
                    onChange={e => setServicioCloud(e.target.value as 'figma' | 'notion' | 'dropbox' | 'otro')}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                  >
                    <option value="figma">Figma (Diseño)</option>
                    <option value="notion">Notion (Documentación)</option>
                    <option value="dropbox">Almacenamiento Cloud / Dropbox</option>
                    <option value="otro">Otro Enlace</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">URL / Link del Documento</label>
                  <input
                    type="url"
                    value={urlExterna}
                    onChange={e => setUrlExterna(e.target.value)}
                    placeholder="https://figma.com/file/... o https://notion.so/..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Items Table for Cotizaciones / Presupuestos */
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Conceptos & Servicios ({moneda})
                </label>
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={!canWrite}
                  title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                  className="px-2.5 py-1 rounded-lg bg-[#ff5500]/10 hover:bg-[#ff5500]/20 text-[#ff5500] text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar Concepto</span>
                </button>
              </div>

              <div className="bg-slate-50 dark:bg-[#12141c] rounded-xl border border-slate-200 dark:border-[#1e222e] overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-[#1b1b20] text-slate-600 dark:text-zinc-400 text-2xs">
                    <tr>
                      <th className="p-2.5 w-1/2">Descripción del Servicio</th>
                      <th className="p-2.5 text-right w-16">Cant.</th>
                      <th className="p-2.5 text-right w-24">Precio Unit.</th>
                      <th className="p-2.5 text-right w-24">Total</th>
                      <th className="p-2.5 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#1e222e]">
                    {items.map(it => (
                      <tr key={it.id}>
                        <td className="p-2.5">
                          <input
                            type="text"
                            value={it.descripcion}
                            onChange={e => handleItemChange(it.id, 'descripcion', e.target.value)}
                            placeholder="Descripción del entregable o servicio..."
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                          />
                        </td>
                        <td className="p-2.5 text-right">
                          <input
                            type="number"
                            min="1"
                            value={it.cantidad}
                            onChange={e => handleItemChange(it.id, 'cantidad', e.target.value)}
                            className="w-14 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs text-slate-900 dark:text-white text-right focus:outline-hidden focus:border-[#ff5500]"
                          />
                        </td>
                        <td className="p-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={it.precio_unitario}
                            onChange={e => handleItemChange(it.id, 'precio_unitario', e.target.value)}
                            className="w-24 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262a38] text-xs text-slate-900 dark:text-white text-right focus:outline-hidden focus:border-[#ff5500]"
                          />
                        </td>
                        <td className="p-2.5 text-right font-bold text-slate-900 dark:text-white">
                          {formatCurrency(it.total || it.cantidad * it.precio_unitario, moneda)}
                        </td>
                        <td className="p-2.5 text-center">
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(it.id)}
                              disabled={!canWrite}
                              className="text-slate-400 hover:text-red-500 transition-colors cursor-pointer p-1 disabled:opacity-40 disabled:cursor-not-allowed"
                              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Eliminar concepto'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Subtotals & Totals Row */}
                <div className="p-3.5 bg-slate-100 dark:bg-[#1b1b20] border-t border-slate-200 dark:border-[#1e222e] flex flex-col sm:flex-row items-end sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-600 dark:text-zinc-400 font-medium">Descuento aplicado:</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={descuentoPorcentaje}
                      onChange={e => setDescuentoPorcentaje(Number(e.target.value) || 0)}
                      className="w-14 px-2 py-1 rounded bg-white dark:bg-[#12141c] border border-slate-200 dark:border-[#282c3c] text-xs text-slate-900 dark:text-white text-center focus:outline-hidden focus:border-[#ff5500]"
                    />
                    <span className="text-slate-600 dark:text-zinc-400 font-bold">%</span>
                  </div>

                  <div className="flex items-center gap-5 text-xs">
                    <div className="text-slate-600 dark:text-zinc-400">
                      Subtotal: <span className=" font-semibold text-slate-900 dark:text-white">{formatCurrency(subtotal, moneda)}</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Total:</span>
                      <span className="text-[#ff5500] text-base bg-[#ff5500]/10 px-2.5 py-0.5 rounded-md border border-[#ff5500]/20">
                        {formatCurrency(total, moneda)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Commercial Notes & Payment Terms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Notas y Alcance del Servicio
              </label>
              <textarea
                rows={3}
                value={notas}
                onChange={e => setNotas(e.target.value)}
                placeholder="Detalle de entregables, soporte incluido, garantía..."
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500] resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Condiciones & Formas de Pago
              </label>
              <textarea
                rows={3}
                value={terminosCondiciones}
                onChange={e => setTerminosCondiciones(e.target.value)}
                placeholder="Formas de pago (anticipo, entrega), tiempos de validez..."
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500] resize-y"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#222227] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canWrite || isSaving || !titulo.trim() || !numeroDocumento.trim()}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="px-5 py-2 rounded-xl bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-md shadow-[#ff5500]/20 flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? 'Guardando...' : initialData ? 'Actualizar Cotización' : 'Crear Cotización & PDF'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
