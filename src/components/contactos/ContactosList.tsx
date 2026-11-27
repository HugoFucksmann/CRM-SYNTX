import React, { useState, useMemo } from 'react';
import { useContactos } from '../../hooks/useContactos';
import { useCRM } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { Contacto } from '../../types/crm';
import { formatDate, getInitials, getAvatarColor } from '../../lib/utils';
import { EmptyState, LoadingSkeleton } from '../shared/EmptyState';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { Search, Plus, Users, Mail, Building, ArrowUpDown, ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export function ContactosList() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<'nombre' | 'created_at' | 'empresa'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const {
    contactos,
    totalCount,
    hasMore,
    isLoadingMore,
    loadMore,
    isLoading,
    isError,
    refetch,
  } = useContactos(searchTerm, { paginated: true, pageSize: 50 });
  const { openQuickCreate } = useCRM();
  const { canWrite } = useAuth();

  const handleSort = (field: 'nombre' | 'created_at' | 'empresa') => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sorted = useMemo(() => {
    return [...contactos].sort((a, b) => {
      const aVal = a[sortField] || '';
      const bVal = b[sortField] || '';
      if (sortField === 'created_at') {
        return sortOrder === 'asc'
          ? new Date(aVal).getTime() - new Date(bVal).getTime()
          : new Date(bVal).getTime() - new Date(aVal).getTime();
      }
      return sortOrder === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [contactos, sortField, sortOrder]);

  const totalDisplayCount = totalCount ?? sorted.length;

  return (
    <div className="space-y-3">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, email, empresa..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-hidden focus:border-[#ff5500] transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-2xs text-slate-500 dark:text-zinc-400">
            {totalDisplayCount} contactos
          </span>
          <button
            onClick={() => canWrite && openQuickCreate('contacto')}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nuevo contacto'}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear Contacto</span>
          </button>
        </div>
      </div>

      {/* Content Table / List */}
      {isLoading ? (
        <LoadingSkeleton count={6} type="row" />
      ) : isError ? (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 text-center">
          <p className="text-xs text-rose-600 dark:text-rose-300 mb-2">Error al cargar los contactos.</p>
          <button
            onClick={() => refetch()}
            className="px-3 py-1 text-xs bg-rose-600 hover:bg-rose-500 text-white rounded-md"
          >
            Reintentar
          </button>
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Users}
          title={searchTerm ? 'No se encontraron resultados' : 'No hay contactos registrados'}
          description={
            searchTerm
              ? `No hay contactos coincidentes con "${searchTerm}".`
              : 'Registra un cliente o prospecto para iniciar el seguimiento unificado.'
          }
          actionText={searchTerm ? 'Limpiar búsqueda' : canWrite ? 'Crear Contacto' : undefined}
          onAction={() => (searchTerm ? setSearchTerm('') : canWrite && openQuickCreate('contacto'))}
        />
      ) : (
        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-zinc-300">
              <thead className="text-2xs bg-slate-50 dark:bg-[#0b0b0d] border-b border-slate-200 dark:border-[#1f1f24] text-slate-500 dark:text-zinc-400">
                <tr>
                  <th
                    onClick={() => handleSort('nombre')}
                    className="px-3.5 py-2.5 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Contacto</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </th>
                  <th className="px-3.5 py-2.5">Email</th>
                  <th
                    onClick={() => handleSort('empresa')}
                    className="px-3.5 py-2.5 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Empresa</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </th>
                  <th className="px-3.5 py-2.5">Fuente</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="px-3.5 py-2.5 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Fecha</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </th>
                  <th className="px-3.5 py-2.5 text-right">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1f1f24]">
                {sorted.map((c: Contacto) => (
                  <tr
                    key={c.id}
                    onClick={() => navigate(`/contactos/${c.id}`)}
                    className="hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors group cursor-pointer"
                  >
                    <td className="px-3.5 py-2.5">
                      <Link
                        to={`/contactos/${c.id}`}
                        onClick={e => e.stopPropagation()}
                        className="flex items-center gap-2.5"
                      >
                        <div
                          className={`w-7 h-7 rounded-lg bg-gradient-to-tr ${getAvatarColor(
                            c.nombre
                          )} flex items-center justify-center text-white text-2xs font-bold shrink-0`}
                        >
                          {getInitials(c.nombre)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white group-hover:text-[#ff5500] transition-colors text-xs">
                            {c.nombre}
                          </div>
                          <div className="text-2xs text-slate-500 dark:text-zinc-500 ">{c.empresa || 'Particular'}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <SafeExternalLink
                        href={`mailto:${c.email}`}
                        allowMailto
                        renderInvalidAsText
                        className="inline-flex items-center gap-1 text-2xs text-slate-600 dark:text-zinc-300 hover:text-[#ff5500]"
                        onClick={e => e.stopPropagation()}
                      >
                        <Mail className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                        <span>{c.email}</span>
                      </SafeExternalLink>
                    </td>
                    <td className="px-3.5 py-2.5 text-xs">
                      {c.empresa ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#18181c] text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-[#26262c] text-2xs ">
                          <Building className="w-2.5 h-2.5 text-slate-400 dark:text-zinc-400" />
                          {c.empresa}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-[#ff5500]/10 text-[#ff5500] border border-[#ff5500]/20">
                        {c.fuente || 'WEB'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-2xs text-slate-500 dark:text-zinc-500">{formatDate(c.created_at)}</td>
                    <td className="px-3.5 py-2.5 text-right">
                      <Link
                        to={`/contactos/${c.id}`}
                        onClick={e => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-2xs text-slate-500 dark:text-zinc-400 hover:text-[#ff5500] font-medium"
                      >
                        <span>Ver</span>
                        <ChevronRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Server Pagination */}
          <div className="bg-slate-50 dark:bg-[#0b0b0d] border-t border-slate-200 dark:border-[#1f1f24]">
            <LoadMoreBar
              compact
              loadedCount={sorted.length}
              totalCount={totalCount ?? sorted.length}
              hasMore={hasMore}
              isLoadingMore={isLoadingMore}
              onLoadMore={loadMore}
              itemLabel="contactos"
            />
          </div>
        </div>
      )}
    </div>
  );
}
