import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useReuniones } from '../../hooks/useReuniones';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { Reunion } from '../../types/crm';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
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

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isManualMeeting(r: Reunion): boolean {
  return r.tipo !== 'calcom' && !String(r.id).startsWith('calcom_');
}

interface DayMeetingEntry {
  reunion: Reunion;
  timeStr: string;
}

interface DeleteTarget {
  id: string;
  titulo: string;
  created_by?: string | null;
}

const AgendaCalendarGrid = React.memo(function AgendaCalendarGrid({
  currentYear,
  currentMonth,
  daysInMonth,
  firstDayOfMonth,
  meetingsByDay,
  nowMs,
  onSelectMeeting,
}: {
  currentYear: number;
  currentMonth: number;
  daysInMonth: number;
  firstDayOfMonth: number;
  meetingsByDay: Map<number, DayMeetingEntry[]>;
  nowMs: number;
  onSelectMeeting: (r: Reunion) => void;
}) {
  const { todayYear, todayMonth, todayDate } = useMemo(() => {
    const now = new Date(nowMs);
    return {
      todayYear: now.getFullYear(),
      todayMonth: now.getMonth(),
      todayDate: now.getDate(),
    };
  }, [nowMs]);

  const isCurrentMonth = currentYear === todayYear && currentMonth === todayMonth;

  return (
    <div className="bg-surface border-t border-l border-line rounded-lg overflow-hidden">
      <div className="grid grid-cols-7 border-b border-line bg-inset dark:bg-page">
        {WEEKDAYS.map(d => (
          <div key={d} className="py-1.5 text-center text-2xs font-semibold text-muted border-r border-line">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: firstDayOfMonth }, (_, i) => (
          <div key={`pad-${i}`} className="h-24 sm:h-28 bg-inset/50 dark:bg-page/50 border-r border-b border-line" />
        ))}
        {Array.from({ length: daysInMonth }, (_, idx) => {
          const day = idx + 1;
          const isToday = isCurrentMonth && day === todayDate;
          const dayReuniones = meetingsByDay.get(day) || [];
          return (
            <div
              key={day}
              className={`h-24 sm:h-28 p-1.5 border-r border-b border-line relative overflow-y-auto custom-scrollbar ${
                isToday ? 'bg-accent/5' : 'bg-surface'
              }`}
            >
              <span className={`text-2xs sm:text-xs font-medium tabular-nums ${isToday ? 'text-accent font-semibold' : 'text-muted'}`}>
                {day}
              </span>
              <div className="mt-1 flex flex-col gap-1">
                {dayReuniones.map(({ reunion: r, timeStr }) => (
                  <div
                    key={r.id}
                    onClick={() => onSelectMeeting(r)}
                    className="text-2xs leading-tight px-1.5 py-1 rounded bg-inset border border-line hover:border-line-strong transition-colors cursor-pointer text-slate-800 dark:text-zinc-200 truncate"
                    title={r.titulo}
                  >
                    <span className="text-accent tabular-nums">{timeStr}</span> {cleanMeetingTitle(r.titulo)}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

const AgendaUpcomingCard = React.memo(function AgendaUpcomingCard({
  reunion: r,
  cardHover,
  canWrite,
  canDelete,
  onEdit,
  onDelete,
}: {
  reunion: Reunion;
  cardHover: string;
  canWrite: boolean;
  canDelete: boolean;
  onEdit: (r: Reunion) => void;
  onDelete: (target: DeleteTarget) => void;
}) {
  const manual = isManualMeeting(r);
  const cleanTitle = cleanMeetingTitle(r.titulo);

  return (
    <div
      className={`${cardHover} p-3 rounded-lg bg-surface border border-line hover:border-line-strong transition-colors space-y-2 relative`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`text-2xs font-semibold ${
            r.tipo === 'calcom' ? 'text-purple-600 dark:text-purple-400' : 'text-accent'
          }`}
        >
          {r.tipo === 'calcom' ? 'Cal.com' : 'Manual'}
        </span>
        <div className="flex items-center gap-1 text-2xs text-accent font-medium tabular-nums">
          <Clock className="w-3 h-3" />
          <span>{formatDateTime(r.fecha_inicio)}</span>
        </div>
      </div>

      <h4 className="font-semibold text-xs text-slate-900 dark:text-white line-clamp-1">{cleanTitle}</h4>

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

        {manual && (
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canWrite}
              onClick={() => onEdit(r)}
              className="p-1 rounded-md hover:bg-raised dark:hover:bg-surface-hover text-faint hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canWrite ? 'Editar reunión' : 'Solo lectura: tu rol no permite modificar datos'}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canDelete}
              onClick={() => onDelete({ id: r.id, titulo: cleanTitle, created_by: r.created_by })}
              className="p-1 rounded-md hover:bg-rose-500/10 text-faint hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                canDelete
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
  );
});

const AgendaPastRow = React.memo(function AgendaPastRow({
  reunion: r,
  canWrite,
  canDelete,
  onEdit,
  onDelete,
}: {
  reunion: Reunion;
  canWrite: boolean;
  canDelete: boolean;
  onEdit: (r: Reunion) => void;
  onDelete: (target: DeleteTarget) => void;
}) {
  const manual = isManualMeeting(r);
  const cleanTitle = cleanMeetingTitle(r.titulo);

  return (
    <div className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-inset dark:hover:bg-surface-hover transition-colors">
      <div className="min-w-0 flex-1">
        <div className="font-medium text-slate-800 dark:text-zinc-200 text-xs truncate">{cleanTitle}</div>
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
        {manual && (
          <>
            <button
              type="button"
              disabled={!canWrite}
              onClick={() => onEdit(r)}
              className="p-1 rounded-md hover:bg-surface-hover text-faint hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canWrite ? 'Editar reunión' : 'Solo lectura: tu rol no permite modificar datos'}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canDelete}
              onClick={() => onDelete({ id: r.id, titulo: cleanTitle, created_by: r.created_by })}
              className="p-1 rounded-md hover:bg-rose-500/10 text-faint hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                canDelete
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
  );
});

const AgendaSelectedMeetingModal = React.memo(function AgendaSelectedMeetingModal({
  meeting,
  canWrite,
  canDelete,
  onClose,
  onEdit,
  onDelete,
}: {
  meeting: Reunion;
  canWrite: boolean;
  canDelete: boolean;
  onClose: () => void;
  onEdit: (r: Reunion) => void;
  onDelete: (target: DeleteTarget) => void;
}) {
  const cleanTitle = cleanMeetingTitle(meeting.titulo);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={onClose}>
      <div
        className="bg-surface border border-line rounded-lg w-full max-w-sm shadow-xl overflow-hidden relative"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-3.5 space-y-3">
          <div className="flex justify-between items-center gap-2">
            <span
              className={`text-2xs font-semibold ${
                meeting.tipo === 'calcom' ? 'text-purple-600 dark:text-purple-400' : 'text-accent'
              }`}
            >
              {meeting.tipo === 'calcom' ? 'Cal.com' : 'Manual'}
            </span>
            <button onClick={onClose} className="p-1 rounded-md text-faint hover:text-slate-700 dark:hover:text-zinc-300 hover:bg-raised cursor-pointer transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          <h4 className="font-semibold text-sm text-slate-900 dark:text-white leading-snug">
            {cleanTitle}
          </h4>

          <div className="flex items-center gap-1.5 text-xs font-medium text-accent tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatDateTime(meeting.fecha_inicio)}</span>
          </div>

          <div className="space-y-1.5 text-xs text-muted pt-2 border-t border-line">
            {meeting.contacto ? (
              <Link
                to={`/contactos/${meeting.contacto.id}`}
                className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
              >
                <User className="w-3.5 h-3.5 text-faint shrink-0" />
                <span className="truncate">{meeting.contacto.nombre}</span>
              </Link>
            ) : (
              <div className="text-faint">Sin contacto asociado</div>
            )}

            {(meeting.proyecto || meeting.negocio) && (
              <Link
                to={meeting.proyecto ? `/proyectos/${meeting.proyecto.id}` : `/negocios/${meeting.negocio!.id}`}
                className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
              >
                <Target className="w-3.5 h-3.5 text-faint shrink-0" />
                <span className="truncate">
                  {meeting.proyecto ? meeting.proyecto.nombre_proyecto : meeting.negocio?.nombre_proyecto}
                </span>
              </Link>
            )}

            {meeting.contacto?.empresa && !meeting.proyecto && !meeting.negocio && (
              <div className="flex items-center gap-1.5 text-muted truncate">
                <Building className="w-3.5 h-3.5 text-faint shrink-0" />
                <span className="truncate">{meeting.contacto.empresa}</span>
              </div>
            )}
          </div>

          {meeting.notas && (
            <p className="text-xs text-muted bg-inset p-2.5 rounded-md border border-line whitespace-pre-wrap">
              {meeting.notas}
            </p>
          )}

          {meeting.link && (
            <div className="pt-2 border-t border-line">
              <SafeExternalLink
                href={meeting.link}
                className="inline-flex items-center justify-center w-full gap-2 px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Ingresar a videollamada</span>
              </SafeExternalLink>
            </div>
          )}

          {isManualMeeting(meeting) && (
            <div className="pt-2 border-t border-line flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={!canWrite}
                onClick={() => onEdit(meeting)}
                title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-raised dark:bg-inset hover:bg-surface-hover text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                disabled={!canDelete}
                onClick={() =>
                  onDelete({
                    id: meeting.id,
                    titulo: cleanTitle,
                    created_by: meeting.created_by,
                  })
                }
                title={
                  canDelete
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
  );
});

const AgendaEditMeetingModal = React.memo(function AgendaEditMeetingModal({
  meeting,
  canWrite,
  isSaving,
  onClose,
  onSave,
}: {
  meeting: Reunion;
  canWrite: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: Reunion) => Promise<void>;
}) {
  const [titulo, setTitulo] = useState(() => cleanMeetingTitle(meeting.titulo));
  const [fechaInicio, setFechaInicio] = useState(() => toDateTimeLocal(meeting.fecha_inicio));
  const [link, setLink] = useState(() => meeting.link || '');
  const [notas, setNotas] = useState(() => meeting.notas || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || !titulo.trim() || !fechaInicio) return;
    await onSave({
      ...meeting,
      titulo: titulo.trim(),
      fecha_inicio: new Date(fechaInicio).toISOString(),
      link: link.trim() || null,
      notas: notas.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-surface border border-line rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-inset dark:bg-page shrink-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Editar Reunión</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-faint hover:text-slate-700 dark:hover:text-white rounded-md cursor-pointer transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Título *
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={e => setTitulo(e.target.value)}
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
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white tabular-nums focus:outline-hidden focus:border-accent/70"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Enlace de videollamada
              </label>
              <input
                type="url"
                value={link}
                onChange={e => setLink(e.target.value)}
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
                value={notas}
                onChange={e => setNotas(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-inset border border-line dark:border-line-strong text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-hidden focus:border-accent/70 resize-y"
              />
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-line bg-inset/40 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-raised dark:bg-inset text-sm text-muted hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canWrite || isSaving || !titulo.trim() || !fechaInicio}
              title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
              className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-sm text-white font-semibold cursor-pointer transition-colors"
            >
              {isSaving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});

export function AgendaView() {
  const cardHover = useCardHover();
  const { allReuniones, isError, error: reunionesError, refetch, saveReunion, deleteReunion, isSaving, isDeleting } = useReuniones();
  const { openQuickCreate } = useCRMActions();
  const { canWrite, canDeleteRecord } = useAuth();
  const [filterType, setFilterType] = useState<'todas' | 'calcom' | 'manual'>('todas');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedMeeting, setSelectedMeeting] = useState<Reunion | null>(null);
  const [editingMeeting, setEditingMeeting] = useState<Reunion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => {
      isMountedRef.current = false;
      clearInterval(intervalId);
    };
  }, []);

  const handleOpenEdit = useCallback((r: Reunion) => {
    if (!canWrite) return;
    setSelectedMeeting(null);
    setEditingMeeting(r);
  }, [canWrite]);

  const handleSaveEdit = useCallback(async (payload: Reunion) => {
    if (!canWrite) return;
    try {
      await saveReunion(payload);
      if (!isMountedRef.current) return;
      setEditingMeeting(null);
    } catch {
      // Error toast handled in useReuniones; keep modal open
    }
  }, [canWrite, saveReunion]);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget || !canDeleteRecord(deleteTarget.created_by)) return;
    const deletedId = deleteTarget.id;
    try {
      await deleteReunion(deletedId);
      if (!isMountedRef.current) return;
      setSelectedMeeting(prev => (prev?.id === deletedId ? null : prev));
      setDeleteTarget(null);
    } catch {
      // Error toast handled in useReuniones; keep confirmation modal open
    }
  }, [deleteTarget, canDeleteRecord, deleteReunion]);

  const { filteredProximas, filteredPasadas, filteredAll } = useMemo(() => {
    const proximasList: Reunion[] = [];
    const pasadasList: Reunion[] = [];
    const byType: Reunion[] = [];

    for (const r of allReuniones) {
      if (filterType !== 'todas' && r.tipo !== filterType) continue;
      const ts = new Date(r.fecha_inicio).getTime();
      if (isNaN(ts)) continue;
      byType.push(r);
      if (ts >= nowMs) {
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
  }, [allReuniones, filterType, nowMs]);

  const {
    visibleItems: visibleProximas,
    totalCount: visibleProximasTotal,
    hasMore: hasMoreProximas,
    showMore: showMoreProximas,
  } = useProgressiveList(filteredProximas, {
    initialLimit: 24,
    step: 24,
    resetKey: `${filterType}:${viewMode}:proximas`,
  });

  const {
    visibleItems: visiblePasadas,
    totalCount: visiblePasadasTotal,
    hasMore: hasMorePasadas,
    showMore: showMorePasadas,
  } = useProgressiveList(filteredPasadas, {
    initialLimit: 30,
    step: 30,
    resetKey: `${filterType}:${viewMode}:pasadas`,
  });

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

  const meetingsByDay = useMemo(() => {
    const map = new Map<number, DayMeetingEntry[]>();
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

  const prevMonth = useCallback(
    () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)),
    []
  );
  const nextMonth = useCallback(
    () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)),
    []
  );
  const handleViewGrid = useCallback(() => setViewMode('grid'), []);
  const handleViewList = useCallback(() => setViewMode('list'), []);
  const handleOpenQuickCreateReunion = useCallback(() => openQuickCreate('reunion'), [openQuickCreate]);
  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);
  const handleCloseSelected = useCallback(() => setSelectedMeeting(null), []);
  const handleCloseEdit = useCallback(() => setEditingMeeting(null), []);
  const handleCloseDelete = useCallback(() => setDeleteTarget(null), []);

  const monthName = currentDate.toLocaleString('es-ES', { month: 'long' }) + ' ' + currentYear;

  return (
    <div className="space-y-3">
      {/* Top Header & Actions */}
      <div className="flex items-center justify-end gap-2">
        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-inset p-0.5 rounded-lg border border-line">
            <button
              onClick={handleViewGrid}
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
              onClick={handleViewList}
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
            onClick={handleOpenQuickCreateReunion}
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
          onRetry={handleRetry}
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
          <AgendaCalendarGrid
            currentYear={currentYear}
            currentMonth={currentMonth}
            daysInMonth={daysInMonth}
            firstDayOfMonth={firstDayOfMonth}
            meetingsByDay={meetingsByDay}
            nowMs={nowMs}
            onSelectMeeting={setSelectedMeeting}
          />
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
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {visibleProximas.map(r => (
                    <AgendaUpcomingCard
                      key={r.id}
                      reunion={r}
                      cardHover={cardHover}
                      canWrite={canWrite}
                      canDelete={canDeleteRecord(r.created_by)}
                      onEdit={handleOpenEdit}
                      onDelete={setDeleteTarget}
                    />
                  ))}
                </div>
                <LoadMoreBar
                  compact
                  onlyWhenHasMore
                  loadedCount={visibleProximas.length}
                  totalCount={visibleProximasTotal}
                  hasMore={hasMoreProximas}
                  onLoadMore={showMoreProximas}
                  itemLabel="reuniones próximas"
                />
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
                {visiblePasadas.map(r => (
                  <AgendaPastRow
                    key={r.id}
                    reunion={r}
                    canWrite={canWrite}
                    canDelete={canDeleteRecord(r.created_by)}
                    onEdit={handleOpenEdit}
                    onDelete={setDeleteTarget}
                  />
                ))}
                {hasMorePasadas && (
                  <div className="bg-inset dark:bg-page">
                    <LoadMoreBar
                      compact
                      onlyWhenHasMore
                      loadedCount={visiblePasadas.length}
                      totalCount={visiblePasadasTotal}
                      hasMore={hasMorePasadas}
                      onLoadMore={showMorePasadas}
                      itemLabel="reuniones pasadas"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {selectedMeeting && (
        <AgendaSelectedMeetingModal
          meeting={selectedMeeting}
          canWrite={canWrite}
          canDelete={canDeleteRecord(selectedMeeting.created_by)}
          onClose={handleCloseSelected}
          onEdit={handleOpenEdit}
          onDelete={setDeleteTarget}
        />
      )}

      {editingMeeting && (
        <AgendaEditMeetingModal
          key={editingMeeting.id}
          meeting={editingMeeting}
          canWrite={canWrite}
          isSaving={isSaving}
          onClose={handleCloseEdit}
          onSave={handleSaveEdit}
        />
      )}

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={handleCloseDelete}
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
