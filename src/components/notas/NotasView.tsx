import React, { useState, useMemo } from 'react';
import { useNotas } from '../../hooks/useNotas';
import { useContactos } from '../../hooks/useContactos';
import { useUnifiedProyectos, resolveEntityLinkIds } from '../../hooks/useUnifiedProyectos';
import { useAuth } from '../../context/AuthContext';
import { Nota, TipoNota } from '../../types/crm';
import { formatTimeAgo, normalizeString, sanitizeUUID } from '../../lib/utils';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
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

export function NotasView() {
  const { allNotas, isError, error: notasError, refetch, saveNota, deleteNota, isSaving, isDeleting } = useNotas();
  const { allContactos } = useContactos();
  const { allProyectosYNegocios } = useUnifiedProyectos();
  const { user, canWrite, canDeleteRecord } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [tipoFilter, setTipoFilter] = useState<'todos' | 'nota' | 'llamada' | 'seguimiento'>('todos');
  const [editingNota, setEditingNota] = useState<Nota | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Form state inside modal
  const [formTipo, setFormTipo] = useState<TipoNota>('nota');
  const [formDireccion, setFormDireccion] = useState<'entrante' | 'saliente'>('saliente');
  const [formTitulo, setFormTitulo] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formContactoId, setFormContactoId] = useState('');
  const [formNegocioId, setFormNegocioId] = useState('');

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
  const handleOpenCreate = () => {
    if (!canWrite) return;
    setEditingNota(null);
    setFormTipo('nota');
    setFormDireccion('saliente');
    setFormTitulo('');
    setFormDescripcion('');
    setFormContactoId('');
    setFormNegocioId('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (nota: Nota) => {
    if (!canWrite) return;
    setEditingNota(nota);
    setFormTipo((nota.tipo as TipoNota) || 'nota');
    setFormDireccion(
      nota.direccion === 'entrante' || nota.direccion === 'inbound' ? 'entrante' : 'saliente'
    );
    setFormTitulo(nota.titulo || '');
    setFormDescripcion(nota.descripcion || '');
    setFormContactoId(nota.contacto_id || '');
    const projId = nota.proyecto_id;
    const negId = nota.negocio_id;
    const matchedId =
      (projId && allProyectosYNegocios.some(e => e.id === projId) ? projId : null) ||
      (negId && allProyectosYNegocios.some(e => e.id === negId) ? negId : null) ||
      projId ||
      negId ||
      '';
    setFormNegocioId(matchedId);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitulo.trim()) return;

    const linkIds = resolveEntityLinkIds(
      formNegocioId,
      allProyectosYNegocios,
      editingNota ? { negocio_id: editingNota.negocio_id, proyecto_id: editingNota.proyecto_id } : undefined
    );

    try {
      await saveNota({
        ...(editingNota?.id ? { id: editingNota.id } : {}),
        tipo: formTipo,
        direccion: formTipo === 'llamada' ? formDireccion : null,
        titulo: formTitulo.trim(),
        descripcion: formDescripcion.trim() || null,
        contacto_id: formContactoId || null,
        ...linkIds,
        responsable: editingNota?.responsable || user?.email || null,
        responsable_id: sanitizeUUID(editingNota?.responsable_id ?? user?.id),
        fecha: editingNota?.fecha || new Date().toISOString(),
        completada: true,
      });

      setIsModalOpen(false);
    } catch {
      // Error toast handled in useNotas; keep modal open
    }
  };

  // Only human-created notes, calls, or follow-ups belong in "Notas y Llamadas"
  // Exclude system logs such as triggers, automated stage emails, and system activity logs
  const userNotesOnly = useMemo(() => {
    return allNotas.filter(nota => {
      // Must be an expected human note type
      const validTypes = ['nota', 'llamada', 'seguimiento'];
      if (nota.tipo && !validTypes.includes(nota.tipo)) {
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
    const filtered = userNotesOnly.filter(nota => {
      if (tipoFilter !== 'todos' && (nota.tipo || 'nota') !== tipoFilter) {
        return false;
      }
      if (!searchTerm) return true;

      const term = normalizeString(searchTerm);
      const inTitle = normalizeString(nota.titulo).includes(term);
      const inDesc = normalizeString(nota.descripcion || '').includes(term);

      const contact = nota.contacto || (nota.contacto_id ? contactosMap.get(nota.contacto_id) : null);
      const inContact = contact ? normalizeString(contact.nombre).includes(term) : false;

      const deal = nota.negocio || (nota.negocio_id ? negociosMap.get(nota.negocio_id) : null);
      const inDeal = deal ? normalizeString(deal.nombre_proyecto).includes(term) : false;

      return inTitle || inDesc || inContact || inDeal;
    });

    return filtered.sort((a, b) => {
      // Sort by pinned first
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      // Then by date descending
      return new Date(b.fecha || b.created_at).getTime() - new Date(a.fecha || a.created_at).getTime();
    });
  }, [userNotesOnly, tipoFilter, searchTerm, contactosMap, negociosMap]);

  const handleTogglePin = async (nota: Nota) => {
    if (!canWrite) return;
    try {
      await saveNota({ ...nota, is_pinned: !nota.is_pinned });
    } catch (e) {
      console.error(e);
    }
  };

  // Counts
  const stats = useMemo(() => {
    const total = userNotesOnly.length;
    const notasCount = userNotesOnly.filter(n => n.tipo === 'nota' || !n.tipo).length;
    const llamadasCount = userNotesOnly.filter(n => n.tipo === 'llamada').length;
    const seguimientoCount = userNotesOnly.filter(n => n.tipo === 'seguimiento').length;
    return { total, notasCount, llamadasCount, seguimientoCount };
  }, [userNotesOnly]);

  const getTipoStyle = (tipo: string) => {
    if (tipo === 'llamada') {
      return {
        icon: <Phone className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />,
        badge: 'Llamada',
        bg: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
      };
    }
    if (tipo === 'seguimiento') {
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
        badge: 'Seguimiento',
        bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      };
    }
    return {
      icon: <FileText className="w-3.5 h-3.5 text-accent" />,
      badge: 'Nota Interna',
      bg: 'bg-accent/10 text-accent border-accent/25',
    };
  };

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div
          onClick={() => setTipoFilter('todos')}
          className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
            tipoFilter === 'todos'
              ? 'bg-raised border-line-strong'
              : 'bg-surface border-line hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-muted">
              Total Registros
            </span>
            <Pin className="w-3.5 h-3.5 text-faint" />
          </div>
          <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>

        <div
          onClick={() => setTipoFilter('nota')}
          className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
            tipoFilter === 'nota'
              ? 'bg-accent/10 border-accent/40'
              : 'bg-surface border-line hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-muted">
              Notas Internas
            </span>
            <FileText className="w-3.5 h-3.5 text-accent" />
          </div>
          <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats.notasCount}
          </p>
        </div>

        <div
          onClick={() => setTipoFilter('llamada')}
          className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
            tipoFilter === 'llamada'
              ? 'bg-purple-500/10 border-purple-500/40'
              : 'bg-surface border-line hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-muted">
              Llamadas
            </span>
            <Phone className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats.llamadasCount}
          </p>
        </div>

        <div
          onClick={() => setTipoFilter('seguimiento')}
          className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
            tipoFilter === 'seguimiento'
              ? 'bg-emerald-500/10 border-emerald-500/40'
              : 'bg-surface border-line hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-muted">
              Seguimientos
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats.seguimientoCount}
          </p>
        </div>
      </div>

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
            onClick={() => setTipoFilter('todos')}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'todos'
                ? 'bg-raised border-line-strong text-slate-900 dark:text-white'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Todos ({stats.total})
          </button>
          <button
            onClick={() => setTipoFilter('nota')}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'nota'
                ? 'bg-accent/10 text-accent border-accent/30'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Notas ({stats.notasCount})
          </button>
          <button
            onClick={() => setTipoFilter('llamada')}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'llamada'
                ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30'
                : 'border-transparent text-muted hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Llamadas ({stats.llamadasCount})
          </button>
          <button
            onClick={() => setTipoFilter('seguimiento')}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              tipoFilter === 'seguimiento'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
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
            {searchTerm || tipoFilter !== 'todos'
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredNotas.map(nota => {
            const style = getTipoStyle(nota.tipo);
            const contact = nota.contacto || (nota.contacto_id ? contactosMap.get(nota.contacto_id) : null);
            const deal = nota.negocio || (nota.negocio_id ? negociosMap.get(nota.negocio_id) : null);

            return (
              <div
                key={nota.id}
                className={`bg-surface border ${nota.is_pinned ? 'border-amber-500/40' : 'border-line'} hover:border-line-strong rounded-lg p-3 flex flex-col justify-between transition-colors group relative`}
              >
                <div>
                  {/* Top line with badge and date */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-medium border ${style.bg}`}
                      >
                        {style.icon}
                        <span>{style.badge}</span>
                      </span>
                      {nota.tipo === 'llamada' && nota.direccion && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-medium text-purple-600 dark:text-purple-300 bg-purple-500/10 border border-purple-500/25">
                          {nota.direccion === 'entrante' || nota.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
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
                          <User className="w-3 h-3 shrink-0 text-faint" />
                          <span className="truncate max-w-[100px]">{contact.nombre}</span>
                        </Link>
                      )}

                      {deal && (
                        <Link
                          to={`/negocios/${deal.id}`}
                          className="flex items-center gap-1 text-muted hover:text-accent truncate"
                          title={deal.nombre_proyecto}
                        >
                          <Target className="w-3 h-3 shrink-0 text-faint" />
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
                        onClick={() => handleTogglePin(nota)}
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
                        onClick={() => handleOpenEdit(nota)}
                        disabled={!canWrite}
                        className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={canWrite ? 'Editar nota' : 'Solo lectura: tu rol no permite modificar datos'}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteTargetId(nota.id)}
                        disabled={!canDeleteRecord(nota.created_by)}
                        className="p-1 rounded-md text-faint hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          canDeleteRecord(nota.created_by)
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
          })}
        </div>
      )}

      {/* Edit / Create Note Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-surface border border-line rounded-lg shadow-xl overflow-hidden p-3.5">
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {editingNota ? 'Editar Nota / Minuta' : 'Nueva Nota / Minuta'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-white hover:bg-raised cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  Tipo de registro
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormTipo('nota')}
                    className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      formTipo === 'nota'
                        ? 'bg-accent/10 border-accent/60 text-accent'
                        : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>Nota</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormTipo('llamada')}
                    className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      formTipo === 'llamada'
                        ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-400'
                        : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Phone className="w-3 h-3" />
                    <span>Llamada</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormTipo('seguimiento')}
                    className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      formTipo === 'seguimiento'
                        ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                        : 'border-line text-muted hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Seguimiento</span>
                  </button>
                </div>
              </div>

              {formTipo === 'llamada' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Dirección de la llamada
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormDireccion('saliente')}
                      className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        formDireccion === 'saliente'
                          ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                          : 'border-line text-muted'
                      }`}
                    >
                      <PhoneOutgoing className="w-3 h-3" />
                      <span>Saliente</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormDireccion('entrante')}
                      className={`py-1.5 px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        formDireccion === 'entrante'
                          ? 'bg-purple-500/10 border-purple-500/50 text-purple-600 dark:text-purple-300'
                          : 'border-line text-muted'
                      }`}
                    >
                      <PhoneIncoming className="w-3 h-3" />
                      <span>Entrante</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  Título / Asunto *
                </label>
                <input
                  type="text"
                  required
                  value={formTitulo}
                  onChange={e => setFormTitulo(e.target.value)}
                  placeholder="Ej. Resumen de reunión o minuta de acuerdos"
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
                />
              </div>

              {/* Contacts and Deals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Cliente / Contacto
                  </label>
                  <select
                    value={formContactoId}
                    onChange={e => setFormContactoId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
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
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Proyecto
                  </label>
                  <select
                    value={formNegocioId}
                    onChange={e => setFormNegocioId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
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
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  Contenido / Conclusiones
                </label>
                <textarea
                  rows={4}
                  value={formDescripcion}
                  onChange={e => setFormDescripcion(e.target.value)}
                  placeholder="Detalles, apuntes o conclusiones clave..."
                  className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-accent/70"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-muted hover:text-slate-900 dark:hover:text-white bg-raised dark:bg-inset rounded-md cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {isSaving ? 'Guardando...' : 'Guardar Nota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            try {
              await deleteNota(deleteTargetId);
              setDeleteTargetId(null);
            } catch {
              // Error toast handled in useNotas; keep modal open
            }
          }
        }}
        title="Eliminar Nota"
        message="¿Estás seguro de que deseas eliminar este registro de la bitácora? Esta acción no se puede deshacer."
        confirmText="Eliminar Registro"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
