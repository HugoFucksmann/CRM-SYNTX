import React from 'react';
import { Link } from 'react-router-dom';
import { useCardHover } from '../../hooks/useCardHover';
import { renderMetricValueSegments, useIsMetricMultiLine } from './metricValueUtils';

interface KpiGridProps {
  children: React.ReactNode;
  className?: string;
}

export function KpiGrid({ children, className = '' }: KpiGridProps) {
  return (
    <div className={`grid grid-cols-2 lg:grid-cols-4 gap-2.5 ${className}`}>
      {children}
    </div>
  );
}

export type KpiTone =
  | 'neutral'
  | 'accent'
  | 'sky'
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'purple';

const TONE_STYLES: Record<KpiTone, { icon: string; subtext: string }> = {
  neutral: {
    icon: 'text-faint group-hover:text-slate-700 dark:group-hover:text-zinc-200',
    subtext: 'text-faint',
  },
  accent: {
    icon: 'text-accent-500 dark:text-accent-400',
    subtext: 'text-accent-600/85 dark:text-accent-300/85',
  },
  sky: {
    icon: 'text-sky-600 dark:text-sky-400',
    subtext: 'text-sky-600/80 dark:text-sky-400/80',
  },
  indigo: {
    icon: 'text-indigo-600 dark:text-indigo-400',
    subtext: 'text-indigo-600/80 dark:text-indigo-400/80',
  },
  emerald: {
    icon: 'text-emerald-600 dark:text-emerald-400',
    subtext: 'text-emerald-600/80 dark:text-emerald-400/80',
  },
  amber: {
    icon: 'text-amber-600 dark:text-amber-400',
    subtext: 'text-amber-600/80 dark:text-amber-400/80',
  },
  rose: {
    icon: 'text-rose-600 dark:text-rose-400',
    subtext: 'text-rose-600/80 dark:text-rose-400/80',
  },
  purple: {
    icon: 'text-purple-600 dark:text-purple-400',
    subtext: 'text-purple-600/80 dark:text-purple-400/80',
  },
};

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  subtext?: React.ReactNode;
  badge?: React.ReactNode;
  rightSlot?: React.ReactNode;
  tone?: KpiTone;
  to?: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}

export function KpiCard({
  label,
  value,
  icon,
  subtext,
  badge,
  rightSlot,
  tone = 'neutral',
  to,
  onClick,
  active = false,
  className = '',
}: KpiCardProps) {
  const isInteractive = Boolean(to || onClick);
  const toneStyle = TONE_STYLES[tone];
  const cardHover = useCardHover();
  const { isMultiLine, containerRef, valueRef } = useIsMetricMultiLine(value);
  const formattedValue = renderMetricValueSegments(value);

  const surfaceClasses = active
    ? 'bg-raised border-line-strong'
    : 'bg-surface border-line hover:border-line-strong';

  const baseClasses = `${cardHover} p-2.5 rounded-lg border transition-colors text-left ${surfaceClasses} ${
    isInteractive ? 'cursor-pointer group' : ''
  } ${className}`;

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs font-medium text-muted truncate">{label}</span>
        {icon && (
          <span className={`${toneStyle.icon} transition-colors shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5`}>
            {icon}
          </span>
        )}
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-2">
        <div ref={containerRef} className="flex items-baseline gap-1.5 min-w-0 flex-1 flex-wrap">
          <span
            ref={valueRef}
            className={`${
              isMultiLine ? 'text-xs' : 'text-lg'
            } font-semibold text-slate-900 dark:text-white tabular-nums tracking-tight leading-tight break-words`}
          >
            {formattedValue}
          </span>
          {subtext && (
            <span className={`text-2xs font-medium ${toneStyle.subtext} tabular-nums truncate`}>
              {subtext}
            </span>
          )}
          {badge}
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`block ${baseClasses}`}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`w-full ${baseClasses}`}>
        {content}
      </button>
    );
  }

  return <div className={baseClasses}>{content}</div>;
}
