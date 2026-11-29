import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  usePlantillasAutomaticas,
} from '../../hooks/usePlantillasAutomaticas';
import { PlantillaAutomaticaEtapa, PipelineTipo } from '../../types/crm';
import { PlantillaAutomaticaModal } from './PlantillaAutomaticaModal';
import { StageBadge } from '../shared/StageBadge';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useCardHover } from '../../hooks/useCardHover';
import {
  Zap,
  Search,
  RotateCcw,
  Edit2,
  Copy,
  Check,
  Mail,
  CheckSquare,
  Sliders,
} from 'lucide-react';

export function PlantillasAutomaticasTab() {
  const cardHover = useCardHover();
  const [selectedPipeline, setSelectedPipeline] = useState<PipelineTipo | 'todos'>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingPlantilla, setEditingPlantilla] = useState<PlantillaAutomaticaEtapa | null>(null);
  const [defaultModalTab, setDefaultModalTab] = useState<'email' | 'tarea' | 'preview'>('email');
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);

  const {
    plantillas,
    allPlantillas,
    savePlantillaAutomatica,
    isSaving,
    resetPlantillasAutomaticas,
    isResetting,
    toggleActiva,
    toggleTareaActiva,
  } = usePlantillasAutomaticas({
    pipeline: selectedPipeline,
    searchTerm,
  });

  const { success, error: toastError } = useToast();
  const { isAdmin } = useAuth();
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleEdit = (p: PlantillaAutomaticaEtapa, tab: 'email' | 'tarea' = 'email') => {
    setEditingPlantilla(p);
    setDefaultModalTab(tab);
    setModalOpen(true);
  };

  const handleCopy = (text: string, id: string) => {
    if (!navigator.clipboard?.writeText) {
      toastError('No se pudo copiar al portapapeles');
      return;
    }
    setCopiedId(id);
    success('Texto copiado al portapapeles');
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedId(null);
    }, 2000);
    navigator.clipboard.writeText(text).catch(() => {
      toastError('No se pudo copiar al portapapeles');
    });
  };

  const handleReset = () => {
    setShowResetModal(true);
  };

  const handleConfirmReset = async () => {
    await resetPlantillasAutomaticas();
    setShowResetModal(false);
  };

  const { ventasCount, desarrolloCount, emailActivasCount, tareasActivasCount } = useMemo(() => {
    let ventas = 0;
    let desarrollo = 0;
    let emails = 0;
    let tareas = 0;
    for (const p of allPlantillas) {
      if (p.pipeline === 'ventas') ventas += 1;
      else if (p.pipeline === 'desarrollo') desarrollo += 1;
      if (p.activa !== false) emails += 1;
      if (p.tarea_activa === true) tareas += 1;
    }
    return {
      ventasCount: ventas,
      desarrolloCount: desarrollo,
      emailActivasCount: emails,
      tareasActivasCount: tareas,
    };
  }, [allPlantillas]);

  return (
    <div className="space-y-3">
      {/* Information Banner */}
      <div className="p-3 rounded-lg bg-surface border border-line text-slate-900 dark:text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-md bg-accent/10 text-accent border border-accent/25 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap tabular-nums">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Automatizaciones & Tareas por Etapa
              </h2>
              <span className="text-emerald-600 dark:text-emerald-400 text-2xs font-semibold flex items-center gap-1">
                <Mail className="w-3 h-3" /> {emailActivasCount} emails activos
              </span>
              <span className="text-blue-600 dark:text-blue-400 text-2xs font-semibold flex items-center gap-1">
                <CheckSquare className="w-3 h-3" /> {tareasActivasCount} tareas activas
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 max-w-2xl leading-relaxed">
              Configura o pausa tanto el envío de correos electrónicos automáticos como la asignación de tareas internas de seguimiento cuando un negocio o proyecto avanza de fase.
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={handleReset}
            disabled={isResetting}
            className="px-2.5 py-1.5 rounded-md bg-inset hover:bg-surface-hover border border-line text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar Predeterminados</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-surface border border-line rounded-lg p-2.5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
          {/* Pipeline selector tabs */}
          <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto pb-0.5 sm:pb-0 tabular-nums">
            <button
              onClick={() => setSelectedPipeline('todos')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                selectedPipeline === 'todos'
                  ? 'bg-raised text-slate-900 dark:text-white border border-line-strong font-semibold'
                  : 'bg-inset text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-surface-hover border border-transparent'
              }`}
            >
              <span>Todos los Pipelines</span>
              <span className="text-2xs px-1.5 py-0.5 rounded bg-surface border border-line text-slate-600 dark:text-zinc-400">
                {allPlantillas.length}
              </span>
            </button>

            <button
              onClick={() => setSelectedPipeline('ventas')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                selectedPipeline === 'ventas'
                  ? 'bg-raised text-slate-900 dark:text-white border border-line-strong font-semibold'
                  : 'bg-inset text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-surface-hover border border-transparent'
              }`}
            >
              <span>Pipeline Ventas</span>
              <span className="text-2xs text-amber-600 dark:text-amber-400 font-semibold">
                {ventasCount}
              </span>
            </button>

            <button
              onClick={() => setSelectedPipeline('desarrollo')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                selectedPipeline === 'desarrollo'
                  ? 'bg-raised text-slate-900 dark:text-white border border-line-strong font-semibold'
                  : 'bg-inset text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-surface-hover border border-transparent'
              }`}
            >
              <span>Pipeline Desarrollo</span>
              <span className="text-2xs text-blue-600 dark:text-blue-400 font-semibold">
                {desarrolloCount}
              </span>
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por etapa, tarea o disparador..."
              className="w-full pl-8 pr-3 py-1 bg-inset border border-line rounded-md text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
            />
          </div>
        </div>
      </div>

      {/* Grid of Automatic Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {plantillas.map(p => {
          const isVentas = p.pipeline === 'ventas';
          const isEmailActivo = p.activa !== false;
          const isTareaActiva = p.tarea_activa === true;

          return (
            <div
              key={p.id}
              className={`${cardHover} p-3 rounded-lg border transition-colors flex flex-col justify-between ${
                isEmailActivo || isTareaActiva
                  ? 'bg-surface border-line hover:border-line-strong'
                  : 'bg-inset/70 dark:bg-page border-line opacity-75'
              }`}
            >
              <div>
                {/* Card Header: Pipeline Badge + Stage */}
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-2xs font-semibold ${
                          isVentas
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {isVentas ? 'Pipeline Ventas' : 'Pipeline Desarrollo'}
                      </span>
                      <StageBadge etapa={p.etapa} size="sm" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{p.nombreEtapa}</span>
                    </h3>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleEdit(p)}
                      className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
                      title="Configurar automatizaciones"
                    >
                      <Sliders className="w-3.5 h-3.5 text-accent" />
                    </button>
                  )}
                </div>

                {/* Trigger & Purpose Badges */}
                <div className="mb-2.5">
                  <div className="px-2.5 py-1.5 rounded-md bg-inset border border-line text-2xs flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span className="text-slate-600 dark:text-zinc-300 font-medium">
                      <strong className="font-semibold text-slate-800 dark:text-zinc-200">Disparo:</strong> {p.disparador}
                    </span>
                  </div>
                </div>

                {/* SECTION 1: TAREA AUTOMÁTICA */}
                <div className="mb-2.5 space-y-1.5 not-first:border-t not-first:border-line not-first:pt-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-accent" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-white">
                        Tarea Automática de Etapa
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-2xs font-medium ${
                          isTareaActiva ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {isTareaActiva ? 'Activa' : 'Pausada'}
                      </span>
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => toggleTareaActiva(p.etapa, p.pipeline)}
                        title={
                          !isAdmin
                            ? 'Solo administradores pueden modificar automatizaciones'
                            : isTareaActiva
                              ? 'Pausar creación de tareas'
                              : 'Activar tarea automática'
                        }
                        className={`relative inline-flex h-4 w-7 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          isAdmin ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                        } ${isTareaActiva ? 'bg-accent' : 'bg-slate-300 dark:bg-raised'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-surface ring-0 transition duration-200 ease-in-out ${
                            isTareaActiva ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {p.tarea_titulo ? (
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium text-slate-800 dark:text-zinc-200 line-clamp-1">
                        {p.tarea_titulo}
                      </p>
                      <div className="flex items-center gap-2 text-2xs text-slate-500 dark:text-zinc-400 flex-wrap tabular-nums">
                        <span className="capitalize">Prioridad: {p.tarea_prioridad || 'alta'}</span>
                        <span>•</span>
                        <span>Vence en: {p.tarea_dias_vencimiento ?? 2} días</span>
                        {Array.isArray(p.tareas_kickoff) && p.tareas_kickoff.length > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-accent font-medium">
                              +{p.tareas_kickoff.length} tareas de kickoff
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-muted italic">
                      Sin tarea asignada a esta etapa
                    </p>
                  )}
                </div>

                {/* SECTION 2: EMAIL AUTOMÁTICO */}
                <div className="space-y-1.5 not-first:border-t not-first:border-line not-first:pt-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-500" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-white">
                        Notificación por Email
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-2xs font-medium ${
                          isEmailActivo ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {isEmailActivo ? 'Activo' : 'Pausado'}
                      </span>
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => toggleActiva(p.etapa, p.pipeline)}
                        title={
                          !isAdmin
                            ? 'Solo administradores pueden modificar automatizaciones'
                            : isEmailActivo
                              ? 'Pausar envío de emails'
                              : 'Activar emails'
                        }
                        className={`relative inline-flex h-4 w-7 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          isAdmin ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                        } ${isEmailActivo ? 'bg-blue-600' : 'bg-slate-300 dark:bg-raised'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-surface ring-0 transition duration-200 ease-in-out ${
                            isEmailActivo ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="text-xs font-medium text-slate-700 dark:text-zinc-300 truncate">
                    <strong className="font-semibold">Asunto:</strong> {p.asunto}
                  </div>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-line">
                <button
                  type="button"
                  onClick={() => handleCopy(p.contenido, p.id)}
                  className="px-2.5 py-1 rounded-md bg-inset hover:bg-surface-hover border border-line text-2xs font-medium text-slate-700 dark:text-zinc-300 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === p.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-slate-400" />
                      <span>Copiar Email</span>
                    </>
                  )}
                </button>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(p, 'tarea')}
                      className="px-2.5 py-1 rounded-md bg-inset hover:bg-surface-hover border border-line text-2xs font-medium text-slate-700 dark:text-zinc-300 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <CheckSquare className="w-3 h-3 text-accent" />
                      <span>Editar Tarea</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEdit(p, 'email')}
                      className="px-2.5 py-1 rounded-md bg-accent hover:bg-accent-hover text-white text-2xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Personalizar</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal for editing Email & Tarea */}
      <PlantillaAutomaticaModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        plantilla={editingPlantilla}
        defaultTab={defaultModalTab}
        onSave={async updated => {
          await savePlantillaAutomatica(updated);
        }}
        isSaving={isSaving}
      />

      <ConfirmationModal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        onConfirm={handleConfirmReset}
        title="¿Restaurar automatizaciones?"
        message="¿Deseas restaurar todas las automatizaciones y tareas a los valores predeterminados de SYNTX?"
        confirmText="Restaurar Predeterminados"
        variant="warning"
        isLoading={isResetting}
      />
    </div>
  );
}
