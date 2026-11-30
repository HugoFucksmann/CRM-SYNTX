import React from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';

interface LoadMoreBarProps {
  loadedCount: number;
  totalCount?: number;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void | Promise<unknown>;
  itemLabel?: string;
  compact?: boolean;
  onlyWhenHasMore?: boolean;
  buttonLabel?: string;
}

export function LoadMoreBar({
  loadedCount,
  totalCount,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  itemLabel = 'registros',
  compact = false,
  onlyWhenHasMore = false,
  buttonLabel = 'Cargar más',
}: LoadMoreBarProps) {
  const effectiveTotal = typeof totalCount === 'number' ? Math.max(totalCount, loadedCount) : loadedCount;

  if (loadedCount === 0 && !hasMore) return null;
  if (onlyWhenHasMore && !hasMore) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 ${
        compact
          ? 'px-3 py-1.5 text-2xs'
          : 'px-3.5 py-2 rounded-lg bg-surface border border-line text-xs'
      }`}
    >
      <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
        Mostrando <strong className="text-slate-800 dark:text-zinc-200">{loadedCount}</strong> de{' '}
        <strong className="text-slate-800 dark:text-zinc-200">{effectiveTotal}</strong> {itemLabel}
      </span>

      {hasMore && onLoadMore && (
        <button
          type="button"
          onClick={() => void onLoadMore()}
          disabled={isLoadingMore}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent/10 hover:bg-accent text-accent hover:text-white border border-accent/30 font-medium text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoadingMore ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Cargando...</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{buttonLabel}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
