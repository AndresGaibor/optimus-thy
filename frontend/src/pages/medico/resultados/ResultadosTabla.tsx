import { Download, FileText } from 'lucide-react';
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
  idCorto,
  partesFechaHora,
} from '../resultadosFormato';

interface ResultadosTablaProps {
  resultados: ResultadoGuardado[];
  descargandoId: string | null;
  onDescargar: (resultado: ResultadoGuardado) => void;
  onConclusion: (resultado: ResultadoGuardado) => void;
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
  return (
    <Table caption="Resultados guardados">
      <TableHeader>
        <TableRow>
          <TableHead>Paciente y caso</TableHead>
          <TableHead>Fecha de inferencia</TableHead>
          <TableHead>Predicción del modelo</TableHead>
          <TableHead>Confianza informada</TableHead>
          <TableHead>Modelo y versión</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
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
                    className="text-small text-primary hover:underline"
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
                <Badge tone={prediccion.tono}>{prediccion.texto}</Badge>
              </TableCell>
              <TableCell className="py-2 tabular-nums">
                {formatearConfianza(fila.confianza)}
              </TableCell>
              <TableCell className="py-2">
                <div className="flex flex-col">
                  <span>{fila.modelo.nombre}</span>
                  <span className="text-small text-muted-foreground">{fila.modelo.version}</span>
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
                      aria-label={`Ver resultado de ${fila.paciente_codigo}, inferencia ${idCorto(fila.id)}`}
                    >
                      Ver resultado
                    </Link>
                  </Button>
                  <ActionsMenu
                    label={`Acciones de la inferencia ${idCorto(fila.id)}`}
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
                        label: 'Conclusión médica',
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
