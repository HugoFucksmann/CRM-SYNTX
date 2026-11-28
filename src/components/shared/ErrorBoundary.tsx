import React from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Uncaught error in component tree:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-inset dark:bg-page text-slate-900 dark:text-white flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-surface border border-red-200 dark:border-red-500/30 rounded-lg p-4 shadow-xl space-y-3.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 flex items-center justify-center text-red-600 dark:text-red-500 shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
                  Se ha producido una excepción
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  El sistema detectó un error al renderizar la vista.
                </p>
              </div>
            </div>

            {import.meta.env.DEV && this.state.error ? (
              <div className="p-2.5 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-500/20 rounded-md text-2xs text-red-700 dark:text-red-300 overflow-x-auto max-h-48 custom-scrollbar">
                <p className="font-semibold">{this.state.error.toString()}</p>
                {this.state.errorInfo?.componentStack && (
                  <pre className="mt-2 text-2xs text-red-600/80 dark:text-red-400/80 whitespace-pre-wrap">
                    {this.state.errorInfo.componentStack}
                  </pre>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-600 dark:text-zinc-400 py-1">
                Ocurrió un inconveniente inesperado al mostrar esta pantalla. Recarga la aplicación para continuar.
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 flex items-center justify-center gap-2 py-1.5 px-3.5 bg-accent hover:bg-accent-hover text-white rounded-md text-xs font-medium transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Recargar aplicación</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="flex items-center justify-center gap-2 py-1.5 px-3.5 bg-raised hover:bg-surface-hover dark:bg-inset text-slate-700 dark:text-zinc-300 border border-line dark:border-line-strong rounded-md text-xs font-medium transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Ir al Inicio</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
