import React, { useState, useMemo, useCallback, useEffect, useRef, useDeferredValue } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEmpresas } from '../../hooks/useEmpresas';
import { useContactos } from '../../hooks/useContactos';
import { useNegocios } from '../../hooks/useNegocios';
import { useProyectos } from '../../hooks/useProyectos';
import { useDocumentos } from '../../hooks/useDocumentos';
import { EmpresaModal } from './EmpresaModal';
import { EmpresaDetalleModal } from './EmpresaDetalleModal';
import { ConfirmationModal } from '../shared/ConfirmationModal';
import { QueryErrorBanner } from '../shared/QueryErrorBanner';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { KpiGrid, KpiCard } from '../shared/KpiCard';
import { ColorBadge } from '../shared/ColorBadge';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';
import { useAuth } from '../../context/AuthContext';
import { useCRMActions } from '../../context/CRMContext';
import { useCardHover } from '../../hooks/useCardHover';
import { Empresa, Contacto, Negocio, Proyecto } from '../../types/crm';
import { formatCurrencyTotals, formatDate, escapeCsvCell, getEmpresaAvatarColor } from '../../lib/utils';
import {
  Building2,
  Search,
  Plus,
  Globe,
  Phone,
  Users,
  Target,
  Code2,
  ExternalLink,
  Edit2,
  Trash2,
  LayoutGrid,
  List,
  Download,
  ArrowUpDown,
  CheckCircle2,
  Eye,
  X,
} from 'lucide-react';

type ViewMode = 'grid' | 'table';
type SortField = 'nombre_asc' | 'nombre_desc' | 'pipeline_desc' | 'contactos_desc' | 'recientes';

type CurrencyEntry = { amount: number; currency: string };

interface EnrichedEmpresa extends Empresa {
  contacts: Contacto[];
  deals: Negocio[];
  projects: Proyecto[];
  pipelineValue: number;
  wonValue: number;
  projectsValue: number;
  pipelineEntries: CurrencyEntry[];
  wonEntries: CurrencyEntry[];
  projectsEntries: CurrencyEntry[];
  createdAtMs: number;
  pipelineFormatted: string;
  wonFormatted: string;
  projectsFormatted: string;
}

const stopPropagationHandler = (e: React.MouseEvent) => e.stopPropagation();

interface EmpresaItemProps {
  empresa: EnrichedEmpresa;
  canWrite: boolean;
  canDelete: boolean;
  onOpenDetail: (empresa: Empresa) => void;
  onEdit: (empresa: Empresa) => void;
  onDelete: (id: string, name: string, createdBy?: string | null) => void;
}

const EmpresaGridCard = React.memo(function EmpresaGridCard({
  empresa,
  cardHover,
  canWrite,
  canDelete,
  onOpenDetail,
  onEdit,
  onDelete,
}: EmpresaItemProps & { cardHover: string }) {
  return (
    <div
      onClick={() => onOpenDetail(empresa)}
      className={`${cardHover} group relative flex flex-col justify-between p-3 rounded-lg bg-surface border border-line hover:border-line-strong cursor-pointer`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-md border flex items-center justify-center font-semibold text-xs shrink-0 uppercase ${getEmpresaAvatarColor(empresa.nombre)}`}>
              {empresa.nombre.substring(0, 2)}
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight group-hover:text-accent transition-colors truncate">
                {empresa.nombre}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {empresa.industria && (
                  <ColorBadge tone="sky">
                    {empresa.industria}
                  </ColorBadge>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div
            className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity shrink-0"
            onClick={stopPropagationHandler}
          >
            <button
              onClick={() => onOpenDetail(empresa)}
              className="p-1 rounded-md text-slate-400 hover:text-accent hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer"
              title="Ver Ficha 360°"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onEdit(empresa)}
              disabled={!canWrite}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar Empresa'}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDelete(empresa.id, empresa.nombre, empresa.created_by)}
              disabled={!canDelete}
              className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={!canDelete ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar Empresa'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Details and Contact Channels */}
        <div className="mt-3 flex flex-col items-start gap-1 text-xs text-slate-600 dark:text-muted">
          {empresa.dominio && (
            <SafeExternalLink
              href={empresa.dominio}
              assumeHttpsIfMissingProtocol
              onClick={stopPropagationHandler}
              className="inline-flex items-center gap-1.5 max-w-full min-w-0 hover:text-accent hover:underline transition-colors"
            >
              <Globe className="w-3 h-3 shrink-0 text-sky-600/80 dark:text-sky-400/80" />
              <span className="truncate min-w-0">{empresa.dominio.replace(/^https?:\/\//, '')}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-60" />
            </SafeExternalLink>
          )}
          {empresa.telefono && (
            <SafeExternalLink
              href={`tel:${empresa.telefono}`}
              allowTel
              renderInvalidAsText
              onClick={stopPropagationHandler}
              className="inline-flex items-center gap-1.5 max-w-full min-w-0 hover:text-accent hover:underline transition-colors tabular-nums"
            >
              <Phone className="w-3 h-3 shrink-0 text-emerald-600/80 dark:text-emerald-400/80" />
              <span className="truncate min-w-0">{empresa.telefono}</span>
            </SafeExternalLink>
          )}
        </div>
      </div>

      {/* Bottom Badges / Metrics */}
      <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between text-2xs">
        <div className="flex items-center gap-3 tabular-nums">
          <span
            className="flex items-center gap-1 text-slate-500 dark:text-muted"
            title="Contactos vinculados"
          >
            <Users className="w-3 h-3 text-sky-600 dark:text-sky-400" />
            <strong className="text-slate-800 dark:text-zinc-200 font-semibold">{empresa.contacts.length}</strong>
          </span>
          <span
            className="flex items-center gap-1 text-slate-500 dark:text-muted"
            title="Oportunidades comerciales"
          >
            <Target className="w-3 h-3 text-accent" />
            <strong className="text-slate-800 dark:text-zinc-200 font-semibold">{empresa.deals.length}</strong>
          </span>
          <span
            className="flex items-center gap-1 text-slate-500 dark:text-muted"
            title="Proyectos técnicos"
          >
            <Code2 className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
            <strong className="text-slate-800 dark:text-zinc-200 font-semibold">{empresa.projects.length}</strong>
          </span>
        </div>

        {empresa.pipelineValue > 0 ? (
          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
            {empresa.pipelineFormatted}
          </span>
        ) : empresa.wonValue > 0 ? (
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {empresa.wonFormatted}
          </span>
        ) : (
          <span className="text-2xs text-slate-400 dark:text-faint">Sin pipeline activo</span>
        )}
      </div>
    </div>
  );
});

const EmpresaTableRow = React.memo(function EmpresaTableRow({
  empresa,
  canWrite,
  canDelete,
  onOpenDetail,
  onEdit,
  onDelete,
}: EmpresaItemProps) {
  return (
    <tr
      onClick={() => onOpenDetail(empresa)}
      className="hover:bg-inset/70 dark:hover:bg-surface-hover transition-colors cursor-pointer group"
    >
      {/* Empresa & Dominio */}
      <td className="py-2 px-3">
        <div className="flex items-center gap-2.5">
          <div className={`w-7 h-7 rounded-md border flex items-center justify-center font-semibold text-2xs shrink-0 uppercase ${getEmpresaAvatarColor(empresa.nombre)}`}>
            {empresa.nombre.substring(0, 2)}
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors">
              {empresa.nombre}
            </div>
            {empresa.dominio && (
              <span className="text-2xs text-slate-400 dark:text-muted block truncate max-w-[160px]">
                {empresa.dominio.replace(/^https?:\/\//, '')}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* Industria */}
      <td className="py-2 px-3">
        <span className="font-medium text-slate-700 dark:text-zinc-200">
          {empresa.industria || '—'}
        </span>
      </td>

      {/* Contactos */}
      <td className="py-2 px-3 text-center tabular-nums">
        <span className="inline-flex items-center gap-1 text-slate-800 dark:text-zinc-200 font-medium">
          <Users className="w-3 h-3 text-sky-600 dark:text-sky-400" />
          {empresa.contacts.length}
        </span>
      </td>

      {/* Pipeline */}
      <td className="py-2 px-3 tabular-nums">
        {empresa.pipelineValue > 0 ? (
          <div>
            <span className="font-semibold text-slate-900 dark:text-white">
              {empresa.pipelineFormatted}
            </span>
            <span className="text-2xs text-slate-400 dark:text-muted block">
              {empresa.deals.length} trato{empresa.deals.length !== 1 ? 's' : ''}
            </span>
          </div>
        ) : (
          <span className="text-slate-400 dark:text-faint">—</span>
        )}
      </td>

      {/* Proyectos */}
      <td className="py-2 px-3 tabular-nums">
        {empresa.projects.length > 0 ? (
          <div>
            <span className="font-semibold text-slate-900 dark:text-white">
              {empresa.projectsFormatted}
            </span>
            <span className="text-2xs text-slate-400 dark:text-muted block">
              {empresa.projects.length} activo{empresa.projects.length !== 1 ? 's' : ''}
            </span>
          </div>
        ) : (
          <span className="text-slate-400 dark:text-faint">—</span>
        )}
      </td>

      {/* Teléfono */}
      <td className="py-2 px-3 text-slate-500 dark:text-muted tabular-nums">
        <span>{empresa.telefono || '—'}</span>
      </td>

      {/* Acciones */}
      <td className="py-2 px-3 text-right" onClick={stopPropagationHandler}>
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => onOpenDetail(empresa)}
            className="p-1 rounded-md text-slate-400 hover:text-accent hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer"
            title="Ver Ficha 360°"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onEdit(empresa)}
            disabled={!canWrite}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-raised dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar'}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDelete(empresa.id, empresa.nombre, empresa.created_by)}
            disabled={!canDelete}
            className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={!canDelete ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
});

export function EmpresasList() {
  const cardHover = useCardHover();
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [selectedSector, setSelectedSector] = useState<string>('todos');
  const [selectedStatus, setSelectedStatus] = useState<string>('todos');
  const [sortOrder, setSortOrder] = useState<SortField>('nombre_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Modales
  const [selectedEmpresaForEdit, setSelectedEmpresaForEdit] = useState<Empresa | null>(null);
  const [selectedEmpresaForDetail, setSelectedEmpresaForDetail] = useState<Empresa | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Modal de Confirmación de Borrado
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    empresaId: string | null;
    empresaNombre: string;
  }>({
    isOpen: false,
    empresaId: null,
    empresaNombre: '',
  });

  const { allEmpresas, isLoading, isError, error: empresasError, refetch, deleteEmpresa } = useEmpresas();
  const { allContactos } = useContactos();
  const { negocios } = useNegocios();
  const { proyectos } = useProyectos();
  const { allDocumentos } = useDocumentos({ enabled: isDetailModalOpen });
  const { canWrite, canDeleteRecord } = useAuth();
  const { openQuickCreate, setSelectedEmpresa } = useCRMActions();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramEmpresaId = searchParams.get('empresaId');
  const paramEmpresa = useMemo(
    () => (paramEmpresaId ? allEmpresas.find(e => e.id === paramEmpresaId) || null : null),
    [allEmpresas, paramEmpresaId]
  );
  const handledEmpresaParamRef = useRef<string | null>(null);
  useEffect(() => {
    if (paramEmpresa && handledEmpresaParamRef.current !== paramEmpresa.id) {
      handledEmpresaParamRef.current = paramEmpresa.id;
      setSelectedEmpresaForDetail(paramEmpresa);
      setIsDetailModalOpen(true);
    } else if (!paramEmpresaId && handledEmpresaParamRef.current !== null) {
      handledEmpresaParamRef.current = null;
    }
  }, [paramEmpresa, paramEmpresaId]);

  const activeDetailEmpresa = useMemo(
    () =>
      selectedEmpresaForDetail
        ? allEmpresas.find(e => e.id === selectedEmpresaForDetail.id) || selectedEmpresaForDetail
        : null,
    [allEmpresas, selectedEmpresaForDetail]
  );

  const activeContactos = useMemo(
    () => allContactos.filter(c => !c.archivado),
    [allContactos]
  );

  // Industrias únicas para filtro
  const uniqueSectors = useMemo(() => {
    const set = new Set<string>();
    allEmpresas.forEach(e => {
      if (e.industria) set.add(e.industria.trim());
    });
    return Array.from(set).sort();
  }, [allEmpresas]);

  // Empresas con métricas calculadas (indexación O(E + C + N + P))
  const enrichedEmpresas = useMemo<EnrichedEmpresa[]>(() => {
    const contactsByEmpresaId = new Map<string, Contacto[]>();
    const contactsByEmpresaName = new Map<string, Contacto[]>();
    for (const c of activeContactos) {
      if (c.empresa_id) {
        const list = contactsByEmpresaId.get(c.empresa_id);
        if (list) list.push(c);
        else contactsByEmpresaId.set(c.empresa_id, [c]);
      }
      if (c.empresa) {
        const key = c.empresa.toLowerCase();
        const list = contactsByEmpresaName.get(key);
        if (list) list.push(c);
        else contactsByEmpresaName.set(key, [c]);
      }
    }

    const dealsByEmpresaId = new Map<string, Negocio[]>();
    const dealsByContactoId = new Map<string, Negocio[]>();
    const dealsByEmpresaName = new Map<string, Negocio[]>();
    for (const n of negocios) {
      if (n.empresa_id) {
        const list = dealsByEmpresaId.get(n.empresa_id);
        if (list) list.push(n);
        else dealsByEmpresaId.set(n.empresa_id, [n]);
      }
      if (n.contacto_id) {
        const list = dealsByContactoId.get(n.contacto_id);
        if (list) list.push(n);
        else dealsByContactoId.set(n.contacto_id, [n]);
      }
      if (n.contacto?.empresa) {
        const key = n.contacto.empresa.toLowerCase();
        const list = dealsByEmpresaName.get(key);
        if (list) list.push(n);
        else dealsByEmpresaName.set(key, [n]);
      }
    }

    const projectsByEmpresaId = new Map<string, Proyecto[]>();
    const projectsByContactoId = new Map<string, Proyecto[]>();
    const projectsByEmpresaName = new Map<string, Proyecto[]>();
    for (const p of proyectos) {
      if (p.empresa_id) {
        const list = projectsByEmpresaId.get(p.empresa_id);
        if (list) list.push(p);
        else projectsByEmpresaId.set(p.empresa_id, [p]);
      }
      if (p.contacto_id) {
        const list = projectsByContactoId.get(p.contacto_id);
        if (list) list.push(p);
        else projectsByContactoId.set(p.contacto_id, [p]);
      }
      if (p.contacto?.empresa) {
        const key = p.contacto.empresa.toLowerCase();
        const list = projectsByEmpresaName.get(key);
        if (list) list.push(p);
        else projectsByEmpresaName.set(key, [p]);
      }
    }

    return allEmpresas.map(empresa => {
      const empresaNameLower = empresa.nombre.toLowerCase();

      const contacts: Contacto[] = [];
      const contactIds = new Set<string>();
      const pushContact = (c: Contacto) => {
        if (!contactIds.has(c.id)) {
          contactIds.add(c.id);
          contacts.push(c);
        }
      };
      contactsByEmpresaId.get(empresa.id)?.forEach(pushContact);
      contactsByEmpresaName.get(empresaNameLower)?.forEach(pushContact);

      const deals: Negocio[] = [];
      const seenDealIds = new Set<string>();
      const pushDeal = (d: Negocio) => {
        if (!seenDealIds.has(d.id)) {
          seenDealIds.add(d.id);
          deals.push(d);
        }
      };
      dealsByEmpresaId.get(empresa.id)?.forEach(pushDeal);
      for (const cid of contactIds) {
        dealsByContactoId.get(cid)?.forEach(pushDeal);
      }
      dealsByEmpresaName.get(empresaNameLower)?.forEach(pushDeal);

      const projects: Proyecto[] = [];
      const seenProjectIds = new Set<string>();
      const pushProject = (p: Proyecto) => {
        if (!seenProjectIds.has(p.id)) {
          seenProjectIds.add(p.id);
          projects.push(p);
        }
      };
      projectsByEmpresaId.get(empresa.id)?.forEach(pushProject);
      for (const cid of contactIds) {
        projectsByContactoId.get(cid)?.forEach(pushProject);
      }
      projectsByEmpresaName.get(empresaNameLower)?.forEach(pushProject);

      const pipelineEntries: CurrencyEntry[] = [];
      const wonEntries: CurrencyEntry[] = [];
      let pipelineValue = 0;
      let wonValue = 0;
      for (const d of deals) {
        const amount = d.valor || d.valor_estimado || 0;
        const entry = { amount, currency: d.moneda || 'USD' };
        pipelineEntries.push(entry);
        pipelineValue += amount;
        if (d.etapa === 'ganado') {
          wonEntries.push(entry);
          wonValue += amount;
        }
      }

      const projectsEntries: CurrencyEntry[] = [];
      let projectsValue = 0;
      for (const p of projects) {
        const amount = p.presupuesto_total || p.valor_estimado || 0;
        projectsEntries.push({ amount, currency: p.moneda || 'USD' });
        projectsValue += amount;
      }

      const createdAtMs = empresa.created_at ? new Date(empresa.created_at).getTime() || 0 : 0;

      return {
        ...empresa,
        contacts,
        deals,
        projects,
        pipelineValue,
        wonValue,
        projectsValue,
        pipelineEntries,
        wonEntries,
        projectsEntries,
        createdAtMs,
        pipelineFormatted: formatCurrencyTotals(pipelineEntries),
        wonFormatted: formatCurrencyTotals(wonEntries),
        projectsFormatted: formatCurrencyTotals(projectsEntries),
      };
    });
  }, [allEmpresas, activeContactos, negocios, proyectos]);

  // Filtrado y Ordenamiento
  const filteredEmpresas = useMemo(() => {
    const query = deferredSearchTerm.trim().toLowerCase();
    return enrichedEmpresas
      .filter(empresa => {
        // Search Term
        if (query) {
          const matchesName = empresa.nombre.toLowerCase().includes(query);
          const matchesIndustria = (empresa.industria || '').toLowerCase().includes(query);
          const matchesSector = (empresa.sector || '').toLowerCase().includes(query);
          const matchesCif = (empresa.cif_nif || '').toLowerCase().includes(query);
          const matchesCiudad = (empresa.ciudad || '').toLowerCase().includes(query);
          const matchesDominio = (empresa.dominio || '').toLowerCase().includes(query);
          const matchesEmail = (empresa.email_general || '').toLowerCase().includes(query);
          const matchesTelefono = (empresa.telefono || '').toLowerCase().includes(query);
          if (
            !matchesName &&
            !matchesIndustria &&
            !matchesSector &&
            !matchesCif &&
            !matchesCiudad &&
            !matchesDominio &&
            !matchesEmail &&
            !matchesTelefono
          ) {
            return false;
          }
        }

        // Filter Industria
        if (selectedSector !== 'todos') {
          const ind = (empresa.industria || '').trim();
          if (ind !== selectedSector) return false;
        }

        // Filter Status Comercial
        if (selectedStatus === 'con_pipeline' && empresa.pipelineValue <= 0) return false;
        if (selectedStatus === 'con_proyectos' && empresa.projects.length === 0) return false;
        if (selectedStatus === 'con_ganados' && empresa.wonValue <= 0) return false;
        if (selectedStatus === 'sin_negocios' && (empresa.deals.length > 0 || empresa.projects.length > 0)) return false;

        return true;
      })
      .sort((a, b) => {
        switch (sortOrder) {
          case 'nombre_asc':
            return a.nombre.localeCompare(b.nombre);
          case 'nombre_desc':
            return b.nombre.localeCompare(a.nombre);
          case 'pipeline_desc':
            return b.pipelineValue - a.pipelineValue;
          case 'contactos_desc':
            return b.contacts.length - a.contacts.length;
          case 'recientes':
            return b.createdAtMs - a.createdAtMs;
          default:
            return 0;
        }
      });
  }, [enrichedEmpresas, deferredSearchTerm, selectedSector, selectedStatus, sortOrder]);

  const {
    visibleItems: visibleEmpresas,
    totalCount: visibleEmpresasTotal,
    hasMore: hasMoreEmpresas,
    showMore: showMoreEmpresas,
  } = useProgressiveList(filteredEmpresas, {
    initialLimit: 48,
    step: 48,
    resetKey: `${deferredSearchTerm}:${selectedSector}:${selectedStatus}:${sortOrder}:${viewMode}`,
  });

  // Handlers
  const handleEdit = useCallback((empresa: Empresa) => {
    if (!canWrite) return;
    setSelectedEmpresaForEdit(empresa);
    setIsEditModalOpen(true);
  }, [canWrite]);

  const handleCreate = useCallback(() => {
    if (!canWrite) return;
    setSelectedEmpresaForEdit(null);
    setIsEditModalOpen(true);
  }, [canWrite]);

  const handleOpenDetail = useCallback((empresa: Empresa) => {
    setSelectedEmpresaForDetail(empresa);
    setIsDetailModalOpen(true);
  }, []);

  const handleDeleteRequest = useCallback((id: string, name: string, createdBy?: string | null) => {
    const ownerId = createdBy !== undefined ? createdBy : allEmpresas.find(e => e.id === id)?.created_by;
    if (!canDeleteRecord(ownerId)) return;
    setDeleteConfirmation({
      isOpen: true,
      empresaId: id,
      empresaNombre: name,
    });
  }, [allEmpresas, canDeleteRecord]);

  const isMountedRef = useRef(true);
  const revokeTimersRef = useRef<Set<{ timerId: ReturnType<typeof setTimeout>; url: string }>>(new Set());
  useEffect(() => {
    isMountedRef.current = true;
    const timers = revokeTimersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach(entry => {
        clearTimeout(entry.timerId);
        URL.revokeObjectURL(entry.url);
      });
      timers.clear();
    };
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    const empresaId = deleteConfirmation.empresaId;
    if (!empresaId) return;
    const target = allEmpresas.find(e => e.id === empresaId);
    if (!canDeleteRecord(target?.created_by)) return;
    try {
      await deleteEmpresa(empresaId);
      if (!isMountedRef.current) return;
      setDeleteConfirmation({ isOpen: false, empresaId: null, empresaNombre: '' });
      if (selectedEmpresaForDetail?.id === empresaId) {
        setIsDetailModalOpen(false);
      }
    } catch {
      // Error toast handled in useEmpresas; keep confirmation modal open
    }
  }, [allEmpresas, canDeleteRecord, deleteConfirmation.empresaId, deleteEmpresa, selectedEmpresaForDetail]);

  // Exportar a CSV
  const handleExportCSV = useCallback(() => {
    if (filteredEmpresas.length === 0) return;

    const headers = [
      'Nombre',
      'Industria',
      'Sector',
      'Tamaño',
      'CIF/NIF',
      'Dominio',
      'Sitio Web',
      'Email General',
      'Teléfono',
      'Ciudad',
      'País',
      'Contactos Asociados',
      'Pipeline Comercial',
      'Cierres Ganados',
      'Proyectos Activos',
      'Fecha Creación',
    ];

    const rows = filteredEmpresas.map(e => [
      escapeCsvCell(e.nombre),
      escapeCsvCell(e.industria || ''),
      escapeCsvCell(e.sector || ''),
      escapeCsvCell(e.tamano || ''),
      escapeCsvCell(e.cif_nif || ''),
      escapeCsvCell(e.dominio || ''),
      escapeCsvCell(e.sitio_web || ''),
      escapeCsvCell(e.email_general || ''),
      escapeCsvCell(e.telefono || ''),
      escapeCsvCell(e.ciudad || ''),
      escapeCsvCell(e.pais || ''),
      escapeCsvCell(e.contacts.length),
      escapeCsvCell(e.pipelineFormatted),
      escapeCsvCell(e.wonFormatted),
      escapeCsvCell(e.projectsFormatted),
      escapeCsvCell(formatDate(e.created_at)),
    ]);

    const csvBody = [headers.map(h => escapeCsvCell(h)).join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `empresas_crm_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    const entry = {
      url,
      timerId: setTimeout(() => {
        URL.revokeObjectURL(url);
        revokeTimersRef.current.delete(entry);
      }, 1000),
    };
    revokeTimersRef.current.add(entry);
  }, [filteredEmpresas]);

  const handleClearFilters = useCallback(() => {
    setSearchTerm('');
    setSelectedSector('todos');
    setSelectedStatus('todos');
  }, []);

  const handleCloseEditModal = useCallback(() => {
    setIsEditModalOpen(false);
  }, []);

  const handleCloseDetailModal = useCallback(() => {
    setIsDetailModalOpen(false);
    if (paramEmpresaId) {
      setSearchParams(
        prev => {
          const next = new URLSearchParams(prev);
          next.delete('empresaId');
          return next;
        },
        { replace: true }
      );
    }
  }, [paramEmpresaId, setSearchParams]);

  const handleEditFromDetail = useCallback((emp: Empresa) => {
    setIsDetailModalOpen(false);
    handleEdit(emp);
  }, [handleEdit]);

  const handleDeleteFromDetail = useCallback((id: string, name: string) => {
    handleDeleteRequest(id, name);
  }, [handleDeleteRequest]);

  const handleQuickCreateContactFromDetail = useCallback((empresaId: string) => {
    setIsDetailModalOpen(false);
    setSelectedEmpresa?.(empresaId);
    openQuickCreate('contacto', { empresaId });
  }, [openQuickCreate, setSelectedEmpresa]);

  const handleQuickCreateDealFromDetail = useCallback((empresaId: string) => {
    setIsDetailModalOpen(false);
    setSelectedEmpresa?.(empresaId);
    openQuickCreate('negocio', { empresaId });
  }, [openQuickCreate, setSelectedEmpresa]);

  const handleCloseDeleteModal = useCallback(() => {
    setDeleteConfirmation({ isOpen: false, empresaId: null, empresaNombre: '' });
  }, []);

  // Corporate Global Metrics (grouped by currency)
  const totalEmpresas = allEmpresas.length;
  const { totalPipelineFormatted, totalWonFormatted, totalProjectsFormatted } = useMemo(() => {
    const pipeline: CurrencyEntry[] = [];
    const won: CurrencyEntry[] = [];
    const proj: CurrencyEntry[] = [];
    for (const e of enrichedEmpresas) {
      for (const entry of e.pipelineEntries) pipeline.push(entry);
      for (const entry of e.wonEntries) won.push(entry);
      for (const entry of e.projectsEntries) proj.push(entry);
    }
    return {
      totalPipelineFormatted: formatCurrencyTotals(pipeline),
      totalWonFormatted: formatCurrencyTotals(won),
      totalProjectsFormatted: formatCurrencyTotals(proj),
    };
  }, [enrichedEmpresas]);

  const isFiltered = searchTerm || selectedSector !== 'todos' || selectedStatus !== 'todos';

  return (
    <div className="space-y-3">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Cuentas & Empresas
          </h1>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportCSV}
            title="Exportar listado a CSV"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-raised dark:bg-inset hover:bg-surface-hover text-slate-700 dark:text-zinc-300 font-medium text-xs rounded-md border border-line-strong transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>

          <button
            onClick={handleCreate}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nueva empresa'}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-md shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Empresa</span>
          </button>
        </div>
      </div>

      {/* Corporate KPI Cards */}
      <KpiGrid>
        <KpiCard
          label="Total Empresas"
          value={totalEmpresas}
          subtext="registradas"
          tone="sky"
          icon={<Building2 />}
        />
        <KpiCard
          label="Pipeline Comercial"
          value={totalPipelineFormatted}
          subtext="abiertas"
          tone="accent"
          icon={<Target />}
        />
        <KpiCard
          label="Facturación Ganada"
          value={totalWonFormatted}
          subtext="cerrados"
          tone="emerald"
          icon={<CheckCircle2 />}
        />
        <KpiCard
          label="Proyectos Técnicos"
          value={totalProjectsFormatted}
          subtext="en curso"
          tone="indigo"
          icon={<Code2 />}
        />
      </KpiGrid>

      {/* Filter and View Control Bar */}
      <div className="bg-surface p-2.5 rounded-lg border border-line space-y-2.5">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-muted" />
            <input
              type="text"
              placeholder="Buscar por nombre, industria, dominio o teléfono..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-inset border border-line-strong rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-muted focus:outline-none focus:border-accent/70"
            />
          </div>

          {/* Quick Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Industria Filter */}
            <select
              value={selectedSector}
              onChange={e => setSelectedSector(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-inset border border-line-strong rounded-md text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-accent/70"
            >
              <option value="todos">Todas las Industrias</option>
              {uniqueSectors.map(sec => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>

            {/* Estado Comercial Filter */}
            <select
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-inset border border-line-strong rounded-md text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-accent/70"
            >
              <option value="todos">Estado Comercial</option>
              <option value="con_pipeline">Con Pipeline Abierto</option>
              <option value="con_ganados">Con Cierres Ganados</option>
              <option value="con_proyectos">Con Proyectos Activos</option>
              <option value="sin_negocios">Sin Negocios</option>
            </select>

            {/* Sort Order */}
            <div className="flex items-center gap-1 bg-inset border border-line-strong rounded-md px-2 py-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
              <select
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value as SortField)}
                className="text-xs bg-transparent border-none text-slate-700 dark:text-zinc-300 focus:outline-none cursor-pointer"
              >
                <option value="nombre_asc">Nombre (A-Z)</option>
                <option value="nombre_desc">Nombre (Z-A)</option>
                <option value="pipeline_desc">Mayor Pipeline</option>
                <option value="contactos_desc">Más Contactos</option>
                <option value="recientes">Más Recientes</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center bg-raised dark:bg-inset p-0.5 rounded-md border border-line-strong">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1 rounded transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-surface dark:bg-raised text-accent shadow-2xs'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                }`}
                title="Vista de Cuadrícula"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1 rounded transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-surface dark:bg-raised text-accent shadow-2xs'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                }`}
                title="Vista de Tabla Detallada"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Active Filters Tag Bar */}
        {isFiltered && (
          <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
            <span className="text-slate-500 dark:text-muted tabular-nums">
              Mostrando <strong>{filteredEmpresas.length}</strong> de {allEmpresas.length} empresas
            </span>
            <button
              onClick={handleClearFilters}
              className="text-accent hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Limpiar filtros
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {isError ? (
        <QueryErrorBanner
          title="Error al cargar las empresas."
          error={empresasError}
          onRetry={refetch}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div
              key={i}
              className="h-36 rounded-lg bg-raised/60 dark:bg-inset/60 border border-line"
            />
          ))}
        </div>
      ) : filteredEmpresas.length === 0 ? (
        <div className="p-6 text-center bg-surface rounded-lg border border-dashed border-line-strong">
          <Building2 className="w-8 h-8 text-slate-400 dark:text-muted mx-auto mb-2.5" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">No se encontraron empresas</h3>
          <p className="text-xs text-slate-500 dark:text-muted mt-1 max-w-sm mx-auto">
            {isFiltered
              ? 'Prueba con otros criterios de búsqueda o limpia los filtros activos.'
              : 'Empieza creando tu primera cuenta corporativa para asociar contactos y pipelines.'}
          </p>
          <button
            onClick={handleCreate}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear primera empresa'}
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-md shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Crear Primera Empresa
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleEmpresas.map(empresa => (
              <EmpresaGridCard
                key={empresa.id}
                empresa={empresa}
                cardHover={cardHover}
                canWrite={canWrite}
                canDelete={canDeleteRecord(empresa.created_by)}
                onOpenDetail={handleOpenDetail}
                onEdit={handleEdit}
                onDelete={handleDeleteRequest}
              />
            ))}
          </div>
          <LoadMoreBar
            loadedCount={visibleEmpresas.length}
            totalCount={visibleEmpresasTotal}
            hasMore={hasMoreEmpresas}
            onLoadMore={showMoreEmpresas}
            itemLabel="empresas"
          />
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-surface rounded-lg border border-line overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-inset dark:bg-page text-slate-500 dark:text-muted text-2xs font-medium border-b border-line">
                <tr>
                  <th className="py-2 px-3">Empresa / Cuenta</th>
                  <th className="py-2 px-3">Industria</th>
                  <th className="py-2 px-3 text-center">Contactos</th>
                  <th className="py-2 px-3">Pipeline Ventas</th>
                  <th className="py-2 px-3">Proyectos Técnicos</th>
                  <th className="py-2 px-3">Teléfono</th>
                  <th className="py-2 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleEmpresas.map(empresa => (
                  <EmpresaTableRow
                    key={empresa.id}
                    empresa={empresa}
                    canWrite={canWrite}
                    canDelete={canDeleteRecord(empresa.created_by)}
                    onOpenDetail={handleOpenDetail}
                    onEdit={handleEdit}
                    onDelete={handleDeleteRequest}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-inset dark:bg-page border-t border-line">
            <LoadMoreBar
              compact
              loadedCount={visibleEmpresas.length}
              totalCount={visibleEmpresasTotal}
              hasMore={hasMoreEmpresas}
              onLoadMore={showMoreEmpresas}
              itemLabel="empresas"
            />
          </div>
        </div>
      )}

      {/* Modal de Creación / Edición */}
      <EmpresaModal
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        empresa={selectedEmpresaForEdit}
      />

      {/* Modal de Detalle 360° */}
      <EmpresaDetalleModal
        isOpen={isDetailModalOpen}
        onClose={handleCloseDetailModal}
        empresa={activeDetailEmpresa}
        onEdit={handleEditFromDetail}
        onDelete={handleDeleteFromDetail}
        onOpenQuickCreateContact={handleQuickCreateContactFromDetail}
        onOpenQuickCreateDeal={handleQuickCreateDealFromDetail}
        contactos={activeContactos}
        negocios={negocios}
        proyectos={proyectos}
        documentos={allDocumentos}
      />

      {/* Modal de Confirmación de Borrado Seguro */}
      <ConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar Cuenta / Empresa?"
        description={`¿Estás seguro de que deseas eliminar la empresa "${deleteConfirmation.empresaNombre}"? Los contactos y negocios vinculados mantendrán su historial pero perderán la asociación corporativa.`}
        confirmText="Sí, Eliminar Empresa"
        cancelText="Cancelar"
        variant="danger"
      />
    </div>
  );
}
