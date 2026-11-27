import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  DollarSign,
  User,
  Building,
  Edit2,
  Trash2,
  Plus,
  Check,
  Rocket,
  Layers,
  Video,
  ExternalLink,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { Contacto, EtapaNegocio, Perfil, Proyecto } from '../../types/crm';
import { getEtapaConfig } from '../../constants/pipelines';
import { formatCurrency, formatDate } from '../../lib/utils';
import { StageBadge } from '../shared/StageBadge';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { NegocioEditForm } from './NegocioEditForm';

export interface NegocioEditFormState {
  nombre: string;
  contactoId: string;
  responsableId: string;
  valorEstimado: string;
  moneda: 'USD' | 'EUR' | 'ARS';
  etapa: EtapaNegocio;
  fechaInicio: string;
  fechaFin: string;
  linkReunion: string;
  repositorioUrl: string;
  stagingUrl: string;
  produccionUrl: string;
  figmaUrl: string;
  anticipoPorcentaje: string;
  notas: string;
}

interface NegocioHeaderCardProps {
  negocio: Proyecto;
  isVentas: boolean;
  isVentasGanado: boolean;
  approvedBudgetText: string;
  slaStatus: { isExceeded: boolean; daysInStage: number; slaLimit?: number | null };
  daysExceeded: number;
  currentStages: EtapaNegocio[];
  canWrite: boolean;
  canDeleteProject: boolean;
  isUpdating: boolean;
  isTogglingArchivado: boolean;
  isEditing: boolean;
  editState: NegocioEditFormState;
  setEditField: <K extends keyof NegocioEditFormState>(key: K, value: NegocioEditFormState[K]) => void;
  contactos: Contacto[];
  perfiles: Perfil[];
  isLoadingPerfiles: boolean;
  isErrorPerfiles: boolean;
  currentUserId?: string;
  currentUserEmail?: string | null;
  onStartEditing: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onOpenStartDev: () => void;
  onOpenNewDoc: () => void;
  onOpenSwitchPipeline: () => void;
  onToggleArchivado: (archivado: boolean) => void;
  onOpenDelete: () => void;
  onRequestStageChange: (st: EtapaNegocio) => void;
}

export const NegocioHeaderCard: React.FC<NegocioHeaderCardProps> = ({
  negocio,
  isVentas,
  isVentasGanado,
  approvedBudgetText,
  slaStatus,
  daysExceeded,
  currentStages,
  canWrite,
  canDeleteProject,
  isUpdating,
  isTogglingArchivado,
  isEditing,
  editState,
  setEditField,
  contactos,
  perfiles,
  isLoadingPerfiles,
  isErrorPerfiles,
  currentUserId,
  currentUserEmail,
  onStartEditing,
  onSaveEdit,
  onCancelEdit,
  onOpenStartDev,
  onOpenNewDoc,
  onOpenSwitchPipeline,
  onToggleArchivado,
  onOpenDelete,
  onRequestStageChange,
}) => {
  const currentIdx = currentStages.indexOf(negocio.etapa as EtapaNegocio);
  const nextStage =
    currentIdx >= 0 && currentIdx + 1 < currentStages.length ? currentStages[currentIdx + 1] : null;

  return (
    <>
      {slaStatus.isExceeded && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-rose-900 dark:text-rose-200 flex items-center gap-2">
                <span>
                  Alerta de Estancamiento SLA ({slaStatus.daysInStage} días en {getEtapaConfig(negocio.etapa).label})
                </span>
                <span className="px-1.5 py-0.5 rounded text-2xs bg-rose-600 text-white font-bold">
                  +{daysExceeded}d Excedido
                </span>
              </div>
              <p className="text-rose-700 dark:text-rose-300/80 text-2xs truncate">
                El tiempo límite estipulado para esta fase es de {slaStatus.slaLimit ?? '-'} días. Requiere seguimiento urgente.
              </p>
            </div>
          </div>
          {nextStage && (
            <button
              onClick={() => onRequestStageChange(nextStage)}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : `Avanzar a ${getEtapaConfig(nextStage).label}`}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer"
            >
              Avanzar Etapa
            </button>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to={negocio.pipeline === 'desarrollo' ? '/pipeline-desarrollo' : '/pipeline-ventas'}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
              title={`Volver al Pipeline (${negocio.pipeline === 'desarrollo' ? 'Desarrollo' : 'Ventas'})`}
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate max-w-lg">
                  {negocio.nombre_proyecto}
                </h1>
                <StageBadge etapa={negocio.etapa} size="sm" />
                <span className="px-1.5 py-0.5 rounded text-2xs bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-700 dark:text-zinc-300 font-bold">
                  {negocio.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-2xs sm:text-2xs text-slate-400 dark:text-zinc-500 mt-0.5">
                <span>ID: {negocio.id.substring(0, 8)}</span>
                <span>•</span>
                <span>Creado: {formatDate(negocio.created_at)}</span>
                {negocio.fecha_inicio && (
                  <>
                    <span>•</span>
                    <span>Inicio: {formatDate(negocio.fecha_inicio)}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {negocio.pipeline === 'ventas' && (
              <button
                onClick={onOpenStartDev}
                disabled={!canWrite}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isVentasGanado
                    ? 'bg-gradient-to-r from-[#ff5500] to-amber-600 hover:from-[#e64d00] hover:to-amber-700 text-white shadow-[#ff5500]/20'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-[#18181c] dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] text-slate-700 dark:text-zinc-300'
                }`}
              >
                <Rocket className="w-3.5 h-3.5 text-orange-500 dark:text-orange-200" />
                <span>Iniciar Desarrollo</span>
              </button>
            )}

            <button
              onClick={onOpenNewDoc}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs text-white bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Presupuesto</span>
            </button>

            {!isEditing ? (
              <button
                onClick={onStartEditing}
                disabled={!canWrite}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar datos del proyecto'}
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Editar</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onSaveEdit}
                  disabled={!canWrite || isUpdating}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
                <button
                  onClick={onCancelEdit}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#18181c] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}

            {(negocio.pipeline === 'ventas' || Boolean(negocio.negocio_id)) && (
              <button
                onClick={onOpenSwitchPipeline}
                disabled={!canWrite}
                className="p-1.5 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#111114] hover:bg-slate-200 dark:hover:bg-surface-hover rounded-lg border border-slate-200 dark:border-[#222227] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title={
                  !canWrite
                    ? 'Solo lectura: tu rol no permite modificar datos'
                    : negocio.pipeline === 'ventas'
                    ? 'Mover a Desarrollo'
                    : 'Ir a Oportunidad de Ventas'
                }
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={() => onToggleArchivado(!negocio.archivado)}
              disabled={!canWrite || isTogglingArchivado}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                negocio.archivado
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-500 hover:bg-amber-500/25'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#111114] hover:bg-slate-200 dark:hover:bg-surface-hover border-slate-200 dark:border-[#222227]'
              }`}
              title={
                !canWrite
                  ? 'Solo lectura: tu rol no permite modificar datos'
                  : negocio.archivado
                  ? 'Desarchivar proyecto (volver a tablero activo)'
                  : 'Archivar proyecto y sus tareas asociadas'
              }
            >
              <Archive className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onOpenDelete}
              disabled={!canDeleteProject}
              className="p-1.5 text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg border border-rose-200 dark:border-rose-900/40 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canDeleteProject ? 'Eliminar proyecto permanentemente' : 'Solo el administrador o el creador puede eliminar este registro'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {negocio.archivado && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-3 text-xs animate-in fade-in">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold">
              <Archive className="w-4 h-4 shrink-0" />
              <span>Este proyecto se encuentra ARCHIVADO (no satura los tableros Kanban activos).</span>
            </div>
            <button
              onClick={() => onToggleArchivado(false)}
              disabled={!canWrite || isTogglingArchivado}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="flex items-center gap-1.5 px-3 py-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors cursor-pointer shrink-0 shadow-xs"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar a Activo</span>
            </button>
          </div>
        )}

        {!isEditing && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 pt-2 border-t border-slate-100 dark:border-[#161822] text-xs">
            <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#161822] min-w-0">
              <div className="w-6 h-6 rounded-full bg-[#ff5500]/10 text-[#ff5500] flex items-center justify-center font-bold text-2xs shrink-0">
                <User className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-2xs text-slate-400 dark:text-zinc-500 block leading-none">Contacto</span>
                {negocio.contacto ? (
                  <Link
                    to={`/contactos/${negocio.contacto.id}`}
                    className="font-bold text-slate-900 dark:text-white hover:text-[#ff5500] truncate block leading-tight mt-0.5"
                  >
                    {negocio.contacto.nombre}
                  </Link>
                ) : (
                  <span className="text-slate-400 dark:text-zinc-600 text-2xs">Sin asignar</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#161822] min-w-0">
              <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-[#1c202d] text-slate-600 dark:text-zinc-400 flex items-center justify-center shrink-0">
                <Building className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-2xs text-slate-400 dark:text-zinc-500 block leading-none">Responsable</span>
                <span className="font-semibold text-slate-800 dark:text-zinc-200 truncate block leading-tight mt-0.5">
                  {negocio.responsable_nombre || negocio.responsable || 'Equipo General'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#161822] min-w-0">
              <div className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                <DollarSign className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-2xs text-slate-400 dark:text-zinc-500 block leading-none">Valor Estimado</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 truncate block leading-tight mt-0.5">
                  {negocio.valor_estimado
                    ? formatCurrency(negocio.valor_estimado, negocio.moneda || 'USD')
                    : approvedBudgetText}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#161822] min-w-0">
              <div className="w-6 h-6 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                <Clock className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-2xs text-slate-400 dark:text-zinc-500 block leading-none">SLA en Fase</span>
                <span
                  className={`font-bold  truncate block leading-tight mt-0.5 ${
                    slaStatus.isExceeded ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-zinc-300'
                  }`}
                >
                  {slaStatus.daysInStage} / {slaStatus.slaLimit ?? '-'} días
                </span>
              </div>
            </div>

            {isVentas && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#161822] min-w-0">
                <div className="w-6 h-6 rounded-full bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                  <Video className="w-3 h-3" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-2xs text-slate-400 dark:text-zinc-500 block leading-none">Videollamada</span>
                  {negocio.link_reunion ? (
                    <SafeExternalLink
                      href={negocio.link_reunion}
                      className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 truncate leading-tight mt-0.5"
                    >
                      <span>Entrar a sala</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </SafeExternalLink>
                  ) : (
                    <span className="text-slate-400 dark:text-zinc-600 text-2xs">Sin link</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-[#161822]">
          <div className="flex items-center justify-between text-2xs mb-1.5 ">
            <span className="font-semibold text-slate-500 dark:text-zinc-400 text-2xs">
              Etapa ({negocio.pipeline}):
            </span>
            <span className="text-slate-400 dark:text-zinc-500 text-2xs flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>Validaciones Stage-Gates activas</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
            {currentStages.map((st, idx) => {
              const config = getEtapaConfig(st);
              const isCurrent = negocio.etapa === st;
              return (
                <button
                  key={st}
                  onClick={() => onRequestStageChange(st)}
                  disabled={!canWrite}
                  title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                  className={`py-1.5 px-2 rounded-lg border text-left text-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isCurrent
                      ? 'bg-[#ff5500]/10 dark:bg-[#ff5500]/15 border-[#ff5500] text-[#ff5500] dark:text-white font-bold ring-1 ring-[#ff5500]/50'
                      : 'bg-slate-50 dark:bg-[#0b0b0d] border-slate-200 dark:border-[#161822] text-slate-600 dark:text-zinc-400 hover:border-slate-300 dark:hover:border-zinc-700 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 leading-none">
                    <span className="text-2xs text-slate-400 dark:text-zinc-500 ">0{idx + 1}</span>
                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-[#ff5500]" />}
                  </div>
                  <div className="truncate font-medium mt-0.5">{config.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {isEditing && (
          <NegocioEditForm
            isVentas={isVentas}
            currentStages={currentStages}
            editState={editState}
            setEditField={setEditField}
            contactos={contactos}
            perfiles={perfiles}
            isLoadingPerfiles={isLoadingPerfiles}
            isErrorPerfiles={isErrorPerfiles}
            currentUserId={currentUserId}
            currentUserEmail={currentUserEmail}
          />
        )}
      </div>
    </>
  );
};
