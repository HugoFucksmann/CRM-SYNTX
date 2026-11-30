import React, { useMemo } from 'react';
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
import { formatTimeAgo } from '../../lib/utils';
import { ChannelBadge } from '../shared/ChannelBadge';
import { ColorBadge } from '../shared/ColorBadge';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

type InboxEntity = UnifiedProyectoNegocio | Negocio | Proyecto;

interface InboxConversationRowProps {
  conversacion: ConversacionInbox;
  proyecto?: InboxEntity;
  isSelected: boolean;
  onSelectConversation: (contactoId: string | null, proyectoId?: string | null) => void;
}

const InboxConversationRow = React.memo(function InboxConversationRow({
  conversacion: c,
  proyecto: proj,
  isSelected,
  onSelectConversation,
}: InboxConversationRowProps) {
  const isPending = c.pendienteRespuesta;
  const title = c.contacto?.nombre || 'Mensajes sin contacto';

  return (
    <div
      onClick={() => onSelectConversation(c.contactoId, c.proyectoId)}
      className={`px-3 py-2.5 cursor-pointer transition-colors relative ${
        isSelected
          ? 'bg-inset border-l-2 border-accent'
          : 'hover:bg-inset/60 dark:hover:bg-surface-hover'
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <span
            className={`font-semibold text-xs truncate ${
              isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-800 dark:text-zinc-200'
            }`}
          >
            {title}
          </span>
          <span className="text-3xs text-muted shrink-0 tabular-nums">
            {formatTimeAgo(c.ultimoMensaje.created_at)}
          </span>
        </div>

        {proj && (
          <div className="flex items-center gap-1 text-2xs text-muted mb-0.5 truncate">
            <Code2 className="w-3 h-3 shrink-0 text-accent" />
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
            <ColorBadge
              tone="rose"
              size="xs"
              icon={<AlertTriangle className="w-2.5 h-2.5" />}
              title={c.ultimoMensaje.metadata?.error_entrega || 'Fallo de entrega de email'}
            >
              No enviado
            </ColorBadge>
          ) : isPending ? (
            <ColorBadge
              tone="amber"
              size="xs"
              icon={<Clock className="w-2.5 h-2.5" />}
            >
              Pendiente
            </ColorBadge>
          ) : null}
        </div>
      </div>
    </div>
  );
});

interface InboxMatchingContactRowProps {
  contact: Contacto;
  onSelectContact: (contact: Contacto) => void;
}

const InboxMatchingContactRow = React.memo(function InboxMatchingContactRow({
  contact,
  onSelectContact,
}: InboxMatchingContactRowProps) {
  return (
    <div
      onClick={() => onSelectContact(contact)}
      className="p-2 rounded-md bg-surface dark:bg-page hover:bg-raised dark:hover:bg-surface-hover border border-line hover:border-line-strong transition-colors cursor-pointer flex items-center justify-between gap-2"
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{contact.nombre}</div>
        <div className="text-2xs text-muted truncate">
          {contact.email || contact.empresa || 'Sin email'}
        </div>
      </div>
      <ColorBadge tone="accent" className="shrink-0">
        + Iniciar
      </ColorBadge>
    </div>
  );
});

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

export const InboxConversationList = React.memo(function InboxConversationList({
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
  const proyectoByContactoId = useMemo(() => {
    const map = new Map<string, InboxEntity>();
    for (const p of allProyectosYNegocios) {
      if (p.contacto_id && !map.has(p.contacto_id)) {
        map.set(p.contacto_id, p);
      }
    }
    return map;
  }, [allProyectosYNegocios]);

  const {
    visibleItems: visibleConversations,
    hasMore: hasMoreConversations,
    remainingCount: remainingConversationsCount,
    showMore: showMoreConversations,
  } = useProgressiveList(filteredConversations, {
    initialLimit: 50,
    step: 50,
    resetKey: `${channelFilter}:${searchTerm}`,
  });

  const {
    visibleItems: visibleMatchingContacts,
    hasMore: hasMoreMatchingContacts,
    remainingCount: remainingMatchingContactsCount,
    showMore: showMoreMatchingContacts,
  } = useProgressiveList(otherMatchingContacts, {
    initialLimit: 20,
    step: 20,
    resetKey: searchTerm,
  });

  return (
    <div className="w-full md:w-80 lg:w-88 border-r border-line flex flex-col bg-surface dark:bg-page shrink-0 h-full min-h-0">
      {/* Header & Search */}
      <div className="p-2.5 border-b border-line space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">Inbox</span>
            <span className="text-2xs font-medium text-muted tabular-nums">({conversaciones.length})</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenContactPicker}
              id="inbox-redactar-btn"
              className="text-2xs font-semibold text-white flex items-center gap-1 px-2.5 py-1 rounded-md bg-accent hover:bg-accent-hover transition-colors cursor-pointer"
              title="Seleccionar contacto y redactar nuevo mensaje o email"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Redactar</span>
            </button>
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => onSearchTermChange(e.target.value)}
            placeholder="Buscar chats, clientes o proyectos..."
            className="w-full pl-8 pr-7 py-1.5 rounded-md bg-inset dark:bg-surface border border-line text-slate-900 dark:text-white text-xs placeholder:text-faint focus:outline-hidden focus:border-accent/70 transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchTermChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Channel Filters */}
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-inset border border-line text-2xs">
          {(['todos', 'email'] as const).map(ch => (
            <button
              key={ch}
              onClick={() => onChannelFilterChange(ch)}
              className={`flex-1 py-1 rounded font-medium capitalize text-center transition-colors cursor-pointer ${
                channelFilter === ch
                  ? 'bg-surface border border-line-strong text-slate-900 dark:text-white shadow-2xs'
                  : 'text-muted hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* List of Conversations & Quick Contact Matches */}
      <div className="flex-1 overflow-y-auto divide-y divide-line custom-scrollbar">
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
          <div className="p-4 text-center space-y-2.5">
            <div className="text-muted text-xs">Sin conversaciones</div>
            <button
              type="button"
              onClick={onOpenContactPicker}
              className="px-2.5 py-1.5 rounded-md bg-raised hover:bg-surface-hover text-slate-800 dark:text-zinc-200 border border-line text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-accent" />
              <span>Elegir un cliente</span>
            </button>
          </div>
        ) : (
          <>
            {visibleConversations.map(c => (
              <InboxConversationRow
                key={c.contactoId || '__no_contact__'}
                conversacion={c}
                proyecto={c.proyecto || (c.contactoId ? proyectoByContactoId.get(c.contactoId) : undefined)}
                isSelected={c.contactoId === selectedContactoId}
                onSelectConversation={onSelectConversation}
              />
            ))}

            {hasMoreConversations && (
              <div className="p-2">
                <button
                  type="button"
                  onClick={showMoreConversations}
                  className="w-full py-1.5 rounded-md bg-inset hover:bg-surface-hover border border-line text-2xs font-medium text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer tabular-nums"
                >
                  Ver más conversaciones (+{remainingConversationsCount})
                </button>
              </div>
            )}

            {otherMatchingContacts.length > 0 && (
              <div className="bg-inset dark:bg-page p-2 border-t border-line">
                <div className="text-2xs text-muted px-1 pb-1 flex items-center gap-1 tabular-nums">
                  <Users className="w-3 h-3 text-muted" />
                  <span>Contactos sin chat ({otherMatchingContacts.length})</span>
                </div>
                <div className="space-y-1">
                  {visibleMatchingContacts.map(contact => (
                    <InboxMatchingContactRow
                      key={contact.id}
                      contact={contact}
                      onSelectContact={onSelectContact}
                    />
                  ))}
                  {hasMoreMatchingContacts && (
                    <button
                      type="button"
                      onClick={showMoreMatchingContacts}
                      className="w-full py-1.5 rounded-md bg-surface hover:bg-surface-hover border border-line text-2xs font-medium text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer tabular-nums"
                    >
                      Ver más contactos (+{remainingMatchingContactsCount})
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {loadedMessagesCount > 0 && (
        <div className="border-t border-line bg-inset/60 dark:bg-page">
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
});
