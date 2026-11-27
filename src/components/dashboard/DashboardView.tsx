import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useMensajes } from '../../hooks/useMensajes';
import { useReuniones } from '../../hooks/useReuniones';
import { useTareas } from '../../hooks/useTareas';
import { useNotas } from '../../hooks/useNotas';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { StageBadge } from '../shared/StageBadge';
import { ChannelBadge } from '../shared/ChannelBadge';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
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
  Zap,
  ShieldAlert,
} from 'lucide-react';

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
  const { openQuickCreate, setSelectedContacto } = useCRM();
  const { canWrite } = useAuth();

  const failedDashboardQueries = [
    contactosQuery,
    negociosQuery,
    proyectosQuery,
    mensajesQuery,
    reunionesQuery,
    tareasQuery,
    notasQuery,
  ].filter(q => q.isError);
  const hasDashboardError = failedDashboardQueries.length > 0;
  const firstDashboardError = failedDashboardQueries[0]?.error;
  const handleRetryDashboard = () => {
    failedDashboardQueries.forEach(q => q.refetch());
  };

  // Metrics (active, non-archived records only)
  const activeContactos = contactos.filter(c => !c.archivado);
  const totalContactos = activeContactos.length;
  const totalVentasActivas = negocios.filter(n => n.etapa !== 'ganado' && n.etapa !== 'perdido').length;
  const totalVentasGanadas = negocios.filter(n => n.etapa === 'ganado').length;
  const totalDesarrolloActivo = proyectos.filter(p => p.etapa !== 'finalizado').length;
  const totalPendientesInbox = conversaciones.filter(c => c.pendienteRespuesta).length;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  // SLA Alerts Calculation (Ventas + Desarrollo activos sin doble conteo)
  const projectLinkedIds = new Set<string>();
  proyectos.forEach(p => {
    projectLinkedIds.add(p.id);
    if (p.negocio_id) projectLinkedIds.add(p.negocio_id);
  });
  const negociosActivos = negocios.filter(
    n => n.etapa !== 'ganado' && n.etapa !== 'perdido' && n.etapa !== 'finalizado' && !projectLinkedIds.has(n.id)
  );
  const proyectosActivos = proyectos.filter(
    p => p.etapa !== 'finalizado' && p.etapa !== 'ganado' && p.etapa !== 'perdido'
  );
  const overdueDeals = [...negociosActivos, ...proyectosActivos].filter(item => {
    return getStageSLAStatus(item.etapa, getStageReferenceDate(item)).isExceeded;
  });

  const validReuniones = allReuniones.filter(r => !isNaN(new Date(r.fecha_inicio).getTime()));
  const upcomingOrToday = validReuniones
    .filter(r => new Date(r.fecha_inicio).getTime() >= startOfToday)
    .sort((a, b) => new Date(a.fecha_inicio).getTime() - new Date(b.fecha_inicio).getTime());

  const proximasReuniones = upcomingOrToday.length > 0
    ? upcomingOrToday.slice(0, 3)
    : [...validReuniones].sort((a, b) => new Date(b.fecha_inicio).getTime() - new Date(a.fecha_inicio).getTime()).slice(0, 3);

  const priorityRank: Record<string, number> = { urgente: 4, alta: 3, media: 2, baja: 1 };
  const tareasPendientes = tareas
    .filter(t => isTaskOpen(t))
    .sort((a, b) => (priorityRank[b.prioridad] || 0) - (priorityRank[a.prioridad] || 0))
    .slice(0, 4);

  const ultimosNegocios = [...negocios]
    .sort((a, b) => {
      const tb = new Date(b.created_at).getTime();
      const ta = new Date(a.created_at).getTime();
      return (isNaN(tb) ? 0 : tb) - (isNaN(ta) ? 0 : ta);
    })
    .slice(0, 5);

  const ultimasActividades = allNotas.slice(0, 4);

  const handleOpenConversation = (contacto: string | { id?: string } | null | undefined) => {
    const id = typeof contacto === 'string' ? contacto : contacto?.id;
    if (id) {
      setSelectedContacto?.(id);
    }
    navigate('/inbox');
  };

  const getPriorityBadge = (prioridad: string) => {
    switch (prioridad) {
      case 'urgente':
        return <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-rose-600/15 dark:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/40">Urgente</span>;
      case 'alta':
        return <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30">Alta</span>;
      case 'media':
        return <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">Media</span>;
      default:
        return <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-400 border border-slate-300 dark:border-zinc-700">Baja</span>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner / Actions Bar - SYNTX Style */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Centro de trabajo</h2>

        {/* Quick Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openQuickCreate('contacto')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded-lg shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 disabled:hover:bg-[#ff5500]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Contacto</span>
          </button>
          <button
            onClick={() => openQuickCreate('negocio')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#242735] rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Zap className="w-3.5 h-3.5 text-[#ff5500]" />
            <span>Proyecto</span>
          </button>
          <button
            onClick={() => openQuickCreate('tarea')}
            disabled={!canWrite}
            title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#242735] rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Total Contacts */}
        <Link
          to="/contactos"
          className="p-3 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/40 transition-all group block shadow-xs"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">Contactos</span>
            <Users className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 group-hover:text-[#ff5500] transition-colors" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-slate-900 dark:text-white ">{totalContactos}</span>
            <span className="text-2xs text-[#ff5500] font-medium flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
              <span>Directorio</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>

        {/* Pipeline Ventas */}
        <Link
          to="/pipeline-ventas"
          className="p-3 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/40 transition-all group block shadow-xs"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">Ventas activas</span>
            <Briefcase className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 group-hover:text-[#ff5500] transition-colors" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <div>
              <span className="text-2xl font-black text-slate-900 dark:text-white ">{totalVentasActivas}</span>
              <span className="text-2xs text-slate-400 dark:text-zinc-500 ml-1.5 ">({totalVentasGanadas} ganados)</span>
            </div>
            <span className="text-2xs text-[#ff5500] font-medium flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
              <span>Kanban</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>

        {/* Pipeline Desarrollo */}
        <Link
          to="/pipeline-desarrollo"
          className="p-3 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/40 transition-all group block shadow-xs"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">Dev activo</span>
            <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 group-hover:text-[#ff5500] transition-colors" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-slate-900 dark:text-white ">{totalDesarrolloActivo}</span>
            <span className="text-2xs text-[#ff5500] font-medium flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
              <span>Proyectos</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>

        {/* Inbox Pending */}
        <Link
          to="/inbox"
          className="p-3 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/40 transition-all group block shadow-xs"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400 text-xs">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">Inbox pendiente</span>
            <Inbox className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 group-hover:text-[#ff5500] transition-colors" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white ">{totalPendientesInbox}</span>
              {totalPendientesInbox > 0 && (
                <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-[#ff5500]/20 text-[#ff5500] border border-[#ff5500]/30">
                  Urgente
                </span>
              )}
            </div>
            <span className="text-2xs text-[#ff5500] font-medium flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
              <span>Mensajes</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>
      </div>

      {/* SLA Health Status Banner */}
      {overdueDeals.length > 0 && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {overdueDeals.length} {overdueDeals.length === 1 ? 'proyecto ha superado' : 'proyectos han superado'} el tiempo límite de SLA
                </span>
                <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-rose-500 text-white">
                  Atención Requerida
                </span>
              </div>
              <p className="text-2xs text-slate-600 dark:text-zinc-400 mt-0.5">
                Hay oportunidades estancadas en etapas de ventas o desarrollo que requieren seguimiento o desbloqueo.
              </p>
            </div>
          </div>
          <Link
            to="/analiticas?tab=sla"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold transition-all shrink-0 cursor-pointer shadow-xs"
          >
            <span>Ver Panel SLA & Cuellos de Botella</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Main Operational 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5">
        {/* Left 7 Cols: Communications & Active Deals */}
        <div className="lg:col-span-7 space-y-3 sm:space-y-3.5">
          {/* Inbox / Pending Leads to respond */}
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#ff5500]" />
                <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
                  Mensajes Pendientes de Respuesta
                </h3>
              </div>
              <Link
                to="/inbox"
                className="text-2xs font-semibold text-[#ff5500] hover:underline flex items-center gap-1"
              >
                <span>Ver Inbox</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {conversaciones.filter(c => c.pendienteRespuesta).length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-zinc-500 ">
                Todo al día. No hay mensajes entrantes pendientes.
              </div>
            ) : (
              <div className="space-y-1.5">
                {conversaciones
                  .filter(c => c.pendienteRespuesta)
                  .slice(0, 3)
                  .map(c => (
                    <div
                      key={c.contactoId || '__no_id__'}
                      className="p-2 sm:p-2.5 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-amber-500/30 dark:border-amber-500/20 hover:border-[#ff5500] transition-colors"
                    >
                      {/* Line 1: Header (Avatar, Contact Name, Channel Badge, Action) */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-md bg-gradient-to-tr ${getAvatarColor(
                              c.contacto?.nombre || 'IN'
                            )} flex items-center justify-center text-white text-2xs font-bold shrink-0`}
                          >
                            {getInitials(c.contacto?.nombre || 'IN')}
                          </div>
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {c.contacto?.nombre || 'Contacto'}
                          </span>
                          {c.contacto?.empresa && (
                            <span className="text-2xs text-slate-500 dark:text-zinc-400 truncate hidden sm:inline">
                              ({c.contacto.empresa})
                            </span>
                          )}
                          <ChannelBadge canal={c.ultimoMensaje.canal} />
                        </div>

                        <button
                          onClick={() => handleOpenConversation(c.contacto)}
                          className="shrink-0 px-2 py-0.5 text-2xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] rounded transition-colors shadow-xs cursor-pointer"
                        >
                          Responder
                        </button>
                      </div>

                      {/* Line 2: Message preview with generous reading room */}
                      <p className="text-2xs text-slate-600 dark:text-zinc-300 line-clamp-2 mt-1 pl-8 leading-relaxed">
                        {c.ultimoMensaje.contenido}
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Active Deals / Opportunities Widget - Optimized Two-Line UI */}
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
              <div className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#ff5500]" />
                <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
                  Proyectos en Curso
                </h3>
              </div>
              <Link
                to="/pipeline-ventas"
                className="text-2xs font-semibold text-[#ff5500] hover:underline flex items-center gap-1"
              >
                <span>Ver Pipelines</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {ultimosNegocios.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-zinc-500 ">
                No hay proyectos registrados aún.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#1f1f24]/70">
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
                      className="py-2 px-2 hover:bg-slate-50/80 dark:hover:bg-surface-hover rounded-lg transition-colors group"
                    >
                      {/* Line 1: Project Name + Contact + Stage Badge + Detail Link */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <Link
                            to={`/negocios/${n.id}`}
                            className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-[#ff5500] transition-colors truncate"
                            title={projectName}
                          >
                            {projectName}
                          </Link>

                          {companyName && companyName.toLowerCase() !== projectName.toLowerCase() && (
                            <span className="text-2xs text-slate-400 dark:text-zinc-500 truncate hidden sm:inline">
                              • {companyName}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <StageBadge etapa={n.etapa} size="xs" />
                          <Link
                            to={`/negocios/${n.id}`}
                            className="p-0.5 text-slate-400 dark:text-zinc-500 group-hover:text-slate-900 dark:group-hover:text-white transition-colors"
                            title="Ver detalle del proyecto"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>

                      {/* Line 2: Full-width generous description / Cal.com notes (up to 2 lines) */}
                      {subtitle ? (
                        <p
                          className="text-2xs text-slate-600 dark:text-zinc-400 line-clamp-2 mt-1 leading-relaxed pl-0.5"
                          title={subtitle}
                        >
                          {subtitle}
                        </p>
                      ) : (
                        <div className="text-2xs text-slate-400 dark:text-zinc-500 mt-0.5 pl-0.5">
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
        <div className="lg:col-span-5 space-y-3 sm:space-y-3.5">
          {/* Pending Tasks Quick Action List */}
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
              <div className="flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-[#ff5500]" />
                <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
                  Tareas Pendientes
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openQuickCreate('tarea')}
                  disabled={!canWrite}
                  title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                  className="text-2xs font-semibold text-[#ff5500] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                >
                  + Nueva
                </button>
                <span className="text-slate-300 dark:text-zinc-700">|</span>
                <Link to="/tareas" className="text-2xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white">
                  Ver todas
                </Link>
              </div>
            </div>

            {tareasPendientes.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-zinc-500 ">
                ✅ Todo al día. Sin tareas pendientes.
              </div>
            ) : (
              <div className="space-y-1.5">
                {tareasPendientes.map(t => (
                  <div
                    key={t.id}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
                  >
                    {/* Line 1: Checkbox + Title + Priority */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <button
                          onClick={() => canWrite && toggleComplete({ id: t.id, completed: true })}
                          disabled={!canWrite}
                          className="text-slate-400 dark:text-zinc-500 hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-400"
                          title={canWrite ? 'Marcar completada' : 'Solo lectura: tu rol no permite modificar datos'}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-semibold text-xs text-slate-800 dark:text-zinc-200 truncate">
                          {t.titulo}
                        </span>
                      </div>
                      {getPriorityBadge(t.prioridad)}
                    </div>

                    {/* Line 2: Due Date & Context */}
                    {t.fecha_vencimiento && (
                      <div className="text-2xs text-slate-500 dark:text-zinc-500 flex items-center gap-1 mt-1 pl-5">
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
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#ff5500]" />
                <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
                  Próximas Reuniones
                </h3>
              </div>
              <Link
                to="/agenda"
                className="text-2xs font-semibold text-[#ff5500] hover:underline"
              >
                Ver Agenda
              </Link>
            </div>

            {proximasReuniones.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-zinc-500 ">
                No hay reuniones próximas agendadas.
              </div>
            ) : (
              <div className="space-y-1.5">
                {proximasReuniones.map(r => (
                  <div
                    key={r.id}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
                  >
                    {/* Line 1: Title + Time pill */}
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {cleanMeetingTitle(r.titulo)}
                      </span>
                      <span className="text-2xs font-semibold text-[#ff5500] shrink-0">
                        {formatDateTime(r.fecha_inicio)}
                      </span>
                    </div>

                    {/* Line 2: Contact name + Meet Link */}
                    <div className="flex items-center justify-between gap-2 mt-1 text-2xs">
                      <span className="text-slate-600 dark:text-zinc-400 truncate">
                        👤 {r.contacto?.nombre || 'Contacto agendado'}
                      </span>
                      {r.link && (
                        <SafeExternalLink
                          href={r.link}
                          className="inline-flex items-center gap-1 text-2xs text-[#ff5500] hover:underline font-bold shrink-0"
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
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-3 sm:p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-[#1f1f24]">
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#ff5500]" />
                <h3 className="text-2xs font-bold text-slate-900 dark:text-white tracking-tight">
                  Actividad Reciente
                </h3>
              </div>
              <Link
                to="/actividades"
                className="text-2xs font-semibold text-[#ff5500] hover:underline"
              >
                Historial
              </Link>
            </div>

            {ultimasActividades.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-400 dark:text-zinc-500 ">
                Sin actividades recientes.
              </div>
            ) : (
              <div className="space-y-1.5">
                {ultimasActividades.map(act => (
                  <div
                    key={act.id}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] flex items-start gap-2"
                  >
                    <div className="p-1 rounded bg-slate-100 dark:bg-[#18181c] text-[#ff5500] shrink-0 mt-0.5">
                      {act.tipo === 'nota' && <FileText className="w-3 h-3" />}
                      {act.tipo === 'llamada' && <Phone className="w-3 h-3" />}
                      {act.tipo === 'seguimiento' && <Activity className="w-3 h-3" />}
                      {act.tipo === 'reunion' && <Calendar className="w-3 h-3" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-slate-800 dark:text-zinc-200 text-xs truncate">
                          {act.titulo || act.tipo}
                        </span>
                        <span className="text-2xs text-slate-400 dark:text-zinc-500 shrink-0">
                          {formatDate(act.created_at)}
                        </span>
                      </div>
                      {act.descripcion && (
                        <p className="text-slate-600 dark:text-zinc-400 text-2xs line-clamp-1 mt-0.5">{act.descripcion}</p>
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
