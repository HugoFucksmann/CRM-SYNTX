import React from 'react';
import { getEtapaConfig } from '../../constants/pipelines';

interface StageBadgeProps {
  etapa: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}

export function StageBadge({ etapa, className = '', size = 'md' }: StageBadgeProps) {
  const config = getEtapaConfig(etapa);
  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-2xs gap-1 leading-none'
      : size === 'sm'
      ? 'px-2 py-0.5 text-2xs gap-1.5'
      : 'px-2.5 py-1 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-medium rounded-md border ${config.badgeBg} ${config.badgeText} ${config.borderColor} ${sizeClasses} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: config.color }} />
      <span className="whitespace-nowrap">{config.label}</span>
    </span>
  );
}
