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
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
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
        className={`flex items-center gap-1.5 rounded-lg border text-2xs  transition-all cursor-pointer ${
          collapsed
            ? 'p-2 justify-center'
            : 'px-2 py-1'
        } ${
          isConnected
            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500/60'
            : isConnecting
            ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:border-amber-500/60'
            : 'bg-slate-100 dark:bg-[#111114] border-slate-200 dark:border-[#1f1f24] text-slate-600 dark:text-zinc-400'
        }`}
      >
        <span className="relative flex h-2 w-2 shrink-0">
          {isConnected && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              isConnected ? 'bg-emerald-500' : isConnecting ? 'bg-amber-500' : 'bg-slate-400'
            }`}
          />
        </span>
        {!collapsed && (
          <>
            <span className="font-semibold truncate">
              {isConnected ? 'Supabase DB' : isConnecting ? 'Conectando...' : 'Sincronizado'}
            </span>
            {eventsCount > 0 && (
              <span className="text-2xs text-slate-400 dark:text-zinc-500 shrink-0">
                {eventsCount}ev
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
              ? 'bottom-full left-0 mb-2 w-72 sm:w-80'
              : 'right-0 mt-2 w-80 sm:w-96'
          } rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-2xl z-50 p-3.5 space-y-3 animate-in fade-in zoom-in-95 duration-100`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1f1f24] pb-2.5">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#ff5500]" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
                Supabase Realtime Engine
              </h3>
            </div>
            <span
              className={`text-2xs  font-bold px-2 py-0.5 rounded-full ${
                isConnected
                  ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isConnected ? 'LIVE (ONLINE)' : 'SINCRONIZANDO'}
            </span>
          </div>

          {/* Diagnostics Info */}
          <div className="bg-slate-50 dark:bg-[#0b0b0d] border border-slate-100 dark:border-[#1f1f24] rounded-lg p-2.5 space-y-1.5 text-2xs ">
            <div className="flex justify-between text-slate-600 dark:text-zinc-400">
              <span>Canal WebSocket:</span>
              <span className="text-slate-900 dark:text-white font-semibold">crm-global-realtime</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-zinc-400">
              <span>Eventos Recibidos:</span>
              <span className="text-[#ff5500] font-bold">{eventsCount} eventos</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-zinc-400">
              <span>Última Actividad:</span>
              <span className="text-slate-900 dark:text-white">
                {lastEventTime ? `${formatTimeAgo(lastEventTime)} (${lastEventTable})` : 'En espera'}
              </span>
            </div>
          </div>

          {/* Tables tracked */}
          <div className="space-y-1">
            <span className="text-2xs text-slate-400 dark:text-zinc-500">
              Tablas Sincronizadas en Vivo:
            </span>
            <div className="flex flex-wrap gap-1">
              {['mensajes', 'contactos', 'negocios', 'reuniones', 'actividades', 'tareas', 'crm_documentos'].map(
                tab => (
                  <span
                    key={tab}
                    className="text-2xs px-2 py-0.5 rounded bg-slate-100 dark:bg-[#151720] text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-[#222227]"
                  >
                    ✓ {tab}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Sync Button */}
          <div className="pt-2 border-t border-slate-100 dark:border-[#1f1f24]">
            <button
              onClick={handleSync}
              disabled={isSyncing}
              className="w-full flex items-center justify-center gap-2 py-1.5 px-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-zinc-200 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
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
