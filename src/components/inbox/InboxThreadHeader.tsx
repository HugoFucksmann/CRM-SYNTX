import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Calendar,
  Video,
  Code2,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  Layers,
  Check,
  Plus,
  ArrowLeft,
} from 'lucide-react';
import { Contacto, ConversacionInbox, EtapaNegocio, Negocio, Proyecto, Reunion } from '../../types/crm';
import { cleanMeetingTitle, formatDateTime, getAvatarColor, getInitials } from '../../lib/utils';
import { getEtapaConfig } from '../../constants/pipelines';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

type InboxEntity = UnifiedProyectoNegocio | Negocio | Proyecto;

interface InboxThreadHeaderProps {
  activeContact: Contacto | null;
  activeConversation?: ConversacionInbox;
  activeProyecto: InboxEntity | null;
  selectedProyectoId: string | null;
  clientDevProyectos: InboxEntity[];
  clientSalesProyectos: InboxEntity[];
  otherCompanyProyectos: InboxEntity[];
  clientReuniones: Reunion[];
  nextClientReunion: Reunion | null;
  isProjectDropdownOpen: boolean;
  showAllCompanyProjects: boolean;
  projectDropdownRef: React.RefObject<HTMLDivElement | null>;
  canWrite: boolean;
  onToggleProjectDropdown: () => void;
  onToggleShowAllCompanyProjects: () => void;
  onSelectConversationProject: (proyectoId: string | null, nombreProyecto?: string) => void;
  onOpenCreateProjectForClient: (contactId: string) => void;
  /** Solo en pantallas chicas: vuelve a la lista de conversaciones. */
  onBack?: () => void;
}

export function InboxThreadHeader({
  activeContact,
  activeConversation,
  activeProyecto,
  selectedProyectoId,
  clientDevProyectos,
  clientSalesProyectos,
  otherCompanyProyectos,
  clientReuniones,
  nextClientReunion,
  isProjectDropdownOpen,
  showAllCompanyProjects,
  projectDropdownRef,
  canWrite,
  onToggleProjectDropdown,
  onToggleShowAllCompanyProjects,
  onSelectConversationProject,
  onOpenCreateProjectForClient,
  onBack,
}: InboxThreadHeaderProps) {
  return (
    <div className="px-3 py-2.5 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-surface dark:bg-page shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a la lista de conversaciones"
            className="md:hidden p-1.5 -ml-1 rounded-md text-muted hover:text-slate-900 dark:hover:text-white hover:bg-raised transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        {activeContact ? (
          <>
            <div
              className={`w-8 h-8 rounded-md bg-gradient-to-tr ${getAvatarColor(
                activeContact.nombre
              )} flex items-center justify-center text-white text-xs font-bold shrink-0`}
            >
              {getInitials(activeContact.nombre)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                  {activeContact.nombre}
                </span>
                {activeContact.empresa && (
                  <span className="text-2xs text-muted bg-raised dark:bg-inset px-1.5 py-0.5 rounded border border-line truncate hidden sm:inline-block">
                    {activeContact.empresa}
                  </span>
                )}
                {activeConversation?.pendienteRespuesta && (
                  <span className="px-1.5 py-0.5 rounded text-3xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 shrink-0">
                    Respuesta requerida
                  </span>
                )}
              </div>
              <div className="text-2xs text-muted flex items-center gap-2 truncate">
                {activeContact.email && <span className="truncate">{activeContact.email}</span>}
                {activeContact.empresa && <span>• {activeContact.empresa}</span>}
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-faint" />
            <div>
              <div className="font-semibold text-xs text-slate-900 dark:text-white">Ningún cliente seleccionado</div>
              <div className="text-2xs text-muted">
                Selecciona un destinatario para comenzar a escribir
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PROJECT SELECTOR DROPDOWN & CONTACT ACTIONS */}
      <div className="flex items-center gap-2 shrink-0">
        {activeContact && (
          <div className="flex items-center gap-1.5">
            {nextClientReunion && (
              <div
                className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-md text-2xs font-medium bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/25"
                title={`Reunión agendada: ${cleanMeetingTitle(nextClientReunion.titulo)} (${formatDateTime(nextClientReunion.fecha_inicio)})`}
              >
                <Calendar className="w-3 h-3 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="max-w-[130px] truncate">{cleanMeetingTitle(nextClientReunion.titulo)}</span>
                {nextClientReunion.link && (
                  <SafeExternalLink
                    href={nextClientReunion.link}
                    className="text-purple-600 hover:text-purple-800 dark:hover:text-purple-200 ml-0.5"
                    title="Abrir sala de reunión"
                  >
                    <Video className="w-3 h-3" />
                  </SafeExternalLink>
                )}
              </div>
            )}

            {/* Project Selector Trigger */}
            <div className="relative" ref={projectDropdownRef}>
              <button
                type="button"
                id="inbox-proyecto-selector-btn"
                onClick={onToggleProjectDropdown}
                className={`text-2xs font-medium px-2.5 py-1 rounded-md border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeProyecto
                    ? 'bg-raised text-slate-900 dark:text-white border-accent/40 hover:bg-surface-hover'
                    : 'bg-raised dark:bg-inset text-muted hover:text-slate-900 dark:hover:text-white border-line'
                }`}
                title="Vincular conversación a un desarrollo o proyecto de este cliente"
              >
                <Code2 className={`w-3.5 h-3.5 ${activeProyecto ? 'text-accent' : 'text-faint'}`} />
                <span className="max-w-[140px] sm:max-w-[180px] truncate font-medium">
                  {activeProyecto
                    ? activeProyecto.nombre_proyecto
                    : clientDevProyectos.length > 0
                    ? `Sin vincular proyecto (${clientDevProyectos.length})`
                    : clientSalesProyectos.length > 0
                    ? `Oportunidad (${clientSalesProyectos.length})`
                    : 'Consulta General / Sin Proyecto'}
                </span>
                <ChevronDown className={`w-3 h-3 transition-transform ${isProjectDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isProjectDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-84 sm:w-96 bg-surface border border-line dark:border-line-strong rounded-lg shadow-xl z-50 p-2 space-y-2 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-2 py-1 border-b border-line flex items-center justify-between text-2xs text-muted">
                    <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1 truncate">
                      <FolderKanban className="w-3 h-3 text-accent shrink-0" />
                      <span className="truncate">Proyectos de {activeContact.nombre}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{clientDevProyectos.length} en desarrollo • {clientSalesProyectos.length} ventas</span>
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2 custom-scrollbar">
                    <button
                      type="button"
                      disabled={!canWrite}
                      title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                      onClick={() => onSelectConversationProject(null)}
                      className={`w-full text-left p-2 rounded-md text-xs flex items-center justify-between transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        selectedProyectoId === null
                          ? 'bg-raised text-slate-900 dark:text-white font-semibold'
                          : 'hover:bg-inset dark:hover:bg-surface-hover text-muted'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-faint" />
                        <span>Consulta General / Sin Proyecto</span>
                      </div>
                      {selectedProyectoId === null && <Check className="w-3.5 h-3.5 text-accent" />}
                    </button>

                    {clientDevProyectos.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-2xs text-emerald-600 dark:text-emerald-400 px-2 pt-1 font-semibold flex items-center gap-1.5">
                          <span>Proyectos de Desarrollo</span>
                          <span className="text-3xs px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-500">Aprobados</span>
                        </div>
                        {clientDevProyectos.map(p => {
                          const isSelected = p.id === selectedProyectoId;
                          const etapaConf = getEtapaConfig((p.etapa || 'inicio_proyecto') as EtapaNegocio);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={!canWrite}
                              title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                              onClick={() => onSelectConversationProject(p.id, p.nombre_proyecto)}
                              className={`w-full text-left p-2 rounded-md text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                                isSelected
                                  ? 'bg-raised text-slate-900 dark:text-white font-semibold border border-accent/40'
                                  : 'hover:bg-inset dark:hover:bg-surface-hover text-slate-800 dark:text-zinc-300'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 truncate">
                                  <Code2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                  <span className="truncate font-semibold">{p.nombre_proyecto}</span>
                                </div>
                                <div className="text-2xs text-muted pl-5 flex items-center gap-2 mt-0.5 tabular-nums">
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500">
                                    {etapaConf.label}
                                  </span>
                                  <span>{p.moneda || 'USD'} {p.valor_estimado ? p.valor_estimado.toLocaleString() : '0'}</span>
                                </div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {clientSalesProyectos.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-line">
                        <div className="text-2xs text-amber-600 dark:text-amber-400 px-2 pt-1 font-semibold flex items-center gap-1.5">
                          <span>Oportunidades y Propuestas</span>
                          <span className="text-3xs px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500">Ventas</span>
                        </div>
                        {clientSalesProyectos.map(p => {
                          const isSelected = p.id === selectedProyectoId;
                          const etapaConf = getEtapaConfig((p.etapa || 'consulta') as EtapaNegocio);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={!canWrite}
                              title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                              onClick={() => onSelectConversationProject(p.id, p.nombre_proyecto)}
                              className={`w-full text-left p-2 rounded-md text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                                isSelected
                                  ? 'bg-raised text-slate-900 dark:text-white font-semibold border border-accent/40'
                                  : 'hover:bg-inset dark:hover:bg-surface-hover text-slate-800 dark:text-zinc-300'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 truncate">
                                  <FolderKanban className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                                  <span className="truncate font-semibold">{p.nombre_proyecto}</span>
                                </div>
                                <div className="text-2xs text-muted pl-5 flex items-center gap-2 mt-0.5 tabular-nums">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500">
                                    {etapaConf.label}
                                  </span>
                                  <span>{p.moneda || 'USD'} {p.valor_estimado ? p.valor_estimado.toLocaleString() : '0'}</span>
                                </div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {clientDevProyectos.length === 0 && clientSalesProyectos.length === 0 && (
                      <div className="p-3 text-center bg-inset dark:bg-surface rounded-lg border border-dashed border-line dark:border-line-strong my-1">
                        <FolderKanban className="w-5 h-5 text-slate-400 dark:text-muted mx-auto mb-1 opacity-70" />
                        <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Sin proyectos ni oportunidades
                        </p>
                        <p className="text-2xs text-slate-500 dark:text-zinc-400 mt-0.5">
                          {activeContact.nombre} no tiene proyectos de desarrollo ni tratos activos.
                        </p>
                      </div>
                    )}

                    {clientReuniones.length > 0 && (
                      <div className="pt-2 border-t border-line space-y-1">
                        <div className="px-2 flex items-center justify-between text-2xs text-purple-600 dark:text-purple-400 font-semibold">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Citas y Reuniones ({clientReuniones.length})
                          </span>
                        </div>
                        <div className="space-y-1 pl-1">
                          {clientReuniones.map(r => (
                            <div
                              key={r.id}
                              className="p-2 rounded-md bg-purple-500/10 border border-purple-500/20 text-xs flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-purple-950 dark:text-purple-200 truncate flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-purple-500 shrink-0" />
                                  <span className="truncate">{cleanMeetingTitle(r.titulo)}</span>
                                </div>
                                <div className="text-2xs text-purple-700/80 dark:text-purple-300/80 pl-4 mt-0.5 tabular-nums">
                                  {formatDateTime(r.fecha_inicio)}
                                </div>
                              </div>
                              {r.link && (
                                <SafeExternalLink
                                  href={r.link}
                                  className="p-1 rounded bg-purple-500/20 text-purple-700 dark:text-purple-300 hover:bg-purple-500/30 transition-colors shrink-0"
                                  title="Abrir sala de reunión"
                                >
                                  <Video className="w-3.5 h-3.5" />
                                </SafeExternalLink>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {otherCompanyProyectos.length > 0 && (
                      <div className="pt-1 border-t border-line">
                        <button
                          type="button"
                          onClick={onToggleShowAllCompanyProjects}
                          className="w-full text-left px-2 py-1 rounded text-2xs text-muted hover:text-slate-900 dark:hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Otros proyectos de la agencia ({otherCompanyProyectos.length})</span>
                          <ChevronDown className={`w-3 h-3 transition-transform ${showAllCompanyProjects ? 'rotate-180' : ''}`} />
                        </button>

                        {showAllCompanyProjects && (
                          <div className="space-y-1 mt-1 pl-1">
                            {otherCompanyProyectos.map(p => {
                              const isSelected = p.id === selectedProyectoId;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  disabled={!canWrite}
                                  title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                                  onClick={() => onSelectConversationProject(p.id, p.nombre_proyecto)}
                                  className={`w-full text-left p-1.5 rounded text-2xs truncate flex items-center justify-between cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                    isSelected
                                      ? 'bg-raised text-accent font-semibold'
                                      : 'hover:bg-raised dark:hover:bg-surface-hover text-muted'
                                  }`}
                                >
                                  <span className="truncate">{p.nombre_proyecto}</span>
                                  {isSelected && <Check className="w-3 h-3 text-accent shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-1 border-t border-line">
                    <button
                      type="button"
                      disabled={!canWrite}
                      title={canWrite ? undefined : 'Solo lectura: tu rol no permite modificar datos'}
                      onClick={() => onOpenCreateProjectForClient(activeContact.id)}
                      className="w-full text-left px-2 py-1.5 rounded-md text-2xs font-semibold text-accent hover:bg-raised transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Registrar Nuevo Proyecto para este Cliente</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeContact && (
          <Link
            to={`/contactos/${activeContact.id}`}
            className="text-xs font-medium px-2.5 py-1 rounded-md bg-raised dark:bg-inset text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-surface-hover border border-line flex items-center gap-1 transition-colors"
            title="Ver ficha completa del contacto"
          >
            <Users className="w-3.5 h-3.5 text-muted" />
            <span className="hidden sm:inline">Ver Ficha</span>
            <ChevronRight className="w-3 h-3 text-faint" />
          </Link>
        )}
      </div>
    </div>
  );
}
