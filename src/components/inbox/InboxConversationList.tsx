import React from 'react';
import {
  Search,
  Plus,
  X,
  UserPlus,
  Users,
  Code2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { CanalMensaje, Contacto, ConversacionInbox, Negocio, Proyecto } from '../../types/crm';
import { formatTimeAgo, getAvatarColor, getInitials } from '../../lib/utils';
import { ChannelBadge } from '../shared/ChannelBadge';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

type InboxEntity = UnifiedProyectoNegocio | Negocio | Proyecto;

interface InboxConversationListProps {
  conversaciones: ConversacionInbox[];
  filteredConversations: ConversacionInbox[];
  otherMatchingContacts: Contacto[];
  allProyectosYNegocios: InboxEntity[];
  selectedContactoId: string | null;
  searchTerm: string;
  channelFilter: CanalMensaje | 'todos';
  isMensajesError: boolean;
  mensajesError: unknown;
  totalMessagesCount?: number;
  loadedMessagesCount: number;
  hasMoreMessages?: boolean;
  isLoadingMoreMessages?: boolean;
  onLoadMoreMessages?: () => void | Promise<unknown>;
  onRefetchMensajes: () => void;
  onSearchTermChange: (val: string) => void;
  onChannelFilterChange: (ch: CanalMensaje | 'todos') => void;
  onOpenContactPicker: () => void;
  onSelectConversation: (contactoId: string | null, proyectoId?: string | null) => void;
  onSelectContact: (contact: Contacto) => void;
}

export function InboxConversationList({
  conversaciones,
  filteredConversations,
  otherMatchingContacts,
  allProyectosYNegocios,
  selectedContactoId,
  searchTerm,
  channelFilter,
  isMensajesError,
  mensajesError,
  totalMessagesCount,
  loadedMessagesCount,
  hasMoreMessages = false,
  isLoadingMoreMessages = false,
  onLoadMoreMessages,
  onRefetchMensajes,
  onSearchTermChange,
  onChannelFilterChange,
  onOpenContactPicker,
  onSelectConversation,
  onSelectContact,
}: InboxConversationListProps) {
  return (
    <div className="w-full md:w-80 lg:w-88 border-r border-slate-200 dark:border-[#1f1f24] flex flex-col bg-white dark:bg-[#0b0b0d] shrink-0 h-full min-h-0">
      {/* Header & Search */}
      <div className="p-3 border-b border-slate-200 dark:border-[#1f1f24] space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-2xs font-bold text-[#ff5500]">Inbox</span>
            <span className="font-bold text-xs text-slate-900 dark:text-white">({conversaciones.length})</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenContactPicker}
              id="inbox-redactar-btn"
              className="text-2xs font-semibold text-white flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] transition-colors shadow-xs cursor-pointer"
              title="Seleccionar contacto y redactar nuevo mensaje o email"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Redactar</span>
            </button>
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => onSearchTermChange(e.target.value)}
            placeholder="Buscar chats, clientes o proyectos..."
            className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-hidden focus:border-[#ff5500] transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchTermChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Channel Filters */}
        <div className="flex items-center gap-1 text-2xs ">
          {(['todos', 'email'] as const).map(ch => (
            <button
              key={ch}
              onClick={() => onChannelFilterChange(ch)}
              className={`flex-1 py-1 rounded font-bold capitalize text-center transition-colors cursor-pointer ${
                channelFilter === ch
                  ? 'bg-[#ff5500] text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* List of Conversations & Quick Contact Matches */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1f1f24] custom-scrollbar">
        {isMensajesError && (
          <div className="p-2.5">
            <QueryErrorBanner
              title="No se pudieron cargar los mensajes."
              error={mensajesError}
              onRetry={onRefetchMensajes}
            />
          </div>
        )}
        {filteredConversations.length === 0 && otherMatchingContacts.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <div className="text-slate-400 dark:text-zinc-500 text-xs ">Sin conversaciones</div>
            <button
              type="button"
              onClick={onOpenContactPicker}
              className="px-3 py-1.5 rounded-lg bg-orange-50 dark:bg-[#18181c] hover:bg-orange-100 dark:hover:bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Elegir un cliente</span>
            </button>
          </div>
        ) : (
          <>
            {filteredConversations.map(c => {
              const isSelected = c.contactoId === selectedContactoId;
              const isPending = c.pendienteRespuesta;
              const title = c.contacto?.nombre || 'Mensajes sin contacto';
              const proj = c.proyecto || allProyectosYNegocios.find(p => p.contacto_id === c.contactoId);

              return (
                <div
                  key={c.contactoId || '__no_contact__'}
                  onClick={() => onSelectConversation(c.contactoId, c.proyectoId)}
                  className={`p-3 cursor-pointer transition-all relative ${
                    isSelected
                      ? 'bg-orange-50/90 dark:bg-[#141622] border-l-[3px] border-[#ff5500] shadow-xs'
                      : 'hover:bg-slate-50 dark:hover:bg-surface-hover'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${getAvatarColor(
                        title
                      )} flex items-center justify-center text-white text-2xs font-bold shrink-0 shadow-xs`}
                    >
                      {getInitials(title)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span
                          className={`font-bold text-xs truncate ${
                            isSelected ? 'text-[#ff5500]' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {title}
                        </span>
                        <span className="text-2xs text-slate-400 dark:text-zinc-500 shrink-0">
                          {formatTimeAgo(c.ultimoMensaje.created_at)}
                        </span>
                      </div>

                      {proj && (
                        <div className="flex items-center gap-1 text-2xs text-[#ff5500] dark:text-orange-400 mb-1 truncate">
                          <Code2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{proj.nombre_proyecto}</span>
                        </div>
                      )}

                      <p className="text-2xs text-slate-600 dark:text-zinc-400 truncate mb-1.5 leading-tight font-normal">
                        {c.ultimoMensaje.metadata?.asunto ? `[${c.ultimoMensaje.metadata.asunto}] ` : ''}
                        {c.ultimoMensaje.contenido}
                      </p>

                      <div className="flex items-center justify-between gap-1.5">
                        <ChannelBadge canal={c.ultimoMensaje.canal} direccion={c.ultimoMensaje.direccion} size="sm" />

                        {c.ultimoMensaje.canal === 'email' &&
                        c.ultimoMensaje.direccion === 'outbound' &&
                        c.ultimoMensaje.metadata?.envio_real === false ? (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-2xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                            title={c.ultimoMensaje.metadata?.error_entrega || 'Fallo de entrega de email'}
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>No enviado</span>
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-2xs font-bold bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Pendiente</span>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {otherMatchingContacts.length > 0 && (
              <div className="bg-slate-50 dark:bg-[#0b0c10] p-2 border-t border-slate-200 dark:border-[#1f1f24]">
                <div className="text-2xs text-slate-500 dark:text-zinc-500 px-1 pb-1 flex items-center gap-1">
                  <Users className="w-3 h-3 text-[#ff5500]" />
                  <span>Contactos sin chat ({otherMatchingContacts.length})</span>
                </div>
                <div className="space-y-1">
                  {otherMatchingContacts.map(contact => (
                    <div
                      key={contact.id}
                      onClick={() => onSelectContact(contact)}
                      className="p-2 rounded-lg bg-white dark:bg-[#0b0b0d] hover:bg-slate-100 dark:hover:bg-surface-hover border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/40 transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{contact.nombre}</div>
                        <div className="text-2xs text-slate-500 dark:text-zinc-500 truncate">
                          {contact.email || contact.empresa || 'Sin email'}
                        </div>
                      </div>
                      <span className="text-2xs text-[#ff5500] bg-[#ff5500]/10 px-1.5 py-0.5 rounded font-bold shrink-0">
                        + Iniciar
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {loadedMessagesCount > 0 && (
        <div className="border-t border-slate-200 dark:border-[#1f1f24] bg-slate-50/60 dark:bg-[#090a0e]">
          <LoadMoreBar
            compact
            loadedCount={loadedMessagesCount}
            totalCount={totalMessagesCount}
            hasMore={hasMoreMessages}
            isLoadingMore={isLoadingMoreMessages}
            onLoadMore={onLoadMoreMessages}
            itemLabel="mensajes"
          />
        </div>
      )}
    </div>
  );
}
