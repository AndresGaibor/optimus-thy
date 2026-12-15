import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import { GaleriaImagenes } from '../pages/medico/GaleriaImagenes';

function imagen(id: string, cambios: Partial<ImagenCaso> = {}): ImagenCaso {
  return {
    id,
    caso_id: 'caso-demo',
    sha256: id.repeat(64).slice(0, 64),
    formato: 'png',
    ancho: 320,
    alto: 240,
    tamano_bytes: 2048,
    sin_metadatos_exif_dicom: true,
    creado_en: '2026-05-10T09:00:00Z',
    url: `https://storage.local/${id}.png`,
    url_expira_en: 600,
    ...cambios,
  };
}

const IMAGENES = [imagen('primera'), imagen('segunda', { formato: 'jpeg', ancho: 640, alto: 480 })];

function montar(imagenes = IMAGENES) {
  return render(
    <GaleriaImagenes
      imagenes={imagenes}
      analizando={null}
      puedeAnalizar
      motivoNoAnalizar={null}
      onAnalizar={vi.fn()}
    />,
  );
}

describe('galería integrada del caso', () => {
  it('abre exactamente la miniatura elegida y usa un único diálogo', async () => {
    const user = userEvent.setup();
    montar();

    await user.click(screen.getByRole('button', { name: 'Abrir visor de la ecografía 2' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Gestionar ecografías' });
    expect(within(dialogo).getByText('Ecografía 2 de 2')).toBeInTheDocument();
    expect(within(dialogo).getAllByText('640 × 480 px').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('restaura el foco en la tarjeta correspondiente al cerrar', async () => {
    const user = userEvent.setup();
    montar();
    const disparador = screen.getByRole('button', { name: 'Abrir visor de la ecografía 1' });

    await user.click(disparador);
    const dialogo = await screen.findByRole('dialog', { name: 'Gestionar ecografías' });
    await user.click(within(dialogo).getByRole('button', { name: 'Ecografía 2' }));
    expect(within(dialogo).getByText('Ecografía 2 de 2')).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Cerrar ventana del visor' }));

    await waitFor(() => expect(disparador).toHaveFocus());
  });

  it('conserva la selección si su id sigue disponible y avisa si desaparece', async () => {
    const user = userEvent.setup();
    const { rerender } = montar();
    await user.click(screen.getByRole('button', { name: 'Abrir visor de la ecografía 2' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Gestionar ecografías' });
    expect(within(dialogo).getByText('Ecografía 2 de 2')).toBeInTheDocument();

    rerender(
      <GaleriaImagenes
        imagenes={[IMAGENES[0]!]}
        analizando={null}
        puedeAnalizar
        motivoNoAnalizar={null}
        onAnalizar={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Gestionar ecografías' })).toHaveTextContent(
        'Ecografía 1 de 1',
      );
    });
    expect(screen.getByText(/La imagen seleccionada ya no está disponible/i)).toBeInTheDocument();
  });

  it('muestra una alternativa visible si falla una miniatura', () => {
    const { container } = montar();
    const miniatura = container.querySelector('img');
    expect(miniatura).not.toBeNull();
    fireEvent.error(miniatura!);

    expect(screen.getByText('Sin vista previa')).toBeInTheDocument();
  });

  it('explica el bloqueo real sin atribuirlo siempre al consentimiento', () => {
    render(
      <GaleriaImagenes
        imagenes={IMAGENES}
        analizando={null}
        puedeAnalizar={false}
        motivoNoAnalizar="El estado de una inferencia no se pudo confirmar."
        onAnalizar={vi.fn()}
      />,
    );

    expect(
      screen.getByText('El estado de una inferencia no se pudo confirmar.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Falta un consentimiento/i)).not.toBeInTheDocument();
  });
});
