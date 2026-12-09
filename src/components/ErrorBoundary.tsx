import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Erro inesperado na aplicação.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ENEM Master AI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-[#0B0F17] dark:text-[#E6ECF5]">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-4 dark:border-[#243047] dark:bg-[#101624]">
            <AlertTriangle
              className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Algo interrompeu a sessão
            </h1>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Seu progresso local permanece salvo no navegador. Recarregue para continuar resolvendo
              questões.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Recarregar página</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
