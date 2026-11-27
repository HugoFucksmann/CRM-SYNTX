import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useCRM } from '../../context/CRMContext';
import { X, Building2, Users, Target, CheckSquare, FileText, CalendarDays } from 'lucide-react';
import { QuickCreateEmpresaForm } from './quick-create/QuickCreateEmpresaForm';
import { QuickCreateContactForm } from './quick-create/QuickCreateContactForm';
import { QuickCreateDealForm } from './quick-create/QuickCreateDealForm';
import { QuickCreateTaskForm } from './quick-create/QuickCreateTaskForm';
import { QuickCreateNoteForm } from './quick-create/QuickCreateNoteForm';
import { QuickCreateMeetingForm } from './quick-create/QuickCreateMeetingForm';

export function QuickCreateModal() {
  const navigate = useNavigate();
  const {
    quickCreateType,
    closeQuickCreate,
    selectedContactForModal,
    selectedDealForModal,
    openQuickCreate,
  } = useCRM();

  if (!quickCreateType) return null;

  const isNoteTab = quickCreateType === 'nota' || quickCreateType === 'actividad' || quickCreateType === 'llamada';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header with 6 clear entity switcher tabs */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#0b0b0d]">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => openQuickCreate('empresa')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'empresa'
                  ? 'bg-white dark:bg-[#141417] text-[#ff5500] shadow-xs border border-slate-200 dark:border-[#1f1f24]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Empresa</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('contacto')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'contacto'
                  ? 'bg-white dark:bg-[#141417] text-[#ff5500] shadow-xs border border-slate-200 dark:border-[#1f1f24]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Contacto</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('proyecto')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'negocio' || quickCreateType === 'proyecto'
                  ? 'bg-white dark:bg-[#141417] text-[#ff5500] shadow-xs border border-slate-200 dark:border-[#1f1f24]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Proyecto</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('tarea')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'tarea'
                  ? 'bg-white dark:bg-[#141417] text-[#ff5500] shadow-xs border border-slate-200 dark:border-[#1f1f24]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Tarea</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('reunion')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickCreateType === 'reunion'
                  ? 'bg-white dark:bg-[#141417] text-[#ff5500] shadow-xs border border-slate-200 dark:border-[#1f1f24]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Reunión</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('nota')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isNoteTab
                  ? 'bg-white dark:bg-[#141417] text-[#ff5500] shadow-xs border border-slate-200 dark:border-[#1f1f24]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Nota / Llamada</span>
            </button>
          </div>

          <button
            type="button"
            onClick={closeQuickCreate}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-surface-hover transition-colors cursor-pointer ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body - Render active subform */}
        <div className="overflow-y-auto max-h-[calc(90vh-60px)]">
          {quickCreateType === 'empresa' && (
            <QuickCreateEmpresaForm onClose={closeQuickCreate} />
          )}
          {quickCreateType === 'contacto' && (
            <QuickCreateContactForm onClose={closeQuickCreate} />
          )}
          {(quickCreateType === 'negocio' || quickCreateType === 'proyecto') && (
            <QuickCreateDealForm
              onClose={closeQuickCreate}
              defaultContactId={selectedContactForModal || undefined}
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
              <p className="text-xs text-slate-600 dark:text-zinc-300">
                Los documentos y presupuestos detallados se crean desde el módulo de Documentos.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeQuickCreate();
                  navigate('/documentos');
                }}
                className="px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Ir a Documentos
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
