import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportarError } from '../lib/observabilidad';
import {
  marcarRecargaAutomatica,
  puedeRecargarAutomaticamente,
  programarRecargaAutomatica,
} from '../lib/versionUpdate';
import { ErrorScreen, type MotivoError } from './ErrorScreen';

interface State {
  error: Error | null;
  autoRecargaFallida: boolean;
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
  state: State = { error: null, autoRecargaFallida: false };
  private temporizador?: number;
  private recargaProgramada = false;

  static getDerivedStateFromError(error: unknown): State {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
      autoRecargaFallida: false,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportarError({
      mensaje: error.message || 'Error de render',
      tipo: error.name || 'Error',
      componente: 'ui',
      traza: [error.stack, info.componentStack].filter(Boolean).join('\n'),
    });
    if (clasificarError(error) === 'version-nueva') {
      this.prepararActualizacion();
    }
  }

  componentWillUnmount(): void {
    if (this.temporizador !== undefined) {
      window.clearTimeout(this.temporizador);
    }
  }

  private prepararActualizacion = (): void => {
    if (this.recargaProgramada) return;
    if (!puedeRecargarAutomaticamente()) {
      this.setState({ autoRecargaFallida: true });
      return;
    }
    this.recargaProgramada = true;
    marcarRecargaAutomatica();
    this.temporizador = programarRecargaAutomatica();
  };

  private reintentar = (): void => {
    this.setState({ error: null });
  };

  private recargar = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    const { error, autoRecargaFallida } = this.state;
    if (error) {
      const motivo = clasificarError(error);
      if (motivo === 'version-nueva') {
        return (
          <ErrorScreen
            motivo="version-nueva"
            recargaAutomatica={!autoRecargaFallida}
            onRecargar={this.recargar}
          />
        );
      }
      const acciones =
        motivo === 'sin-conexion'
          ? { onReintentar: this.reintentar }
          : { onReintentar: this.reintentar, onRecargar: this.recargar };
      return <ErrorScreen motivo={motivo} {...acciones} />;
    }
    return this.props.children;
  }
}
