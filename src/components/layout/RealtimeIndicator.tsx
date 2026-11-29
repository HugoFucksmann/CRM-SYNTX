import React, { useState, useRef, useEffect } from 'react';
import { useRealtimeStatus } from '../../hooks/useRealtime';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../../context/ToastContext';
import { formatTimeAgo } from '../../lib/utils';
import {
  Radio,
  RefreshCw,
} from 'lucide-react';

interface RealtimeIndicatorProps {
  placement?: 'top' | 'sidebar';
  collapsed?: boolean;
}

export function RealtimeIndicator({ placement = 'sidebar', collapsed = false }: RealtimeIndicatorProps) {
  const { status, lastEventTime, lastEventTable, eventsCount } = useRealtimeStatus();
  const queryClient = useQueryClient();
  const { success } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    await queryClient.invalidateQueries();
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      setIsSyncing(false);
      success('Base de datos sincronizada', 'Sincronizado');
    }, 500);
  };

  const isConnected = status === 'SUBSCRIBED';
  const isConnecting = status === 'CONNECTING';

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Badge Button */}
      <button
        id="realtime-status-badge"
        onClick={() => setIsOpen(!isOpen)}
        title={isConnected ? 'Base de datos Supabase: Online (Realtime)' : isConnecting ? 'Conectando con Supabase' : 'Sincronizado'}
        className={`flex items-center gap-1.5 rounded-md border text-2xs transition-colors cursor-pointer ${
          collapsed ? 'p-1.5 justify-center' : 'px-2 py-1'
        } ${
          isConnected
            ? 'bg-emerald-500/8 border-emerald-500/25 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500/45'
            : isConnecting
            ? 'bg-amber-500/8 border-amber-500/25 text-amber-700 dark:text-amber-400 hover:border-amber-500/45'
            : 'bg-raised dark:bg-surface border-line text-slate-600 dark:text-zinc-400'
        }`}
      >
        <span
          className={`inline-flex rounded-full h-1.5 w-1.5 shrink-0 ${
            isConnected ? 'bg-emerald-500' : isConnecting ? 'bg-amber-500' : 'bg-slate-400'
          }`}
        />
        {!collapsed && (
          <>
            <span className="font-medium truncate">
              {isConnected ? 'En línea' : isConnecting ? 'Conectando...' : 'Sincronizado'}
            </span>
            {eventsCount > 0 && (
              <span className="text-3xs text-slate-400 dark:text-muted shrink-0 tabular-nums">
                {eventsCount}
              </span>
            )}
          </>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          className={`absolute ${
            placement === 'sidebar'
              ? 'bottom-full left-0 mb-2 w-72'
              : 'right-0 mt-2 w-80'
          } rounded-lg bg-surface border border-line shadow-lg z-50 p-2.5 space-y-2.5`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line pb-2">
            <div className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-accent" />
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                Estado de sincronización
              </h3>
            </div>
            <span
              className={`text-3xs font-medium px-1.5 py-0.5 rounded ${
                isConnected
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isConnected ? 'Activo' : 'Conectando'}
            </span>
          </div>

          {/* Diagnostics Info */}
          <div className="space-y-1 text-2xs">
            <div className="flex justify-between text-slate-600 dark:text-zinc-400">
              <span>Canal</span>
              <span className="text-slate-900 dark:text-white font-medium">crm-global-realtime</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-zinc-400">
              <span>Eventos</span>
              <span className="text-slate-900 dark:text-white font-medium tabular-nums">{eventsCount}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-zinc-400">
              <span>Última actividad</span>
              <span className="text-slate-900 dark:text-white tabular-nums">
                {lastEventTime ? `${formatTimeAgo(lastEventTime)} (${lastEventTable})` : 'En espera'}
              </span>
            </div>
          </div>

          {/* Tables tracked */}
          <div className="space-y-1 pt-1.5 border-t border-line">
            <span className="text-3xs text-slate-400 dark:text-muted">Tablas activas</span>
            <div className="flex flex-wrap gap-1">
              {['mensajes', 'contactos', 'negocios', 'reuniones', 'actividades', 'tareas', 'crm_documentos'].map(
                tab => (
                  <span
                    key={tab}
                    className="text-3xs px-1.5 py-0.5 rounded bg-raised dark:bg-inset text-slate-600 dark:text-zinc-300 border border-line"
                  >
                    {tab}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Sync Button */}
          <div className="pt-1.5 border-t border-line">
            <button
              onClick={handleSync}
              disabled={isSyncing}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-slate-800 dark:hover:bg-white rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Refrescar Caché General'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
