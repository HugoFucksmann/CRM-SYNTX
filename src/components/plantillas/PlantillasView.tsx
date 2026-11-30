import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { usePlantillas, renderTemplateText } from '../../hooks/usePlantillas';
import { usePlantillasAutomaticas } from '../../hooks/usePlantillasAutomaticas';
import { useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plantilla, CategoriaPlantilla, CanalMensaje } from '../../types/crm';
import { PlantillaModal } from './PlantillaModal';
import { PlantillasAutomaticasTab } from './PlantillasAutomaticasTab';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { ColorBadge, ToneIconTile, type BadgeTone } from '../shared/ColorBadge';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useCardHover } from '../../hooks/useCardHover';
import { useProgressiveList } from '../../hooks/useProgressiveList';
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

const CANAL_FILTERS = ['todos', 'email', 'general'] as const;

function getCategoriaTone(categoria?: string | null): BadgeTone {
  switch (categoria) {
    case 'propuesta':
      return 'accent';
    case 'reunion':
      return 'purple';
    case 'seguimiento':
      return 'emerald';
    case 'cierre':
      return 'sky';
    case 'email':
      return 'blue';
    case 'soporte':
      return 'indigo';
    default:
      return 'muted';
  }
}

interface PlantillaCardProps {
  plantilla: Plantilla;
  cardHover: string;
  isSelected: boolean;
  isCopied: boolean;
  canWrite: boolean;
  canDelete: boolean;
  onSelect: (p: Plantilla) => void;
  onPreview: (p: Plantilla) => void;
  onCopy: (text: string, id: string) => void;
  onEdit: (p: Plantilla) => void;
  onDelete: (id: string, titulo: string, createdBy?: string | null) => void;
}

const PlantillaCard = React.memo(function PlantillaCard({
  plantilla: p,
  cardHover,
  isSelected,
  isCopied,
  canWrite,
  canDelete,
  onSelect,
  onPreview,
  onCopy,
  onEdit,
  onDelete,
}: PlantillaCardProps) {
  const hasShortcut = Boolean(p.atajo);
  const categoriaTone = getCategoriaTone(p.categoria);

  return (
    <div
      onClick={() => onSelect(p)}
      className={`${cardHover} p-3 rounded-lg border transition-colors cursor-pointer group ${
        isSelected
          ? 'bg-inset border-accent/60'
          : 'bg-surface border-line hover:border-line-strong hover:bg-surface-hover'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <ToneIconTile tone={categoriaTone}>
            {p.canal === 'email' ? (
              <Mail className="w-3.5 h-3.5" />
            ) : (
              <MessageSquare className="w-3.5 h-3.5" />
            )}
          </ToneIconTile>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'text-accent'
                    : 'text-slate-900 dark:text-white group-hover:text-accent'
                }`}
              >
                {p.titulo}
              </span>
              {hasShortcut && (
                <ColorBadge tone="accent" mono>
                  {p.atajo}
                </ColorBadge>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <ColorBadge tone={categoriaTone} className="capitalize">
                {p.categoria}
              </ColorBadge>
              <span className="text-faint text-2xs">·</span>
              <ColorBadge tone={p.canal === 'email' ? 'blue' : 'muted'}>
                {p.canal === 'email' ? 'Email' : 'General'}
              </ColorBadge>
            </div>
          </div>
        </div>
      </div>

      {p.asunto && (
        <div className="text-2xs font-medium text-slate-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5">
          <Mail className="w-3 h-3 text-sky-600/80 dark:text-sky-400/80 shrink-0" />
          <span className="truncate">Asunto: {p.asunto}</span>
        </div>
      )}

      <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-3 leading-relaxed whitespace-pre-wrap font-sans">
        {p.contenido}
      </p>

      <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-line">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onPreview(p);
            }}
            className="px-2 py-1 rounded-md bg-accent/10 hover:bg-accent hover:text-white border border-accent/25 hover:border-transparent text-2xs font-medium text-accent transition-colors flex items-center gap-1 cursor-pointer"
            title="Ver cómo queda esta plantilla en el mail"
          >
            <Eye className="w-3 h-3" />
            <span>Ver mail</span>
          </button>
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onCopy(p.contenido || '', p.id);
            }}
            className="px-2 py-1 rounded-md bg-inset hover:bg-surface-hover border border-line text-2xs font-medium text-slate-700 dark:text-zinc-300 transition-colors flex items-center gap-1 cursor-pointer"
          >
            {isCopied ? (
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

        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onEdit(p)}
            disabled={!canWrite}
            className="p-1.5 rounded-md hover:bg-raised text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar plantilla'}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(p.id, p.titulo, p.created_by)}
            disabled={!canDelete}
            className="p-1.5 rounded-md hover:bg-rose-500/10 text-slate-400 dark:text-zinc-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canDelete ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar plantilla'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});

export function PlantillasView() {
  const cardHover = useCardHover();
  const [activeSection, setActiveSection] = useState<'manuales' | 'automaticas'>('manuales');
  const [selectedCategoria, setSelectedCategoria] = useState<CategoriaPlantilla | 'todas'>('todas');
  const [selectedCanal, setSelectedCanal] = useState<CanalMensaje | 'general' | 'todos'>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 200);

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
    searchTerm: debouncedSearchTerm,
  });

  const {
    visibleItems: visiblePlantillas,
    visibleCount: visiblePlantillasCount,
    totalCount: totalPlantillasCount,
    hasMore: hasMorePlantillas,
    showMore: showMorePlantillas,
  } = useProgressiveList(plantillas, {
    initialLimit: 30,
    step: 30,
    resetKey: `${selectedCategoria}:${selectedCanal}:${debouncedSearchTerm}`,
  });

  const {
    allPlantillas: autoTemplates,
    isError: isAutoError,
    error: autoError,
    refetch: refetchAuto,
  } = usePlantillasAutomaticas();

  const isManualesSection = activeSection === 'manuales';
  const { contactos } = useContactos('', { enabled: isManualesSection });
  const { negocios } = useNegocios({ enabled: isManualesSection });
  const { proyectos } = useProyectos({ enabled: isManualesSection });
  const { success, error: toastError } = useToast();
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
  const previewContact = useMemo(
    () => contactos.find(c => c.id === selectedContactoId) || contactos[0],
    [contactos, selectedContactoId]
  );
  const previewDeal = useMemo(
    () =>
      negocios.find(
        item =>
          item.contacto_id === previewContact?.id ||
          item.cliente_id === previewContact?.id
      ) ||
      proyectos.find(
        item =>
          item.contacto_id === previewContact?.id ||
          item.cliente_id === previewContact?.id
      ) ||
      negocios[0] ||
      proyectos[0],
    [negocios, proyectos, previewContact?.id]
  );

  const activePlantilla = selectedPlantillaForPreview || plantillas[0] || allPlantillas[0];

  const previewTemplateVars = useMemo(
    () => ({
      nombre: previewContact?.nombre || 'Martín Rodríguez',
      empresa: previewContact?.empresa || 'Apex Labs',
      email: previewContact?.email || 'martin@apexlabs.com',
      proyecto: previewDeal?.nombre_proyecto || 'Desarrollo App & Plataforma Web',
      calcom_link: DEFAULT_CRM_LINKS.calcom_link,
      link_reunion: DEFAULT_CRM_LINKS.link_reunion,
      drive_link: DEFAULT_CRM_LINKS.drive_link,
      cloud_storage_link: 'https://supabase.com/dashboard/project/storage/documentos/Apex_Labs',
      storage_link: 'https://supabase.com/dashboard/project/storage/documentos/Apex_Labs',
    }),
    [previewContact?.nombre, previewContact?.empresa, previewContact?.email, previewDeal?.nombre_proyecto]
  );

  const renderedPreview = useMemo(
    () => (activePlantilla ? renderTemplateText(activePlantilla.contenido || '', previewTemplateVars) : ''),
    [activePlantilla, previewTemplateVars]
  );

  const renderedSubject = useMemo(
    () => (activePlantilla?.asunto ? renderTemplateText(activePlantilla.asunto, previewTemplateVars) : ''),
    [activePlantilla, previewTemplateVars]
  );

  const categoriaCounts = useMemo(() => {
    const counts: Record<string, number> = { todas: allPlantillas.length };
    for (const p of allPlantillas) {
      if (p.categoria) {
        counts[p.categoria] = (counts[p.categoria] || 0) + 1;
      }
    }
    return counts;
  }, [allPlantillas]);

  // Vista previa del mail (plantilla guardada o borrador del editor)
  const [emailPreview, setEmailPreview] = useState<EmailPreviewData | null>(null);

  const openEmailPreview = useCallback(
    (draft: { titulo?: string; asunto?: string | null; cuerpo?: string | null }) => {
      setEmailPreview({
        titulo: draft.titulo,
        asunto: draft.asunto ? renderTemplateText(draft.asunto, previewTemplateVars) : '',
        cuerpo: renderTemplateText(draft.cuerpo || '', previewTemplateVars),
        recipientName: previewTemplateVars.nombre,
        recipientEmail: previewTemplateVars.email,
        projectRef: previewDeal?.nombre_proyecto || '',
      });
    },
    [previewTemplateVars, previewDeal?.nombre_proyecto]
  );

  const handlePreviewPlantilla = useCallback(
    (p: Plantilla) => {
      setSelectedPlantillaForPreview(p);
      openEmailPreview({ titulo: p.titulo, asunto: p.asunto, cuerpo: p.contenido });
    },
    [openEmailPreview]
  );

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleCopy = useCallback(
    async (text: string, id: string) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error('Clipboard unavailable');
        }
        await navigator.clipboard.writeText(text);
        if (!isMountedRef.current) return;
        setCopiedId(id);
        success('Plantilla copiada al portapapeles');
        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          copyTimerRef.current = null;
          if (isMountedRef.current) {
            setCopiedId(null);
          }
        }, 2000);
      } catch {
        if (isMountedRef.current) {
          toastError('No se pudo copiar al portapapeles');
        }
      }
    },
    [success, toastError]
  );

  const handleOpenEdit = useCallback(
    (p: Plantilla) => {
      if (!canWrite) return;
      setEditingPlantilla(p);
      setModalOpen(true);
    },
    [canWrite]
  );

  const handleOpenCreate = useCallback(() => {
    if (!canWrite) return;
    setEditingPlantilla(null);
    setModalOpen(true);
  }, [canWrite]);

  const handleDelete = useCallback(
    (id: string, titulo: string, createdBy?: string | null) => {
      const ownerId = createdBy !== undefined ? createdBy : allPlantillas.find(p => p.id === id)?.created_by;
      if (!canDeleteRecord(ownerId)) return;
      setDeleteTarget({ id, titulo });
    },
    [allPlantillas, canDeleteRecord]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setIsDeletingPlantilla(true);
    try {
      await deletePlantilla(deleteTarget.id);
      if (isMountedRef.current) {
        if (selectedPlantillaForPreview?.id === deleteTarget.id) {
          setSelectedPlantillaForPreview(null);
        }
        setDeleteTarget(null);
      }
    } finally {
      if (isMountedRef.current) {
        setIsDeletingPlantilla(false);
      }
    }
  }, [deleteTarget, deletePlantilla, selectedPlantillaForPreview?.id]);

  const handleCloseModal = useCallback(() => {
    setModalOpen(false);
    setEditingPlantilla(null);
  }, []);

  const handleSavePlantilla = useCallback(
    async (p: Partial<Plantilla>) => {
      await savePlantilla(p);
    },
    [savePlantilla]
  );

  const handleCloseEmailPreview = useCallback(() => setEmailPreview(null), []);
  const handleCloseDelete = useCallback(() => setDeleteTarget(null), []);

  return (
    <div className="space-y-3">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            Plantillas & Mensajes
          </h1>
          <ColorBadge tone="muted" className="tabular-nums">
            {activeSection === 'manuales' ? `${allPlantillas.length} manuales` : `${autoTemplates.length} automáticas`}
          </ColorBadge>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/inbox"
            className="px-2.5 py-1.5 rounded-md bg-surface hover:bg-surface-hover border border-line hover:border-line-strong text-xs font-medium text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-accent" />
            <span>Ir a Inbox</span>
          </Link>
          {activeSection === 'manuales' && (
            <button
              onClick={handleOpenCreate}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nueva plantilla'}
              className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Plantilla</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Section Selector (Manuales vs Automáticas) */}
      <div className="inline-flex items-center p-0.5 rounded-lg bg-inset border border-line w-fit tabular-nums">
        <button
          type="button"
          onClick={() => setActiveSection('manuales')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeSection === 'manuales'
              ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 text-accent" />
          <span>Plantillas Manuales & Snippets</span>
          <ColorBadge tone="muted">{allPlantillas.length}</ColorBadge>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('automaticas')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeSection === 'automaticas'
              ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-accent" />
          <span>Automatizaciones por Etapa</span>
          <ColorBadge tone="accent">{autoTemplates.length} etapas</ColorBadge>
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
          <div className="bg-surface border border-line rounded-lg p-2.5 space-y-2.5">
            {/* Category Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none tabular-nums">
              {CATEGORIA_TABS.map(tab => {
                const isSelected = selectedCategoria === tab.id;
                const count = categoriaCounts[tab.id] || 0;

                return (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedCategoria(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-raised text-slate-900 dark:text-white border border-line-strong font-semibold'
                        : 'bg-inset text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-surface-hover border border-transparent'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-2xs tabular-nums ${
                        isSelected
                          ? 'text-accent font-semibold'
                          : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Channel Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-line">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-muted" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar por título, atajo /intro o contenido..."
                  className="w-full pl-8 pr-3 py-1 bg-inset border border-line rounded-md text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
                />
              </div>

              <div className="flex items-center gap-1 w-full sm:w-auto justify-end">
                <span className="text-2xs text-slate-500 dark:text-muted font-medium mr-1">Canal:</span>
                {CANAL_FILTERS.map(ch => (
                  <button
                    key={ch}
                    onClick={() => setSelectedCanal(ch)}
                    className={`px-2 py-1 rounded-md text-2xs font-medium transition-colors cursor-pointer ${
                      selectedCanal === ch
                        ? 'bg-raised text-slate-900 dark:text-white border border-line-strong'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover border border-transparent'
                    }`}
                  >
                    {ch === 'todos' ? 'Todos' : ch === 'email' ? 'Email' : 'General'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main Grid: Template Cards + Live Variable Sandbox */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Left Column: Template Cards List (7 cols) */}
            <div className="lg:col-span-7 space-y-2.5">
              {plantillas.length === 0 ? (
                <div className="bg-surface border border-line rounded-lg p-8 text-center space-y-2.5">
                  <div className="w-10 h-10 rounded-lg bg-inset border border-line flex items-center justify-center mx-auto text-slate-400 dark:text-muted">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">No se encontraron plantillas</p>
                    <p className="text-xs text-slate-500 dark:text-muted max-w-sm mx-auto mt-1">
                      Intenta cambiar el filtro o crea una nueva plantilla para respuestas rápidas.
                    </p>
                  </div>
                  <button
                    onClick={handleOpenCreate}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear plantilla'}
                    className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Crear Plantilla</span>
                  </button>
                </div>
              ) : (
                <>
                  {visiblePlantillas.map(p => (
                    <PlantillaCard
                      key={p.id}
                      plantilla={p}
                      cardHover={cardHover}
                      isSelected={activePlantilla?.id === p.id}
                      isCopied={copiedId === p.id}
                      canWrite={canWrite}
                      canDelete={canDeleteRecord(p.created_by)}
                      onSelect={setSelectedPlantillaForPreview}
                      onPreview={handlePreviewPlantilla}
                      onCopy={handleCopy}
                      onEdit={handleOpenEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                  <LoadMoreBar
                    compact
                    onlyWhenHasMore
                    loadedCount={visiblePlantillasCount}
                    totalCount={totalPlantillasCount}
                    hasMore={hasMorePlantillas}
                    onLoadMore={showMorePlantillas}
                    itemLabel="plantillas"
                  />
                </>
              )}
            </div>

            {/* Right Column: Live Variable Substitution Sandbox (5 cols) */}
            <div className="lg:col-span-5">
              <div className="sticky top-16 bg-surface border border-line rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-md bg-accent/10 flex items-center justify-center border border-accent/25 text-accent">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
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
                  <label className="block text-2xs font-medium text-slate-600 dark:text-zinc-400 mb-1 flex items-center gap-1">
                    <UserCheck className="w-3 h-3 text-accent" />
                    <span>Simular con Contacto:</span>
                  </label>
                  <select
                    value={selectedContactoId || previewContact?.id || ''}
                    onChange={e => setSelectedContactoId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-inset border border-line text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                  >
                    {contactos.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} {c.empresa ? `(${c.empresa})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Simulated Values Pill List */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-2xs">
                  <div className="min-w-0">
                    <span className="text-slate-400 dark:text-muted block font-mono">{'{{nombre}}'}</span>
                    <span className="text-slate-900 dark:text-white font-medium truncate block">
                      {previewContact?.nombre || 'Martín Rodríguez'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-400 dark:text-muted block font-mono">{'{{empresa}}'}</span>
                    <span className="text-slate-900 dark:text-white font-medium truncate block">
                      {previewContact?.empresa || 'Apex Labs'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-400 dark:text-muted block font-mono">{'{{proyecto}}'}</span>
                    <span className="text-slate-900 dark:text-white font-medium truncate block">
                      {previewDeal?.nombre_proyecto || 'Desarrollo App Móvil'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-400 dark:text-muted block font-mono">{'{{calcom_link}}'}</span>
                    <span className="text-accent font-medium truncate block" title={DEFAULT_CRM_LINKS.calcom_link}>
                      {DEFAULT_CRM_LINKS.calcom_link.replace(/^https?:\/\//, '')}
                    </span>
                  </div>
                </div>

                {/* Rendered Live Preview Card */}
                <div className="space-y-2 pt-2.5 border-t border-line">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xs font-semibold text-slate-700 dark:text-zinc-300">
                      Resultado para enviar:
                    </span>
                    {activePlantilla && (
                      <span className="text-2xs text-accent font-medium truncate">
                        {activePlantilla.titulo}
                      </span>
                    )}
                  </div>

                  {renderedSubject && (
                    <div className="text-xs font-medium text-slate-900 dark:text-white">
                      <span className="text-2xs font-normal text-slate-400 dark:text-muted block">Asunto:</span>
                      {renderedSubject}
                    </div>
                  )}

                  <div className="p-2.5 rounded-md bg-inset border border-line text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed min-h-[110px] max-h-[210px] overflow-y-auto">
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
                      className="w-full py-1.5 rounded-md bg-inset hover:bg-surface-hover border border-line text-slate-800 dark:text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-accent" />
                      <span>Ver cómo queda en el mail</span>
                    </button>
                  )}

                  {activePlantilla && (
                    <button
                      type="button"
                      onClick={() => handleCopy(renderedPreview, 'preview-btn')}
                      className="w-full py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
        onClose={handleCloseModal}
        initialData={editingPlantilla}
        onSave={handleSavePlantilla}
        onPreview={openEmailPreview}
        isSaving={isSaving}
      />

      <EmailPreviewModal data={emailPreview} onClose={handleCloseEmailPreview} />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={handleCloseDelete}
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
