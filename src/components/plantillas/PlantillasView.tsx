import React, { useState, useRef, useEffect } from 'react';
import { usePlantillas, renderTemplateText } from '../../hooks/usePlantillas';
import { usePlantillasAutomaticas } from '../../hooks/usePlantillasAutomaticas';
import { useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { Plantilla, CategoriaPlantilla, CanalMensaje } from '../../types/crm';
import { PlantillaModal } from './PlantillaModal';
import { PlantillasAutomaticasTab } from './PlantillasAutomaticasTab';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_CRM_LINKS } from '../../constants/links';
import {
  Wand2,
  Search,
  Plus,
  Copy,
  Check,
  Edit2,
  Trash2,
  Sparkles,
  MessageSquare,
  Mail,
  Zap,
  UserCheck,
  Send,
  Eye,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmailPreviewModal, type EmailPreviewData } from './EmailPreviewModal';

const CATEGORIA_TABS: { id: CategoriaPlantilla | 'todas'; label: string }[] = [
  { id: 'todas', label: 'Todas las Plantillas' },
  { id: 'propuesta', label: 'Propuestas' },
  { id: 'reunion', label: 'Reuniones & Cal.com' },
  { id: 'seguimiento', label: 'Seguimientos' },
  { id: 'cierre', label: 'Cierre' },
  { id: 'email', label: 'Email' },
  { id: 'soporte', label: 'Briefs & Soporte' },
];

export function PlantillasView() {
  const [activeSection, setActiveSection] = useState<'manuales' | 'automaticas'>('manuales');
  const [selectedCategoria, setSelectedCategoria] = useState<CategoriaPlantilla | 'todas'>('todas');
  const [selectedCanal, setSelectedCanal] = useState<CanalMensaje | 'general' | 'todos'>('todos');
  const [searchTerm, setSearchTerm] = useState('');

  const {
    plantillas,
    allPlantillas,
    savePlantilla,
    deletePlantilla,
    isSaving,
    isError: isPlantillasError,
    error: plantillasError,
    refetch: refetchPlantillas,
  } = usePlantillas({
    categoria: selectedCategoria,
    canal: selectedCanal,
    searchTerm,
  });

  const {
    allPlantillas: autoTemplates,
    isError: isAutoError,
    error: autoError,
    refetch: refetchAuto,
  } = usePlantillasAutomaticas();

  const { contactos } = useContactos();
  const { negocios } = useNegocios();
  const { allProyectos } = useProyectos();
  const { success } = useToast();
  const { canWrite, canDeleteRecord } = useAuth();

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlantilla, setEditingPlantilla] = useState<Plantilla | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; titulo: string } | null>(null);
  const [isDeletingPlantilla, setIsDeletingPlantilla] = useState(false);

  // Variable Playground / Preview State
  const [selectedPlantillaForPreview, setSelectedPlantillaForPreview] = useState<Plantilla | null>(() => {
    return allPlantillas.length > 0 ? allPlantillas[0] : null;
  });
  const [selectedContactoId, setSelectedContactoId] = useState<string>(() => {
    return contactos.length > 0 ? contactos[0].id : '';
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Selected contact data for preview
  const previewContact = contactos.find(c => c.id === selectedContactoId) || contactos[0];
  const allDealsAndProjects = [...negocios, ...allProyectos];
  const previewDeal =
    allDealsAndProjects.find(
      item =>
        item.contacto_id === previewContact?.id ||
        item.cliente_id === previewContact?.id
    ) ||
    negocios[0] ||
    allProyectos[0];

  const activePlantilla = selectedPlantillaForPreview || plantillas[0] || allPlantillas[0];

  const renderedPreview = activePlantilla
    ? renderTemplateText(activePlantilla.contenido || '', {
        nombre: previewContact?.nombre || 'Martín Rodríguez',
        empresa: previewContact?.empresa || 'Apex Labs',
        email: previewContact?.email || 'martin@apexlabs.com',
        proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App & Plataforma Web',
        calcom_link: DEFAULT_CRM_LINKS.calcom_link,
        link_reunion: DEFAULT_CRM_LINKS.link_reunion,
        drive_link: DEFAULT_CRM_LINKS.drive_link,
        cloud_storage_link: 'https://supabase.com/dashboard/project/storage/documentos/Apex_Labs',
        storage_link: 'https://supabase.com/dashboard/project/storage/documentos/Apex_Labs',
      })
    : '';

  const renderedSubject =
    activePlantilla?.asunto
      ? renderTemplateText(activePlantilla.asunto, {
          nombre: previewContact?.nombre || 'Martín Rodríguez',
          empresa: previewContact?.empresa || 'Apex Labs',
          proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App & Plataforma Web',
        })
      : '';

  // Vista previa del mail (plantilla guardada o borrador del editor)
  const [emailPreview, setEmailPreview] = useState<EmailPreviewData | null>(null);

  const openEmailPreview = (draft: { titulo?: string; asunto?: string | null; cuerpo?: string | null }) => {
    const vars = {
      nombre: previewContact?.nombre || 'Martín Rodríguez',
      empresa: previewContact?.empresa || 'Apex Labs',
      email: previewContact?.email || 'martin@apexlabs.com',
      proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App & Plataforma Web',
      calcom_link: DEFAULT_CRM_LINKS.calcom_link,
      link_reunion: DEFAULT_CRM_LINKS.link_reunion,
      drive_link: DEFAULT_CRM_LINKS.drive_link,
      cloud_storage_link: 'https://supabase.com/dashboard/project/storage/documentos/Apex_Labs',
      storage_link: 'https://supabase.com/dashboard/project/storage/documentos/Apex_Labs',
    };
    setEmailPreview({
      titulo: draft.titulo,
      asunto: draft.asunto ? renderTemplateText(draft.asunto, vars) : '',
      cuerpo: renderTemplateText(draft.cuerpo || '', vars),
      recipientName: vars.nombre,
      recipientEmail: vars.email,
      projectRef: previewDeal?.nombre_proyecto || '',
    });
  };

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    success('Plantilla copiada al portapapeles');
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedId(null);
    }, 2000);
  };

  const handleOpenEdit = (p: Plantilla) => {
    if (!canWrite) return;
    setEditingPlantilla(p);
    setModalOpen(true);
  };

  const handleOpenCreate = () => {
    if (!canWrite) return;
    setEditingPlantilla(null);
    setModalOpen(true);
  };

  const handleDelete = (id: string, titulo: string, createdBy?: string | null) => {
    const ownerId = createdBy !== undefined ? createdBy : allPlantillas.find(p => p.id === id)?.created_by;
    if (!canDeleteRecord(ownerId)) return;
    setDeleteTarget({ id, titulo });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeletingPlantilla(true);
    try {
      await deletePlantilla(deleteTarget.id);
      if (selectedPlantillaForPreview?.id === deleteTarget.id) {
        setSelectedPlantillaForPreview(null);
      }
      setDeleteTarget(null);
    } finally {
      setIsDeletingPlantilla(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">Plantillas & Mensajes</h1><span className="px-2 py-0.5 rounded-full bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30 text-xs font-bold">
              {activeSection === 'manuales' ? `${allPlantillas.length} manuales` : `${autoTemplates.length} automáticas`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/inbox"
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#18181c] hover:bg-slate-100 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#ff5500]" />
            <span>Ir a Inbox</span>
          </Link>
          {activeSection === 'manuales' && (
            <button
              onClick={handleOpenCreate}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nueva plantilla'}
              className="px-3.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-[#ff5500]/10 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Plantilla</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Section Selector (Manuales vs Automáticas) */}
      <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] w-fit">
        <button
          type="button"
          onClick={() => setActiveSection('manuales')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeSection === 'manuales'
              ? 'bg-white dark:bg-[#1b1b20] text-slate-900 dark:text-white shadow-xs border border-slate-200/80 dark:border-[#262a38]'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-[#ff5500]" />
          <span>Plantillas Manuales & Snippets</span>
          <span className="px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-[#232635] text-2xs ">
            {allPlantillas.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('automaticas')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeSection === 'automaticas'
              ? 'bg-white dark:bg-[#1b1b20] text-slate-900 dark:text-white shadow-xs border border-slate-200/80 dark:border-[#262a38]'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Zap className="w-4 h-4 text-[#ff5500]" />
          <span>Automatizaciones por Etapa</span>
          <span className="px-1.5 py-0.5 rounded-full bg-orange-500/20 text-[#ff5500] text-2xs font-bold">
            {autoTemplates.length} etapas
          </span>
        </button>
      </div>

      {activeSection === 'manuales' && isPlantillasError && (
        <QueryErrorBanner
          title="No se pudieron cargar las plantillas manuales."
          error={plantillasError}
          onRetry={() => refetchPlantillas()}
        />
      )}

      {activeSection === 'automaticas' && isAutoError && (
        <QueryErrorBanner
          title="No se pudieron cargar las automatizaciones por etapa."
          error={autoError}
          onRetry={() => refetchAuto()}
        />
      )}

      {activeSection === 'automaticas' ? (
        <PlantillasAutomaticasTab />
      ) : (
        <>
          {/* Filters & Search */}
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 space-y-3 shadow-xs">
            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {CATEGORIA_TABS.map(tab => {
                const isSelected = selectedCategoria === tab.id;
                const count =
                  tab.id === 'todas'
                    ? allPlantillas.length
                    : allPlantillas.filter(p => p.categoria === tab.id).length;

                return (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedCategoria(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#ff5500] text-white font-semibold shadow-xs'
                        : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-200 dark:hover:bg-surface-hover'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-2xs  px-1.5 py-0.5 rounded-full ${
                        isSelected ? 'bg-black/30 text-white' : 'bg-slate-200 dark:bg-[#222530] text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Channel Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1 border-t border-slate-200 dark:border-[#161821]">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar por título, atajo /intro o contenido..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
                />
              </div>

              <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                <span className="text-2xs text-slate-500 dark:text-zinc-500 font-medium mr-1">Canal:</span>
                {(['todos', 'email', 'general'] as const).map(ch => (
                  <button
                    key={ch}
                    onClick={() => setSelectedCanal(ch)}
                    className={`px-2.5 py-1 rounded-md text-2xs font-medium transition-colors cursor-pointer ${
                      selectedCanal === ch
                        ? 'bg-slate-200 dark:bg-[#242838] text-slate-900 dark:text-white border border-slate-300 dark:border-[#373d52]'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover'
                    }`}
                  >
                    {ch === 'todos' ? 'Todos' : ch === 'email' ? 'Email' : 'General'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main Grid: Template Cards + Live Variable Sandbox */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: Template Cards List (7 cols) */}
            <div className="lg:col-span-7 space-y-3">
              {plantillas.length === 0 ? (
                <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[#1b1b20] flex items-center justify-center mx-auto text-slate-400 dark:text-zinc-500">
                    <Wand2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">No se encontraron plantillas</p>
                    <p className="text-xs text-slate-500 dark:text-zinc-500 max-w-sm mx-auto mt-1">
                      Intenta cambiar el filtro o crea una nueva plantilla para respuestas rápidas.
                    </p>
                  </div>
                  <button
                    onClick={handleOpenCreate}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear plantilla'}
                    className="px-3.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Crear Plantilla</span>
                  </button>
                </div>
              ) : (
                plantillas.map(p => {
                  const isSelected = activePlantilla?.id === p.id;
                  const hasShortcut = Boolean(p.atajo);

                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPlantillaForPreview(p)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer group ${
                        isSelected
                          ? 'bg-orange-50/90 dark:bg-[#12141c] border-[#ff5500] dark:border-[#ff5500]/50 shadow-sm shadow-[#ff5500]/10 ring-1 ring-[#ff5500]/30'
                          : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#2a2e3d] hover:bg-slate-50 dark:hover:bg-surface-hover'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-xs font-bold transition-colors ${
                              isSelected
                                ? 'text-[#ff5500]'
                                : 'text-slate-900 dark:text-white group-hover:text-[#ff5500]'
                            }`}
                          >
                            {p.titulo}
                          </span>
                          {hasShortcut && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#181b24] border border-slate-200 dark:border-[#262a38] text-2xs text-[#ff5500] font-bold">
                              {p.atajo}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 opacity-90">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#181b25] border border-slate-200 dark:border-[#26262c] text-2xs text-slate-600 dark:text-zinc-400 capitalize">
                            {p.categoria}
                          </span>
                          <span className="text-2xs text-slate-500 dark:text-zinc-500">
                            {p.canal === 'email' ? '✉️ Email' : '🌐 Gen'}
                          </span>
                        </div>
                      </div>

                      {p.asunto && (
                        <div className="text-2xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-slate-400 dark:text-zinc-500 shrink-0" />
                          <span className="truncate">Asunto: {p.asunto}</span>
                        </div>
                      )}

                      <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-3 leading-relaxed whitespace-pre-wrap font-sans">
                        {p.contenido}
                      </p>

                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-200 dark:border-[#181a24]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setSelectedPlantillaForPreview(p);
                              openEmailPreview({ titulo: p.titulo, asunto: p.asunto, cuerpo: p.contenido });
                            }}
                            className="px-2.5 py-1 rounded-md bg-[#ff5500]/10 hover:bg-[#ff5500] hover:text-white border border-[#ff5500]/30 hover:border-transparent text-2xs font-semibold text-[#ff5500] transition-all flex items-center gap-1 cursor-pointer"
                            title="Ver cómo queda esta plantilla en el mail"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Ver mail</span>
                          </button>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleCopy(p.contenido || '', p.id);
                            }}
                            className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#18181c] hover:bg-[#ff5500] hover:text-white border border-slate-200 dark:border-[#242838] hover:border-transparent text-2xs font-semibold text-slate-700 dark:text-zinc-300 transition-all flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === p.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(p)}
                            disabled={!canWrite}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar plantilla'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id, p.titulo, p.created_by)}
                            disabled={!canDeleteRecord(p.created_by)}
                            className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={!canDeleteRecord(p.created_by) ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar plantilla'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Right Column: Live Variable Substitution Sandbox (5 cols) */}
            <div className="lg:col-span-5">
              <div className="sticky top-20 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-4 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1f1f24] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#ff5500]/15 flex items-center justify-center border border-[#ff5500]/30 text-[#ff5500]">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                        Simulador & Vista Previa en Vivo
                      </h3>
                      <p className="text-2xs text-slate-500 dark:text-zinc-400">
                        Sustitución automática con datos reales del CRM
                      </p>
                    </div>
                  </div>
                </div>

                {/* Contact Selector */}
                <div>
                  <label className="block text-2xs font-semibold text-slate-600 dark:text-zinc-400 mb-1 flex items-center gap-1">
                    <UserCheck className="w-3 h-3 text-[#ff5500]" />
                    <span>Simular con Contacto:</span>
                  </label>
                  <select
                    value={selectedContactoId || previewContact?.id || ''}
                    onChange={e => setSelectedContactoId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                  >
                    {contactos.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Simulated Values Pill List */}
                <div className="grid grid-cols-2 gap-2 text-2xs ">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c]">
                    <span className="text-slate-400 dark:text-zinc-500 block">{'{{nombre}}'}</span>
                    <span className="text-slate-900 dark:text-white font-semibold truncate block">
                      {previewContact?.nombre || 'Martín Rodríguez'}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c]">
                    <span className="text-slate-400 dark:text-zinc-500 block">{'{{empresa}}'}</span>
                    <span className="text-slate-900 dark:text-white font-semibold truncate block">
                      {previewContact?.empresa || 'Apex Labs'}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c]">
                    <span className="text-slate-400 dark:text-zinc-500 block">{'{{proyecto}}'}</span>
                    <span className="text-slate-900 dark:text-white font-semibold truncate block">
                      {previewDeal?.nombre_proyecto || 'Desarrollo App Móvil'}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c]">
                    <span className="text-slate-400 dark:text-zinc-500 block">{'{{calcom_link}}'}</span>
                    <span className="text-[#ff5500] font-semibold truncate block" title={DEFAULT_CRM_LINKS.calcom_link}>
                      {DEFAULT_CRM_LINKS.calcom_link.replace(/^https?:\/\//, '')}
                    </span>
                  </div>
                </div>

                {/* Rendered Live Preview Card */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1f1f24]">
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-bold text-slate-700 dark:text-zinc-300">
                      Resultado para enviar:
                    </span>
                    {activePlantilla && (
                      <span className="text-2xs text-[#ff5500] font-bold">
                        {activePlantilla.titulo}
                      </span>
                    )}
                  </div>

                  {renderedSubject && (
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-900 dark:text-white">
                      <span className="text-2xs text-slate-400 dark:text-zinc-500 block">Asunto:</span>
                      {renderedSubject}
                    </div>
                  )}

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed min-h-[120px] max-h-[220px] overflow-y-auto">
                    {renderedPreview || 'Selecciona una plantilla para ver su previsualización.'}
                  </div>

                  {activePlantilla && (
                    <button
                      type="button"
                      onClick={() =>
                        openEmailPreview({
                          titulo: activePlantilla.titulo,
                          asunto: activePlantilla.asunto,
                          cuerpo: activePlantilla.contenido,
                        })
                      }
                      className="w-full py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#26262c] text-slate-800 dark:text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#ff5500]" />
                      <span>Ver cómo queda en el mail</span>
                    </button>
                  )}

                  {activePlantilla && (
                    <button
                      type="button"
                      onClick={() => handleCopy(renderedPreview, 'preview-btn')}
                      className="w-full py-2 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    >
                      {copiedId === 'preview-btn' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Texto Personalizado Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar Texto Personalizado</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Manual Template Create/Edit Modal */}
      <PlantillaModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingPlantilla(null);
        }}
        initialData={editingPlantilla}
        onSave={async p => {
          await savePlantilla(p);
        }}
        onPreview={draft => openEmailPreview(draft)}
        isSaving={isSaving}
      />

      <EmailPreviewModal data={emailPreview} onClose={() => setEmailPreview(null)} />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar plantilla?"
        message={`¿Estás seguro de eliminar la plantilla "${deleteTarget?.titulo || ''}"? Esta acción no se puede deshacer.`}
        confirmText="Eliminar Plantilla"
        variant="danger"
        isLoading={isDeletingPlantilla}
      />
    </div>
  );
}
