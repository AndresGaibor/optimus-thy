import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportarError } from '../lib/observabilidad';
import { ErrorScreen, type MotivoError } from './ErrorScreen';

interface State {
  error: Error | null;
}

/** Errores de descarga de módulos: suelen indicar un despliegue nuevo con archivos ya reemplazados. */
const PATRON_VERSION =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i;

function clasificarError(error: Error): MotivoError {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'sin-conexion';
  }
  return PATRON_VERSION.test(error.message) ? 'version-nueva' : 'inesperado';
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportarError({
      mensaje: error.message || 'Error de render',
      tipo: error.name || 'Error',
      traza: [error.stack, info.componentStack].filter(Boolean).join('\n'),
    });
  }

  private reintentar = (): void => {
    this.setState({ error: null });
  };

  private recargar = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (error) {
      const motivo = clasificarError(error);
      const acciones =
        motivo === 'version-nueva'
          ? { onRecargar: this.recargar }
          : motivo === 'sin-conexion'
            ? { onReintentar: this.reintentar }
            : { onReintentar: this.reintentar, onRecargar: this.recargar };
      return <ErrorScreen motivo={motivo} {...acciones} />;
    }
    return this.props.children;
  }
}
