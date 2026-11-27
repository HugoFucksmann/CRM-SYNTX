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
        icon: <Phone className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />,
        badge: 'Llamada',
        bg: 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-500/30',
      };
    }
    if (tipo === 'seguimiento') {
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />,
        badge: 'Seguimiento',
        bg: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30',
      };
    }
    return {
      icon: <FileText className="w-3.5 h-3.5 text-[#ff5500]" />,
      badge: 'Nota Interna',
      bg: 'bg-orange-100 dark:bg-[#ff5500]/20 text-orange-900 dark:text-[#ff7733] border-orange-300 dark:border-[#ff5500]/30',
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2.5">
            
            Notas y Minutas de Llamadas
          </h2>
        </div>

        <button
          onClick={handleOpenCreate}
          disabled={!canWrite}
          title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white font-semibold text-xs tracking-tight transition-all shadow-sm active:scale-[0.98] cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 disabled:hover:bg-[#ff5500]"
        >
          <Plus className="w-4 h-4" />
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          onClick={() => setTipoFilter('todos')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            tipoFilter === 'todos'
              ? 'bg-slate-100 dark:bg-[#141417] border-slate-400 dark:border-zinc-500 shadow-xs'
              : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#26262c]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-slate-500 dark:text-zinc-400">
              Total Registros
            </span>
            <Pin className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {stats.total}
          </p>
        </div>

        <div
          onClick={() => setTipoFilter('nota')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            tipoFilter === 'nota'
              ? 'bg-[#ff5500]/10 border-[#ff5500] shadow-xs'
              : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#26262c]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-slate-500 dark:text-zinc-400">
              Notas Internas
            </span>
            <FileText className="w-3.5 h-3.5 text-[#ff5500]" />
          </div>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {stats.notasCount}
          </p>
        </div>

        <div
          onClick={() => setTipoFilter('llamada')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            tipoFilter === 'llamada'
              ? 'bg-purple-500/10 border-purple-500 shadow-xs'
              : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#26262c]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-slate-500 dark:text-zinc-400">
              Llamadas
            </span>
            <Phone className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {stats.llamadasCount}
          </p>
        </div>

        <div
          onClick={() => setTipoFilter('seguimiento')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            tipoFilter === 'seguimiento'
              ? 'bg-emerald-500/10 border-emerald-500 shadow-xs'
              : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-[#26262c]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-2xs text-slate-500 dark:text-zinc-400">
              Seguimientos
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {stats.seguimientoCount}
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white dark:bg-[#111114] p-3 rounded-xl border border-slate-200 dark:border-[#1f1f24]">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar en notas, clientes o proyectos..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500]"
          />
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
          <button
            onClick={() => setTipoFilter('todos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tipoFilter === 'todos'
                ? 'bg-slate-200 dark:bg-[#1b1b20] text-slate-900 dark:text-white font-bold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Todos ({stats.total})
          </button>
          <button
            onClick={() => setTipoFilter('nota')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tipoFilter === 'nota'
                ? 'bg-[#ff5500]/15 text-[#ff5500] font-bold border border-[#ff5500]/30'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Notas ({stats.notasCount})
          </button>
          <button
            onClick={() => setTipoFilter('llamada')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tipoFilter === 'llamada'
                ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 font-bold border border-purple-500/30'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Llamadas ({stats.llamadasCount})
          </button>
          <button
            onClick={() => setTipoFilter('seguimiento')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tipoFilter === 'seguimiento'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Seguimientos ({stats.seguimientoCount})
          </button>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotas.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-2xl">
          <FileText className="w-12 h-12 text-slate-300 dark:text-zinc-700 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
            No se encontraron notas o minutas
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mt-1">
            {searchTerm || tipoFilter !== 'todos'
              ? 'Intenta cambiando los filtros o el término de búsqueda.'
              : 'Empieza registrando notas internas o minutas de llamadas con clientes.'}
          </p>
          <button
            onClick={handleOpenCreate}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] text-white text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#ff5500]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear primera nota</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotas.map(nota => {
            const style = getTipoStyle(nota.tipo);
            const contact = nota.contacto || (nota.contacto_id ? contactosMap.get(nota.contacto_id) : null);
            const deal = nota.negocio || (nota.negocio_id ? negociosMap.get(nota.negocio_id) : null);

            return (
              <div
                key={nota.id}
                className={`bg-white dark:bg-[#111114] border ${nota.is_pinned ? 'border-amber-400 dark:border-amber-500/50 shadow-md' : 'border-slate-200 dark:border-[#1f1f24]'} hover:border-slate-300 dark:hover:border-[#26262c] rounded-xl p-4 flex flex-col justify-between transition-all shadow-xs group relative`}
              >
                <div>
                  {/* Top line with badge and date */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-semibold border ${style.bg}`}
                      >
                        {style.icon}
                        <span>{style.badge}</span>
                      </span>
                      {nota.tipo === 'llamada' && nota.direccion && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/30">
                          {nota.direccion === 'entrante' || nota.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {nota.is_pinned && (
                        <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      )}
                      <div className="flex items-center gap-1 text-2xs text-slate-400 dark:text-zinc-500 ">
                        <Clock className="w-3 h-3" />
                        <span>{formatTimeAgo(nota.fecha || nota.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mb-2 pr-6">
                    {nota.titulo}
                  </h3>

                  {/* Content */}
                  {nota.descripcion ? (
                    <p className="text-xs text-slate-600 dark:text-zinc-400 whitespace-pre-line line-clamp-4 leading-relaxed mb-3">
                      {nota.descripcion}
                    </p>
                  ) : (
                    <p className="text-xs italic text-slate-400 dark:text-zinc-600 mb-3">
                      Sin descripción adicional.
                    </p>
                  )}
                </div>

                {/* Footer: Relations & Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-[#161822] mt-2 flex flex-col gap-2">
                  {nota.responsable && (
                    <div className="text-2xs text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                      <User className="w-3 h-3" />
                      Añadido por: {nota.responsable}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 overflow-hidden text-2xs">
                    {contact && (
                      <Link
                        to={`/contactos/${contact.id}`}
                        className="flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-[#ff5500] dark:hover:text-[#ff5500] truncate"
                        title={contact.nombre}
                      >
                        <User className="w-3 h-3 shrink-0 text-[#ff5500]" />
                        <span className="truncate max-w-[100px]">{contact.nombre}</span>
                      </Link>
                    )}

                    {deal && (
                      <Link
                        to={`/negocios/${deal.id}`}
                        className="flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-indigo-400 truncate"
                        title={deal.nombre_proyecto}
                      >
                        <Target className="w-3 h-3 shrink-0 text-indigo-400" />
                        <span className="truncate max-w-[100px]">{deal.nombre_proyecto}</span>
                      </Link>
                    )}

                    {!contact && !deal && (
                      <span className="text-2xs text-slate-400 dark:text-zinc-600 ">
                        General
                      </span>
                    )}
                  </div>

                  {/* Edit / Delete / Pin Buttons */}
                  <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleTogglePin(nota)}
                      disabled={!canWrite}
                      className={`p-1 rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${nota.is_pinned ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20' : 'text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 dark:hover:bg-surface-hover'}`}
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
                      className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canWrite ? 'Editar nota' : 'Solo lectura: tu rol no permite modificar datos'}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTargetId(nota.id)}
                      disabled={!canDeleteRecord(nota.created_by)}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
          <div className="w-full max-w-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl shadow-2xl overflow-hidden p-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1f1f24] pb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingNota ? 'Editar Nota / Minuta' : 'Nueva Nota / Minuta'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  ✕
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
                    className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
                      formTipo === 'nota'
                        ? 'bg-[#ff5500]/10 border-[#ff5500] text-[#ff5500]'
                        : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>Nota</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormTipo('llamada')}
                    className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
                      formTipo === 'llamada'
                        ? 'bg-purple-500/10 border-purple-500 text-purple-500'
                        : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    <Phone className="w-3 h-3" />
                    <span>Llamada</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormTipo('seguimiento')}
                    className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
                      formTipo === 'seguimiento'
                        ? 'bg-emerald-500/10 border-emerald-500 text-emerald-500'
                        : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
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
                      className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                        formDireccion === 'saliente'
                          ? 'bg-purple-500/15 border-purple-500 text-purple-600 dark:text-purple-300'
                          : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      <PhoneOutgoing className="w-3 h-3" />
                      <span>Saliente</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormDireccion('entrante')}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                        formDireccion === 'entrante'
                          ? 'bg-purple-500/15 border-purple-500 text-purple-600 dark:text-purple-300'
                          : 'border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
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
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
                />
              </div>

              {/* Contacts and Deals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Cliente / Contacto
                  </label>
                  <select
                    value={formContactoId}
                    onChange={e => setFormContactoId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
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
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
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
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs focus:outline-hidden focus:border-[#ff5500]"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 bg-slate-100 dark:bg-[#14161e] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg cursor-pointer disabled:opacity-50"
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
