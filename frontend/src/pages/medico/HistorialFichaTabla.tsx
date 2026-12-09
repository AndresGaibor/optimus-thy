import {
  Button,
  Callout,
  DataPanel,
  EmptyState,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import type { VersionFicha } from '../../api/fichas';

interface HistorialFichaTablaProps {
  versiones: VersionFicha[];
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
  onVerVersion: (version: VersionFicha) => void;
}

function fechaHora(valor: string): string {
  try {
    return new Intl.DateTimeFormat('es-EC', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}

/** Historial de versiones en filas compactas; sin edición, borrado ni reversión. */
export function HistorialFichaTabla({
  versiones,
  cargando,
  error,
  onReintentar,
  onVerVersion,
}: HistorialFichaTablaProps) {
  return (
    <DataPanel
      filters={
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-foreground">Historial de versiones</h2>
          <p className="text-small text-muted-foreground">Autor, fecha y campos de cada cambio.</p>
        </div>
      }
    >
      {error ? (
        <div className="p-4">
          <Callout tone="danger" role="alert">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <Button variant="secondary" size="sm" onClick={onReintentar}>
                Reintentar
              </Button>
            </div>
          </Callout>
        </div>
      ) : cargando ? (
        <div className="flex items-center gap-2 p-4 text-muted-foreground" role="status">
          <Spinner /> Cargando el historial de la ficha…
        </div>
      ) : versiones.length === 0 ? (
        <div className="p-6">
          <EmptyState
            as="h3"
            title="Sin versiones registradas"
            description="Los cambios de la ficha aparecerán aquí."
          />
        </div>
      ) : (
        <Table caption="Historial de versiones de la ficha">
          <TableHeader>
            <TableRow>
              <TableHead>Versión</TableHead>
              <TableHead>Autor</TableHead>
              <TableHead>Fecha y hora</TableHead>
              <TableHead>Campos modificados</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versiones.map((version) => (
              <TableRow key={version.version} className="h-16">
                <TableCell className="font-medium">{version.version}</TableCell>
                <TableCell>{version.autor_nombre ?? 'Autor no disponible'}</TableCell>
                <TableCell>{fechaHora(version.creado_en)}</TableCell>
                <TableCell>{version.campos_cambiados.length}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-primary"
                    onClick={() => onVerVersion(version)}
                  >
                    Ver cambios
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </DataPanel>
  );
}
