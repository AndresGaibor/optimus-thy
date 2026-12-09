import { ArrowDown, ArrowUp, Download, FileText } from 'lucide-react';
import { useState } from 'react';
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
import {
  clasificarResultado,
  formatearConfianza,
  formatearProbabilidad,
  formatearVersion,
  partesFechaHora,
  probabilidadMaxima,
} from '../resultadosFormato';

interface ResultadosTablaProps {
  resultados: ResultadoGuardado[];
  descargandoId: string | null;
  onDescargar: (resultado: ResultadoGuardado) => void;
  onConclusion: (resultado: ResultadoGuardado) => void;
}

function resumenNodulos(resultado: ResultadoGuardado): string {
  if (resultado.nodulos.length === 0) {
    return resultado.resultado === 'sin_nodulo' ? 'Sin nódulo detectado' : 'Sin detalle por nódulo';
  }
  const cantidad =
    resultado.nodulos.length === 1 ? '1 nódulo' : `${resultado.nodulos.length} nódulos`;
  const maxima = probabilidadMaxima(resultado.nodulos.map((nodulo) => nodulo.probabilidad_maligno));
  return maxima === null
    ? cantidad
    : `${cantidad} · Punt. de malignidad máx. ${formatearProbabilidad(maxima)}`;
}

function destinoResultado(resultado: ResultadoGuardado): string {
  const parametros = new URLSearchParams({
    tab: 'resultados',
    inferencia: resultado.id,
  });
  return `/medico/casos/${encodeURIComponent(resultado.caso_id)}?${parametros.toString()}`;
}

/** Tabla institucional; paciente y caso conservan el acceso al caso. */
export function ResultadosTabla({
  resultados,
  descargandoId,
  onDescargar,
  onConclusion,
}: ResultadosTablaProps) {
  const [direccion, setDireccion] = useState<'asc' | 'desc'>('desc');
  const ordenados = [...resultados].sort((uno, otro) => {
    const a = new Date(uno.creado_en).getTime();
    const b = new Date(otro.creado_en).getTime();
    const diferencia = (Number.isNaN(a) ? 0 : a) - (Number.isNaN(b) ? 0 : b);
    return direccion === 'asc' ? diferencia : -diferencia;
  });

  return (
    <Table caption="Resultados guardados">
      <TableHeader>
        <TableRow>
          <TableHead>Paciente y caso</TableHead>
          <TableHead aria-sort={direccion === 'asc' ? 'ascending' : 'descending'}>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 gap-1"
              onClick={() => setDireccion((valor) => (valor === 'asc' ? 'desc' : 'asc'))}
              aria-label="Ordenar por fecha"
            >
              Fecha
              {direccion === 'asc' ? (
                <ArrowUp aria-hidden className="size-3.5" />
              ) : (
                <ArrowDown aria-hidden className="size-3.5" />
              )}
            </Button>
          </TableHead>
          <TableHead>Predicción de IA</TableHead>
          <TableHead>Puntuación del modelo</TableHead>
          <TableHead>Revisión médica</TableHead>
          <TableHead>Modelo y versión</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ordenados.map((fila) => {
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
                  <span>{fecha.fecha}</span>
                  <span className="text-small text-muted-foreground">{fecha.hora}</span>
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
              <TableCell className="py-2 tabular-nums">
                {formatearConfianza(fila.confianza)}
              </TableCell>
              <TableCell className="py-2">
                <span
                  className={fila.revisada === false ? 'text-warning' : 'text-muted-foreground'}
                >
                  {fila.revisada === true
                    ? 'Revisada'
                    : fila.revisada === false
                      ? 'Pendiente'
                      : 'Sin verificar'}
                </span>
              </TableCell>
              <TableCell className="py-2">
                <div className="flex flex-col">
                  <span>{fila.modelo.nombre}</span>
                  <span className="text-small text-muted-foreground">
                    {formatearVersion(fila.modelo.version)}
                  </span>
                </div>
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
                      aria-label={`Ver resultado de ${fila.paciente_codigo} del ${fecha.fecha}`}
                    >
                      Ver resultado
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
