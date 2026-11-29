import React, { useState, useMemo, useCallback } from 'react';
import { useContactos } from '../../hooks/useContactos';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useCRMActions } from '../../context/CRMContext';
import { useAuth } from '../../context/AuthContext';
import { Contacto } from '../../types/crm';
import { formatDate, getInitials, getAvatarColor } from '../../lib/utils';
import { EmptyState, LoadingSkeleton } from '../shared/EmptyState';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { Search, Plus, Users, Mail, Building, ArrowUpDown, ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const stopPropagationHandler = (e: React.MouseEvent) => e.stopPropagation();

interface ContactoTableRowProps {
  contacto: Contacto;
  onNavigate: (id: string) => void;
}

const ContactoTableRow = React.memo(function ContactoTableRow({ contacto: c, onNavigate }: ContactoTableRowProps) {
  return (
    <tr
      onClick={() => onNavigate(c.id)}
      className="hover:bg-inset/70 dark:hover:bg-surface-hover transition-colors group cursor-pointer"
    >
      <td className="px-3 py-2">
        <Link
          to={`/contactos/${c.id}`}
          onClick={stopPropagationHandler}
          className="flex items-center gap-2.5"
        >
          <div
            className={`w-6.5 h-6.5 rounded-md bg-gradient-to-tr ${getAvatarColor(
              c.nombre
            )} flex items-center justify-center text-white text-3xs font-semibold shrink-0`}
          >
            {getInitials(c.nombre)}
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-white group-hover:text-accent transition-colors text-xs">
              {c.nombre}
            </div>
            <div className="text-2xs text-slate-500 dark:text-muted">{c.empresa || 'Particular'}</div>
          </div>
        </Link>
      </td>
      <td className="px-3 py-2">
        <SafeExternalLink
          href={`mailto:${c.email}`}
          allowMailto
          renderInvalidAsText
          className="inline-flex items-center gap-1 text-2xs text-slate-600 dark:text-zinc-300 hover:text-accent"
          onClick={stopPropagationHandler}
        >
          <Mail className="w-3 h-3 text-slate-400 dark:text-faint" />
          <span>{c.email}</span>
        </SafeExternalLink>
      </td>
      <td className="px-3 py-2 text-xs">
        {c.empresa ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-raised dark:bg-inset text-slate-700 dark:text-zinc-300 border border-line text-2xs">
            <Building className="w-2.5 h-2.5 text-slate-400 dark:text-muted" />
            {c.empresa}
          </span>
        ) : (
          <span className="text-slate-400 dark:text-faint">—</span>
        )}
      </td>
      <td className="px-3 py-2">
        <span className="px-1.5 py-0.5 rounded text-2xs font-medium bg-raised dark:bg-inset text-slate-600 dark:text-zinc-300 border border-line">
          {c.fuente || 'WEB'}
        </span>
      </td>
      <td className="px-3 py-2 text-2xs text-slate-500 dark:text-muted tabular-nums">{formatDate(c.created_at)}</td>
      <td className="px-3 py-2 text-right">
        <Link
          to={`/contactos/${c.id}`}
          onClick={stopPropagationHandler}
          className="inline-flex items-center gap-0.5 text-2xs text-slate-500 dark:text-muted hover:text-accent font-medium"
        >
          <span>Ver</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </td>
    </tr>
  );
});

export function ContactosList() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 250);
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
  } = useContactos(debouncedSearchTerm, { paginated: true, pageSize: 50 });
  const { openQuickCreate } = useCRMActions();
  const { canWrite } = useAuth();

  const handleSort = useCallback((field: 'nombre' | 'created_at' | 'empresa') => {
    setSortField(prevField => {
      if (prevField === field) {
        setSortOrder(prevOrder => (prevOrder === 'asc' ? 'desc' : 'asc'));
        return prevField;
      }
      setSortOrder('asc');
      return field;
    });
  }, []);

  const handleCreateContact = useCallback(() => {
    if (canWrite) openQuickCreate('contacto');
  }, [canWrite, openQuickCreate]);

  const handleEmptyAction = useCallback(() => {
    if (searchTerm) {
      setSearchTerm('');
    } else if (canWrite) {
      openQuickCreate('contacto');
    }
  }, [searchTerm, canWrite, openQuickCreate]);

  const handleRowClick = useCallback((id: string) => {
    navigate(`/contactos/${id}`);
  }, [navigate]);

  const sorted = useMemo(() => {
    if (sortField === 'created_at') {
      const timeMap = new Map<string, number>();
      for (const item of contactos) {
        const ts = item.created_at ? new Date(item.created_at).getTime() : 0;
        timeMap.set(item.id, Number.isNaN(ts) ? 0 : ts);
      }
      return [...contactos].sort((a, b) => {
        const ta = timeMap.get(a.id) ?? 0;
        const tb = timeMap.get(b.id) ?? 0;
        return sortOrder === 'asc' ? ta - tb : tb - ta;
      });
    }
    return [...contactos].sort((a, b) => {
      const aVal = a[sortField] || '';
      const bVal = b[sortField] || '';
      return sortOrder === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [contactos, sortField, sortOrder]);

  const totalDisplayCount = totalCount ?? sorted.length;

  return (
    <div className="space-y-3">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, email, empresa..."
            className="w-full pl-8 pr-3 py-1.5 rounded-md bg-surface border border-line text-slate-900 dark:text-white text-xs placeholder:text-slate-400 dark:placeholder:text-muted focus:outline-hidden focus:border-accent/70 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-2xs text-slate-500 dark:text-muted tabular-nums">
            {totalDisplayCount} contactos
          </span>
          <button
            onClick={handleCreateContact}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Crear nuevo contacto'}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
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
        <div className="p-4 rounded-lg bg-rose-500/8 border border-rose-500/25 text-center">
          <p className="text-xs text-rose-600 dark:text-rose-300 mb-2">Error al cargar los contactos.</p>
          <button
            onClick={() => refetch()}
            className="px-3 py-1 text-xs bg-rose-600 hover:bg-rose-500 text-white rounded-md cursor-pointer"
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
          onAction={handleEmptyAction}
        />
      ) : (
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-zinc-300">
              <thead className="text-2xs bg-inset dark:bg-page border-b border-line text-slate-500 dark:text-muted">
                <tr>
                  <th
                    onClick={() => handleSort('nombre')}
                    className="px-3 py-2 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors font-medium"
                  >
                    <div className="flex items-center gap-1">
                      <span>Contacto</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-faint" />
                    </div>
                  </th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th
                    onClick={() => handleSort('empresa')}
                    className="px-3 py-2 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors font-medium"
                  >
                    <div className="flex items-center gap-1">
                      <span>Empresa</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-faint" />
                    </div>
                  </th>
                  <th className="px-3 py-2 font-medium">Fuente</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="px-3 py-2 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors font-medium"
                  >
                    <div className="flex items-center gap-1">
                      <span>Fecha</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-faint" />
                    </div>
                  </th>
                  <th className="px-3 py-2 text-right font-medium">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sorted.map((c: Contacto) => (
                  <ContactoTableRow key={c.id} contacto={c} onNavigate={handleRowClick} />
                ))}
              </tbody>
            </table>
          </div>

          {/* Server Pagination */}
          <div className="bg-inset dark:bg-page border-t border-line">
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
