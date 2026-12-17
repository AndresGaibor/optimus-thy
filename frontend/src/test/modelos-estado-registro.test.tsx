import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ModelosEstadoRegistro } from '../pages/admin/ModelosEstadoRegistro';

describe('ModelosEstadoRegistro', () => {
  it('explica el motivo cuando el servicio de IA está degradado', () => {
    render(
      <ModelosEstadoRegistro
        activos={[]}
        servicioIA={{
          estado: 'degradado',
          detalle: 'No se puede inferir: detector (best_yolo.pt): falta el archivo de pesos.',
        }}
      />,
    );

    expect(screen.getByText('Degradado')).toBeInTheDocument();
    expect(
      screen.getByText('No se puede inferir: detector (best_yolo.pt): falta el archivo de pesos.'),
    ).toBeInTheDocument();
  });

  it('no muestra motivo cuando el servicio de IA está operativo', () => {
    render(<ModelosEstadoRegistro activos={[]} servicioIA={{ estado: 'ok' }} />);

    expect(screen.getByText('Operativo')).toBeInTheDocument();
    expect(screen.queryByText(/No se puede inferir/)).not.toBeInTheDocument();
  });
});
