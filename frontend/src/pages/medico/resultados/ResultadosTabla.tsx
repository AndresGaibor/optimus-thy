import { ArrowDown, ArrowUp, Download, FileText } from 'lucide-react';

import { Link } from 'react-router-dom';
import {
  ActionsMenu,
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import type { ResultadoGuardado } from '../../../api/resultados';
import { clasificarResultado, formatearVersion, partesFechaHora } from '../resultadosFormato';

interface ResultadosTablaProps {
  resultados: ResultadoGuardado[];
  descargandoId: string | null;
  onDescargar: (resultado: ResultadoGuardado) => void;
  onConclusion: (resultado: ResultadoGuardado) => void;
  orden: 'creado_en' | 'resultado' | 'revisada' | 'paciente';
  direccion: 'asc' | 'desc';
  onOrden: (orden: 'creado_en' | 'resultado' | 'revisada' | 'paciente') => void;
}

function resumenNodulos(resultado: ResultadoGuardado): string {
  if (resultado.nodulos.length === 0) return '0 nódulos';
  const cantidad =
    resultado.nodulos.length === 1 ? '1 nódulo' : `${resultado.nodulos.length} nódulos`;
  return cantidad;
}

function destinoResultado(resultado: ResultadoGuardado): string {
  const parametros = new URLSearchParams({
    tab: 'resultados',
    inferencia: resultado.id,
  });
  return `/medico/casos/${encodeURIComponent(resultado.caso_id)}?${parametros.toString()}`;
}

/**
 * ## Cuándo usarlo
 * Para mostrar resultados institucionales ya ordenados por el servidor.
 * ## Cuándo no usarlo
 * No ordena una página local ni presenta la predicción como diagnóstico.
 * ## Anatomía
 * Paciente/caso, fecha y modelo, clasificación, revisión y acciones exactas.
 * ## Accesibilidad
 * Encabezados ordenables exponen aria-sort y tienen botones uniformes.
 * ## Responsive
 * La tabla conserva el desplazamiento horizontal del componente compartido.
 */
export function ResultadosTabla({
  resultados,
  descargandoId,
  onDescargar,
  onConclusion,
  orden,
  direccion,
  onOrden,
}: ResultadosTablaProps) {
  const ordenar = (clave: ResultadosTablaProps['orden'], texto: string) => (
    <TableHead
      aria-sort={orden === clave ? (direccion === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 gap-1"
        onClick={() => onOrden(clave)}
        aria-label={`Ordenar por ${texto}`}
      >
        {texto}
        {orden === clave ? (
          direccion === 'asc' ? (
            <ArrowUp aria-hidden className="size-3.5" />
          ) : (
            <ArrowDown aria-hidden className="size-3.5" />
          )
        ) : null}
      </Button>
    </TableHead>
  );

  return (
    <Table caption="Resultados guardados">
      <TableHeader>
        <TableRow>
          {ordenar('paciente', 'Paciente / caso')}
          {ordenar('creado_en', 'Fecha')}
          {ordenar('resultado', 'Clasificación de IA')}
          {ordenar('revisada', 'Revisión médica')}
          <TableHead className="text-right">Acción</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {resultados.map((fila) => {
          const prediccion = clasificarResultado(fila.resultado);
          const fecha = partesFechaHora(fila.creado_en);
          const ocupado = descargandoId !== null;
          return (
            <TableRow key={fila.id} className="h-14">
              <TableCell className="py-2">
                <div className="flex flex-col">
                  <span className="font-medium text-foreground">{fila.paciente_codigo}</span>
                  <Link
                    to={`/medico/casos/${encodeURIComponent(fila.caso_id)}`}
                    className="inline-flex min-h-7 items-center text-small text-primary hover:underline"
                  >
                    {fila.caso_codigo}
                  </Link>
                </div>
              </TableCell>
              <TableCell className="py-2">
                <div className="flex flex-col">
                  <span>{fecha.completa}</span>
                  <span className="text-small text-muted-foreground">
                    {fila.modelo.nombre} · {formatearVersion(fila.modelo.version)}
                  </span>
                </div>
              </TableCell>
              <TableCell className="py-2">
                <div className="flex flex-col">
                  <Badge tone={prediccion.tono} className="self-start">
                    {prediccion.texto}
                  </Badge>
                  <span className="text-small text-muted-foreground">{resumenNodulos(fila)}</span>
                </div>
              </TableCell>

              <TableCell className="py-2">
                <span
                  className={fila.revisada === false ? 'text-warning' : 'text-muted-foreground'}
                >
                  {fila.revisada === true
                    ? 'Revisada'
                    : fila.revisada === false
                      ? 'Pendiente de revisión'
                      : 'Sin verificar'}
                </span>
              </TableCell>

              <TableCell className="py-2">
                <div className="flex items-center justify-end gap-1">
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="whitespace-nowrap text-primary hover:text-primary"
                  >
                    <Link
                      to={destinoResultado(fila)}
                      aria-label={`Abrir resultado de ${fila.paciente_codigo} del ${fecha.fecha}`}
                    >
                      Abrir resultado
                    </Link>
                  </Button>
                  <ActionsMenu
                    label={`Acciones del resultado de ${fila.paciente_codigo} del ${fecha.fecha}`}
                    busy={descargandoId === fila.id}
                    items={[
                      {
                        label: 'Descargar reporte PDF',
                        accessibleLabel: `Descargar reporte PDF de ${fila.paciente_codigo}`,
                        icon: Download,
                        disabled: ocupado,
                        title: ocupado ? 'Espera a que termine la descarga actual.' : undefined,
                        onSelect: () => onDescargar(fila),
                      },
                      {
                        label: fila.revisada === true ? 'Ver conclusión' : 'Conclusión médica',
                        accessibleLabel: `Abrir conclusión médica de ${fila.paciente_codigo}`,
                        icon: FileText,
                        onSelect: () => onConclusion(fila),
                      },
                    ]}
                  />
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
