import React from 'react';
import { Contacto, EtapaNegocio, Perfil } from '../../types/crm';
import { getEtapaConfig } from '../../constants/pipelines';
import { toDateInputValue } from '../../lib/utils';
import type { NegocioEditFormState } from './NegocioHeaderCard';

interface NegocioEditFormProps {
  isVentas: boolean;
  currentStages: EtapaNegocio[];
  editState: NegocioEditFormState;
  setEditField: <K extends keyof NegocioEditFormState>(key: K, value: NegocioEditFormState[K]) => void;
  contactos: Contacto[];
  perfiles: Perfil[];
  isLoadingPerfiles: boolean;
  isErrorPerfiles: boolean;
  currentUserId?: string;
  currentUserEmail?: string | null;
}

export const NegocioEditForm: React.FC<NegocioEditFormProps> = ({
  isVentas,
  currentStages,
  editState,
  setEditField,
  contactos,
  perfiles,
  isLoadingPerfiles,
  isErrorPerfiles,
  currentUserId,
  currentUserEmail,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 text-xs border-t border-slate-100 dark:border-[#161822]">
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Nombre Proyecto</label>
      <input
        type="text"
        value={editState.nombre}
        onChange={e => setEditField('nombre', e.target.value)}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
      />
    </div>
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Contacto Vinculado</label>
      <select
        value={editState.contactoId}
        onChange={e => setEditField('contactoId', e.target.value)}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
      >
        <option value="">-- Sin contacto --</option>
        {contactos.map(c => (
          <option key={c.id} value={c.id}>
            {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
          </option>
        ))}
      </select>
    </div>
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Responsable Asignado</label>
      <select
        value={editState.responsableId}
        onChange={e => setEditField('responsableId', e.target.value)}
        disabled={isLoadingPerfiles}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none disabled:opacity-60"
      >
        <option value="">{isLoadingPerfiles ? 'Cargando responsables...' : '-- Sin responsable --'}</option>
        {perfiles.map(p => (
          <option key={p.id} value={p.id}>
            {p.nombre_completo || p.email} ({p.rol || 'agent'}){p.id === currentUserId ? ' • Tú' : ''}
          </option>
        ))}
        {perfiles.length === 0 && currentUserId && (
          <option value={currentUserId}>
            {currentUserEmail || 'Usuario actual'} (Tú)
          </option>
        )}
      </select>
      {isErrorPerfiles && (
        <p className="mt-1 text-2xs text-amber-600 dark:text-amber-400">
          No se pudieron cargar los perfiles del equipo.
        </p>
      )}
    </div>
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Valor Estimado</label>
      <div className="flex gap-2">
        <input
          type="number"
          value={editState.valorEstimado}
          onChange={e => setEditField('valorEstimado', e.target.value)}
          placeholder="0.00"
          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none "
        />
        <select
          value={editState.moneda}
          onChange={e => setEditField('moneda', e.target.value as 'USD' | 'EUR' | 'ARS')}
          className="w-20 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs "
        >
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="ARS">ARS</option>
        </select>
      </div>
    </div>
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Etapa</label>
      <select
        value={editState.etapa}
        onChange={e => setEditField('etapa', e.target.value as EtapaNegocio)}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
      >
        {currentStages.map(st => (
          <option key={st} value={st}>
            {getEtapaConfig(st).label}
          </option>
        ))}
      </select>
    </div>
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Fecha Inicio</label>
      <input
        type="date"
        value={toDateInputValue(editState.fechaInicio)}
        onChange={e => setEditField('fechaInicio', e.target.value)}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
      />
    </div>
    <div>
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Fecha Fin Estimada</label>
      <input
        type="date"
        value={toDateInputValue(editState.fechaFin)}
        onChange={e => setEditField('fechaFin', e.target.value)}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
      />
    </div>
    {isVentas && (
      <div>
        <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Link de Reunión (Meet / Cal.com)</label>
        <input
          type="url"
          value={editState.linkReunion}
          onChange={e => setEditField('linkReunion', e.target.value)}
          placeholder="https://meet.google.com/..."
          className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
        />
      </div>
    )}
    {!isVentas && (
      <>
        <div>
          <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Seña / Anticipo (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            value={editState.anticipoPorcentaje}
            onChange={e => setEditField('anticipoPorcentaje', e.target.value)}
            placeholder="50"
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none "
          />
        </div>
        <div>
          <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Repositorio Git (GitHub / GitLab)</label>
          <input
            type="url"
            value={editState.repositorioUrl}
            onChange={e => setEditField('repositorioUrl', e.target.value)}
            placeholder="https://github.com/..."
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none "
          />
        </div>
        <div>
          <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Entorno Staging / Demo Cliente</label>
          <input
            type="url"
            value={editState.stagingUrl}
            onChange={e => setEditField('stagingUrl', e.target.value)}
            placeholder="https://staging.app.com..."
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none "
          />
        </div>
        <div>
          <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Dominio Producción</label>
          <input
            type="url"
            value={editState.produccionUrl}
            onChange={e => setEditField('produccionUrl', e.target.value)}
            placeholder="https://app.com..."
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none "
          />
        </div>
        <div>
          <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">Diseño UI / Figma</label>
          <input
            type="url"
            value={editState.figmaUrl}
            onChange={e => setEditField('figmaUrl', e.target.value)}
            placeholder="https://figma.com/file/..."
            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none "
          />
        </div>
      </>
    )}
    <div className="sm:col-span-2 lg:col-span-3">
      <label className="block text-slate-600 dark:text-zinc-400 mb-1 ">
        {isVentas ? 'Notas del Negocio' : 'Descripción / Alcance del Proyecto'}
      </label>
      <textarea
        rows={2}
        value={editState.notas}
        onChange={e => setEditField('notas', e.target.value)}
        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#26262c] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none"
      />
    </div>
  </div>
);
