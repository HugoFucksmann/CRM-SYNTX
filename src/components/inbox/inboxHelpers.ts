import { CanalMensaje, Contacto, ConversacionInbox, Negocio, Plantilla, Proyecto } from '../../types/crm';
import { ETAPAS_DESARROLLO_ORDEN } from '../../constants/pipelines';
import { DEFAULT_CRM_LINKS } from '../../constants/links';
import { normalizeString } from '../../lib/utils';
import { renderTemplateText } from '../../hooks/usePlantillas';
import type { UnifiedProyectoNegocio } from '../../hooks/useUnifiedProyectos';

export type InboxEntityLink = UnifiedProyectoNegocio | Negocio | Proyecto;

export function buildInboxProjectLinkIds(
  selectedProyectoId: string | null,
  activeProyecto: InboxEntityLink | null
): { negocio_id: string | null; proyecto_id: string | null } {
  if (!selectedProyectoId) return { negocio_id: null, proyecto_id: null };
  const isDevProject = activeProyecto
    ? activeProyecto.pipeline === 'desarrollo' ||
      (ETAPAS_DESARROLLO_ORDEN as readonly string[]).includes(activeProyecto.etapa || '')
    : false;
  const linkedNegocioId =
    activeProyecto && 'negocio_id' in activeProyecto ? activeProyecto.negocio_id || null : null;
  return isDevProject
    ? { proyecto_id: selectedProyectoId, negocio_id: linkedNegocioId }
    : { negocio_id: selectedProyectoId, proyecto_id: null };
}

export function filterInboxConversations(
  conversaciones: ConversacionInbox[],
  channelFilter: CanalMensaje | 'todos',
  searchTerm: string
): ConversacionInbox[] {
  return conversaciones.filter(c => {
    if (channelFilter !== 'todos' && !c.canales.includes(channelFilter)) return false;
    if (!searchTerm) return true;
    const term = normalizeString(searchTerm);
    const name = normalizeString(c.contacto?.nombre || 'Mensajes sin contacto');
    const email = normalizeString(c.contacto?.email || '');
    const lastMsg = normalizeString(c.ultimoMensaje.contenido);
    const projName = normalizeString(c.proyecto?.nombre_proyecto || '');
    return name.includes(term) || email.includes(term) || lastMsg.includes(term) || projName.includes(term);
  });
}

export function findOtherMatchingContacts(
  conversaciones: ConversacionInbox[],
  contactos: Contacto[],
  searchTerm: string
): Contacto[] {
  if (!searchTerm) return [];
  const existingConvContactIds = new Set(conversaciones.map(c => c.contactoId).filter(Boolean));
  const term = normalizeString(searchTerm);
  return contactos.filter(
    c =>
      !existingConvContactIds.has(c.id) &&
      (normalizeString(c.nombre).includes(term) ||
        normalizeString(c.email).includes(term) ||
        normalizeString(c.empresa || '').includes(term))
  );
}

export function filterContactsForPicker(contactos: Contacto[], query: string): Contacto[] {
  if (!query) return contactos;
  const term = normalizeString(query);
  return contactos.filter(
    c =>
      normalizeString(c.nombre).includes(term) ||
      normalizeString(c.email).includes(term) ||
      normalizeString(c.empresa || '').includes(term)
  );
}

export function filterSlashTemplates(templatesPool: Plantilla[], slashQuery: string | null): Plantilla[] {
  return templatesPool.filter(p => {
    if (slashQuery === null) return false;
    if (slashQuery === '') return true;
    const term = normalizeString(slashQuery.replace(/^\//, ''));
    return (
      normalizeString((p.atajo || '').replace(/^\//, '')).includes(term) ||
      normalizeString(p.titulo).includes(term)
    );
  });
}

export function renderInboxTemplate(
  plantilla: Plantilla,
  activeContact: Contacto | null,
  proj?: InboxEntityLink | null
): { body: string; subject: string | null } {
  const vars = {
    nombre: activeContact?.nombre || '',
    empresa: activeContact?.empresa || '',
    email: activeContact?.email || '',
    proyecto: proj?.nombre_proyecto || 'Proyecto de Software',
    calcom_link: DEFAULT_CRM_LINKS.calcom_link,
    link_reunion: proj?.link_reunion || DEFAULT_CRM_LINKS.link_reunion,
    drive_link: DEFAULT_CRM_LINKS.drive_link,
    fecha: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
  };
  return {
    body: renderTemplateText(plantilla.contenido || '', vars),
    subject: plantilla.asunto ? renderTemplateText(plantilla.asunto, vars) : null,
  };
}
