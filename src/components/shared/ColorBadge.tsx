import React from 'react';

export type BadgeTone =
  | 'accent'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'purple'
  | 'indigo'
  | 'blue'
  | 'teal'
  | 'rose'
  | 'muted';

const TONE_TEXT_CLASSES: Record<BadgeTone, string> = {
  accent: 'text-accent',
  sky: 'text-sky-600 dark:text-sky-400',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  amber: 'text-amber-600 dark:text-amber-400',
  purple: 'text-purple-600 dark:text-purple-400',
  indigo: 'text-indigo-600 dark:text-indigo-400',
  blue: 'text-blue-600 dark:text-blue-400',
  teal: 'text-teal-600 dark:text-teal-400',
  rose: 'text-rose-600 dark:text-rose-400',
  muted: 'text-slate-500 dark:text-muted',
};

const TONE_DOT_CLASSES: Record<BadgeTone, string> = {
  accent: 'bg-accent',
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  purple: 'bg-purple-500',
  indigo: 'bg-indigo-500',
  blue: 'bg-blue-500',
  teal: 'bg-teal-500',
  rose: 'bg-rose-500',
  muted: 'bg-slate-400 dark:bg-faint',
};

const TONE_ICON_TILE_CLASSES: Record<BadgeTone, string> = {
  accent: 'bg-accent/12 text-accent border-accent/25',
  sky: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
  emerald: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  amber: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  purple: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25',
  indigo: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  blue: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25',
  teal: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25',
  rose: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
  muted: 'bg-raised text-slate-600 dark:text-zinc-300 border-line',
};

interface ToneIconTileProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function ToneIconTile({ tone = 'muted', children, className = '' }: ToneIconTileProps) {
  return (
    <div
      className={`w-8 h-8 rounded-md border flex items-center justify-center shrink-0 ${TONE_ICON_TILE_CLASSES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

interface ColorBadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  icon?: React.ReactNode;
  dot?: boolean;
  size?: 'xs' | 'sm';
  mono?: boolean;
  uppercase?: boolean;
  className?: string;
  title?: string;
}

export function ColorBadge({
  tone = 'muted',
  children,
  icon,
  dot = false,
  size = 'sm',
  mono = false,
  uppercase = false,
  className = '',
  title,
}: ColorBadgeProps) {
  const sizeClass = size === 'xs' ? 'text-3xs gap-1' : 'text-2xs gap-1.5';

  return (
    <span
      title={title}
      className={`inline-flex items-center font-semibold leading-tight ${sizeClass} ${TONE_TEXT_CLASSES[tone]} ${
        mono ? 'font-mono' : ''
      } ${uppercase ? 'uppercase tracking-wide' : ''} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${TONE_DOT_CLASSES[tone]}`} />}
      {icon && <span className="inline-flex items-center shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
