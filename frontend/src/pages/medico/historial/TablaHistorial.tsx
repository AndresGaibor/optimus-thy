import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import {
  clasificarResultado,
  formatearConfianza,
  idCorto,
  partesFechaHora,
} from '../resultadosFormato';
import type { FilaHistorial } from './compartidos';

interface TablaHistorialProps {
  filas: FilaHistorial[];
  /** En el historial de un caso no se repiten paciente ni caso en cada fila. */
  modo: 'institucional' | 'caso';
}

/**
 * Tabla de inferencias del historial.
 *
 * ## Cuándo usarlo
 * Bajo los filtros del historial cuando hay filas disponibles, en cualquiera de sus dos ámbitos.
 * ## Cuándo no usarlo
 * Para estados de carga, error o vacío; esos ocupan el contenido del panel.
 * ## Anatomía
 * Fecha y hora en dos líneas, paciente y caso enlazado, imagen abreviada, predicción, confianza,
 * modelo con versión y acción «Ver resultado»; en la variante por caso se omiten paciente y caso.
 * ## Accesibilidad
 * La tabla tiene nombre accesible; la imagen abreviada conserva un texto alternativo con el
 * identificador completo y el enlace de acción nombra la inferencia a la que lleva.
 * ## Responsive
 * La región de la tabla desplaza horizontalmente a 360 px sin desbordar la página; a 768 y 1366 px
 * ocupa el ancho disponible con filas de altura estable.
 */
export function TablaHistorial({ filas, modo }: TablaHistorialProps) {
  const institucional = modo === 'institucional';

  return (
    <Table caption="Historial de inferencias">
      <TableHeader>
        <TableRow>
          <TableHead>Fecha y hora</TableHead>
          {institucional ? <TableHead>Paciente y caso</TableHead> : null}
          <TableHead>Imagen</TableHead>
          <TableHead>Predicción del modelo</TableHead>
          <TableHead>Confianza informada</TableHead>
          <TableHead>Modelo y versión</TableHead>
          <TableHead>Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {filas.map((fila) => {
          const fecha = partesFechaHora(fila.creado_en);
          const clasificacion = clasificarResultado(fila.resultado);
          const version = /^v/i.test(fila.modelo.version)
            ? fila.modelo.version
            : `v${fila.modelo.version}`;
          return (
            <TableRow key={fila.id} className="h-14">
              <TableCell className="whitespace-nowrap">
                <span className="block">{fecha.fecha}</span>
                <span className="block text-small text-muted-foreground">{fecha.hora}</span>
              </TableCell>
              {institucional ? (
                <TableCell>
                  <span className="block font-medium">{fila.paciente_codigo ?? '—'}</span>
                  <Link
                    className="text-small underline underline-offset-4"
                    to={`/medico/casos/${encodeURIComponent(fila.caso_id)}`}
                  >
                    {fila.caso_codigo ?? 'Ver caso'}
                  </Link>
                </TableCell>
              ) : null}
              <TableCell>
                <span className="font-mono text-small" title={fila.imagen_id} aria-hidden="true">
                  {idCorto(fila.imagen_id)}
                </span>
                <span className="sr-only">Imagen completa: {fila.imagen_id}</span>
              </TableCell>
              <TableCell>
                <Badge tone={clasificacion.tono}>{clasificacion.texto}</Badge>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {formatearConfianza(fila.confianza)}
              </TableCell>
              <TableCell>
                <span className="block">{fila.modelo.nombre}</span>
                <span className="block text-small text-muted-foreground">{version}</span>
              </TableCell>
              <TableCell>
                <Button asChild variant="ghost" size="sm">
                  <Link
                    to={`/medico/casos/${encodeURIComponent(fila.caso_id)}?tab=resultados&inferencia=${encodeURIComponent(fila.id)}`}
                  >
                    Ver resultado
                  </Link>
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
