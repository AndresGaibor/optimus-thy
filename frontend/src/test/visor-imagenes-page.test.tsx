import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import { AbrirVisor } from '../pages/medico/visor/AbrirVisor';
import { DialogoVisor } from '../pages/medico/visor/DialogoVisor';

function crearImagen(id: string, cambios: Partial<ImagenCaso> = {}): ImagenCaso {
  return {
    id,
    caso_id: 'caso-demo',
    sha256: 'a'.repeat(64),
    formato: 'png',
    ancho: 314,
    alto: 402,
    tamano_bytes: 2048,
    sin_metadatos_exif_dicom: true,
    creado_en: '2026-05-10T09:00:00Z',
    url: `https://storage.local/${id}.png`,
    url_expira_en: 600,
    ...cambios,
  };
}

const IMAGENES = [
  crearImagen('img-1'),
  crearImagen('img-2', { formato: 'jpeg', ancho: 640, alto: 480 }),
];

async function abrirVisor() {
  const user = userEvent.setup();
  render(<AbrirVisor imagenes={IMAGENES} />);
  await user.click(screen.getByRole('button', { name: 'Gestionar ecografías' }));
  const dialogo = await screen.findByRole('dialog', { name: 'Visor de ecografías' });
  return { user, dialogo };
}

describe('visor de imágenes del caso', () => {
  it('abre la primera imagen y permite acercar y ajustar a ventana', async () => {
    const { user, dialogo } = await abrirVisor();

    const herramientas = within(dialogo).getByRole('toolbar', { name: 'Herramientas del visor' });
    expect(within(dialogo).getByText('Ecografía 1 de 2')).toBeInTheDocument();
    expect(within(herramientas).getByText('100 %')).toBeInTheDocument();

    await user.click(within(herramientas).getByRole('button', { name: 'Acercar imagen' }));
    expect(within(herramientas).getByText('125 %')).toBeInTheDocument();

    await user.click(within(herramientas).getByRole('button', { name: 'Ajustar a ventana' }));
    expect(within(herramientas).getByText('100 %')).toBeInTheDocument();
    expect(within(dialogo).getByText('Ajustada a ventana · Solo lectura')).toBeInTheDocument();
  });

  it('navega a la imagen siguiente y vuelve a la anterior', async () => {
    const { user, dialogo } = await abrirVisor();

    expect(within(dialogo).getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await user.click(within(dialogo).getByRole('button', { name: 'Siguiente' }));

    expect(within(dialogo).getByText('Ecografía 2 de 2')).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    expect(within(dialogo).getAllByText('640 × 480 px').length).toBeGreaterThan(0);

    await user.click(within(dialogo).getByRole('button', { name: 'Anterior' }));
    expect(within(dialogo).getByText('Ecografía 1 de 2')).toBeInTheDocument();
  });

  it('limita la ampliación entre 50 y 200 por ciento', async () => {
    const { user, dialogo } = await abrirVisor();
    const acercar = within(dialogo).getByRole('button', { name: 'Acercar imagen' });
    const alejar = within(dialogo).getByRole('button', { name: 'Alejar imagen' });

    for (let i = 0; i < 4; i += 1) await user.click(acercar);
    expect(acercar).toBeDisabled();
    expect(within(dialogo).getByText('200 %', { selector: 'span' })).toBeInTheDocument();

    for (let i = 0; i < 6; i += 1) await user.click(alejar);
    expect(alejar).toBeDisabled();
    expect(within(dialogo).getByText('50 %', { selector: 'span' })).toBeInTheDocument();
  });

  it('muestra metadatos completos y descarga de la imagen visible', async () => {
    const { user, dialogo } = await abrirVisor();

    expect(within(dialogo).getByText('Formato')).toBeInTheDocument();
    expect(within(dialogo).getByText('PNG')).toBeInTheDocument();
    expect(within(dialogo).getByText('Dimensiones')).toBeInTheDocument();
    expect(within(dialogo).getAllByText('314 × 402 px').length).toBeGreaterThan(0);
    expect(within(dialogo).getByText('Tamaño del archivo')).toBeInTheDocument();
    expect(within(dialogo).getByText('2 kB')).toBeInTheDocument();
    expect(within(dialogo).getByText('aaaaaaaaaaaa…')).toBeInTheDocument();
    expect(within(dialogo).getByText('Metadatos EXIF/DICOM eliminados')).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Ver SHA-256 completo' }));
    expect(within(dialogo).getByText('a'.repeat(64))).toBeInTheDocument();

    const descarga = within(dialogo).getByRole('link', { name: 'Descargar imagen' });
    expect(descarga).toHaveAttribute('href', 'https://storage.local/img-1.png');
    expect(descarga).toHaveAttribute('download', 'ecografia-img-1.png');
  });

  it('aplica brillo y contraste solo a la vista y conserva el archivo original', async () => {
    const { dialogo } = await abrirVisor();
    const vista = within(dialogo).getByRole('img', { name: /^Ecografía PNG/ });

    expect(vista.style.filter).toBe('brightness(100%) contrast(100%)');

    fireEvent.change(within(dialogo).getByLabelText(/Brillo/), { target: { value: '120' } });
    fireEvent.change(within(dialogo).getByLabelText(/Contraste/), { target: { value: '90' } });

    expect(vista.style.filter).toBe('brightness(120%) contrast(90%)');
    expect(vista).toHaveAttribute('src', 'https://storage.local/img-1.png');
  });

  it('reinicia los ajustes al cambiar de imagen', async () => {
    const { user, dialogo } = await abrirVisor();
    await user.click(within(dialogo).getByRole('button', { name: 'Acercar imagen' }));
    fireEvent.change(within(dialogo).getByLabelText(/Brillo/), { target: { value: '130' } });

    await user.click(within(dialogo).getByRole('button', { name: 'Siguiente' }));

    const vista = within(dialogo).getByRole('img', { name: /^Ecografía JPEG/ });
    expect(vista.style.filter).toBe('brightness(100%) contrast(100%)');
    const herramientas = within(dialogo).getByRole('toolbar', { name: 'Herramientas del visor' });
    expect(within(herramientas).getByText('100 %')).toBeInTheDocument();
  });

  it('muestra el error de carga, reintenta y acepta una URL actualizada', async () => {
    const user = userEvent.setup();
    let nuevas = IMAGENES;
    const refrescar = vi.fn(async () => {
      nuevas = [crearImagen('img-1', { url: 'https://storage.local/nueva.png' }), IMAGENES[1]!];
    });

    function Harness() {
      const [imagenes, setImagenes] = useState(IMAGENES);
      return (
        <DialogoVisor
          imagenes={imagenes}
          imagenId="img-1"
          abierto
          onOpenChange={() => undefined}
          onImagenChange={() => undefined}
          onRefrescarImagenes={async () => {
            await refrescar();
            setImagenes(nuevas);
          }}
        />
      );
    }

    render(<Harness />);
    const dialogo = await screen.findByRole('dialog', { name: 'Visor de ecografías' });
    fireEvent.error(within(dialogo).getByRole('img'));

    expect(within(dialogo).getByRole('alert')).toHaveTextContent('No se pudo cargar la imagen');
    await user.click(within(dialogo).getByRole('button', { name: 'Reintentar' }));

    expect(within(dialogo).getByRole('img')).toHaveAttribute(
      'src',
      'https://storage.local/nueva.png',
    );
  });
});
