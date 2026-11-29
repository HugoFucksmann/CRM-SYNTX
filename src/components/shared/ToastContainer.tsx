import React from 'react';
import { useToast, useToastState, ToastType } from '../../context/ToastContext';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const TOAST_CONFIG: Record<
  ToastType,
  {
    Icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
    containerClass: string;
  }
> = {
  success: {
    Icon: CheckCircle2,
    iconClass: 'w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0',
    containerClass:
      'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/95 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-100 shadow-emerald-950/10 dark:shadow-emerald-950/50',
  },
  error: {
    Icon: AlertCircle,
    iconClass: 'w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0',
    containerClass:
      'border-rose-200 dark:border-rose-500/30 bg-rose-50/95 dark:bg-rose-950/80 text-rose-900 dark:text-rose-100 shadow-rose-950/10 dark:shadow-rose-950/50',
  },
  warning: {
    Icon: AlertTriangle,
    iconClass: 'w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0',
    containerClass:
      'border-amber-200 dark:border-amber-500/30 bg-amber-50/95 dark:bg-amber-950/80 text-amber-900 dark:text-amber-100 shadow-amber-950/10 dark:shadow-amber-950/50',
  },
  info: {
    Icon: Info,
    iconClass: 'w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0',
    containerClass:
      'border-line dark:border-blue-500/30 bg-surface/95 dark:bg-surface/90 text-slate-900 dark:text-slate-100 shadow-slate-950/10 dark:shadow-slate-950/50',
  },
};

export const ToastContainer = React.memo(function ToastContainer() {
  const toasts = useToastState();
  const { removeToast } = useToast();

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-md w-full pointer-events-none px-4">
      <AnimatePresence>
        {toasts.map(toast => {
          const cfg = TOAST_CONFIG[toast.type] ?? TOAST_CONFIG.info;
          const ToastIcon = cfg.Icon;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-lg border backdrop-blur-md shadow-lg ${cfg.containerClass}`}
            >
              <ToastIcon className={cfg.iconClass} />
              <div className="flex-1 min-w-0">
                {toast.title && <div className="font-semibold text-xs leading-snug">{toast.title}</div>}
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed break-words">{toast.message}</div>
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Cerrar notificación"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
});
