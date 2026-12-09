import { Eye } from 'lucide-react';
import { Button } from '../../design-system/components/atoms/Button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system/components/atoms/Table';
import type { EventoAuditoria } from '../../api/auditoria';
import type { Usuario } from '../../api/usuarios';
import { fechaHora } from '../../lib/fecha';
import { etiquetaEvento, etiquetaRecurso } from './etiquetas-evento';

export interface AuditoriaTablaProps {
  eventos: EventoAuditoria[];
  usuarios: Map<string, Usuario>;
  onVerDetalle: (evento: EventoAuditoria) => void;
}

/**
 * Bitácora de solo lectura en una línea por evento; el detalle técnico se
 * inspecciona en el panel lateral, no dentro de la fila.
 */
export function AuditoriaTabla({ eventos, usuarios, onVerDetalle }: AuditoriaTablaProps) {
  return (
    <Table caption="Eventos de auditoría">
      <TableHeader>
        <TableRow>
          <TableHead className="w-44 whitespace-nowrap">Fecha y hora</TableHead>
          <TableHead className="w-64">Usuario</TableHead>
          <TableHead className="w-72">Evento</TableHead>
          <TableHead>Recurso</TableHead>
          <TableHead className="w-28 text-right">
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {eventos.map((evento) => {
          const etiqueta = etiquetaEvento(evento.accion);
          const fecha = fechaHora(evento.ocurrido_en) ?? '—';
          const usuario = evento.usuario_id
            ? (usuarios.get(evento.usuario_id)?.correo ?? evento.usuario_id)
            : '—';
          return (
            <TableRow key={evento.id}>
              <TableCell className="whitespace-nowrap tabular-nums">{fecha}</TableCell>
              <TableCell className="max-w-64 truncate">{usuario}</TableCell>
              <TableCell className="max-w-64 truncate font-medium text-foreground">
                {etiqueta.titulo}
              </TableCell>
              <TableCell className="max-w-64 truncate">
                <span title={evento.entidad_id ?? undefined}>
                  {etiquetaRecurso(evento.entidad)}
                  {evento.entidad_etiqueta
                    ? ` · ${evento.entidad_etiqueta}`
                    : evento.entidad_id
                      ? ` · ${evento.entidad_id.slice(0, 8)}`
                      : evento.recursos?.length
                        ? ` · ${evento.recursos.length} ${evento.recursos.length === 1 ? 'recurso' : 'recursos'}`
                        : ''}
                </span>
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Ver detalle de «${etiqueta.titulo}» del ${fecha}`}
                  onClick={() => onVerDetalle(evento)}
                >
                  <Eye aria-hidden="true" className="size-4" />
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
