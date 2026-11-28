import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionText,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center px-4 py-6 text-center rounded-lg border border-dashed border-line-strong dark:border-line bg-inset/80 dark:bg-surface/40 ${className}`}
    >
      <div className="p-2 mb-2.5 rounded-lg bg-raised dark:bg-inset text-slate-500 dark:text-zinc-400 border border-line">
        <Icon className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">{title}</h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-3 leading-relaxed">{description}</p>
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ count = 3, type = 'card' }: { count?: number; type?: 'card' | 'row' | 'kanban' }) {
  if (type === 'row') {
    return (
      <div className="space-y-2">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-surface dark:bg-surface/60 border border-line animate-pulse">
            <div className="w-8 h-8 rounded-full bg-surface-hover dark:bg-inset" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 bg-surface-hover dark:bg-inset rounded w-1/4" />
              <div className="h-2.5 bg-raised dark:bg-inset/60 rounded w-1/2" />
            </div>
            <div className="w-16 h-5 bg-surface-hover dark:bg-inset rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-3 rounded-lg bg-surface dark:bg-surface/60 border border-line space-y-2.5 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-3.5 bg-surface-hover dark:bg-inset rounded w-1/3" />
            <div className="h-4 bg-surface-hover dark:bg-inset rounded-full w-14" />
          </div>
          <div className="h-2.5 bg-raised dark:bg-inset/60 rounded w-3/4" />
          <div className="pt-2 flex items-center justify-between border-t border-line dark:border-line/60">
            <div className="h-2.5 bg-raised dark:bg-inset/60 rounded w-16" />
            <div className="h-2.5 bg-raised dark:bg-inset/60 rounded w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}
