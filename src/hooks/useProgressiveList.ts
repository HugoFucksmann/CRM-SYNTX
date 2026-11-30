import { useCallback, useMemo, useState } from 'react';

export const DEFAULT_LIST_WINDOW_SIZE = 50;

export interface UseProgressiveListOptions {
  /** Atajo: tamaño de ventana inicial y de cada paso a la vez (por defecto 50). */
  pageSize?: number;
  /** Cantidad inicial de registros visibles en el DOM (por defecto 50). */
  initialLimit?: number;
  /** Cantidad agregada cada vez que se solicita cargar más (por defecto igual a initialLimit). */
  step?: number;
  /** Clave de reinicio: al cambiar (ej. filtros o búsqueda), vuelve automáticamente al límite inicial. */
  resetKey?: string | number | boolean | null;
  /** Si es true, muestra los últimos N elementos (útil para hilos cronológicos de mensajes). */
  fromEnd?: boolean;
}

/** Props listos para `<LoadMoreBar {...list.loadMoreProps} />`. */
export interface ProgressiveLoadMoreProps {
  loadedCount: number;
  totalCount: number;
  hasMore: boolean;
  onLoadMore: () => void;
}

export interface UseProgressiveListResult<T> {
  visibleItems: T[];
  visibleCount: number;
  totalCount: number;
  hasMore: boolean;
  remainingCount: number;
  showMore: () => void;
  showAll: () => void;
  reset: () => void;
  loadMoreProps: ProgressiveLoadMoreProps;
}

/**
 * Hook centralizado para paginación progresiva en el DOM (windowing incremental)
 * sobre listas ya filtradas/ordenadas en memoria.
 * Evita renderizar cientos o miles de nodos simultáneos manteniendo intactos KPIs y ordenamientos.
 */
export function useProgressiveList<T>(
  items: T[],
  options?: UseProgressiveListOptions
): UseProgressiveListResult<T> {
  const baseSize = options?.pageSize ?? DEFAULT_LIST_WINDOW_SIZE;
  const safeInitial = Math.max(1, Math.floor(options?.initialLimit ?? baseSize));
  const safeStep = Math.max(1, Math.floor(options?.step ?? options?.pageSize ?? safeInitial));
  const resetKey = options?.resetKey ?? '__default__';
  const fromEnd = Boolean(options?.fromEnd);

  const [windowState, setWindowState] = useState<{
    key: string | number | boolean | null;
    limit: number;
  }>(() => ({
    key: resetKey,
    limit: safeInitial,
  }));

  const activeLimit = windowState.key === resetKey ? windowState.limit : safeInitial;

  const visibleItems = useMemo(() => {
    if (items.length <= activeLimit) {
      return items;
    }
    if (fromEnd) {
      return items.slice(items.length - activeLimit);
    }
    return items.slice(0, activeLimit);
  }, [items, activeLimit, fromEnd]);

  const totalCount = items.length;
  const visibleCount = visibleItems.length;
  const remainingCount = Math.max(0, totalCount - visibleCount);
  const hasMore = remainingCount > 0;

  const showMore = useCallback(() => {
    setWindowState(prev => {
      const currentLimit = prev.key === resetKey ? prev.limit : safeInitial;
      return {
        key: resetKey,
        limit: Math.min(totalCount, currentLimit + safeStep),
      };
    });
  }, [resetKey, safeInitial, safeStep, totalCount]);

  const showAll = useCallback(() => {
    setWindowState({
      key: resetKey,
      limit: Math.max(safeInitial, totalCount),
    });
  }, [resetKey, safeInitial, totalCount]);

  const reset = useCallback(() => {
    setWindowState({
      key: resetKey,
      limit: safeInitial,
    });
  }, [resetKey, safeInitial]);

  const loadMoreProps = useMemo<ProgressiveLoadMoreProps>(
    () => ({ loadedCount: visibleCount, totalCount, hasMore, onLoadMore: showMore }),
    [visibleCount, totalCount, hasMore, showMore]
  );

  return useMemo(
    () => ({
      visibleItems,
      visibleCount,
      totalCount,
      hasMore,
      remainingCount,
      showMore,
      showAll,
      reset,
      loadMoreProps,
    }),
    [visibleItems, visibleCount, totalCount, hasMore, remainingCount, showMore, showAll, reset, loadMoreProps]
  );
}
