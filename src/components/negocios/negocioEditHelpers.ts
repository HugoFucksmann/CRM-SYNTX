import { EtapaNegocio, Negocio, Perfil, Proyecto } from '../../types/crm';
import { sanitizeUUID, toDateInputValue } from '../../lib/utils';
import type { NegocioEditFormState } from './NegocioHeaderCard';

export const INITIAL_NEGOCIO_EDIT_STATE: NegocioEditFormState = {
  nombre: '',
  contactoId: '',
  responsableId: '',
  valorEstimado: '',
  moneda: 'USD',
  etapa: 'consulta',
  fechaInicio: '',
  fechaFin: '',
  linkReunion: '',
  repositorioUrl: '',
  stagingUrl: '',
  produccionUrl: '',
  figmaUrl: '',
  anticipoPorcentaje: '50',
  notas: '',
};

export function buildNegocioEditState(
  negocio: Proyecto,
  perfiles: Perfil[],
  isVentas: boolean
): NegocioEditFormState {
  const currentResp = negocio.responsable_nombre || negocio.responsable || '';
  const matchedPerfil = perfiles.find(
    p =>
      p.id === negocio.responsable_id ||
      p.nombre_completo === currentResp ||
      p.email === currentResp
  );
  return {
    nombre: negocio.nombre_proyecto || negocio.nombre || '',
    contactoId: negocio.contacto_id || '',
    responsableId: matchedPerfil?.id || sanitizeUUID(negocio.responsable_id) || '',
    valorEstimado:
      negocio.valor_estimado !== undefined && negocio.valor_estimado !== null
        ? String(negocio.valor_estimado)
        : '',
    moneda: (negocio.moneda as 'USD' | 'EUR' | 'ARS') || 'USD',
    etapa: negocio.etapa as EtapaNegocio,
    fechaInicio: toDateInputValue(negocio.fecha_inicio),
    fechaFin: toDateInputValue(isVentas ? negocio.fecha_fin : (negocio.fecha_fin_estimada || negocio.fecha_fin)),
    linkReunion: isVentas ? (negocio.link_reunion || '') : '',
    repositorioUrl: negocio.repositorio_url || '',
    stagingUrl: negocio.staging_url || '',
    produccionUrl: negocio.produccion_url || '',
    figmaUrl: negocio.figma_url || '',
    anticipoPorcentaje:
      negocio.anticipo_porcentaje !== undefined && negocio.anticipo_porcentaje !== null
        ? String(negocio.anticipo_porcentaje)
        : '50',
    notas: isVentas ? (negocio.notas || '') : (negocio.descripcion || negocio.notas || ''),
  };
}

export function buildNegocioUpdatePayload(
  negocio: Proyecto,
  editState: NegocioEditFormState,
  perfiles: Perfil[],
  isVentas: boolean,
  currentUser?: { id?: string; email?: string | null } | null
): Partial<Negocio> & Partial<Proyecto> & { id: string } {
  const selectedPerfil = perfiles.find(p => p.id === editState.responsableId);
  const resolvedRespId = selectedPerfil
    ? sanitizeUUID(selectedPerfil.id)
    : sanitizeUUID(editState.responsableId);
  const resolvedRespName = selectedPerfil
    ? selectedPerfil.nombre_completo || selectedPerfil.email
    : editState.responsableId === ''
    ? null
    : editState.responsableId === currentUser?.id
    ? currentUser?.email || negocio.responsable || null
    : (negocio.responsable || null);
  const trimmedVal = editState.valorEstimado.trim();
  const parsedVal = trimmedVal !== '' ? Number(trimmedVal) : null;
  const valorNum = parsedVal !== null && Number.isFinite(parsedVal) ? parsedVal : null;

  if (isVentas) {
    return {
      id: negocio.id,
      nombre_proyecto: editState.nombre,
      contacto_id: editState.contactoId || null,
      responsable_id: resolvedRespId,
      responsable: resolvedRespName,
      valor: valorNum,
      moneda: editState.moneda,
      fecha_inicio: editState.fechaInicio || null,
      fecha_fin: editState.fechaFin || null,
      link_reunion: editState.linkReunion || null,
      notas: editState.notas || null,
    };
  }

  const anticipoPct = editState.anticipoPorcentaje !== '' ? Number(editState.anticipoPorcentaje) : null;
  const hasValidValor = valorNum !== null && Number.isFinite(valorNum);
  const hasValidAnticipo = anticipoPct !== null && Number.isFinite(anticipoPct);
  const anticipoMonto = hasValidValor && hasValidAnticipo ? Math.round((valorNum * anticipoPct) / 100) : null;
  const saldoPendiente = hasValidValor && anticipoMonto !== null ? valorNum - anticipoMonto : null;

  return {
    id: negocio.id,
    nombre: editState.nombre,
    contacto_id: editState.contactoId || null,
    responsable_id: resolvedRespId,
    responsable: resolvedRespName,
    presupuesto_total: valorNum,
    moneda: editState.moneda,
    anticipo_porcentaje: anticipoPct,
    anticipo_monto: anticipoMonto,
    saldo_pendiente: saldoPendiente,
    repositorio_url: editState.repositorioUrl || null,
    staging_url: editState.stagingUrl || null,
    produccion_url: editState.produccionUrl || null,
    figma_url: editState.figmaUrl || null,
    fecha_inicio: editState.fechaInicio || null,
    fecha_fin_estimada: editState.fechaFin || null,
    descripcion: editState.notas || null,
  };
}
