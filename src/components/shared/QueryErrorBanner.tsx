import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface QueryErrorBannerProps {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}

export function QueryErrorBanner({
  title = 'No se pudieron cargar los datos desde Supabase.',
  error,
  onRetry,
  className = '',
}: QueryErrorBannerProps) {
  const detail =
    error instanceof Error
      ? error.message
      : typeof (error as { message?: unknown })?.message === 'string'
      ? (error as { message: string }).message
      : null;

  return (
    <div
      role="alert"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-200 ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-xs font-semibold">{title}</p>
          {detail && (
            <p className="text-2xs text-rose-600/90 dark:text-rose-300/80 truncate mt-0.5">
              {detail}
            </p>
          )}
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      )}
    </div>
  );
}
