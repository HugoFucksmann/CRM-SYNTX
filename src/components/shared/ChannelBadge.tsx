import React from 'react';
import { CanalMensaje, DireccionMensaje } from '../../types/crm';
import { Mail, Phone, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

interface ChannelBadgeProps {
  canal: CanalMensaje | string;
  direccion?: DireccionMensaje | string;
  showIcon?: boolean;
  className?: string;
  size?: 'sm' | 'md';
}

export function ChannelBadge({ canal, direccion, showIcon = true, className = '', size = 'md' }: ChannelBadgeProps) {
  const getStyle = () => {
    switch (canal) {
      case 'email':
        return {
          text: 'text-blue-600 dark:text-blue-400',
          label: 'Email',
          Icon: Mail,
        };
      case 'llamada':
      default:
        return {
          text: 'text-purple-600 dark:text-purple-400',
          label: 'Llamada',
          Icon: Phone,
        };
    }
  };

  const { text, label, Icon } = getStyle();
  const sizeClasses = size === 'sm' ? 'text-2xs gap-1' : 'text-xs gap-1.5';

  const isInbound = direccion === 'inbound' || direccion === 'entrante';

  return (
    <span
      className={`inline-flex items-center font-semibold ${text} ${sizeClasses} ${className}`}
    >
      {showIcon && <Icon className={size === 'sm' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />}
      <span>{label}</span>
      {direccion && (
        <span
          className={`inline-flex items-center ${
            isInbound ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400 dark:text-muted'
          }`}
          title={isInbound ? 'Mensaje recibido (Inbound)' : 'Mensaje enviado (Outbound)'}
        >
          {isInbound ? (
            <ArrowDownLeft className="w-3 h-3 inline" />
          ) : (
            <ArrowUpRight className="w-3 h-3 inline" />
          )}
        </span>
      )}
    </span>
  );
}
