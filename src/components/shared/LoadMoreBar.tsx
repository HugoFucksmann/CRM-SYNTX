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
}

export function LoadMoreBar({
  loadedCount,
  totalCount,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  itemLabel = 'registros',
  compact = false,
}: LoadMoreBarProps) {
  const effectiveTotal = typeof totalCount === 'number' ? Math.max(totalCount, loadedCount) : loadedCount;

  if (loadedCount === 0 && !hasMore) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 ${
        compact
          ? 'px-3 py-2 text-2xs'
          : 'px-4 py-2.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] text-xs shadow-2xs'
      }`}
    >
      <span className=" text-slate-500 dark:text-zinc-400">
        Mostrando <strong className="text-slate-800 dark:text-zinc-200">{loadedCount}</strong> de{' '}
        <strong className="text-slate-800 dark:text-zinc-200">{effectiveTotal}</strong> {itemLabel}
      </span>

      {hasMore && onLoadMore && (
        <button
          type="button"
          onClick={() => void onLoadMore()}
          disabled={isLoadingMore}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff5500]/10 hover:bg-[#ff5500] text-[#ff5500] hover:text-white border border-[#ff5500]/30 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoadingMore ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Cargando...</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Cargar más</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
