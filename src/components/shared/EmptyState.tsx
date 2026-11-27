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
      className={`flex flex-col items-center justify-center px-4 py-8 text-center rounded-2xl border border-dashed border-line-strong dark:border-line bg-inset/80 dark:bg-surface/40 ${className}`}
    >
      <div className="p-3 mb-3 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
        <Icon className="w-6 h-6" />
      </div>
      <h4 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{title}</h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4 leading-relaxed">{description}</p>
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-xl shadow-md shadow-orange-950/20 dark:shadow-orange-950/40 transition-all cursor-pointer"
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
      <div className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 p-4 rounded-xl bg-surface dark:bg-surface/60 border border-line animate-pulse">
            <div className="w-10 h-10 rounded-full bg-surface-hover dark:bg-inset" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-surface-hover dark:bg-inset rounded-md w-1/4" />
              <div className="h-3 bg-raised dark:bg-inset/60 rounded-md w-1/2" />
            </div>
            <div className="w-20 h-6 bg-surface-hover dark:bg-inset rounded-md" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 rounded-2xl bg-surface dark:bg-surface/60 border border-line space-y-3 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-4 bg-surface-hover dark:bg-inset rounded-md w-1/3" />
            <div className="h-5 bg-surface-hover dark:bg-inset rounded-full w-16" />
          </div>
          <div className="h-3 bg-raised dark:bg-inset/60 rounded-md w-3/4" />
          <div className="pt-2 flex items-center justify-between border-t border-line dark:border-line/60">
            <div className="h-3 bg-raised dark:bg-inset/60 rounded-md w-20" />
            <div className="h-3 bg-raised dark:bg-inset/60 rounded-md w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}
