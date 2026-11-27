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
          bg: 'bg-blue-500/10 dark:bg-blue-500/20',
          text: 'text-blue-600 dark:text-blue-400',
          border: 'border-blue-500/30',
          label: 'Email',
          Icon: Mail,
        };
      case 'llamada':
      default:
        return {
          bg: 'bg-purple-500/10 dark:bg-purple-500/20',
          text: 'text-purple-600 dark:text-purple-400',
          border: 'border-purple-500/30',
          label: 'Llamada',
          Icon: Phone,
        };
    }
  };

  const { bg, text, border, label, Icon } = getStyle();
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  const isInbound = direccion === 'inbound' || direccion === 'entrante';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-md border ${bg} ${text} ${border} ${sizeClasses} ${className}`}
    >
      {showIcon && <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />}
      <span>{label}</span>
      {direccion && (
        <span
          className={`inline-flex items-center ml-0.5 ${
            isInbound ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400'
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
