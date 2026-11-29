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

export const NegocioHeaderCard: React.FC<NegocioHeaderCardProps> = React.memo(({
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
        <div className="p-2.5 rounded-lg bg-rose-500/8 border border-rose-500/25 flex items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 tabular-nums">
                <span>
                  SLA excedido ({slaStatus.daysInStage} días en {getEtapaConfig(negocio.etapa).label})
                </span>
                <span className="px-1.5 py-0.5 rounded text-3xs bg-rose-600 text-white font-medium">
                  +{daysExceeded}d
                </span>
              </div>
              <p className="text-slate-600 dark:text-zinc-400 text-2xs truncate tabular-nums">
                Límite estipulado: {slaStatus.slaLimit ?? '-'} días.
              </p>
            </div>
          </div>
          {nextStage && (
            <button
              onClick={() => onRequestStageChange(nextStage)}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : `Avanzar a ${getEtapaConfig(nextStage).label}`}
              className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-xs shrink-0 transition-colors cursor-pointer"
            >
              Avanzar Etapa
            </button>
          )}
        </div>
      )}

      <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to={negocio.pipeline === 'desarrollo' ? '/pipeline-desarrollo' : '/pipeline-ventas'}
              className="p-1.5 rounded-md bg-raised dark:bg-inset hover:bg-surface-hover text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
              title={`Volver al Pipeline (${negocio.pipeline === 'desarrollo' ? 'Desarrollo' : 'Ventas'})`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white tracking-tight truncate max-w-lg">
                  {negocio.nombre_proyecto}
                </h1>
                <StageBadge etapa={negocio.etapa} size="sm" />
                <span className="px-1.5 py-0.5 rounded text-3xs bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-300 font-medium">
                  {negocio.pipeline === 'desarrollo' ? 'Dev' : 'Ventas'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-2xs text-slate-400 dark:text-muted mt-0.5 tabular-nums">
                <span>ID {negocio.id.substring(0, 8)}</span>
                <span>·</span>
                <span>Creado {formatDate(negocio.created_at)}</span>
                {negocio.fecha_inicio && (
                  <>
                    <span>·</span>
                    <span>Inicio {formatDate(negocio.fecha_inicio)}</span>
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isVentasGanado
                    ? 'bg-accent hover:bg-accent-hover text-white'
                    : 'bg-raised hover:bg-surface-hover dark:bg-inset border border-line text-slate-700 dark:text-zinc-300'
                }`}
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Iniciar Desarrollo</span>
              </button>
            )}

            <button
              onClick={onOpenNewDoc}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="flex items-center gap-1 px-2.5 py-1 text-xs text-white bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-md font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Presupuesto</span>
            </button>

            {!isEditing ? (
              <button
                onClick={onStartEditing}
                disabled={!canWrite}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-raised dark:bg-inset hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
                <button
                  onClick={onCancelEdit}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset rounded-md cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}

            {(negocio.pipeline === 'ventas' || Boolean(negocio.negocio_id)) && (
              <button
                onClick={onOpenSwitchPipeline}
                disabled={!canWrite}
                className="p-1.5 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-surface hover:bg-surface-hover rounded-md border border-line transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
              className={`p-1.5 rounded-md border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                negocio.archivado
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-surface hover:bg-surface-hover border-line'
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
              className="p-1.5 text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10 rounded-md border border-line transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canDeleteProject ? 'Eliminar proyecto permanentemente' : 'Solo el administrador o el creador puede eliminar este registro'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {negocio.archivado && (
          <div className="p-2.5 bg-amber-500/8 border border-amber-500/25 rounded-lg flex items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-medium">
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>Proyecto archivado (oculto de los tableros Kanban activos).</span>
            </div>
            <button
              onClick={() => onToggleArchivado(false)}
              disabled={!canWrite || isTogglingArchivado}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="flex items-center gap-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-md transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar</span>
            </button>
          </div>
        )}

        {!isEditing && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 pt-2 border-t border-line text-xs">
            <div className="flex items-center gap-2 min-w-0 py-0.5">
              <div className="w-6 h-6 rounded-md bg-raised dark:bg-inset text-slate-500 dark:text-zinc-400 flex items-center justify-center shrink-0">
                <User className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-3xs text-slate-400 dark:text-muted block leading-none">Contacto</span>
                {negocio.contacto ? (
                  <Link
                    to={`/contactos/${negocio.contacto.id}`}
                    className="font-medium text-slate-900 dark:text-white hover:text-accent truncate block leading-tight mt-0.5"
                  >
                    {negocio.contacto.nombre}
                  </Link>
                ) : (
                  <span className="text-slate-400 dark:text-faint text-2xs">Sin asignar</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0 py-0.5">
              <div className="w-6 h-6 rounded-md bg-raised dark:bg-inset text-slate-500 dark:text-zinc-400 flex items-center justify-center shrink-0">
                <Building className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-3xs text-slate-400 dark:text-muted block leading-none">Responsable</span>
                <span className="font-medium text-slate-800 dark:text-zinc-200 truncate block leading-tight mt-0.5">
                  {negocio.responsable_nombre || negocio.responsable || 'Equipo General'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0 py-0.5">
              <div className="w-6 h-6 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <DollarSign className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-3xs text-slate-400 dark:text-muted block leading-none">Valor estimado</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 truncate block leading-tight mt-0.5 tabular-nums">
                  {negocio.valor_estimado
                    ? formatCurrency(negocio.valor_estimado, negocio.moneda || 'USD')
                    : approvedBudgetText}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0 py-0.5">
              <div className="w-6 h-6 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Clock className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-3xs text-slate-400 dark:text-muted block leading-none">SLA en fase</span>
                <span
                  className={`font-medium truncate block leading-tight mt-0.5 tabular-nums ${
                    slaStatus.isExceeded ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-zinc-300'
                  }`}
                >
                  {slaStatus.daysInStage} / {slaStatus.slaLimit ?? '-'} días
                </span>
              </div>
            </div>

            {isVentas && (
              <div className="flex items-center gap-2 min-w-0 py-0.5">
                <div className="w-6 h-6 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                  <Video className="w-3 h-3" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-3xs text-slate-400 dark:text-muted block leading-none">Videollamada</span>
                  {negocio.link_reunion ? (
                    <SafeExternalLink
                      href={negocio.link_reunion}
                      className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 truncate leading-tight mt-0.5"
                    >
                      <span>Entrar a sala</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </SafeExternalLink>
                  ) : (
                    <span className="text-slate-400 dark:text-faint text-2xs">Sin link</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-line">
          <div className="flex items-center justify-between text-2xs mb-1.5">
            <span className="font-medium text-slate-500 dark:text-zinc-400">
              Etapa ({negocio.pipeline})
            </span>
            <span className="text-slate-400 dark:text-muted flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>Stage-Gates activos</span>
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
                  className={`py-1 px-2 rounded-md border text-left text-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isCurrent
                      ? 'bg-raised dark:bg-inset border-accent/60 text-slate-900 dark:text-white font-semibold'
                      : 'bg-inset dark:bg-page border-line text-slate-600 dark:text-zinc-400 hover:border-line-strong hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 leading-none">
                    <span className="text-3xs text-slate-400 dark:text-muted tabular-nums">0{idx + 1}</span>
                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}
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
});
