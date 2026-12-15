import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import { ResultadoArtefactos } from '../pages/medico/resultados/ResultadoArtefactos';

const IMAGEN: ImagenCaso = {
  id: 'imagen-1',
  caso_id: 'caso-1',
  sha256: 'a'.repeat(64),
  formato: 'png',
  ancho: 300,
  alto: 300,
  tamano_bytes: 2048,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-06-10T14:00:00Z',
  url: 'https://almacenamiento.local/original.png',
  url_expira_en: 600,
};

const INFERENCIA: Inferencia = {
  id: 'inferencia-1',
  imagen_id: 'imagen-1',
  modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
  resultado: 'maligno',
  confianza: 0.87,
  revisada: false,
  tiempo_ms: 1200,
  ancho: 300,
  alto: 300,
  version_contrato: '1.1',
  huella_modelos: 'huella',
  umbrales: { max_nodulos: 3 },
  creado_en: '2026-06-10T14:30:00Z',
  nodulos: [],
};

function crearNodulo(indice: number): NoduloInferencia {
  return {
    indice,
    clase: 'maligno',
    confianza: 0.8,
    probabilidad_benigno: 0.2,
    probabilidad_maligno: 0.8,
    caja: { x: 10, y: 10, w: 80, h: 80 },
    region_analizada: null,
    pixeles_mascara: 1200,
    artefactos: {
      mascara_url: `https://almacenamiento.local/mascara-${indice}.png`,
      mgac_url: `https://almacenamiento.local/mgac-${indice}.png`,
      xml_url: null,
      superposicion_url: `https://almacenamiento.local/superposicion-${indice}.png`,
    },
  };
}

const NODULO_1 = crearNodulo(1);
const NODULO_2 = crearNodulo(2);

describe('ResultadoArtefactos', () => {
  it('reintenta el original solo con el refresco de imágenes', async () => {
    const user = userEvent.setup();
    const onRefrescar = vi.fn(async () => {});
    const onRefrescarImagenes = vi.fn(async () => {});
    render(
      <ResultadoArtefactos
        inferencia={INFERENCIA}
        imagen={IMAGEN}
        nodulo={NODULO_1}
        onRefrescar={onRefrescar}
        onRefrescarImagenes={onRefrescarImagenes}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Vista de la ecografía'), 'original');
    fireEvent.error(
      screen.getByRole('img', { name: 'Recurso original (sin anotaciones) de la inferencia' }),
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(onRefrescarImagenes).toHaveBeenCalledTimes(1));
    expect(onRefrescar).not.toHaveBeenCalled();

    fireEvent.error(
      screen.getByRole('img', { name: 'Recurso original (sin anotaciones) de la inferencia' }),
    );
    const reintentar = await screen.findByRole('button', { name: 'Reintentar' });
    await waitFor(() => expect(reintentar).toBeEnabled());
    await user.click(reintentar);

    await waitFor(() => expect(onRefrescarImagenes).toHaveBeenCalledTimes(2));
    expect(onRefrescar).not.toHaveBeenCalled();
  });

  it('reintenta la máscara solo con el refresco de resultados', async () => {
    const user = userEvent.setup();
    const onRefrescar = vi.fn(async () => {});
    const onRefrescarImagenes = vi.fn(async () => {});
    render(
      <ResultadoArtefactos
        inferencia={INFERENCIA}
        imagen={IMAGEN}
        nodulo={NODULO_1}
        onRefrescar={onRefrescar}
        onRefrescarImagenes={onRefrescarImagenes}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Vista de la ecografía'), 'mascara');
    fireEvent.error(
      screen.getByRole('img', { name: 'Recurso máscara de segmentación de la inferencia' }),
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(onRefrescar).toHaveBeenCalledTimes(1));
    expect(onRefrescarImagenes).not.toHaveBeenCalled();
  });

  it('usa el refresco de resultados para el original si no hay refresco de imágenes', async () => {
    const user = userEvent.setup();
    const onRefrescar = vi.fn(async () => {});
    render(
      <ResultadoArtefactos
        inferencia={INFERENCIA}
        imagen={IMAGEN}
        nodulo={null}
        onRefrescar={onRefrescar}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Vista de la ecografía'), 'original');
    fireEvent.error(
      screen.getByRole('img', { name: 'Recurso original (sin anotaciones) de la inferencia' }),
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(onRefrescar).toHaveBeenCalledTimes(1));
  });

  it('descarta el error anterior al cambiar de nódulo', async () => {
    const user = userEvent.setup();
    const onRefrescar = vi.fn(async () => {});
    const onRefrescarImagenes = vi.fn(async () => {});
    const { rerender } = render(
      <ResultadoArtefactos
        inferencia={INFERENCIA}
        imagen={IMAGEN}
        nodulo={NODULO_1}
        onRefrescar={onRefrescar}
        onRefrescarImagenes={onRefrescarImagenes}
      />,
    );

    await user.selectOptions(screen.getByLabelText('Vista de la ecografía'), 'mascara');
    fireEvent.error(
      screen.getByRole('img', { name: 'Recurso máscara de segmentación de la inferencia' }),
    );
    expect(screen.getByText(/No se pudo cargar la imagen/)).toBeInTheDocument();

    rerender(
      <ResultadoArtefactos
        inferencia={INFERENCIA}
        imagen={IMAGEN}
        nodulo={NODULO_2}
        onRefrescar={onRefrescar}
        onRefrescarImagenes={onRefrescarImagenes}
      />,
    );

    await waitFor(() =>
      expect(screen.queryByText(/No se pudo cargar la imagen/)).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole('img', { name: 'Recurso máscara de segmentación de la inferencia' }),
    ).toHaveAttribute('src', NODULO_2.artefactos.mascara_url);
  });
});
