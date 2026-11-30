import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useNotas } from '../../hooks/useNotas';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../hooks/useUnifiedProyectos';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useAuth } from '../../context/AuthContext';
import { Contacto, Nota, TipoNota } from '../../types/crm';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';
import { formatTimeAgo, normalizeString, sanitizeUUID } from '../../lib/utils';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { KpiGrid, KpiCard } from '../shared/KpiCard';
import { ColorBadge, type BadgeTone } from '../shared/ColorBadge';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import { useCardHover } from '../../hooks/useCardHover';
import {
  FileText,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  Edit2,
  User,
  Target,
  Clock,
  Pin,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const VALID_USER_NOTE_TYPES = new Set<string>(['nota', 'llamada', 'seguimiento']);

const TIPO_STYLES: Record<'nota' | 'llamada' | 'seguimiento', { icon: React.ReactNode; badge: string; tone: BadgeTone }> = {
  llamada: {
    icon: <Phone className="w-3.5 h-3.5 shrink-0" />,
    badge: 'Llamada',
    tone: 'purple',
  },
  seguimiento: {
    icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    badge: 'Seguimiento',
    tone: 'emerald',
  },
  nota: {
    icon: <FileText className="w-3.5 h-3.5 shrink-0" />,
    badge: 'Nota Interna',
    tone: 'accent',
  },
};

function getTipoStyle(tipo?: string) {
  if (tipo === 'llamada') return TIPO_STYLES.llamada;
  if (tipo === 'seguimiento') return TIPO_STYLES.seguimiento;
  return TIPO_STYLES.nota;
}

interface NotaCardProps {
  nota: Nota;
  contact: Pick<Contacto, 'id' | 'nombre'> | null | undefined;
  deal: Pick<UnifiedProyectoNegocio, 'id' | 'nombre_proyecto'> | null | undefined;
  canWrite: boolean;
  canDelete: boolean;
  cardHover: string;
  onTogglePin: (nota: Nota) => void;
  onEdit: (nota: Nota) => void;
  onDelete: (id: string) => void;
}

const NotaCard = React.memo(function NotaCard({
  nota,
  contact,
  deal,
  canWrite,
  canDelete,
  cardHover,
  onTogglePin,
  onEdit,
  onDelete,
}: NotaCardProps) {
  const style = getTipoStyle(nota.tipo);

  return (
    <div
      className={`${cardHover} bg-surface border border-line hover:border-line-strong rounded-lg p-3 flex flex-col justify-between transition-colors group relative`}
    >
      <div>
        {/* Top line with badge and date */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <ColorBadge tone={style.tone} icon={style.icon}>
              {style.badge}
            </ColorBadge>
            {nota.tipo === 'llamada' && nota.direccion && (
              <span className="text-2xs font-medium text-muted">
                · {nota.direccion === 'entrante' || nota.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {nota.is_pinned && (
              <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            )}
            <div className="flex items-center gap-1 text-2xs text-faint tabular-nums">
              <Clock className="w-3 h-3" />
              <span>{formatTimeAgo(nota.fecha || nota.created_at)}</span>
            </div>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-xs font-semibold text-slate-900 dark:text-white leading-snug mb-1.5 pr-6">
          {nota.titulo}
        </h3>

        {/* Content */}
        {nota.descripcion ? (
          <p className="text-xs text-muted whitespace-pre-line line-clamp-4 leading-relaxed mb-2.5">
            {nota.descripcion}
          </p>
        ) : (
          <p className="text-xs italic text-faint mb-2.5">
            Sin descripción adicional.
          </p>
        )}
      </div>

      {/* Footer: Relations & Actions */}
      <div className="pt-2.5 border-t border-line mt-1 flex flex-col gap-1.5">
        {nota.responsable && (
          <div className="text-2xs text-faint flex items-center gap-1">
            <User className="w-3 h-3" />
            Añadido por: {nota.responsable}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-hidden text-2xs">
            {contact && (
              <Link
                to={`/contactos/${contact.id}`}
                className="flex items-center gap-1 text-muted hover:text-accent truncate"
                title={contact.nombre}
              >
                <User className="w-3 h-3 shrink-0 text-sky-600/80 dark:text-sky-400/80" />
                <span className="truncate max-w-[100px]">{contact.nombre}</span>
              </Link>
            )}

            {deal && (
              <Link
                to={`/negocios/${deal.id}`}
                className="flex items-center gap-1 text-muted hover:text-accent truncate"
                title={deal.nombre_proyecto}
              >
                <Target className="w-3 h-3 shrink-0 text-accent/80" />
                <span className="truncate max-w-[100px]">{deal.nombre_proyecto}</span>
              </Link>
            )}

            {!contact && !deal && (
              <span className="text-2xs text-faint">
                General
              </span>
            )}
          </div>

          {/* Edit / Delete / Pin Buttons */}
          <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onTogglePin(nota)}
              disabled={!canWrite}
              className={`p-1 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${nota.is_pinned ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20' : 'text-faint hover:text-amber-500 hover:bg-amber-500/10 dark:hover:bg-surface-hover'}`}
              title={
                canWrite
                  ? nota.is_pinned
                    ? 'Desanclar nota'
                    : 'Anclar nota'
                  : 'Solo lectura: tu rol no permite modificar datos'
              }
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onEdit(nota)}
              disabled={!canWrite}
              className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canWrite ? 'Editar nota' : 'Solo lectura: tu rol no permite modificar datos'}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDelete(nota.id)}
              disabled={!canDelete}
              className="p-1 rounded-md text-faint hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                canDelete
                  ? 'Eliminar nota'
                  : 'Solo el administrador o el creador puede eliminar este registro'
              }
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export function NotasView() {
  const cardHover = useCardHover();
  const { allNotas, isError, error: notasError, refetch, saveNota, deleteNota, isSaving, isDeleting } = useNotas();
  const { allContactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();
  const { user, canWrite, canDeleteRecord } = useAuth();

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 200);
  const [tipoFilter, setTipoFilter] = useState<'todos' | 'nota' | 'llamada' | 'seguimiento'>('todos');
  const [editingNota, setEditingNota] = useState<Nota | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Quick lookup maps
  const contactosMap = useMemo(() => {
    const map = new Map<string, (typeof allContactos)[0]>();
    allContactos.forEach(c => map.set(c.id, c));
    return map;
  }, [allContactos]);

  const negociosMap = useMemo(() => {
    const map = new Map<string, (typeof allProyectosYNegocios)[0]>();
    allProyectosYNegocios.forEach(n => map.set(n.id, n));
    return map;
  }, [allProyectosYNegocios]);

  // Open modal to create or edit
  const handleOpenCreate = useCallback(() => {
    if (!canWrite) return;
    setEditingNota(null);
    setIsModalOpen(true);
  }, [canWrite]);

  const handleOpenEdit = useCallback((nota: Nota) => {
    if (!canWrite) return;
    setEditingNota(nota);
    setIsModalOpen(true);
  }, [canWrite]);

  const handleSaveNotaModal = useCallback(
    async (payload: Parameters<typeof saveNota>[0]) => {
      await saveNota(payload);
      if (isMountedRef.current) {
        setIsModalOpen(false);
      }
    },
    [saveNota]
  );

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handleCloseDelete = useCallback(() => {
    setDeleteTargetId(null);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTargetId) return;
    try {
      await deleteNota(deleteTargetId);
      if (isMountedRef.current) {
        setDeleteTargetId(null);
      }
    } catch {
      // Error toast handled in useNotas; keep modal open
    }
  }, [deleteTargetId, deleteNota]);

  const handleSelectTodos = useCallback(() => setTipoFilter('todos'), []);
  const handleSelectNota = useCallback(() => setTipoFilter('nota'), []);
  const handleSelectLlamada = useCallback(() => setTipoFilter('llamada'), []);
  const handleSelectSeguimiento = useCallback(() => setTipoFilter('seguimiento'), []);

  // Only human-created notes, calls, or follow-ups belong in "Notas y Llamadas"
  // Exclude system logs such as triggers, automated stage emails, and system activity logs
  const userNotesOnly = useMemo(() => {
    return allNotas.filter(nota => {
      // Must be an expected human note type
      if (nota.tipo && !VALID_USER_NOTE_TYPES.has(nota.tipo)) {
        return false;
      }
      // Filter out automated trigger prefixes or system titles if stored as note
      const lowerTitle = (nota.titulo || '').toLowerCase();
      if (
        lowerTitle.startsWith('⚡ trigger') ||
        lowerTitle.startsWith('📧 correo automático') ||
        lowerTitle.startsWith('ℹ️ notificación por email') ||
        lowerTitle.includes('trigger automático')
      ) {
        return false;
      }
      return true;
    });
  }, [allNotas]);

  // Filter and sort notes
  const filteredNotas = useMemo(() => {
    const term = debouncedSearchTerm ? normalizeString(debouncedSearchTerm) : '';
    const filtered = userNotesOnly.filter(nota => {
      if (tipoFilter !== 'todos' && (nota.tipo || 'nota') !== tipoFilter) {
        return false;
      }
      if (!term) return true;

      const inTitle = normalizeString(nota.titulo).includes(term);
      const inDesc = normalizeString(nota.descripcion || '').includes(term);

      const contact = nota.contacto || (nota.contacto_id ? contactosMap.get(nota.contacto_id) : null);
      const inContact = contact ? normalizeString(contact.nombre).includes(term) : false;

      const deal = nota.negocio || (nota.negocio_id ? negociosMap.get(nota.negocio_id) : null);
      const inDeal = deal ? normalizeString(deal.nombre_proyecto).includes(term) : false;

      return inTitle || inDesc || inContact || inDeal;
    });

    const tsMap = new Map<string, number>();
    for (const n of filtered) {
      const ts = new Date(n.fecha || n.created_at).getTime();
      tsMap.set(n.id, isNaN(ts) ? 0 : ts);
    }

    return filtered.sort((a, b) => {
      // Sort by pinned first
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      // Then by date descending
      return (tsMap.get(b.id) ?? 0) - (tsMap.get(a.id) ?? 0);
    });
  }, [userNotesOnly, tipoFilter, debouncedSearchTerm, contactosMap, negociosMap]);

  const {
    visibleItems: visibleNotas,
    totalCount: visibleNotasTotal,
    hasMore: hasMoreNotas,
    showMore: showMoreNotas,
  } = useProgressiveList(filteredNotas, {
    initialLimit: 48,
    step: 48,
    resetKey: `${tipoFilter}:${debouncedSearchTerm}`,
  });

  const handleTogglePin = useCallback(
    async (nota: Nota) => {
      if (!canWrite) return;
      try {
        await saveNota({ ...nota, is_pinned: !nota.is_pinned });
      } catch (e) {
        console.error(e);
      }
    },
    [canWrite, saveNota]
  );

  // Counts
  const stats = useMemo(() => {
    const total = userNotesOnly.length;
    let notasCount = 0;
    let llamadasCount = 0;
    let seguimientoCount = 0;
    for (const n of userNotesOnly) {
      if (n.tipo === 'llamada') {
        llamadasCount++;
      } else if (n.tipo === 'seguimiento') {
        seguimientoCount++;
      } else if (n.tipo === 'nota' || !n.tipo) {
        notasCount++;
      }
    }
    return { total, notasCount, llamadasCount, seguimientoCount };
  }, [userNotesOnly]);

  return (
    <div className="space-y-3">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            Notas y Minutas de Llamadas
          </h2>
        </div>

        <button
          onClick={handleOpenCreate}
          disabled={!canWrite}
          title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white font-semibold text-xs tracking-tight transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nueva Nota o Minuta</span>
        </button>
      </div>

      {/* Error Banner */}
      {isError && (
        <QueryErrorBanner
          title="Error al cargar las notas y minutas."
          error={notasError}
          onRetry={refetch}
        />
      )}

      {/* KPI Cards */}
      <KpiGrid>
        <KpiCard
          label="Total Registros"
          value={stats.total}
          subtext="en bitácora"
          tone="sky"
          icon={<Pin />}
          active={tipoFilter === 'todos'}
          onClick={handleSelectTodos}
        />
        <KpiCard
          label="Notas Internas"
          value={stats.notasCount}
          subtext="notas"
          tone="accent"
          icon={<FileText />}
          active={tipoFilter === 'nota'}
          onClick={handleSelectNota}
        />
        <KpiCard
          label="Llamadas"
          value={stats.llamadasCount}
          subtext="minutas"
          tone="purple"
          icon={<Phone />}
          active={tipoFilter === 'llamada'}
          onClick={handleSelectLlamada}
        />
        <KpiCard
          label="Seguimientos"
          value={stats.seguimientoCount}
          subtext="registros"
          tone="emerald"
          icon={<CheckCircle2 />}
          active={tipoFilter === 'seguimiento'}
          onClick={handleSelectSeguimiento}
        />
      </KpiGrid>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between bg-surface p-2.5 rounded-lg border border-line">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar en notas, clientes o proyectos..."
            className="w-full pl-8.5 pr-3 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-xs text-slate-900 dark:text-white placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
          <button
            onClick={handleSelectTodos}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'todos'
                ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Todos ({stats.total})
          </button>
          <button
            onClick={handleSelectNota}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'nota'
                ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Notas ({stats.notasCount})
          </button>
          <button
            onClick={handleSelectLlamada}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'llamada'
                ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Llamadas ({stats.llamadasCount})
          </button>
          <button
            onClick={handleSelectSeguimiento}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'seguimiento'
                ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Seguimientos ({stats.seguimientoCount})
          </button>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotas.length === 0 ? (
        <div className="text-center py-12 px-4 bg-surface border border-dashed border-line rounded-lg">
          <FileText className="w-10 h-10 text-faint mx-auto mb-2.5" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
            No se encontraron notas o minutas
          </h3>
          <p className="text-xs text-muted max-w-sm mx-auto mt-1">
            {debouncedSearchTerm || tipoFilter !== 'todos'
              ? 'Intenta cambiando los filtros o el término de búsqueda.'
              : 'Empieza registrando notas internas o minutas de llamadas con clientes.'}
          </p>
          <button
            onClick={handleOpenCreate}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear primera nota</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleNotas.map(nota => {
              const contact = nota.contacto || (nota.contacto_id ? contactosMap.get(nota.contacto_id) : null);
              const deal = nota.negocio || (nota.negocio_id ? negociosMap.get(nota.negocio_id) : null);

              return (
                <NotaCard
                  key={nota.id}
                  nota={nota}
                  contact={contact}
                  deal={deal}
                  canWrite={canWrite}
                  canDelete={canDeleteRecord(nota.created_by)}
                  cardHover={cardHover}
                  onTogglePin={handleTogglePin}
                  onEdit={handleOpenEdit}
                  onDelete={setDeleteTargetId}
                />
              );
            })}
          </div>
          <LoadMoreBar
            loadedCount={visibleNotas.length}
            totalCount={visibleNotasTotal}
            hasMore={hasMoreNotas}
            onLoadMore={showMoreNotas}
            itemLabel="notas"
          />
        </div>
      )}

      {/* Edit / Create Note Modal */}
      {isModalOpen && (
        <NotasFormModal
          key={editingNota?.id ?? 'new'}
          editingNota={editingNota}
          allContactos={allContactos}
          allProyectosYNegocios={allProyectosYNegocios}
          userEmail={user?.email ?? null}
          userId={user?.id}
          canWrite={canWrite}
          isSaving={isSaving}
          onClose={handleCloseModal}
          onSave={handleSaveNotaModal}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={handleCloseDelete}
        onConfirm={handleConfirmDelete}
        title="Eliminar Nota"
        message="¿Estás seguro de que deseas eliminar este registro de la bitácora? Esta acción no se puede deshacer."
        confirmText="Eliminar Registro"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}

interface NotasFormModalProps {
  editingNota: Nota | null;
  allContactos: ReturnType<typeof useContactos>['allContactos'];
  allProyectosYNegocios: ReturnType<typeof useUnifiedProyectos>['allProyectosYNegocios'];
  userEmail: string | null;
  userId?: string;
  canWrite: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: Parameters<ReturnType<typeof useNotas>['saveNota']>[0]) => Promise<void>;
}

const NotasFormModal = React.memo(function NotasFormModal({
  editingNota,
  allContactos,
  allProyectosYNegocios,
  userEmail,
  userId,
  canWrite,
  isSaving,
  onClose,
  onSave,
}: NotasFormModalProps) {
  const [formTipo, setFormTipo] = useState<TipoNota>(() => (editingNota?.tipo as TipoNota) || 'nota');
  const [formDireccion, setFormDireccion] = useState<'entrante' | 'saliente'>(() =>
    editingNota && (editingNota.direccion === 'entrante' || editingNota.direccion === 'inbound') ? 'entrante' : 'saliente'
  );
  const [formTitulo, setFormTitulo] = useState(() => editingNota?.titulo || '');
  const [formDescripcion, setFormDescripcion] = useState(() => editingNota?.descripcion || '');
  const [formContactoId, setFormContactoId] = useState(() => editingNota?.contacto_id || '');
  const [formNegocioId, setFormNegocioId] = useState(() => {
    if (!editingNota) return '';
    const projId = editingNota.proyecto_id;
    const negId = editingNota.negocio_id;
    return (
      (projId && allProyectosYNegocios.some(e => e.id === projId) ? projId : null) ||
      (negId && allProyectosYNegocios.some(e => e.id === negId) ? negId : null) ||
      projId ||
      negId ||
      ''
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || !formTitulo.trim()) return;

    const linkIds = resolveEntityLinkIds(
      formNegocioId,
      allProyectosYNegocios,
      editingNota ? { negocio_id: editingNota.negocio_id, proyecto_id: editingNota.proyecto_id } : undefined
    );

    try {
      await onSave({
        ...(editingNota?.id ? { id: editingNota.id } : {}),
        tipo: formTipo,
        direccion: formTipo === 'llamada' ? formDireccion : null,
        titulo: formTitulo.trim(),
        descripcion: formDescripcion.trim() || null,
        contacto_id: formContactoId || null,
        ...linkIds,
        responsable: editingNota?.responsable || userEmail || null,
        responsable_id: sanitizeUUID(editingNota?.responsable_id ?? userId),
        fecha: editingNota?.fecha || new Date().toISOString(),
        completada: true,
      });
    } catch {
      // Error toast handled in useNotas; keep modal open
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between border-b border-line px-6 py-4 bg-inset/50 shrink-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {editingNota ? 'Editar Nota / Minuta' : 'Nueva Nota / Minuta'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-faint hover:text-slate-700 dark:hover:text-white hover:bg-raised cursor-pointer transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
            {/* Selector */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Tipo de registro
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormTipo('nota')}
                  className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formTipo === 'nota'
                      ? 'bg-accent/10 border-accent/60 text-accent'
                      : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Nota</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormTipo('llamada')}
                  className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formTipo === 'llamada'
                      ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-400'
                      : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  <span>Llamada</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormTipo('seguimiento')}
                  className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    formTipo === 'seguimiento'
                      ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                      : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Seguimiento</span>
                </button>
              </div>
            </div>

            {formTipo === 'llamada' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Dirección de la llamada
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormDireccion('saliente')}
                    className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formDireccion === 'saliente'
                        ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                        : 'border-line text-muted'
                    }`}
                  >
                    <PhoneOutgoing className="w-4 h-4" />
                    <span>Saliente</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormDireccion('entrante')}
                    className={`py-2 px-3 rounded-md border text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      formDireccion === 'entrante'
                        ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                        : 'border-line text-muted'
                    }`}
                  >
                    <PhoneIncoming className="w-4 h-4" />
                    <span>Entrante</span>
                  </button>
                </div>
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Título / Asunto *
              </label>
              <input
                type="text"
                required
                value={formTitulo}
                onChange={e => setFormTitulo(e.target.value)}
                placeholder="Ej. Resumen de reunión o minuta de acuerdos"
                className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
              />
            </div>

            {/* Contacts and Deals */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Cliente / Contacto
                </label>
                <select
                  value={formContactoId}
                  onChange={e => setFormContactoId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
                >
                  <option value="">-- General (Sin contacto) --</option>
                  {allContactos.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Proyecto
                </label>
                <select
                  value={formNegocioId}
                  onChange={e => setFormNegocioId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
                >
                  <option value="">-- Sin proyecto --</option>
                  {allProyectosYNegocios.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nombre_proyecto} {p.pipeline === 'desarrollo' ? '(Dev)' : '(Ventas)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Contenido / Conclusiones
              </label>
              <textarea
                rows={5}
                value={formDescripcion}
                onChange={e => setFormDescripcion(e.target.value)}
                placeholder="Detalles, apuntes o conclusiones clave..."
                className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line-strong text-slate-900 dark:text-white text-sm leading-relaxed focus:outline-hidden focus:border-accent/70 resize-y"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2.5 px-6 py-3.5 border-t border-line bg-inset/40 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-muted hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset rounded-md cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canWrite || isSaving}
              title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
              className="px-4 py-2 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSaving ? 'Guardando...' : 'Guardar Nota'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
