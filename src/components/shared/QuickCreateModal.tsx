import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCRMModalState, useCRMActions } from '../../context/CRMContext';
import { X, Building2, Users, Target, CheckSquare, FileText, CalendarDays } from 'lucide-react';
import { QuickCreateEmpresaForm } from './quick-create/QuickCreateEmpresaForm';
import { QuickCreateContactForm } from './quick-create/QuickCreateContactForm';
import { QuickCreateDealForm } from './quick-create/QuickCreateDealForm';
import { QuickCreateTaskForm } from './quick-create/QuickCreateTaskForm';
import { QuickCreateNoteForm } from './quick-create/QuickCreateNoteForm';
import { QuickCreateMeetingForm } from './quick-create/QuickCreateMeetingForm';

export const QuickCreateModal = React.memo(function QuickCreateModal() {
  const navigate = useNavigate();
  const {
    quickCreateType,
    selectedContactForModal,
    selectedDealForModal,
    selectedEmpresaForModal,
  } = useCRMModalState();
  const { closeQuickCreate, openQuickCreate } = useCRMActions();

  const handleGoToDocumentos = useCallback(() => {
    closeQuickCreate();
    navigate('/documentos');
  }, [closeQuickCreate, navigate]);

  if (!quickCreateType) return null;

  const isNoteTab = quickCreateType === 'nota' || quickCreateType === 'actividad' || quickCreateType === 'llamada';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header with 6 clear entity switcher tabs */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line bg-inset dark:bg-page shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => openQuickCreate('empresa')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'empresa'
                  ? 'bg-surface text-accent border border-line-strong'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Empresa</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('contacto')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'contacto'
                  ? 'bg-surface text-accent border border-line-strong'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Contacto</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('proyecto')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'negocio' || quickCreateType === 'proyecto'
                  ? 'bg-surface text-accent border border-line-strong'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Target className="w-4 h-4" />
              <span>Proyecto</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('tarea')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'tarea'
                  ? 'bg-surface text-accent border border-line-strong'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>Tarea</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('reunion')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'reunion'
                  ? 'bg-surface text-accent border border-line-strong'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>Reunión</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('nota')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isNoteTab
                  ? 'bg-surface text-accent border border-line-strong'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Nota / Llamada</span>
            </button>
          </div>

          <button
            type="button"
            onClick={closeQuickCreate}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-md hover:bg-surface-hover transition-colors cursor-pointer ml-2 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body - Render active subform */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {quickCreateType === 'empresa' && (
            <QuickCreateEmpresaForm onClose={closeQuickCreate} />
          )}
          {quickCreateType === 'contacto' && (
            <QuickCreateContactForm
              key={selectedEmpresaForModal || 'default'}
              onClose={closeQuickCreate}
              defaultEmpresaId={selectedEmpresaForModal || undefined}
            />
          )}
          {(quickCreateType === 'negocio' || quickCreateType === 'proyecto') && (
            <QuickCreateDealForm
              key={`${quickCreateType}-${selectedContactForModal || ''}-${selectedEmpresaForModal || ''}`}
              onClose={closeQuickCreate}
              defaultContactId={selectedContactForModal || undefined}
              defaultEmpresaId={selectedEmpresaForModal || undefined}
              initialPipeline={quickCreateType === 'proyecto' ? 'desarrollo' : 'ventas'}
            />
          )}
          {quickCreateType === 'tarea' && (
            <QuickCreateTaskForm
              onClose={closeQuickCreate}
              defaultContactId={selectedContactForModal || undefined}
              defaultDealId={selectedDealForModal || undefined}
            />
          )}
          {quickCreateType === 'reunion' && (
            <QuickCreateMeetingForm
              onClose={closeQuickCreate}
              defaultContactId={selectedContactForModal || undefined}
              defaultDealId={selectedDealForModal || undefined}
            />
          )}
          {isNoteTab && (
            <QuickCreateNoteForm
              onClose={closeQuickCreate}
              defaultContactId={selectedContactForModal || undefined}
              defaultDealId={selectedDealForModal || undefined}
              initialType={quickCreateType === 'llamada' ? 'llamada' : 'nota'}
            />
          )}
          {quickCreateType === 'documento' && (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-zinc-300">
                Los documentos y presupuestos detallados se crean desde el módulo de Documentos.
              </p>
              <button
                type="button"
                onClick={handleGoToDocumentos}
                className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Ir a Documentos
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
