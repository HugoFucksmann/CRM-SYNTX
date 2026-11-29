import React, { useState, useMemo, useCallback } from 'react';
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
  DollarSign,
  FileCode,
  ScrollText,
  ClipboardList,
  Receipt,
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

const TIPOS_DOC: {
  id: TipoDocumento;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  desc: string;
}[] = [
  { id: 'presupuesto', label: 'Presupuesto / Cotización', icon: DollarSign, desc: 'Desglose de servicios, precios y condiciones' },
  { id: 'propuesta', label: 'Propuesta Técnica', icon: FileCode, desc: 'Alcance técnico y arquitectura de solución' },
  { id: 'contrato', label: 'Contrato de Servicios', icon: ScrollText, desc: 'Acuerdo de desarrollo y términos legales' },
  { id: 'brief', label: 'Brief de Requerimientos', icon: ClipboardList, desc: 'Objetivos, especificaciones y requerimientos' },
  { id: 'factura', label: 'Factura / Cobro', icon: Receipt, desc: 'Comprobante de pago o hito cumplido' },
  { id: 'enlace', label: 'Enlace Externo / Adjunto', icon: LinkIcon, desc: 'URL externa (Figma, Notion, cloud o archivo)' },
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

export const DocumentoModal = React.memo(function DocumentoModal(props: DocumentoModalProps) {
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
});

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

  const selectedContacto = useMemo(
    () => contactos.find(c => c.id === contactoId),
    [contactos, contactoId]
  );
  const filteredProyectos = useMemo(
    () => (contactoId ? allProyectosYNegocios.filter(n => n.contacto_id === contactoId) : allProyectosYNegocios),
    [contactoId, allProyectosYNegocios]
  );

  // Calculation helpers
  const handleItemChange = useCallback(
    (id: string, field: 'descripcion' | 'cantidad' | 'precio_unitario', val: string | number) => {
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
    },
    []
  );

  const handleAddItem = useCallback(() => {
    setItems(prev => [
      ...prev,
      { id: generateUUID(), descripcion: 'Nuevo concepto / módulo', cantidad: 1, precio_unitario: 500, total: 500 },
    ]);
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    setItems(prev => (prev.length <= 1 ? prev : prev.filter(it => it.id !== id)));
  }, []);

  const subtotal = useMemo(
    () => items.reduce((acc, it) => acc + (it.total || it.cantidad * it.precio_unitario || 0), 0),
    [items]
  );
  const total = useMemo(
    () => subtotal * (1 - (descuentoPorcentaje || 0) / 100),
    [subtotal, descuentoPorcentaje]
  );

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs">
      <div
        id="documento-modal-dialog"
        className="w-full max-w-4xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-inset/70 dark:bg-page shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-raised flex items-center justify-center border border-line text-accent shrink-0">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {initialData ? 'Editar Cotización / Documento' : 'Nueva Cotización & Presupuesto'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-muted">
                Propuestas comerciales vinculadas con cálculo automático y exportación PDF.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-faint hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-raised transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
            {formError && (
              <div className="p-3 rounded-md bg-rose-500/10 border border-rose-500/30 text-sm font-medium text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}
            {/* Document Type Cards */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-2">
                Tipo de Documento
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {TIPOS_DOC.map(t => {
                  const TypeIcon = t.icon;
                  const isSelected = tipo === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTipo(t.id)}
                      className={`p-2.5 rounded-md border text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-raised border-accent/70 text-slate-900 dark:text-white'
                          : 'bg-inset border-line dark:border-line-strong text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-raised/70'
                      }`}
                    >
                      <TypeIcon className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-accent' : 'text-faint'}`} />
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-semibold block truncate">{t.label}</span>
                        <span className="text-2xs text-muted block truncate">{t.desc}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contact / Client and Deal Association */}
            <div className="space-y-3 border-t border-line pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-muted" />
                    <span>Cliente / Contacto Vinculado <span className="text-accent">*</span></span>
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
                    className="w-full px-3.5 py-2.5 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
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
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-muted" />
                    <span>Proyecto Asociado</span>
                  </label>
                  <select
                    value={negocioId}
                    onChange={e => setNegocioId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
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
                <div className="flex items-center gap-2 pt-2 border-t border-line text-xs text-slate-600 dark:text-zinc-400">
                  <span className="font-semibold text-slate-900 dark:text-white">Cliente:</span>
                  <span>{selectedContacto.nombre}</span>
                  {selectedContacto.empresa && <span className="text-muted">• {selectedContacto.empresa}</span>}
                  {selectedContacto.email && <span className="text-muted">• {selectedContacto.email}</span>}
                </div>
              )}
            </div>

            {/* Title & Document Number */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Título del Documento <span className="text-accent">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                  placeholder="Ej: Presupuesto Desarrollo Web & App Móvil"
                  className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Nº Documento <span className="text-accent">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={numeroDocumento}
                  onChange={e => setNumeroDocumento(e.target.value)}
                  placeholder="COT-2026-001"
                  className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-slate-900 dark:text-white text-sm tabular-nums focus:outline-hidden focus:border-accent/70"
                />
              </div>
            </div>

            {/* Dates & Currency & Status */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Fecha Emisión</label>
                <input
                  type="date"
                  value={fechaEmision}
                  onChange={e => setFechaEmision(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white tabular-nums focus:outline-hidden focus:border-accent/70"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Válido Hasta</label>
                <input
                  type="date"
                  value={fechaVencimiento}
                  onChange={e => setFechaVencimiento(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white tabular-nums focus:outline-hidden focus:border-accent/70"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Moneda</label>
                <select
                  value={moneda}
                  onChange={e => setMoneda(e.target.value as 'USD' | 'EUR' | 'ARS')}
                  className="w-full px-3 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="ARS">ARS ($)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Estado</label>
                <select
                  value={estado}
                  onChange={e => setEstado(normalizeDocumentoEstado(e.target.value))}
                  disabled={!canWrite}
                  className="w-full px-3 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70 disabled:opacity-50"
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
              <div className="space-y-3 border-t border-line pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                  <LinkIcon className="w-3.5 h-3.5 text-muted" />
                  <span>Enlace Web o Documento Externo</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">Plataforma</label>
                    <select
                      value={servicioCloud}
                      onChange={e => setServicioCloud(e.target.value as 'figma' | 'notion' | 'dropbox' | 'otro')}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                    >
                      <option value="figma">Figma (Diseño)</option>
                      <option value="notion">Notion (Documentación)</option>
                      <option value="dropbox">Almacenamiento Cloud / Dropbox</option>
                      <option value="otro">Otro Enlace</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">URL / Link del Documento</label>
                    <input
                      type="url"
                      value={urlExterna}
                      onChange={e => setUrlExterna(e.target.value)}
                      placeholder="https://figma.com/file/... o https://notion.so/..."
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* Items Table for Cotizaciones / Presupuestos */
              <div className="space-y-2.5 border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Conceptos & Servicios ({moneda})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                    className="px-2.5 py-1.5 rounded-md bg-raised hover:bg-surface-hover border border-line text-slate-700 dark:text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5 text-accent" />
                    <span>Agregar Concepto</span>
                  </button>
                </div>

                <div className="bg-inset dark:bg-surface rounded-lg border border-line overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-raised dark:bg-inset text-muted text-xs">
                      <tr>
                        <th className="p-2.5 w-1/2 font-medium">Descripción del Servicio</th>
                        <th className="p-2.5 text-right w-20 font-medium">Cant.</th>
                        <th className="p-2.5 text-right w-28 font-medium">Precio Unit.</th>
                        <th className="p-2.5 text-right w-28 font-medium">Total</th>
                        <th className="p-2.5 w-9"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {items.map(it => (
                        <tr key={it.id}>
                          <td className="p-2.5">
                            <input
                              type="text"
                              value={it.descripcion}
                              onChange={e => handleItemChange(it.id, 'descripcion', e.target.value)}
                              placeholder="Descripción del entregable o servicio..."
                              className="w-full px-3 py-2 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                            />
                          </td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              min="1"
                              value={it.cantidad}
                              onChange={e => handleItemChange(it.id, 'cantidad', e.target.value)}
                              className="w-16 px-2.5 py-2 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white text-right tabular-nums focus:outline-hidden focus:border-accent/70"
                            />
                          </td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={it.precio_unitario}
                              onChange={e => handleItemChange(it.id, 'precio_unitario', e.target.value)}
                              className="w-28 px-2.5 py-2 rounded-md bg-surface dark:bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white text-right tabular-nums focus:outline-hidden focus:border-accent/70"
                            />
                          </td>
                          <td className="p-2.5 text-right font-semibold text-slate-900 dark:text-white tabular-nums">
                            {formatCurrency(it.total || it.cantidad * it.precio_unitario, moneda)}
                          </td>
                          <td className="p-2.5 text-center">
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(it.id)}
                                disabled={!canWrite}
                                className="text-faint hover:text-rose-500 transition-colors cursor-pointer p-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Eliminar concepto'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Subtotals & Totals Row */}
                  <div className="p-3 bg-raised dark:bg-inset border-t border-line flex flex-col sm:flex-row items-end sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted font-medium">Descuento:</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={descuentoPorcentaje}
                        onChange={e => setDescuentoPorcentaje(Number(e.target.value) || 0)}
                        className="w-16 px-2.5 py-1.5 rounded-md bg-surface border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white text-center tabular-nums focus:outline-hidden focus:border-accent/70"
                      />
                      <span className="text-muted font-semibold">%</span>
                    </div>

                    <div className="flex items-center gap-4 text-sm tabular-nums">
                      <div className="text-muted">
                        Subtotal: <span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(subtotal, moneda)}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <span>Total:</span>
                        <span className="text-accent text-base font-bold bg-surface px-2.5 py-0.5 rounded-md border border-line">
                          {formatCurrency(total, moneda)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Commercial Notes & Payment Terms */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Notas y Alcance del Servicio
                </label>
                <textarea
                  rows={3}
                  value={notas}
                  onChange={e => setNotas(e.target.value)}
                  placeholder="Detalle de entregables, soporte incluido, garantía..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white placeholder:text-faint focus:outline-hidden focus:border-accent/70 resize-y leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Condiciones & Formas de Pago
                </label>
                <textarea
                  rows={3}
                  value={terminosCondiciones}
                  onChange={e => setTerminosCondiciones(e.target.value)}
                  placeholder="Formas de pago (anticipo, entrega), tiempos de validez..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white placeholder:text-faint focus:outline-hidden focus:border-accent/70 resize-y leading-relaxed"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-3.5 border-t border-line bg-inset/40 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-raised dark:bg-inset hover:bg-surface-hover border border-line text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canWrite || isSaving || !titulo.trim() || !numeroDocumento.trim()}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? 'Guardando...' : initialData ? 'Actualizar Cotización' : 'Crear Cotización & PDF'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
