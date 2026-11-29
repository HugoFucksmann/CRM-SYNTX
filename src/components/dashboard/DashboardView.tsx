import React, { useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useMensajes } from '../../hooks/useMensajes';
import { useReuniones } from '../../hooks/useReuniones';
import { useTareas } from '../../hooks/useTareas';
import { useNotas } from '../../hooks/useNotas';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { StageBadge } from '../shared/StageBadge';
import { ChannelBadge } from '../shared/ChannelBadge';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { KpiGrid, KpiCard } from '../shared/KpiCard';
import { getStageSLAStatus, getStageReferenceDate } from '../../constants/pipelines';
import { formatDate, formatDateTime, getInitials, getAvatarColor, cleanMeetingTitle, cleanProjectName, isTaskOpen } from '../../lib/utils';
import {
  Users,
  Briefcase,
  Layers,
  Inbox,
  Calendar,
  CheckSquare,
  ArrowRight,
  Plus,
  Clock,
  Video,
  CheckCircle2,
  MessageSquare,
  Activity,
  FileText,
  Phone,
  ShieldAlert,
} from 'lucide-react';

const TASK_PRIORITY_RANK: Record<string, number> = {
  urgente: 4,
  alta: 3,
  media: 2,
  baja: 1,
};

const renderPriorityBadge = (prioridad: string) => {
  switch (prioridad) {
    case 'urgente':
      return <span className="px-1.5 py-0.5 rounded text-3xs font-medium text-rose-700 dark:text-rose-300 border border-rose-500/30">Urgente</span>;
    case 'alta':
      return <span className="px-1.5 py-0.5 rounded text-3xs font-medium text-rose-700 dark:text-rose-300 border border-rose-400/25">Alta</span>;
    case 'media':
      return <span className="px-1.5 py-0.5 rounded text-3xs font-medium text-amber-700 dark:text-amber-300 border border-amber-400/25">Media</span>;
    default:
      return <span className="px-1.5 py-0.5 rounded text-3xs font-medium bg-raised dark:bg-inset text-slate-600 dark:text-zinc-400 border border-line">Baja</span>;
  }
};

export function DashboardView() {
  const navigate = useNavigate();
  const contactosQuery = useContactos();
  const negociosQuery = useNegocios();
  const proyectosQuery = useProyectos();
  const mensajesQuery = useMensajes();
  const reunionesQuery = useReuniones();
  const tareasQuery = useTareas();
  const notasQuery = useNotas();
  const { contactos } = contactosQuery;
  const { negocios } = negociosQuery;
  const { proyectos } = proyectosQuery;
  const { conversaciones } = mensajesQuery;
  const { allReuniones } = reunionesQuery;
  const { tareas, toggleComplete } = tareasQuery;
  const { allNotas } = notasQuery;
  const { openQuickCreate } = useCRMActions();
  const { canWrite } = useAuth();

  const failedDashboardQueries = useMemo(
    () =>
      [
        contactosQuery,
        negociosQuery,
        proyectosQuery,
        mensajesQuery,
        reunionesQuery,
        tareasQuery,
        notasQuery,
      ].filter(q => q.isError),
    // Depend only on error flags & refetch handlers to avoid recomputing when data loads normally
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      contactosQuery.isError,
      contactosQuery.error,
      contactosQuery.refetch,
      negociosQuery.isError,
      negociosQuery.error,
      negociosQuery.refetch,
      proyectosQuery.isError,
      proyectosQuery.error,
      proyectosQuery.refetch,
      mensajesQuery.isError,
      mensajesQuery.error,
      mensajesQuery.refetch,
      reunionesQuery.isError,
      reunionesQuery.error,
      reunionesQuery.refetch,
      tareasQuery.isError,
      tareasQuery.error,
      tareasQuery.refetch,
      notasQuery.isError,
      notasQuery.error,
      notasQuery.refetch,
    ]
  );
  const hasDashboardError = failedDashboardQueries.length > 0;
  const firstDashboardError = failedDashboardQueries[0]?.error;
  const handleRetryDashboard = useCallback(() => {
    failedDashboardQueries.forEach(q => q.refetch());
  }, [failedDashboardQueries]);

  const handleCreateContacto = useCallback(() => openQuickCreate('contacto'), [openQuickCreate]);
  const handleCreateNegocio = useCallback(() => openQuickCreate('negocio'), [openQuickCreate]);
  const handleCreateTarea = useCallback(() => openQuickCreate('tarea'), [openQuickCreate]);

  // Metrics (active, non-archived records only)
  const totalContactos = useMemo(
    () => contactos.reduce((count, c) => (!c.archivado ? count + 1 : count), 0),
    [contactos]
  );

  const { totalVentasActivas, totalVentasGanadas } = useMemo(() => {
    let activas = 0;
    let ganadas = 0;
    for (const n of negocios) {
      if (n.etapa === 'ganado') ganadas += 1;
      else if (n.etapa !== 'perdido') activas += 1;
    }
    return { totalVentasActivas: activas, totalVentasGanadas: ganadas };
  }, [negocios]);

  const totalDesarrolloActivo = useMemo(
    () => proyectos.reduce((count, p) => (p.etapa !== 'finalizado' ? count + 1 : count), 0),
    [proyectos]
  );

  const pendingInboxConversations = useMemo(
    () => conversaciones.filter(c => c.pendienteRespuesta),
    [conversaciones]
  );
  const totalPendientesInbox = pendingInboxConversations.length;
  const pendingInboxPreview = useMemo(
    () => pendingInboxConversations.slice(0, 3),
    [pendingInboxConversations]
  );

  // SLA Alerts Calculation (Ventas + Desarrollo activos sin doble conteo)
  const overdueDeals = useMemo(() => {
    const projectLinkedIds = new Set<string>();
    for (const p of proyectos) {
      projectLinkedIds.add(p.id);
      if (p.negocio_id) projectLinkedIds.add(p.negocio_id);
    }
    const result = [];
    for (const n of negocios) {
      if (
        n.etapa !== 'ganado' &&
        n.etapa !== 'perdido' &&
        n.etapa !== 'finalizado' &&
        !projectLinkedIds.has(n.id) &&
        getStageSLAStatus(n.etapa, getStageReferenceDate(n)).isExceeded
      ) {
        result.push(n);
      }
    }
    for (const p of proyectos) {
      if (
        p.etapa !== 'finalizado' &&
        p.etapa !== 'ganado' &&
        p.etapa !== 'perdido' &&
        getStageSLAStatus(p.etapa, getStageReferenceDate(p)).isExceeded
      ) {
        result.push(p);
      }
    }
    return result;
  }, [negocios, proyectos]);

  const proximasReuniones = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const validWithMs = allReuniones
      .map(r => ({ reunion: r, ms: new Date(r.fecha_inicio).getTime() }))
      .filter(entry => !isNaN(entry.ms));

    const upcomingOrToday = validWithMs
      .filter(entry => entry.ms >= startOfToday)
      .sort((a, b) => a.ms - b.ms);

    const chosen =
      upcomingOrToday.length > 0
        ? upcomingOrToday.slice(0, 3)
        : [...validWithMs].sort((a, b) => b.ms - a.ms).slice(0, 3);

    return chosen.map(entry => entry.reunion);
  }, [allReuniones]);

  const tareasPendientes = useMemo(
    () =>
      tareas
        .filter(t => isTaskOpen(t))
        .sort((a, b) => (TASK_PRIORITY_RANK[b.prioridad] || 0) - (TASK_PRIORITY_RANK[a.prioridad] || 0))
        .slice(0, 4),
    [tareas]
  );

  const ultimosNegocios = useMemo(
    () =>
      negocios
        .map(n => {
          const ts = new Date(n.created_at).getTime();
          return { negocio: n, ts: isNaN(ts) ? 0 : ts };
        })
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 5)
        .map(entry => entry.negocio),
    [negocios]
  );

  const ultimasActividades = useMemo(() => allNotas.slice(0, 4), [allNotas]);

  const handleOpenConversation = useCallback(
    (contacto: string | { id?: string } | null | undefined) => {
      const id = typeof contacto === 'string' ? contacto : contacto?.id;
      navigate(id ? `/inbox?contactoId=${encodeURIComponent(id)}` : '/inbox');
    },
    [navigate]
  );

  return (
    <div className="space-y-3">
      {/* Top Banner / Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Centro de trabajo</h2>

        {/* Quick Action buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={handleCreateContacto}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Contacto</span>
          </button>
          <button
            onClick={handleCreateNegocio}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-surface hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Briefcase className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>Proyecto</span>
          </button>
          <button
            onClick={handleCreateTarea}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-300 bg-surface hover:bg-surface-hover border border-line rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckSquare className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>Tarea</span>
          </button>
        </div>
      </div>

      {hasDashboardError && (
        <QueryErrorBanner
          title="No se pudieron cargar algunos datos del panel desde Supabase."
          error={firstDashboardError}
          onRetry={handleRetryDashboard}
        />
      )}

      {/* 4 Compact KPIs */}
      <KpiGrid>
        <KpiCard
          to="/contactos"
          label="Contactos"
          value={totalContactos}
          tone="sky"
          icon={<Users />}
          rightSlot={
            <span className="text-2xs text-muted group-hover:text-slate-900 dark:group-hover:text-white font-medium flex items-center gap-0.5 transition-colors">
              <span>Directorio</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          }
        />

        <KpiCard
          to="/pipeline-ventas"
          label="Ventas activas"
          value={totalVentasActivas}
          subtext={`(${totalVentasGanadas} ganados)`}
          tone="emerald"
          icon={<Briefcase />}
          rightSlot={
            <span className="text-2xs text-muted group-hover:text-slate-900 dark:group-hover:text-white font-medium flex items-center gap-0.5 transition-colors">
              <span>Kanban</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          }
        />

        <KpiCard
          to="/pipeline-desarrollo"
          label="Dev activo"
          value={totalDesarrolloActivo}
          tone="indigo"
          icon={<Layers />}
          rightSlot={
            <span className="text-2xs text-muted group-hover:text-slate-900 dark:group-hover:text-white font-medium flex items-center gap-0.5 transition-colors">
              <span>Proyectos</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          }
        />

        <KpiCard
          to="/inbox"
          label="Inbox pendiente"
          value={totalPendientesInbox}
          tone="accent"
          icon={<Inbox />}
          badge={
            totalPendientesInbox > 0 ? (
              <span className="px-1.5 py-0.5 rounded text-3xs font-medium text-accent border border-accent/30">
                Pendiente
              </span>
            ) : undefined
          }
          rightSlot={
            <span className="text-2xs text-muted group-hover:text-slate-900 dark:group-hover:text-white font-medium flex items-center gap-0.5 transition-colors">
              <span>Mensajes</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          }
        />
      </KpiGrid>

      {/* SLA Health Status Banner */}
      {overdueDeals.length > 0 && (
        <div className="p-2.5 rounded-lg bg-rose-500/8 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                  {overdueDeals.length} {overdueDeals.length === 1 ? 'proyecto ha superado' : 'proyectos han superado'} el tiempo límite de SLA
                </span>
              </div>
              <p className="text-2xs text-slate-600 dark:text-zinc-400">
                Hay oportunidades en ventas o desarrollo que requieren seguimiento.
              </p>
            </div>
          </div>
          <Link
            to="/analiticas?tab=sla"
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors shrink-0 cursor-pointer"
          >
            <span>Revisar SLA</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* Main Operational 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left 7 Cols: Communications & Active Deals */}
        <div className="lg:col-span-7 space-y-3">
          {/* Inbox / Pending Leads to respond */}
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-line">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                  Mensajes pendientes de respuesta
                </h3>
              </div>
              <Link
                to="/inbox"
                className="text-2xs font-medium text-accent hover:underline flex items-center gap-1"
              >
                <span>Ver Inbox</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {pendingInboxPreview.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-muted">
                Todo al día. No hay mensajes entrantes pendientes.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {pendingInboxPreview.map(c => (
                    <div
                      key={c.contactoId || '__no_id__'}
                      className="py-2 first:pt-1 last:pb-0.5 hover:bg-inset/50 rounded-md px-1.5 -mx-1.5 transition-colors"
                    >
                      {/* Line 1: Header (Avatar, Contact Name, Channel Badge, Action) */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-5 h-5 rounded bg-gradient-to-tr ${getAvatarColor(
                              c.contacto?.nombre || 'IN'
                            )} flex items-center justify-center text-white text-3xs font-semibold shrink-0`}
                          >
                            {getInitials(c.contacto?.nombre || 'IN')}
                          </div>
                          <span className="font-medium text-xs text-slate-900 dark:text-white truncate">
                            {c.contacto?.nombre || 'Contacto'}
                          </span>
                          {c.contacto?.empresa && (
                            <span className="text-2xs text-slate-500 dark:text-zinc-400 truncate hidden sm:inline">
                              · {c.contacto.empresa}
                            </span>
                          )}
                          <ChannelBadge canal={c.ultimoMensaje.canal} size="sm" />
                        </div>

                        <button
                          onClick={() => handleOpenConversation(c.contacto)}
                          className="shrink-0 px-2 py-0.5 text-2xs font-medium text-white bg-accent hover:bg-accent-hover rounded transition-colors cursor-pointer"
                        >
                          Responder
                        </button>
                      </div>

                      {/* Line 2: Message preview */}
                      <p className="text-2xs text-slate-600 dark:text-zinc-400 line-clamp-1 mt-1 pl-7 leading-relaxed">
                        {c.ultimoMensaje.contenido}
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Active Deals / Opportunities Widget */}
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-line">
              <div className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                  Proyectos en curso
                </h3>
              </div>
              <Link
                to="/pipeline-ventas"
                className="text-2xs font-medium text-accent hover:underline flex items-center gap-1"
              >
                <span>Ver Pipelines</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {ultimosNegocios.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-muted">
                No hay proyectos registrados aún.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {ultimosNegocios.map(n => {
                  const projectName = cleanProjectName(n.nombre_proyecto, n.contacto || n.cliente);
                  const desc = n.descripcion || n.notas;
                  const contactName = n.contacto?.nombre || n.cliente?.nombre;
                  const companyName = n.contacto?.empresa || n.cliente?.empresa;

                  let subtitle = '';
                  if (desc && desc.trim()) {
                    subtitle = desc.trim();
                  } else if (companyName && companyName.trim() && companyName.trim().toLowerCase() !== projectName.toLowerCase()) {
                    subtitle = companyName.trim();
                  } else if (contactName && contactName.trim() && contactName.trim().toLowerCase() !== projectName.toLowerCase()) {
                    subtitle = contactName.trim();
                  } else if (n.titulo_reunion && n.titulo_reunion.trim() && n.titulo_reunion.trim().toLowerCase() !== projectName.toLowerCase()) {
                    subtitle = cleanMeetingTitle(n.titulo_reunion.trim());
                  }

                  return (
                    <div
                      key={n.id}
                      className="py-2 first:pt-1 last:pb-0.5 px-1.5 -mx-1.5 hover:bg-inset/60 rounded-md transition-colors group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <Link
                            to={`/negocios/${n.id}`}
                            className="font-medium text-xs text-slate-900 dark:text-white group-hover:text-accent transition-colors truncate"
                            title={projectName}
                          >
                            {projectName}
                          </Link>

                          {companyName && companyName.toLowerCase() !== projectName.toLowerCase() && (
                            <span className="text-2xs text-slate-400 dark:text-muted truncate hidden sm:inline">
                              · {companyName}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <StageBadge etapa={n.etapa} size="xs" />
                          <Link
                            to={`/negocios/${n.id}`}
                            className="p-0.5 text-slate-400 dark:text-muted group-hover:text-slate-900 dark:group-hover:text-white transition-colors"
                            title="Ver detalle del proyecto"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      {subtitle ? (
                        <p
                          className="text-2xs text-slate-500 dark:text-zinc-400 line-clamp-1 mt-0.5 leading-relaxed"
                          title={subtitle}
                        >
                          {subtitle}
                        </p>
                      ) : (
                        <div className="text-2xs text-slate-400 dark:text-muted mt-0.5 tabular-nums">
                          {contactName && contactName.toLowerCase() !== projectName.toLowerCase()
                            ? `Contacto: ${contactName}`
                            : n.fecha_inicio
                            ? `Fecha: ${formatDate(n.fecha_inicio)}`
                            : 'Sin descripción adicional'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Tasks, Agenda & Activity */}
        <div className="lg:col-span-5 space-y-3">
          {/* Pending Tasks Quick Action List */}
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-line">
              <div className="flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                  Tareas pendientes
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCreateTarea}
                  disabled={!canWrite}
                  title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                  className="text-2xs font-medium text-accent hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                >
                  + Nueva
                </button>
                <span className="text-line-strong">|</span>
                <Link to="/tareas" className="text-2xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white">
                  Ver todas
                </Link>
              </div>
            </div>

            {tareasPendientes.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-muted">
                Todo al día. Sin tareas pendientes.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {tareasPendientes.map(t => (
                  <div
                    key={t.id}
                    className="py-1.5 first:pt-1 last:pb-0.5 px-1.5 -mx-1.5 hover:bg-inset/60 rounded-md transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <button
                          onClick={() => canWrite && toggleComplete({ id: t.id, completed: true })}
                          disabled={!canWrite}
                          className="text-slate-400 dark:text-muted hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-400"
                          title={canWrite ? 'Marcar completada' : 'Solo lectura: tu rol no permite modificar datos'}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-medium text-xs text-slate-800 dark:text-zinc-200 truncate">
                          {t.titulo}
                        </span>
                      </div>
                      {renderPriorityBadge(t.prioridad)}
                    </div>

                    {t.fecha_vencimiento && (
                      <div className="text-2xs text-slate-500 dark:text-muted flex items-center gap-1 mt-0.5 pl-5 tabular-nums">
                        <Clock className="w-2.5 h-2.5 text-slate-400" />
                        <span>Vence: {formatDate(t.fecha_vencimiento)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Meetings Card */}
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-line">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                  Próximas reuniones
                </h3>
              </div>
              <Link
                to="/agenda"
                className="text-2xs font-medium text-accent hover:underline"
              >
                Ver Agenda
              </Link>
            </div>

            {proximasReuniones.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-muted">
                No hay reuniones próximas agendadas.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {proximasReuniones.map(r => (
                  <div
                    key={r.id}
                    className="py-1.5 first:pt-1 last:pb-0.5 px-1.5 -mx-1.5 hover:bg-inset/60 rounded-md transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-medium text-xs text-slate-900 dark:text-white truncate">
                        {cleanMeetingTitle(r.titulo)}
                      </span>
                      <span className="text-2xs font-medium text-slate-500 dark:text-zinc-400 shrink-0 tabular-nums">
                        {formatDateTime(r.fecha_inicio)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5 text-2xs">
                      <span className="text-slate-500 dark:text-zinc-400 truncate flex items-center gap-1">
                        <Users className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{r.contacto?.nombre || 'Contacto agendado'}</span>
                      </span>
                      {r.link && (
                        <SafeExternalLink
                          href={r.link}
                          className="inline-flex items-center gap-1 text-2xs text-accent hover:underline font-medium shrink-0"
                        >
                          <Video className="w-3 h-3" />
                          <span>Entrar</span>
                        </SafeExternalLink>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity Log */}
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-line">
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                  Actividad reciente
                </h3>
              </div>
              <Link
                to="/actividades"
                className="text-2xs font-medium text-accent hover:underline"
              >
                Historial
              </Link>
            </div>

            {ultimasActividades.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-muted">
                Sin actividades recientes.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {ultimasActividades.map(act => (
                  <div
                    key={act.id}
                    className="py-1.5 first:pt-1 last:pb-0.5 flex items-start gap-2"
                  >
                    <div className="p-1 rounded bg-raised dark:bg-inset text-slate-500 dark:text-zinc-400 shrink-0 mt-0.5">
                      {act.tipo === 'nota' && <FileText className="w-3 h-3" />}
                      {act.tipo === 'llamada' && <Phone className="w-3 h-3" />}
                      {act.tipo === 'seguimiento' && <Activity className="w-3 h-3" />}
                      {act.tipo === 'reunion' && <Calendar className="w-3 h-3" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-medium text-slate-800 dark:text-zinc-200 text-xs truncate">
                          {act.titulo || act.tipo}
                        </span>
                        <span className="text-2xs text-slate-400 dark:text-muted shrink-0 tabular-nums">
                          {formatDate(act.created_at)}
                        </span>
                      </div>
                      {act.descripcion && (
                        <p className="text-slate-500 dark:text-zinc-400 text-2xs line-clamp-1 mt-0.5">{act.descripcion}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
