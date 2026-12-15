import {
  Button,
  Callout,
  EmptyState,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import type { BusquedaIdentidad, CoincidenciaIdentidad } from '../../api/pacientes';
import { claveNombreIdentidad, type ErrorBusquedaIdentidad } from './busquedaIdentidad';

export interface OpcionesAperturaPaciente {
  homonimo: boolean;
}

interface ResultadosBusquedaIdentidadProps {
  resultado: BusquedaIdentidad | null;
  cargando: boolean;
  error: ErrorBusquedaIdentidad;
  etiquetaAccion: string;
  onReintentar: () => void;
  onAbrirPaciente: (paciente: CoincidenciaIdentidad, opciones: OpcionesAperturaPaciente) => void;
}

/** Resultados mínimos de la búsqueda identificativa con estados accesibles y sin PII extra. */
export function ResultadosBusquedaIdentidad({
  resultado,
  cargando,
  error,
  etiquetaAccion,
  onReintentar,
  onAbrirPaciente,
}: ResultadosBusquedaIdentidadProps) {
  if (cargando) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-8" role="status">
        <Spinner size="lg" label="Buscando pacientes" />
        <p className="text-sm text-muted-foreground">Buscando pacientes…</p>
      </div>
    );
  }
  if (error === 'sin_permiso') {
    return (
      <div className="p-4">
        <Callout tone="warning" role="alert">
          No tienes permiso para buscar datos de identificación
        </Callout>
      </div>
    );
  }
  if (error === 'general') {
    return (
      <div className="p-4">
        <Callout tone="danger" role="alert">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>No se pudo completar la búsqueda.</span>
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      </div>
    );
  }
  if (!resultado || resultado.total === 0) {
    return (
      <div className="p-4">
        <EmptyState
          as="h2"
          title="Sin coincidencias"
          description="No encontramos pacientes con esos datos. Comprueba la búsqueda o incluye archivados"
        />
      </div>
    );
  }
  const conteoPorNombre = new Map<string, number>();
  for (const item of resultado.items) {
    const clave = claveNombreIdentidad(item);
    conteoPorNombre.set(clave, (conteoPorNombre.get(clave) ?? 0) + 1);
  }
  const hayHomonimos = [...conteoPorNombre.values()].some((cantidad) => cantidad > 1);
  const anuncio =
    resultado.total === 1
      ? 'Se encontró 1 paciente.'
      : `Se encontraron ${resultado.total} pacientes.`;
  return (
    <div className="flex flex-col">
      <p role="status" aria-live="polite" className="sr-only">
        {resultado.incompleta ? 'Búsqueda incompleta. ' : ''}
        {anuncio}
      </p>
      <Table caption="Pacientes encontrados por identidad">
        <TableHeader>
          <TableRow>
            <TableHead>Nombre y apellidos</TableHead>
            <TableHead>Código</TableHead>
            <TableHead>Documento</TableHead>
            <TableHead className="text-right">Casos</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {resultado.items.map((paciente) => {
            const archivado = paciente.archivado_en != null;
            const homonimo = (conteoPorNombre.get(claveNombreIdentidad(paciente)) ?? 0) > 1;
            return (
              <TableRow key={paciente.id}>
                <TableCell className="font-medium">
                  {paciente.nombres} {paciente.apellidos}
                </TableCell>
                <TableCell>{paciente.codigo}</TableCell>
                <TableCell>{paciente.documento_enmascarado}</TableCell>
                <TableCell className="text-right tabular-nums">{paciente.total_casos}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2 text-sm text-foreground">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 rounded-full ${archivado ? 'bg-muted-foreground' : 'bg-success'}`}
                    />
                    {archivado ? 'Archivado' : 'Activo'}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onAbrirPaciente(paciente, { homonimo })}
                  >
                    {etiquetaAccion}
                    <span className="sr-only"> {paciente.codigo}</span>
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {resultado.incompleta ? (
        <div className="p-4">
          <Callout tone="warning">
            La búsqueda es demasiado amplia y puede estar incompleta. Afina los datos para ver todas
            las coincidencias.
          </Callout>
        </div>
      ) : null}
      {hayHomonimos ? (
        <div className="p-4">
          <Callout tone="warning">Selecciona el paciente correcto</Callout>
        </div>
      ) : null}
    </div>
  );
}
