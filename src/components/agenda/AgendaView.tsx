import React, { useState, useMemo } from 'react';
import { useReuniones } from '../../hooks/useReuniones';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { Reunion } from '../../types/crm';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { useCardHover } from '../../hooks/useCardHover';
import { formatDateTime, cleanMeetingTitle } from '../../lib/utils';
import {
  Calendar,
  Video,
  Plus,
  User,
  Building,
  Clock,
  CalendarDays,
  Target,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  LayoutGrid,
  Edit2,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AgendaView() {
  const cardHover = useCardHover();
  const { allReuniones, isError, error: reunionesError, refetch, saveReunion, deleteReunion, isSaving, isDeleting } = useReuniones();
  const { openQuickCreate } = useCRM();
  const { canWrite, canDeleteRecord } = useAuth();
  const [filterType, setFilterType] = useState<'todas' | 'calcom' | 'manual'>('todas');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedMeeting, setSelectedMeeting] = useState<Reunion | null>(null);
  const [editingMeeting, setEditingMeeting] = useState<Reunion | null>(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editFechaInicio, setEditFechaInicio] = useState('');
  const [editLink, setEditLink] = useState('');
  const [editNotas, setEditNotas] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; titulo: string; created_by?: string | null } | null>(null);

  const isManualMeeting = (r: Reunion) =>
    r.tipo !== 'calcom' && !String(r.id).startsWith('calcom_');

  const handleOpenEdit = (r: Reunion) => {
    if (!canWrite) return;
    setSelectedMeeting(null);
    setEditingMeeting(r);
    setEditTitulo(cleanMeetingTitle(r.titulo));
    setEditFechaInicio(toDateTimeLocal(r.fecha_inicio));
    setEditLink(r.link || '');
    setEditNotas(r.notas || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || !editingMeeting || !editTitulo.trim() || !editFechaInicio) return;
    try {
      await saveReunion({
        ...editingMeeting,
        titulo: editTitulo.trim(),
        fecha_inicio: new Date(editFechaInicio).toISOString(),
        link: editLink.trim() || null,
        notas: editNotas.trim() || null,
      });
      setEditingMeeting(null);
    } catch {
      // Error toast handled in useReuniones; keep modal open
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canDeleteRecord(deleteTarget.created_by)) return;
    try {
      await deleteReunion(deleteTarget.id);
      if (selectedMeeting?.id === deleteTarget.id) {
        setSelectedMeeting(null);
      }
      setDeleteTarget(null);
    } catch {
      // Error toast handled in useReuniones; keep confirmation modal open
    }
  };

  const { filteredProximas, filteredPasadas, filteredAll } = useMemo(() => {
    const now = new Date();
    const valid = allReuniones.filter(r => !isNaN(new Date(r.fecha_inicio).getTime()));
    const byType = filterType === 'todas' ? valid : valid.filter(r => r.tipo === filterType);
    const proximasList: Reunion[] = [];
    const pasadasList: Reunion[] = [];
    for (const r of byType) {
      if (new Date(r.fecha_inicio) >= now) {
        proximasList.push(r);
      } else {
        pasadasList.push(r);
      }
    }
    pasadasList.reverse();
    return {
      filteredProximas: proximasList,
      filteredPasadas: pasadasList,
      filteredAll: byType,
    };
  }, [allReuniones, filterType]);

  // Calendar logic
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

  const meetingsByDay = useMemo(() => {
    const map = new Map<number, Array<{ reunion: Reunion; timeStr: string }>>();
    for (const r of filteredAll) {
      const d = new Date(r.fecha_inicio);
      if (isNaN(d.getTime())) continue;
      if (d.getFullYear() !== currentYear || d.getMonth() !== currentMonth) continue;
      const day = d.getDate();
      const timeStr = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      const existing = map.get(day);
      if (existing) {
        existing.push({ reunion: r, timeStr });
      } else {
        map.set(day, [{ reunion: r, timeStr }]);
      }
    }
    return map;
  }, [filteredAll, currentYear, currentMonth]);

  const prevMonth = () => setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentYear, currentMonth + 1, 1));

  const monthName = currentDate.toLocaleString('es-ES', { month: 'long' }) + ' ' + currentYear;

  const renderGrid = () => {
    const days = [];
    const todayStr = new Date().toDateString();

    // Padding for previous month
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`pad-${i}`} className="h-24 sm:h-28 bg-inset/50 dark:bg-page/50 border-r border-b border-line" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(currentYear, currentMonth, day);
      const isToday = cellDate.toDateString() === todayStr;
      const dayReuniones = meetingsByDay.get(day) || [];

      days.push(
        <div key={day} className={`h-24 sm:h-28 p-1.5 border-r border-b border-line relative overflow-y-auto custom-scrollbar ${isToday ? 'bg-accent/5' : 'bg-surface'}`}>
          <span className={`text-2xs sm:text-xs font-medium tabular-nums ${isToday ? 'text-accent font-semibold' : 'text-muted'}`}>
            {day}
          </span>
          <div className="mt-1 flex flex-col gap-1">
            {dayReuniones.map(({ reunion: r, timeStr }) => (
              <div
                key={r.id}
                onClick={() => setSelectedMeeting(r)}
                className="text-2xs leading-tight px-1.5 py-1 rounded bg-inset border border-line hover:border-line-strong transition-colors cursor-pointer text-slate-800 dark:text-zinc-200 truncate"
                title={r.titulo}
              >
                <span className="text-accent tabular-nums">{timeStr}</span> {cleanMeetingTitle(r.titulo)}
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="bg-surface border-t border-l border-line rounded-lg overflow-hidden">
        {/* Days Header */}
        <div className="grid grid-cols-7 border-b border-line bg-inset dark:bg-page">
          {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
            <div key={d} className="py-1.5 text-center text-2xs font-semibold text-muted border-r border-line">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Top Header & Actions */}
      <div className="flex items-center justify-end gap-2">
        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-inset p-0.5 rounded-lg border border-line">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                  : 'text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
              }`}
              title="Vista de Cuadrícula Mensual"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                  : 'text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
              }`}
              title="Vista de Lista"
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 bg-inset p-0.5 rounded-lg border border-line text-xs">
            {(['todas', 'calcom', 'manual'] as const).map(t => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  filterType === t
                    ? 'bg-surface text-slate-900 dark:text-white border border-line-strong'
                    : 'text-muted hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                {t === 'calcom' ? 'Cal.com' : t}
              </button>
            ))}
          </div>

          <button
            onClick={() => openQuickCreate('reunion')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agendar</span>
          </button>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title="Error al cargar la agenda de reuniones."
          error={reunionesError}
          onRetry={refetch}
        />
      )}

      {viewMode === 'grid' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white capitalize tracking-tight">{monthName}</h3>
            <div className="flex items-center gap-1.5">
              <button onClick={prevMonth} className="p-1.5 rounded-md bg-surface border border-line hover:bg-inset dark:hover:bg-surface-hover text-muted hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={nextMonth} className="p-1.5 rounded-md bg-surface border border-line hover:bg-inset dark:hover:bg-surface-hover text-muted hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          {renderGrid()}
        </div>
      ) : (
        <>
          {/* Grid of Upcoming Meetings */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-accent" />
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
                Próximas Reuniones ({filteredProximas.length})
              </h3>
            </div>

            {filteredProximas.length === 0 ? (
              <div className="p-4 rounded-lg bg-surface border border-dashed border-line text-center text-xs text-faint">
                Sin reuniones futuras agendadas
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredProximas.map(r => (
                  <div
                    key={r.id}
                    className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong transition-colors space-y-2 relative`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-2xs font-semibold ${
                          r.tipo === 'calcom'
                            ? 'text-purple-600 dark:text-purple-400'
                            : 'text-accent'
                        }`}
                      >
                        {r.tipo === 'calcom' ? 'Cal.com' : 'Manual'}
                      </span>
                      <div className="flex items-center gap-1 text-2xs text-accent font-medium tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{formatDateTime(r.fecha_inicio)}</span>
                      </div>
                    </div>

                    <h4 className="font-semibold text-xs text-slate-900 dark:text-white line-clamp-1">{cleanMeetingTitle(r.titulo)}</h4>

                    {/* Contact & Project info */}
                    <div className="space-y-0.5 text-2xs text-muted pt-1.5 border-t border-line">
                      {r.contacto ? (
                        <Link
                          to={`/contactos/${r.contacto.id}`}
                          className="flex items-center gap-1 text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
                        >
                          <User className="w-3 h-3 text-faint shrink-0" />
                          <span className="truncate">{r.contacto.nombre}</span>
                        </Link>
                      ) : (
                        <div className="text-faint text-2xs">Sin contacto</div>
                      )}

                      {(r.proyecto || r.negocio) && (
                        <Link
                          to={r.proyecto ? `/proyectos/${r.proyecto.id}` : `/negocios/${r.negocio!.id}`}
                          className="flex items-center gap-1 text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
                        >
                          <Target className="w-3 h-3 text-faint shrink-0" />
                          <span className="truncate">
                            {r.proyecto ? (r.proyecto.nombre_proyecto || r.proyecto.id) : r.negocio?.nombre_proyecto}
                          </span>
                        </Link>
                      )}

                      {r.contacto?.empresa && !r.proyecto && !r.negocio && (
                        <div className="flex items-center gap-1 text-muted text-2xs truncate">
                          <Building className="w-3 h-3 text-faint shrink-0" />
                          <span className="truncate">{r.contacto.empresa}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-1.5 border-t border-line flex items-center justify-between gap-2">
                      {r.link ? (
                        <SafeExternalLink
                          href={r.link}
                          className="inline-flex items-center gap-1 text-2xs font-medium text-accent hover:underline"
                        >
                          <Video className="w-3 h-3" />
                          <span>Ingresar a llamada</span>
                        </SafeExternalLink>
                      ) : (
                        <span />
                      )}

                      {isManualMeeting(r) && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => handleOpenEdit(r)}
                            className="p-1 rounded-md hover:bg-raised dark:hover:bg-surface-hover text-faint hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={canWrite ? 'Editar reunión' : 'Solo lectura: tu rol no permite modificar datos'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canDeleteRecord(r.created_by)}
                            onClick={() => setDeleteTarget({ id: r.id, titulo: cleanMeetingTitle(r.titulo), created_by: r.created_by })}
                            className="p-1 rounded-md hover:bg-rose-500/10 text-faint hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={
                              canDeleteRecord(r.created_by)
                                ? 'Eliminar reunión'
                                : 'Solo el administrador o el creador puede eliminar este registro'
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Past Meetings List */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-faint" />
              <h3 className="text-xs font-semibold text-muted tracking-tight tabular-nums">
                Historial de Reuniones Pasadas ({filteredPasadas.length})
              </h3>
            </div>

            {filteredPasadas.length === 0 ? (
              <div className="p-4 text-center text-xs text-faint">
                Sin reuniones pasadas
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-lg divide-y divide-line overflow-hidden">
                {filteredPasadas.map(r => (
                  <div
                    key={r.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-inset dark:hover:bg-surface-hover transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-800 dark:text-zinc-200 text-xs truncate">{cleanMeetingTitle(r.titulo)}</div>
                      <div className="text-2xs text-muted flex items-center gap-2 mt-0.5 tabular-nums">
                        <span>{formatDateTime(r.fecha_inicio)}</span>
                        {r.contacto && <span>• {r.contacto.nombre}</span>}
                        {(r.proyecto || r.negocio) && (
                          <span>• {r.proyecto ? r.proyecto.nombre_proyecto : r.negocio?.nombre_proyecto}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-1.5 py-0.5 rounded text-2xs bg-inset text-muted border border-line">
                        {r.tipo}
                      </span>
                      {isManualMeeting(r) && (
                        <>
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => handleOpenEdit(r)}
                            className="p-1 rounded-md hover:bg-surface-hover text-faint hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={canWrite ? 'Editar reunión' : 'Solo lectura: tu rol no permite modificar datos'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canDeleteRecord(r.created_by)}
                            onClick={() => setDeleteTarget({ id: r.id, titulo: cleanMeetingTitle(r.titulo), created_by: r.created_by })}
                            className="p-1 rounded-md hover:bg-rose-500/10 text-faint hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={
                              canDeleteRecord(r.created_by)
                                ? 'Eliminar reunión'
                                : 'Solo el administrador o el creador puede eliminar este registro'
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {selectedMeeting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setSelectedMeeting(null)}>
          <div
            className="bg-surface border border-line rounded-lg w-full max-w-sm shadow-xl overflow-hidden relative"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-3.5 space-y-3">
              <div className="flex justify-between items-center gap-2">
                <span
                  className={`text-2xs font-semibold ${
                    selectedMeeting.tipo === 'calcom'
                      ? 'text-purple-600 dark:text-purple-400'
                      : 'text-accent'
                  }`}
                >
                  {selectedMeeting.tipo === 'calcom' ? 'Cal.com' : 'Manual'}
                </span>
                <button onClick={() => setSelectedMeeting(null)} className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-zinc-300 hover:bg-raised cursor-pointer transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <h4 className="font-semibold text-sm text-slate-900 dark:text-white leading-snug">
                {cleanMeetingTitle(selectedMeeting.titulo)}
              </h4>

              <div className="flex items-center gap-1.5 text-xs font-medium text-accent tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{formatDateTime(selectedMeeting.fecha_inicio)}</span>
              </div>

              <div className="space-y-1.5 text-xs text-muted pt-2 border-t border-line">
                {selectedMeeting.contacto ? (
                  <Link
                    to={`/contactos/${selectedMeeting.contacto.id}`}
                    className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
                  >
                    <User className="w-3.5 h-3.5 text-faint shrink-0" />
                    <span className="truncate">{selectedMeeting.contacto.nombre}</span>
                  </Link>
                ) : (
                  <div className="text-faint">Sin contacto asociado</div>
                )}

                {(selectedMeeting.proyecto || selectedMeeting.negocio) && (
                  <Link
                    to={selectedMeeting.proyecto ? `/proyectos/${selectedMeeting.proyecto.id}` : `/negocios/${selectedMeeting.negocio!.id}`}
                    className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
                  >
                    <Target className="w-3.5 h-3.5 text-faint shrink-0" />
                    <span className="truncate">
                      {selectedMeeting.proyecto ? selectedMeeting.proyecto.nombre_proyecto : selectedMeeting.negocio?.nombre_proyecto}
                    </span>
                  </Link>
                )}

                {selectedMeeting.contacto?.empresa && !selectedMeeting.proyecto && !selectedMeeting.negocio && (
                  <div className="flex items-center gap-1.5 text-muted truncate">
                    <Building className="w-3.5 h-3.5 text-faint shrink-0" />
                    <span className="truncate">{selectedMeeting.contacto.empresa}</span>
                  </div>
                )}
              </div>

              {selectedMeeting.notas && (
                <p className="text-xs text-muted bg-inset p-2.5 rounded-md border border-line whitespace-pre-wrap">
                  {selectedMeeting.notas}
                </p>
              )}

              {selectedMeeting.link && (
                <div className="pt-2 border-t border-line">
                  <SafeExternalLink
                    href={selectedMeeting.link}
                    className="inline-flex items-center justify-center w-full gap-2 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Ingresar a videollamada</span>
                  </SafeExternalLink>
                </div>
              )}

              {isManualMeeting(selectedMeeting) && (
                <div className="pt-2 border-t border-line flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={!canWrite}
                    onClick={() => handleOpenEdit(selectedMeeting)}
                    title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-raised dark:bg-inset hover:bg-surface-hover text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canDeleteRecord(selectedMeeting.created_by)}
                    onClick={() =>
                      setDeleteTarget({
                        id: selectedMeeting.id,
                        titulo: cleanMeetingTitle(selectedMeeting.titulo),
                        created_by: selectedMeeting.created_by,
                      })
                    }
                    title={
                      canDeleteRecord(selectedMeeting.created_by)
                        ? undefined
                        : 'Solo el administrador o el creador puede eliminar este registro'
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Manual Meeting Modal */}
      {editingMeeting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-inset dark:bg-page shrink-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Editar Reunión</h3>
              <button
                type="button"
                onClick={() => setEditingMeeting(null)}
                className="p-1.5 text-faint hover:text-slate-700 dark:hover:text-white rounded-md cursor-pointer transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    Título *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitulo}
                    onChange={e => setEditTitulo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    Fecha y Hora *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={editFechaInicio}
                    onChange={e => setEditFechaInicio(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white tabular-nums focus:outline-hidden focus:border-accent/70"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    Enlace de videollamada
                  </label>
                  <input
                    type="url"
                    value={editLink}
                    onChange={e => setEditLink(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-accent/70"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    Notas
                  </label>
                  <textarea
                    rows={4}
                    value={editNotas}
                    onChange={e => setEditNotas(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-hidden focus:border-accent/70 resize-y"
                  />
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-line bg-inset/40 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingMeeting(null)}
                  className="px-4 py-2 rounded-md bg-raised dark:bg-inset text-sm text-muted hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !editTitulo.trim() || !editFechaInicio}
                  className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 text-sm text-white font-semibold cursor-pointer transition-colors"
                >
                  {isSaving ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar reunión?"
        message={`¿Estás seguro de eliminar la reunión "${deleteTarget?.titulo || ''}"? Esta acción no se puede deshacer.`}
        confirmText="Eliminar Reunión"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
