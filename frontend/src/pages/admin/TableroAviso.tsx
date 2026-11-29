import { Callout } from '../../design-system';
import type { TableroAdministrador } from '../../api/tablero';

const NOMBRES = {
  base_datos: 'Base de datos',
  servicio_ia: 'Servicio de IA',
  almacenamiento: 'Almacenamiento',
} as const;

/** Aviso derivado únicamente del estado real de los servicios. */
export function TableroAviso({ servicios }: { servicios: TableroAdministrador['servicios'] }) {
  if (servicios.length === 0) return null;

  const caidos = servicios.filter((servicio) => servicio.estado === 'caido');
  if (caidos.length > 0) {
    return (
      <Callout tone="danger" title={caidos.length === 1 ? 'Servicio caído' : 'Servicios caídos'}>
        <p>
          {caidos.map((servicio) => NOMBRES[servicio.nombre]).join(', ')}{' '}
          {caidos.length === 1 ? 'está caído.' : 'están caídos.'}
        </p>
      </Callout>
    );
  }

  const degradados = servicios.filter((servicio) => servicio.estado === 'degradado');
  if (degradados.length === 0) return null;
  return (
    <Callout
      tone="warning"
      title={degradados.length === 1 ? 'Servicio degradado' : 'Servicios degradados'}
    >
      <p>
        {degradados.map((servicio) => NOMBRES[servicio.nombre]).join(', ')}{' '}
        {degradados.length === 1 ? 'funciona con limitaciones.' : 'funcionan con limitaciones.'}
      </p>
    </Callout>
  );
}
