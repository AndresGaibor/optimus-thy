import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import { InferenciaSeleccionImagen } from '../pages/medico/inferencia/InferenciaSeleccionImagen';

function imagen(indice: number): ImagenCaso {
  return {
    id: `img-${indice}`,
    caso_id: 'caso-1',
    sha256: 'a'.repeat(64),
    formato: 'png',
    ancho: 300,
    alto: 300,
    tamano_bytes: 100,
    sin_metadatos_exif_dicom: true,
    creado_en: `2026-06-${String(indice).padStart(2, '0')}T10:00:00Z`,
    url: `/demo/eco-${indice}.png`,
    url_expira_en: 600,
  };
}

function MiniaturasConEstado({ imagenes }: { imagenes: ImagenCaso[] }) {
  const [seleccionada, setSeleccionada] = useState<string | null>(imagenes[0]?.id ?? null);
  return (
    <InferenciaSeleccionImagen
      imagenes={imagenes}
      cargando={false}
      error={null}
      seleccionadaId={seleccionada}
      onSeleccionar={(id) => {
        if (id !== null) setSeleccionada(id);
      }}
      onAbrirSubida={vi.fn()}
      onReintentar={vi.fn()}
      onRefrescar={vi.fn(async () => {})}
      subidaBloqueada={false}
      seleccionBloqueada={false}
    />
  );
}

describe('navegación de miniaturas P05', () => {
  let scrollIntoView: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    vi.restoreAllMocks();
  });

  it('con una sola ecografía no muestra franja ni controles redundantes', () => {
    render(<MiniaturasConEstado imagenes={[imagen(1)]} />);
    expect(
      screen.queryByRole('group', { name: 'Navegación de ecografías' }),
    ).not.toBeInTheDocument();
  });

  it.each([3, 10, 20, 30])(
    'permite llegar a primera, última y cualquier posición con %i ecografías',
    async (total) => {
      const user = userEvent.setup();
      const imagenes = Array.from({ length: total }, (_, posicion) => imagen(posicion + 1));
      render(<MiniaturasConEstado imagenes={imagenes} />);

      const grupo = screen.getByRole('group', { name: 'Navegación de ecografías' });
      expect(grupo).toHaveTextContent(`Ecografía 1 de ${total}`);
      await user.click(screen.getByRole('button', { name: 'Última' }));
      expect(grupo).toHaveTextContent(`Ecografía ${total} de ${total}`);
      expect(
        screen.getByRole('button', { name: `Seleccionar ecografía ${total}` }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(scrollIntoView).toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: 'Primera' }));
      expect(grupo).toHaveTextContent(`Ecografía 1 de ${total}`);
      await user.selectOptions(
        screen.getByLabelText('Ir a ecografía'),
        `img-${Math.min(10, total)}`,
      );
      expect(grupo).toHaveTextContent(`Ecografía ${Math.min(10, total)} de ${total}`);
      await user.click(screen.getByRole('button', { name: 'Ecografía anterior' }));
      expect(grupo).toHaveTextContent(
        `Ecografía ${Math.max(1, Math.min(10, total) - 1)} de ${total}`,
      );
    },
  );
});
