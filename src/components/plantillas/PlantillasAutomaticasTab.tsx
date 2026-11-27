import React, { useState, useRef, useEffect } from 'react';
import {
  usePlantillasAutomaticas,
} from '../../hooks/usePlantillasAutomaticas';
import { PlantillaAutomaticaEtapa, PipelineTipo } from '../../types/crm';
import { PlantillaAutomaticaModal } from './PlantillaAutomaticaModal';
import { StageBadge } from '../shared/StageBadge';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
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

  const { success } = useToast();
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
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    success('Texto copiado al portapapeles');
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedId(null);
    }, 2000);
  };

  const handleReset = () => {
    setShowResetModal(true);
  };

  const handleConfirmReset = async () => {
    await resetPlantillasAutomaticas();
    setShowResetModal(false);
  };

  const ventasCount = allPlantillas.filter(p => p.pipeline === 'ventas').length;
  const desarrolloCount = allPlantillas.filter(p => p.pipeline === 'desarrollo').length;
  const emailActivasCount = allPlantillas.filter(p => p.activa !== false).length;
  const tareasActivasCount = allPlantillas.filter(p => p.tarea_activa === true).length;

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Information Banner */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#0f1118] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#ff5500]/15 dark:bg-[#ff5500]/20 text-[#ff5500] border border-[#ff5500]/30 shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Automatizaciones & Tareas por Etapa
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-2xs font-bold flex items-center gap-1">
                <Mail className="w-3 h-3" /> {emailActivasCount} emails activos
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-500/30 text-2xs font-bold flex items-center gap-1">
                <CheckSquare className="w-3 h-3" /> {tareasActivasCount} tareas activas
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              Configura o pausa tanto el envío de correos electrónicos automáticos como la asignación de tareas internas de seguimiento cuando un negocio o proyecto avanza de fase.
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={handleReset}
            disabled={isResetting}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#1b1b20] dark:hover:bg-surface-hover border border-slate-200 dark:border-[#282c3c] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar Predeterminados</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Pipeline selector tabs */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setSelectedPipeline('todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedPipeline === 'todos'
                  ? 'bg-[#ff5500] text-white font-semibold shadow-xs'
                  : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-200 dark:hover:bg-surface-hover'
              }`}
            >
              <span>Todos los Pipelines</span>
              <span className="text-2xs px-1.5 py-0.5 rounded-full bg-black/20 text-white">
                {allPlantillas.length}
              </span>
            </button>

            <button
              onClick={() => setSelectedPipeline('ventas')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedPipeline === 'ventas'
                  ? 'bg-amber-600 text-white font-semibold shadow-xs'
                  : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-200 dark:hover:bg-surface-hover'
              }`}
            >
              <span>Pipeline Ventas</span>
              <span className="text-2xs px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold">
                {ventasCount}
              </span>
            </button>

            <button
              onClick={() => setSelectedPipeline('desarrollo')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedPipeline === 'desarrollo'
                  ? 'bg-blue-600 text-white font-semibold shadow-xs'
                  : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-200 dark:hover:bg-surface-hover'
              }`}
            >
              <span>Pipeline Desarrollo</span>
              <span className="text-2xs px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 font-bold">
                {desarrolloCount}
              </span>
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por etapa, tarea o disparador..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
            />
          </div>
        </div>
      </div>

      {/* Grid of Automatic Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plantillas.map(p => {
          const isVentas = p.pipeline === 'ventas';
          const isEmailActivo = p.activa !== false;
          const isTareaActiva = p.tarea_activa === true;

          return (
            <div
              key={p.id}
              className={`p-4.5 rounded-2xl border transition-all flex flex-col justify-between ${
                isEmailActivo || isTareaActiva
                  ? 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#2b3040] shadow-xs'
                  : 'bg-slate-50/70 dark:bg-[#090a0d] border-slate-200 dark:border-[#15171f] opacity-75'
              }`}
            >
              <div>
                {/* Card Header: Pipeline Badge + Stage */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-2xs  font-bold px-2 py-0.5 rounded-md   ${
                          isVentas
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                            : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                        }`}
                      >
                        {isVentas ? 'Pipeline Ventas' : 'Pipeline Desarrollo'}
                      </span>
                      <StageBadge etapa={p.etapa} size="sm" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{p.nombreEtapa}</span>
                    </h3>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleEdit(p)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
                      title="Configurar automatizaciones"
                    >
                      <Sliders className="w-4 h-4 text-[#ff5500]" />
                    </button>
                  )}
                </div>

                {/* Trigger & Purpose Badges */}
                <div className="space-y-2 mb-3">
                  <div className="p-2 rounded-xl bg-orange-500/5 dark:bg-[#141722] border border-orange-500/10 dark:border-[#202538] text-2xs flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-[#ff5500] shrink-0" />
                    <span className="text-slate-600 dark:text-zinc-300 font-medium">
                      <strong>Disparo:</strong> {p.disparador}
                    </span>
                  </div>
                </div>

                {/* SECTION 1: TAREA AUTOMÁTICA */}
                <div className="mb-3.5 p-3 rounded-xl bg-slate-50 dark:bg-[#11131a] border border-slate-200 dark:border-[#1f1f24] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-[#ff5500]" />
                      <span className="text-xs font-bold text-slate-800 dark:text-white">
                        Tarea Automática de Etapa
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-2xs  font-bold ${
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
                        } ${isTareaActiva ? 'bg-[#ff5500]' : 'bg-slate-300 dark:bg-zinc-700'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            isTareaActiva ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {p.tarea_titulo ? (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-800 dark:text-zinc-200 line-clamp-1">
                        {p.tarea_titulo}
                      </p>
                      <div className="flex items-center gap-2 text-2xs text-slate-500 dark:text-zinc-400 flex-wrap">
                        <span className="capitalize">Prioridad: {p.tarea_prioridad || 'alta'}</span>
                        <span>•</span>
                        <span>Vence en: {p.tarea_dias_vencimiento ?? 2} días</span>
                        {Array.isArray(p.tareas_kickoff) && p.tareas_kickoff.length > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-[#ff5500] font-semibold">
                              +{p.tareas_kickoff.length} tareas de kickoff
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-zinc-500 italic">
                      Sin tarea asignada a esta etapa
                    </p>
                  )}
                </div>

                {/* SECTION 2: EMAIL AUTOMÁTICO */}
                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-[#0a0b0e] border border-slate-200/80 dark:border-[#181a24] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-500" />
                      <span className="text-xs font-bold text-slate-800 dark:text-white">
                        Notificación por Email
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-2xs  font-bold ${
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
                        } ${isEmailActivo ? 'bg-blue-600' : 'bg-slate-300 dark:bg-zinc-700'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            isEmailActivo ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="text-xs font-medium text-slate-700 dark:text-zinc-300 truncate">
                    <strong>Asunto:</strong> {p.asunto}
                  </div>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-200 dark:border-[#181a24]">
                <button
                  type="button"
                  onClick={() => handleCopy(p.contenido, p.id)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] text-2xs font-semibold text-slate-700 dark:text-zinc-300 transition-colors flex items-center gap-1 cursor-pointer"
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
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] text-2xs font-semibold text-slate-700 dark:text-zinc-300 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <CheckSquare className="w-3 h-3 text-[#ff5500]" />
                      <span>Editar Tarea</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEdit(p, 'email')}
                      className="px-3 py-1 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-2xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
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
