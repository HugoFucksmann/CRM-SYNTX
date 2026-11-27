import React, { useState } from 'react';
import { useReuniones } from '../../hooks/useReuniones';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { Reunion } from '../../types/crm';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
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

  const now = new Date();
  const validReuniones = allReuniones.filter(r => !isNaN(new Date(r.fecha_inicio).getTime()));
  const proximas = validReuniones.filter(r => new Date(r.fecha_inicio) >= now);
  const pasadas = validReuniones.filter(r => new Date(r.fecha_inicio) < now).reverse();

  const filteredProximas = proximas.filter(r => (filterType === 'todas' ? true : r.tipo === filterType));
  const filteredPasadas = pasadas.filter(r => (filterType === 'todas' ? true : r.tipo === filterType));

  const filteredAll = validReuniones.filter(r => (filterType === 'todas' ? true : r.tipo === filterType));

  // Calendar logic
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  // Adjust so Monday is 0 (optional, standard is Sunday=0)
  // Let's stick to Sunday = 0 for simplicity.

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const monthName = currentDate.toLocaleString('es-ES', { month: 'long' }) + ' ' + currentDate.getFullYear();

  const renderGrid = () => {
    const days = [];
    const todayStr = now.toDateString();

    // Padding for previous month
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`pad-${i}`} className="h-24 sm:h-32 bg-slate-50/50 dark:bg-[#0b0b0d]/50 border-r border-b border-slate-200 dark:border-[#1f1f24]" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const isToday = cellDate.toDateString() === todayStr;
      
      const dayReuniones = filteredAll.filter(r => {
        const d = new Date(r.fecha_inicio);
        return !isNaN(d.getTime()) && d.getDate() === day && d.getMonth() === currentDate.getMonth() && d.getFullYear() === currentDate.getFullYear();
      });

      days.push(
        <div key={day} className={`h-24 sm:h-32 p-1 sm:p-2 border-r border-b border-slate-200 dark:border-[#1f1f24] relative overflow-y-auto custom-scrollbar ${isToday ? 'bg-orange-50/30 dark:bg-[#ff5500]/5' : 'bg-white dark:bg-[#111114]'}`}>
          <span className={`text-2xs sm:text-xs font-semibold ${isToday ? 'text-[#ff5500] font-bold' : 'text-slate-500 dark:text-zinc-400'}`}>
            {day}
          </span>
          <div className="mt-1 flex flex-col gap-1">
            {dayReuniones.map(r => {
              const d = new Date(r.fecha_inicio);
              const timeStr = isNaN(d.getTime()) ? '--:--' : d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
              return (
                <div 
                  key={r.id} 
                  onClick={() => setSelectedMeeting(r)}
                  className="text-2xs sm:text-2xs leading-tight p-1 rounded bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#222227] hover:border-[#ff5500]/30 transition-colors cursor-pointer text-slate-800 dark:text-zinc-200 truncate" 
                  title={r.titulo}
                >
                  <span className=" text-[#ff5500]">{timeStr}</span> {cleanMeetingTitle(r.titulo)}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white dark:bg-[#111114] border-t border-l border-slate-200 dark:border-[#1f1f24] rounded-xl overflow-hidden shadow-xs">
        {/* Days Header */}
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-[#1f1f24] bg-slate-50 dark:bg-[#0b0b0d]">
          {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
            <div key={d} className="py-2 text-center text-2xs sm:text-xs font-bold text-slate-500 dark:text-zinc-400 border-r border-slate-200 dark:border-[#1f1f24]">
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
    <div className="space-y-4">
      {/* Top Header & Actions */}
      <div className="flex items-center justify-end gap-3">
        

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-[#0b0b0d] p-0.5 rounded-lg border border-slate-200 dark:border-[#1f1f24]">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1 rounded ${viewMode === 'grid' ? 'bg-white dark:bg-[#18181c] text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300'}`}
              title="Vista de Cuadrícula Mensual"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1 rounded ${viewMode === 'list' ? 'bg-white dark:bg-[#18181c] text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300'}`}
              title="Vista de Lista"
            >
              <LayoutList className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-[#0b0b0d] p-0.5 rounded-lg border border-slate-200 dark:border-[#1f1f24] text-xs">
            {(['todas', 'calcom', 'manual'] as const).map(t => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1 rounded text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  filterType === t ? 'bg-[#ff5500] text-white shadow-xs' : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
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
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#ff5500]"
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
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white capitalize">{monthName}</h3>
            <div className="flex items-center gap-2">
              <button onClick={prevMonth} className="p-1.5 rounded bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:bg-slate-50 dark:hover:bg-surface-hover text-slate-600 dark:text-zinc-300">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={nextMonth} className="p-1.5 rounded bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:bg-slate-50 dark:hover:bg-surface-hover text-slate-600 dark:text-zinc-300">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          {renderGrid()}
        </div>
      ) : (
        <>
          {/* Grid of Upcoming Meetings */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-[#ff5500]" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
                Próximas Reuniones ({filteredProximas.length})
              </h3>
            </div>

            {filteredProximas.length === 0 ? (
              <div className="p-6 rounded-xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center text-xs text-slate-400 dark:text-zinc-500 ">
                Sin reuniones futuras agendadas
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredProximas.map(r => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/60 shadow-xs transition-all space-y-2 relative"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-2xs  font-bold   ${
                          r.tipo === 'calcom'
                            ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                            : 'bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30'
                        }`}
                      >
                        {r.tipo === 'calcom' ? 'Cal.com' : 'Manual'}
                      </span>
                      <div className="flex items-center gap-1 text-2xs text-[#ff5500] font-semibold">
                        <Clock className="w-3 h-3" />
                        <span>{formatDateTime(r.fecha_inicio)}</span>
                      </div>
                    </div>

                    <h4 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1">{cleanMeetingTitle(r.titulo)}</h4>

                    {/* Contact & Project info */}
                    <div className="space-y-0.5 text-2xs text-slate-500 dark:text-zinc-400 pt-1.5 border-t border-slate-100 dark:border-[#1f1f24]">
                      {r.contacto ? (
                        <Link
                          to={`/contactos/${r.contacto.id}`}
                          className="flex items-center gap-1 text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] truncate"
                        >
                          <User className="w-3 h-3 text-slate-400 dark:text-zinc-500 shrink-0" />
                          <span className="truncate">{r.contacto.nombre}</span>
                        </Link>
                      ) : (
                        <div className="text-slate-400 dark:text-zinc-600 text-2xs ">Sin contacto</div>
                      )}

                      {(r.proyecto || r.negocio) && (
                        <Link
                          to={r.proyecto ? `/proyectos/${r.proyecto.id}` : `/negocios/${r.negocio!.id}`}
                          className="flex items-center gap-1 text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] truncate"
                        >
                          <Target className="w-3 h-3 text-[#ff5500] shrink-0" />
                          <span className="truncate">
                            {r.proyecto ? (r.proyecto.nombre_proyecto || r.proyecto.id) : r.negocio?.nombre_proyecto}
                          </span>
                        </Link>
                      )}

                      {r.contacto?.empresa && !r.proyecto && !r.negocio && (
                        <div className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 text-2xs truncate">
                          <Building className="w-3 h-3 text-slate-400 dark:text-zinc-500 shrink-0" />
                          <span className="truncate">{r.contacto.empresa}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-1.5 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-between gap-2">
                      {r.link ? (
                        <SafeExternalLink
                          href={r.link}
                          className="inline-flex items-center gap-1 text-2xs font-semibold text-[#ff5500] hover:underline"
                        >
                          <Video className="w-3 h-3" />
                          <span>Ingresar a llamada</span>
                        </SafeExternalLink>
                      ) : (
                        <span />
                      )}

                      {isManualMeeting(r) && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => handleOpenEdit(r)}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-surface-hover text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={canWrite ? 'Editar reunión' : 'Solo lectura: tu rol no permite modificar datos'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canDeleteRecord(r.created_by)}
                            onClick={() => setDeleteTarget({ id: r.id, titulo: cleanMeetingTitle(r.titulo), created_by: r.created_by })}
                            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
              <h3 className="text-xs font-bold text-slate-600 dark:text-zinc-400 tracking-tight">
                Historial de Reuniones Pasadas ({filteredPasadas.length})
              </h3>
            </div>

            {filteredPasadas.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400 dark:text-zinc-600 ">
                Sin reuniones pasadas
              </div>
            ) : (
              <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl divide-y divide-slate-100 dark:divide-[#1f1f24] overflow-hidden shadow-xs">
                {filteredPasadas.map(r => (
                  <div
                    key={r.id}
                    className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-700 dark:text-zinc-300 text-xs truncate">{cleanMeetingTitle(r.titulo)}</div>
                      <div className="text-2xs text-slate-400 dark:text-zinc-500 flex items-center gap-2 mt-0.5">
                        <span>{formatDateTime(r.fecha_inicio)}</span>
                        {r.contacto && <span>• {r.contacto.nombre}</span>}
                        {(r.proyecto || r.negocio) && (
                          <span>• {r.proyecto ? r.proyecto.nombre_proyecto : r.negocio?.nombre_proyecto}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-1.5 py-0.5 rounded text-2xs bg-slate-100 dark:bg-[#0b0b0d] text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-[#1f1f24]">
                        {r.tipo}
                      </span>
                      {isManualMeeting(r) && (
                        <>
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => handleOpenEdit(r)}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={canWrite ? 'Editar reunión' : 'Solo lectura: tu rol no permite modificar datos'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canDeleteRecord(r.created_by)}
                            onClick={() => setDeleteTarget({ id: r.id, titulo: cleanMeetingTitle(r.titulo), created_by: r.created_by })}
                            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
            className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl w-full max-w-sm shadow-2xl overflow-hidden relative"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-5 space-y-4">
              <div className="flex justify-between items-start gap-2">
                <span
                  className={`px-1.5 py-0.5 rounded text-2xs  font-bold   ${
                    selectedMeeting.tipo === 'calcom'
                      ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                      : 'bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30'
                  }`}
                >
                  {selectedMeeting.tipo === 'calcom' ? 'Cal.com' : 'Manual'}
                </span>
                <button onClick={() => setSelectedMeeting(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-300">&times;</button>
              </div>

              <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                {cleanMeetingTitle(selectedMeeting.titulo)}
              </h4>
              
              <div className="flex items-center gap-2 text-xs font-semibold text-[#ff5500]">
                <Clock className="w-3.5 h-3.5" />
                <span>{formatDateTime(selectedMeeting.fecha_inicio)}</span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-500 dark:text-zinc-400 pt-2 border-t border-slate-100 dark:border-[#1f1f24]">
                {selectedMeeting.contacto ? (
                  <Link
                    to={`/contactos/${selectedMeeting.contacto.id}`}
                    className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] truncate"
                  >
                    <User className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
                    <span className="truncate">{selectedMeeting.contacto.nombre}</span>
                  </Link>
                ) : (
                  <div className="text-slate-400 dark:text-zinc-600 ">Sin contacto asociado</div>
                )}

                {(selectedMeeting.proyecto || selectedMeeting.negocio) && (
                  <Link
                    to={selectedMeeting.proyecto ? `/proyectos/${selectedMeeting.proyecto.id}` : `/negocios/${selectedMeeting.negocio!.id}`}
                    className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] truncate"
                  >
                    <Target className="w-3.5 h-3.5 text-[#ff5500] shrink-0" />
                    <span className="truncate">
                      {selectedMeeting.proyecto ? selectedMeeting.proyecto.nombre_proyecto : selectedMeeting.negocio?.nombre_proyecto}
                    </span>
                  </Link>
                )}

                {selectedMeeting.contacto?.empresa && !selectedMeeting.proyecto && !selectedMeeting.negocio && (
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400 truncate">
                    <Building className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
                    <span className="truncate">{selectedMeeting.contacto.empresa}</span>
                  </div>
                )}
              </div>

              {selectedMeeting.notas && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 bg-slate-50 dark:bg-[#18181c] p-2.5 rounded-lg border border-slate-200 dark:border-[#222227] whitespace-pre-wrap">
                  {selectedMeeting.notas}
                </p>
              )}

              {selectedMeeting.link && (
                <div className="pt-2 border-t border-slate-100 dark:border-[#1f1f24]">
                  <SafeExternalLink
                    href={selectedMeeting.link}
                    className="inline-flex items-center justify-center w-full gap-2 px-3 py-2 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg transition-colors shadow-xs"
                  >
                    <Video className="w-4 h-4" />
                    <span>Ingresar a videollamada</span>
                  </SafeExternalLink>
                </div>
              )}

              {isManualMeeting(selectedMeeting) && (
                <div className="pt-2 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={!canWrite}
                    onClick={() => handleOpenEdit(selectedMeeting)}
                    title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#222227] rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#222227] flex items-center justify-between bg-slate-50 dark:bg-[#0b0b0d]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Editar Reunión</h3>
              <button
                type="button"
                onClick={() => setEditingMeeting(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={editTitulo}
                  onChange={e => setEditTitulo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Fecha y Hora *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={editFechaInicio}
                  onChange={e => setEditFechaInicio(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Enlace de videollamada
                </label>
                <input
                  type="url"
                  value={editLink}
                  onChange={e => setEditLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Notas
                </label>
                <textarea
                  rows={3}
                  value={editNotas}
                  onChange={e => setEditNotas(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#ff5500] resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMeeting(null)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] text-slate-700 dark:text-zinc-300 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !editTitulo.trim() || !editFechaInicio}
                  className="px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 text-white font-bold cursor-pointer"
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
