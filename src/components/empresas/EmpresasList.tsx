import React, { useState, useMemo } from 'react';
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
import { useAuth } from '../../context/AuthContext';
import { Empresa } from '../../types/crm';
import { formatCurrencyTotals, formatDate, escapeCsvCell } from '../../lib/utils';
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

export function EmpresasList() {
  const [searchTerm, setSearchTerm] = useState('');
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
  const { allDocumentos } = useDocumentos();
  const { canWrite, canDeleteRecord } = useAuth();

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

  // Empresas con métricas calculadas
  const enrichedEmpresas = useMemo(() => {
    return allEmpresas.map(empresa => {
      const contacts = activeContactos.filter(
        c => c.empresa_id === empresa.id || (c.empresa && c.empresa.toLowerCase() === empresa.nombre.toLowerCase())
      );
      const contactIds = new Set(contacts.map(c => c.id));

      const deals = negocios.filter(
        n => n.empresa_id === empresa.id || (n.contacto_id && contactIds.has(n.contacto_id)) || (n.contacto?.empresa && n.contacto.empresa.toLowerCase() === empresa.nombre.toLowerCase())
      );

      const projects = proyectos.filter(
        p => p.empresa_id === empresa.id || (p.contacto_id && contactIds.has(p.contacto_id)) || (p.contacto?.empresa && p.contacto.empresa.toLowerCase() === empresa.nombre.toLowerCase())
      );

      const pipelineEntries = deals.map(d => ({
        amount: d.valor || d.valor_estimado || 0,
        currency: d.moneda || 'USD',
      }));
      const wonEntries = deals
        .filter(d => d.etapa === 'ganado')
        .map(d => ({
          amount: d.valor || d.valor_estimado || 0,
          currency: d.moneda || 'USD',
        }));
      const projectsEntries = projects.map(p => ({
        amount: p.presupuesto_total || p.valor_estimado || 0,
        currency: p.moneda || 'USD',
      }));

      const pipelineValue = pipelineEntries.reduce((acc, x) => acc + x.amount, 0);
      const wonValue = wonEntries.reduce((acc, x) => acc + x.amount, 0);
      const projectsValue = projectsEntries.reduce((acc, x) => acc + x.amount, 0);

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
        pipelineFormatted: formatCurrencyTotals(pipelineEntries),
        wonFormatted: formatCurrencyTotals(wonEntries),
        projectsFormatted: formatCurrencyTotals(projectsEntries),
      };
    });
  }, [allEmpresas, activeContactos, negocios, proyectos]);

  // Filtrado y Ordenamiento
  const filteredEmpresas = useMemo(() => {
    return enrichedEmpresas
      .filter(empresa => {
        // Search Term
        if (searchTerm.trim()) {
          const query = searchTerm.toLowerCase();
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
            return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
          default:
            return 0;
        }
      });
  }, [enrichedEmpresas, searchTerm, selectedSector, selectedStatus, sortOrder]);

  // Handlers
  const handleEdit = (empresa: Empresa) => {
    if (!canWrite) return;
    setSelectedEmpresaForEdit(empresa);
    setIsEditModalOpen(true);
  };

  const handleCreate = () => {
    if (!canWrite) return;
    setSelectedEmpresaForEdit(null);
    setIsEditModalOpen(true);
  };

  const handleOpenDetail = (empresa: Empresa) => {
    setSelectedEmpresaForDetail(empresa);
    setIsDetailModalOpen(true);
  };

  const handleDeleteRequest = (id: string, name: string, createdBy?: string | null) => {
    const ownerId = createdBy !== undefined ? createdBy : allEmpresas.find(e => e.id === id)?.created_by;
    if (!canDeleteRecord(ownerId)) return;
    setDeleteConfirmation({
      isOpen: true,
      empresaId: id,
      empresaNombre: name,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmation.empresaId) return;
    const target = allEmpresas.find(e => e.id === deleteConfirmation.empresaId);
    if (!canDeleteRecord(target?.created_by)) return;
    await deleteEmpresa(deleteConfirmation.empresaId);
    setDeleteConfirmation({ isOpen: false, empresaId: null, empresaNombre: '' });
    if (selectedEmpresaForDetail?.id === deleteConfirmation.empresaId) {
      setIsDetailModalOpen(false);
    }
  };

  // Exportar a CSV
  const handleExportCSV = () => {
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
    URL.revokeObjectURL(url);
  };

  // Corporate Global Metrics (grouped by currency)
  const totalEmpresas = allEmpresas.length;
  const totalPipelineFormatted = formatCurrencyTotals(enrichedEmpresas.flatMap(e => e.pipelineEntries));
  const totalWonFormatted = formatCurrencyTotals(enrichedEmpresas.flatMap(e => e.wonEntries));
  const totalProjectsFormatted = formatCurrencyTotals(enrichedEmpresas.flatMap(e => e.projectsEntries));

  const isFiltered = searchTerm || selectedSector !== 'todos' || selectedStatus !== 'todos';

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2.5">
            
            Cuentas & Empresas
          </h1>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={handleExportCSV}
            title="Exportar listado a CSV"
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-[#18181c] hover:bg-slate-200 dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-300 font-semibold text-xs rounded-xl border border-slate-200 dark:border-[#222533] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>

          <button
            onClick={handleCreate}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nueva empresa'}
            className="flex items-center gap-2 px-4 py-2 bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs tracking-tight rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Empresa</span>
          </button>
        </div>
      </div>

      {/* Corporate KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#1f1f24] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Total Empresas</span>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-2">{totalEmpresas}</p>
          <span className="text-2xs text-slate-400">Cuentas registradas</span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#1f1f24] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Pipeline Comercial</span>
            <div className="p-1.5 rounded-lg bg-[#ff5500]/10 text-[#ff5500]">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white mt-2 break-words">{totalPipelineFormatted}</p>
          <span className="text-2xs text-slate-400">En oportunidades abiertas</span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#1f1f24] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Facturación Ganada</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white mt-2 break-words">{totalWonFormatted}</p>
          <span className="text-2xs text-slate-400">En tratos cerrados</span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#1f1f24] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Proyectos Técnicos</span>
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-500">
              <Code2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white mt-2 break-words">{totalProjectsFormatted}</p>
          <span className="text-2xs text-slate-400">En ejecución técnica</span>
        </div>
      </div>

      {/* Filter and View Control Bar */}
      <div className="bg-white dark:bg-[#0e1015] p-3.5 rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por nombre, industria, dominio o teléfono..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#ff5500]"
            />
          </div>

          {/* Quick Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Industria Filter */}
            <select
              value={selectedSector}
              onChange={e => setSelectedSector(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#ff5500]"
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
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#ff5500]"
            >
              <option value="todos">Estado Comercial</option>
              <option value="con_pipeline">Con Pipeline Abierto</option>
              <option value="con_ganados">Con Cierres Ganados</option>
              <option value="con_proyectos">Con Proyectos Activos</option>
              <option value="sin_negocios">Sin Negocios</option>
            </select>

            {/* Sort Order */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-[#2e2e35] rounded-xl px-2 py-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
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
            <div className="flex items-center bg-slate-100 dark:bg-[#18181c] p-0.5 rounded-xl border border-slate-200 dark:border-[#2e2e35]">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#202330] text-[#ff5500] shadow-xs'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                }`}
                title="Vista de Cuadrícula"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#202330] text-[#ff5500] shadow-xs'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                }`}
                title="Vista de Tabla Detallada"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Active Filters Tag Bar */}
        {isFiltered && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#1a1c25] text-xs">
            <span className="text-slate-500 dark:text-zinc-400">
              Mostrando <strong>{filteredEmpresas.length}</strong> de {allEmpresas.length} empresas
            </span>
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedSector('todos');
                setSelectedStatus('todos');
              }}
              className="text-[#ff5500] hover:underline flex items-center gap-1 font-semibold"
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div
              key={i}
              className="h-48 rounded-2xl bg-slate-100 dark:bg-[#18181c] animate-pulse border border-slate-200 dark:border-[#1f1f24]"
            />
          ))}
        </div>
      ) : filteredEmpresas.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-[#0e1015] rounded-2xl border border-dashed border-slate-300 dark:border-[#262833]">
          <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">No se encontraron empresas</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
            {isFiltered
              ? 'Prueba con otros criterios de búsqueda o limpia los filtros activos.'
              : 'Empieza creando tu primera cuenta corporativa para asociar contactos y pipelines.'}
          </p>
          <button
            onClick={handleCreate}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear primera empresa'}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Crear Primera Empresa
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEmpresas.map(empresa => {
            return (
              <div
                key={empresa.id}
                onClick={() => handleOpenDetail(empresa)}
                className="group relative flex flex-col justify-between p-5 rounded-2xl bg-white dark:bg-[#0e1015] border border-slate-200 dark:border-[#1f1f24] hover:border-[#ff5500]/50 dark:hover:border-[#ff5500]/50 shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262838] flex items-center justify-center text-[#ff5500] font-semibold text-sm shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                        {empresa.nombre.substring(0, 2)}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight group-hover:text-[#ff5500] transition-colors">
                          {empresa.nombre}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {empresa.industria && (
                            <span className="text-2xs font-medium text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-[#1b1b20] px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[#252838]">
                              {empresa.industria}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div
                      className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleOpenDetail(empresa)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#ff5500] hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer"
                        title="Ver Ficha 360°"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleEdit(empresa)}
                        disabled={!canWrite}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar Empresa'}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteRequest(empresa.id, empresa.nombre, empresa.created_by)}
                        disabled={!canDeleteRecord(empresa.created_by)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={!canDeleteRecord(empresa.created_by) ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar Empresa'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Details and Contact Channels */}
                  <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-zinc-400">
                    {empresa.dominio && (
                      <SafeExternalLink
                        href={empresa.dominio}
                        assumeHttpsIfMissingProtocol
                        onClick={e => e.stopPropagation()}
                        className="flex items-center gap-1.5 hover:text-[#ff5500] truncate transition-colors"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{empresa.dominio.replace(/^https?:\/\//, '')}</span>
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </SafeExternalLink>
                    )}
                    {empresa.telefono && (
                      <SafeExternalLink
                        href={`tel:${empresa.telefono}`}
                        allowTel
                        renderInvalidAsText
                        onClick={e => e.stopPropagation()}
                        className="flex items-center gap-1.5 truncate hover:text-[#ff5500] transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        <span>{empresa.telefono}</span>
                      </SafeExternalLink>
                    )}
                  </div>
                </div>

                {/* Bottom Badges / Metrics */}
                <div className="mt-5 pt-3 border-t border-slate-100 dark:border-[#1f1f24] flex items-center justify-between text-2xs">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 hover:text-blue-500 transition-colors"
                      title="Contactos vinculados"
                    >
                      <Users className="w-3.5 h-3.5 text-blue-500" />
                      <strong>{empresa.contacts.length}</strong>
                    </span>
                    <span
                      className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 hover:text-[#ff5500] transition-colors"
                      title="Oportunidades comerciales"
                    >
                      <Target className="w-3.5 h-3.5 text-[#ff5500]" />
                      <strong>{empresa.deals.length}</strong>
                    </span>
                    <span
                      className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 hover:text-purple-500 transition-colors"
                      title="Proyectos técnicos"
                    >
                      <Code2 className="w-3.5 h-3.5 text-purple-500" />
                      <strong>{empresa.projects.length}</strong>
                    </span>
                  </div>

                  {empresa.pipelineValue > 0 ? (
                    <span className=" font-bold text-[#ff5500]">
                      {empresa.pipelineFormatted}
                    </span>
                  ) : empresa.wonValue > 0 ? (
                    <span className=" font-bold text-emerald-500">
                      {empresa.wonFormatted}
                    </span>
                  ) : (
                    <span className="text-2xs text-slate-400">Sin pipeline activo</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-[#0e1015] rounded-2xl border border-slate-200 dark:border-[#1f1f24] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-[#18181c]/80 text-slate-500 dark:text-zinc-400 font-semibold border-b border-slate-200 dark:border-[#1f1f24]">
                <tr>
                  <th className="py-3 px-4">Empresa / Cuenta</th>
                  <th className="py-3 px-4">Industria</th>
                  <th className="py-3 px-4 text-center">Contactos</th>
                  <th className="py-3 px-4">Pipeline Ventas</th>
                  <th className="py-3 px-4">Proyectos Técnicos</th>
                  <th className="py-3 px-4">Teléfono</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#171922]">
                {filteredEmpresas.map(empresa => (
                  <tr
                    key={empresa.id}
                    onClick={() => handleOpenDetail(empresa)}
                    className="hover:bg-slate-50/60 dark:hover:bg-[#18181c]/60 transition-colors cursor-pointer group"
                  >
                    {/* Empresa & Dominio */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1b1b20] border border-slate-200 dark:border-[#262838] flex items-center justify-center text-[#ff5500] font-semibold text-xs shrink-0">
                          {empresa.nombre.substring(0, 2)}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white group-hover:text-[#ff5500] transition-colors">
                            {empresa.nombre}
                          </div>
                          {empresa.dominio && (
                            <span className="text-2xs text-slate-400 block truncate max-w-[160px]">
                              {empresa.dominio.replace(/^https?:\/\//, '')}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Industria */}
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-800 dark:text-zinc-200">
                        {empresa.industria || '—'}
                      </span>
                    </td>

                    {/* Contactos */}
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 font-bold">
                        <Users className="w-3 h-3" />
                        {empresa.contacts.length}
                      </span>
                    </td>

                    {/* Pipeline */}
                    <td className="py-3 px-4">
                      {empresa.pipelineValue > 0 ? (
                        <div>
                          <span className=" font-bold text-[#ff5500]">
                            {empresa.pipelineFormatted}
                          </span>
                          <span className="text-2xs text-slate-400 block">
                            {empresa.deals.length} trato{empresa.deals.length !== 1 ? 's' : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Proyectos */}
                    <td className="py-3 px-4">
                      {empresa.projects.length > 0 ? (
                        <div>
                          <span className=" font-bold text-purple-500">
                            {empresa.projectsFormatted}
                          </span>
                          <span className="text-2xs text-slate-400 block">
                            {empresa.projects.length} activo{empresa.projects.length !== 1 ? 's' : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Teléfono */}
                    <td className="py-3 px-4 text-slate-500 dark:text-zinc-400">
                      <span>{empresa.telefono || '—'}</span>
                    </td>

                    {/* Acciones */}
                    <td className="py-3 px-4 text-right" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenDetail(empresa)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#ff5500] hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors"
                          title="Ver Ficha 360°"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleEdit(empresa)}
                          disabled={!canWrite}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar'}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteRequest(empresa.id, empresa.nombre, empresa.created_by)}
                          disabled={!canDeleteRecord(empresa.created_by)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title={!canDeleteRecord(empresa.created_by) ? 'Solo el administrador o el creador puede eliminar este registro' : 'Eliminar'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Creación / Edición */}
      <EmpresaModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        empresa={selectedEmpresaForEdit}
      />

      {/* Modal de Detalle 360° */}
      <EmpresaDetalleModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        empresa={selectedEmpresaForDetail}
        onEdit={emp => {
          setIsDetailModalOpen(false);
          handleEdit(emp);
        }}
        onDelete={(id, name) => {
          handleDeleteRequest(id, name);
        }}
        contactos={activeContactos}
        negocios={negocios}
        proyectos={proyectos}
        documentos={allDocumentos}
      />

      {/* Modal de Confirmación de Borrado Seguro */}
      <ConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={() => setDeleteConfirmation({ isOpen: false, empresaId: null, empresaNombre: '' })}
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
