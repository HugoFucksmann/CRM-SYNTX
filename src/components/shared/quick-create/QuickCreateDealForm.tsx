import React, { useState } from 'react';
import { useNegocios } from '../../../hooks/useNegocios';
import { useProyectos } from '../../../hooks/useProyectos';
import { useContactos } from '../../../hooks/useContactos';
import { useEmpresas } from '../../../hooks/useEmpresas';
import { usePerfiles } from '../../../hooks/usePerfiles';
import { useAuth } from '../../../context/AuthContext';
import { ETAPAS_VENTAS_ORDEN, ETAPAS_DESARROLLO_ORDEN, getEtapaConfig } from '../../../constants/pipelines';
import { sanitizeUUID } from '../../../lib/utils';
import { EtapaNegocio, EtapaVentas, EtapaDesarrollo, PipelineTipo } from '../../../types/crm';
import { Target, Building2, Users, DollarSign, Calendar, Link as LinkIcon, FileText } from 'lucide-react';

interface QuickCreateDealFormProps {
  onClose: () => void;
  defaultContactId?: string;
  defaultEmpresaId?: string;
  initialPipeline?: PipelineTipo;
}

export function QuickCreateDealForm({
  onClose,
  defaultContactId,
  defaultEmpresaId,
  initialPipeline = 'ventas',
}: QuickCreateDealFormProps) {
  const { user } = useAuth();
  const { createNegocio, isCreating: isCreatingNegocio } = useNegocios();
  const { createProyecto, isCreating: isCreatingProyecto } = useProyectos();
  const { contactos } = useContactos();
  const { allEmpresas } = useEmpresas();
  const { perfiles, isLoading: isLoadingPerfiles, isError: isErrorPerfiles } = usePerfiles();

  const [nombreProyecto, setNombreProyecto] = useState('');
  const [prevInitialPipeline, setPrevInitialPipeline] = useState<PipelineTipo>(initialPipeline);
  const [pipeline, setPipeline] = useState<PipelineTipo>(initialPipeline);
  const [etapa, setEtapa] = useState<EtapaNegocio>(
    initialPipeline === 'desarrollo' ? 'inicio_proyecto' : 'consulta'
  );

  if (prevInitialPipeline !== initialPipeline) {
    setPrevInitialPipeline(initialPipeline);
    setPipeline(initialPipeline);
    setEtapa(initialPipeline === 'desarrollo' ? 'inicio_proyecto' : 'consulta');
  }

  const [contactoId, setContactoId] = useState(defaultContactId || '');
  const [empresaId, setEmpresaId] = useState(defaultEmpresaId || '');
  const [valorEstimado, setValorEstimado] = useState<string>('');
  const [moneda, setMoneda] = useState<'USD' | 'EUR' | 'ARS'>('USD');
  const [responsableKey, setResponsableKey] = useState('');
  const [fechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [linkReunion, setLinkReunion] = useState('');
  const [notas, setNotas] = useState('');

  const defaultResponsableKey =
    perfiles.find(p => p.id === user?.id)?.id ||
    perfiles[0]?.id ||
    user?.id ||
    '';
  const effectiveResponsableKey = responsableKey || defaultResponsableKey;

  const isCreating = isCreatingNegocio || isCreatingProyecto;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreProyecto.trim()) return;

    const parsedVal = valorEstimado.trim() !== '' ? Number(valorEstimado) : 0;
    const valNum = Number.isFinite(parsedVal) ? parsedVal : 0;
    const selectedPerfil = perfiles.find(p => p.id === effectiveResponsableKey);
    const resolvedRespId = selectedPerfil
      ? sanitizeUUID(selectedPerfil.id)
      : sanitizeUUID(effectiveResponsableKey);
    const resolvedRespNombre = selectedPerfil
      ? selectedPerfil.nombre_completo || selectedPerfil.email
      : effectiveResponsableKey && effectiveResponsableKey === user?.id
      ? user.email || null
      : null;

    if (pipeline === 'ventas') {
      await createNegocio({
        nombre_proyecto: nombreProyecto.trim(),
        contacto_id: contactoId || null,
        empresa_id: empresaId || null,
        etapa: etapa as EtapaVentas,
        valor: valNum,
        moneda,
        responsable: resolvedRespNombre,
        responsable_id: resolvedRespId,
        fecha_inicio: fechaInicio || null,
        fecha_fin: fechaFin || null,
        link_reunion: linkReunion.trim() || null,
        notas: notas.trim() || null,
      });
    } else {
      await createProyecto({
        nombre: nombreProyecto.trim(),
        contacto_id: contactoId || null,
        empresa_id: empresaId || null,
        etapa: etapa as EtapaDesarrollo,
        presupuesto_total: valNum,
        moneda,
        responsable: resolvedRespNombre,
        responsable_id: resolvedRespId,
        fecha_inicio: fechaInicio || null,
        fecha_fin_estimada: fechaFin || null,
        descripcion: notas.trim() || null,
      });
    }
    onClose();
  };

  const handleEmpresaChange = (nextEmpresaId: string) => {
    setEmpresaId(nextEmpresaId);
    if (nextEmpresaId && contactoId) {
      const selectedEmpName = allEmpresas.find(emp => emp.id === nextEmpresaId)?.nombre.toLowerCase();
      const currentContact = contactos.find(c => c.id === contactoId);
      const belongsToEmp =
        currentContact &&
        (currentContact.empresa_id === nextEmpresaId ||
          Boolean(selectedEmpName && currentContact.empresa?.toLowerCase() === selectedEmpName));
      if (!belongsToEmp) {
        setContactoId('');
      }
    }
  };

  const handleContactoChange = (cid: string) => {
    setContactoId(cid);
    if (cid && !empresaId) {
      const foundContact = contactos.find(c => c.id === cid);
      if (foundContact?.empresa_id) {
        setEmpresaId(foundContact.empresa_id);
      } else if (foundContact?.empresa) {
        const foundEmp = allEmpresas.find(e => e.nombre.toLowerCase() === foundContact.empresa?.toLowerCase());
        if (foundEmp) setEmpresaId(foundEmp.id);
      }
    }
  };

  const filteredContactos = empresaId
    ? contactos.filter(c => c.empresa_id === empresaId || (c.empresa && allEmpresas.find(e => e.id === empresaId)?.nombre.toLowerCase() === c.empresa.toLowerCase()))
    : contactos;

  const currentStages = pipeline === 'ventas' ? ETAPAS_VENTAS_ORDEN : ETAPAS_DESARROLLO_ORDEN;

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-3.5 overflow-y-auto">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <Target className="w-4 h-4 text-[#ff5500]" />
          <span>{pipeline === 'ventas' ? 'Nueva Oportunidad Comercial' : 'Nuevo Proyecto de Desarrollo'}</span>
        </h3>
      </div>

      {/* Switch Pipeline */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-[#18181c] rounded-xl border border-slate-200 dark:border-[#222430]">
        <button
          type="button"
          onClick={() => {
            setPipeline('ventas');
            setEtapa('consulta');
          }}
          className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            pipeline === 'ventas'
              ? 'bg-white dark:bg-[#1c1e2a] text-[#ff5500] shadow-xs'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          Pipeline Ventas (Deals)
        </button>
        <button
          type="button"
          onClick={() => {
            setPipeline('desarrollo');
            setEtapa('inicio_proyecto');
          }}
          className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            pipeline === 'desarrollo'
              ? 'bg-white dark:bg-[#1c1e2a] text-[#ff5500] shadow-xs'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          Pipeline Desarrollo (Delivery)
        </button>
      </div>

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
          Nombre de {pipeline === 'ventas' ? 'la Oportunidad / Negocio' : 'el Proyecto'} *
        </label>
        <input
          type="text"
          required
          value={nombreProyecto}
          onChange={e => setNombreProyecto(e.target.value)}
          placeholder="Ej. Rediseño App Móvil / Plataforma E-commerce"
          className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:border-[#ff5500]"
        />
      </div>

      {/* Empresa & Contacto */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            Empresa / Cuenta
          </label>
          <div className="relative">
            <Building2 className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <select
              value={empresaId}
              onChange={e => handleEmpresaChange(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
            >
              <option value="">-- Sin empresa --</option>
              {allEmpresas.map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            Contacto Principal
          </label>
          <div className="relative">
            <Users className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <select
              value={contactoId}
              onChange={e => handleContactoChange(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
            >
              <option value="">-- Sin contacto --</option>
              {filteredContactos.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Etapa & Valor */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            Etapa Inicial
          </label>
          <select
            value={etapa}
            onChange={e => setEtapa(e.target.value as EtapaNegocio)}
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
          >
            {currentStages.map(st => {
              const cfg = getEtapaConfig(st);
              return (
                <option key={st} value={st}>
                  {cfg.label}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            {pipeline === 'ventas' ? 'Valor Estimado' : 'Presupuesto Total'}
          </label>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <DollarSign className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400" />
              <input
                type="number"
                min="0"
                step="any"
                value={valorEstimado}
                onChange={e => setValorEstimado(e.target.value)}
                placeholder="4500"
                className="w-full pl-6 pr-2 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:border-[#ff5500]"
              />
            </div>
            <select
              value={moneda}
              onChange={e => setMoneda(e.target.value as 'USD' | 'EUR' | 'ARS')}
              className="w-16 px-1.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs focus:outline-hidden"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="ARS">ARS</option>
            </select>
          </div>
        </div>
      </div>

      {/* Responsable & Fechas */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            Responsable (Owner)
          </label>
          <select
            value={effectiveResponsableKey}
            onChange={e => setResponsableKey(e.target.value)}
            disabled={isLoadingPerfiles}
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500] disabled:opacity-60"
          >
            {isLoadingPerfiles ? (
              <option value="">Cargando responsables...</option>
            ) : (
              <>
                <option value="">-- Sin responsable --</option>
                {perfiles.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.nombre_completo || p.email} ({p.rol || 'agent'}){p.id === user?.id ? ' • Tú' : ''}
                  </option>
                ))}
                {perfiles.length === 0 && user?.id && (
                  <option value={user.id}>
                    {user.email || 'Usuario actual'} (Tú)
                  </option>
                )}
              </>
            )}
          </select>
          {isErrorPerfiles && (
            <p className="mt-1 text-2xs text-amber-600 dark:text-amber-400">
              No se pudieron cargar perfiles; se usará tu usuario o sin asignar.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            Fecha {pipeline === 'ventas' ? 'de Cierre Prevista' : 'Entrega Estimada'}
          </label>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              type="date"
              value={fechaFin}
              onChange={e => setFechaFin(e.target.value)}
              className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>
        </div>
      </div>

      {/* Link de reunión (solo Ventas - negocios) */}
      {pipeline === 'ventas' && (
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
            Link Reunión / Meet / Cal.com (Opcional)
          </label>
          <div className="relative">
            <LinkIcon className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              type="url"
              value={linkReunion}
              onChange={e => setLinkReunion(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>
        </div>
      )}

      {/* Notas / Descripción */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
          {pipeline === 'ventas' ? 'Notas y Alcance' : 'Descripción y Alcance'}
        </label>
        <div className="relative">
          <FileText className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
          <textarea
            rows={2}
            value={notas}
            onChange={e => setNotas(e.target.value)}
            placeholder="Detalles sobre requerimientos o estado comercial..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:border-[#ff5500]"
          />
        </div>
      </div>

      {/* Submit / Cancel */}
      <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1f1f24]">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#14161e] border border-slate-200 dark:border-[#1f1f24] rounded-lg hover:bg-slate-200 dark:hover:bg-surface-hover transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isCreating}
          className="px-4 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isCreating ? 'Guardando...' : pipeline === 'ventas' ? 'Crear Oportunidad' : 'Crear Proyecto'}
        </button>
      </div>
    </form>
  );
}
