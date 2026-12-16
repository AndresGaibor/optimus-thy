import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import { ResultadoArtefactos } from '../pages/medico/resultados/ResultadoArtefactos';

const IMAGEN: ImagenCaso = {
  id: 'img-visual',
  caso_id: 'caso-visual',
  sha256: 'a'.repeat(64),
  formato: 'svg',
  ancho: 300,
  alto: 300,
  tamano_bytes: 2048,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-06-10T14:00:00Z',
  url: 'https://almacenamiento.local/original.svg',
  url_expira_en: 600,
};

function nodulo(
  indice: number,
  caja: NoduloInferencia['caja'] = { x: 10, y: 10, w: 80, h: 80 },
  conArtefactos = false,
): NoduloInferencia {
  return {
    indice,
    clase: 'benigno',
    confianza: 0.8,
    probabilidad_benigno: 0.8,
    probabilidad_maligno: 0.2,
    caja,
    region_analizada: null,
    pixeles_mascara: 1200,
    artefactos: {
      mascara_url: conArtefactos ? `https://almacenamiento.local/mascara-${indice}.svg` : null,
      mgac_url: conArtefactos ? `https://almacenamiento.local/mgac-${indice}.svg` : null,
      xml_url: null,
      superposicion_url: conArtefactos
        ? `https://almacenamiento.local/superposicion-${indice}.svg`
        : null,
    },
  };
}

function inferencia(nodulos: NoduloInferencia[], cambios: Partial<Inferencia> = {}): Inferencia {
  return {
    id: 'inf-visual',
    imagen_id: IMAGEN.id,
    modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
    resultado: 'benigno',
    confianza: 0.8,
    revisada: false,
    tiempo_ms: 1200,
    ancho: 300,
    alto: 300,
    version_contrato: '1.1',
    huella_modelos: 'huella',
    umbrales: { max_nodulos: 3 },
    creado_en: '2026-06-10T14:30:00Z',
    nodulos,
    ...cambios,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('visor clínico P02.2', () => {
  it('solo con Original disponible muestra texto sin disponibilidad permanente', () => {
    const noduloUnico = nodulo(1, { x: null, y: null, w: null, h: null });
    render(
      <ResultadoArtefactos
        inferencia={inferencia([noduloUnico])}
        imagen={IMAGEN}
        nodulo={noduloUnico}
        nodulos={[noduloUnico]}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    expect(screen.queryByLabelText('Vista de la ecografía')).not.toBeInTheDocument();
    expect(screen.getByText('Original')).toBeInTheDocument();
    expect(screen.queryByText(/No se puede verificar/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Otras vistas no disponibles' })).toBeNull();
  });

  it('sin imagen original muestra error explícito y nunca sustituye otro recurso', () => {
    const noduloUnico = nodulo(1);
    render(
      <ResultadoArtefactos
        inferencia={inferencia([noduloUnico])}
        imagen={{ ...IMAGEN, url: '' }}
        nodulo={noduloUnico}
        nodulos={[noduloUnico]}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    expect(
      screen.getByText('La imagen original no está disponible para este análisis.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Sin vistas disponibles')).toBeInTheDocument();
  });

  it('al cambiar de nódulo sin artefacto vuelve a Original y anuncia la transición una vez', async () => {
    const conArtefactos = nodulo(1, undefined, true);
    const sinArtefactos = nodulo(2);
    const inf = inferencia([conArtefactos, sinArtefactos]);
    const { rerender } = render(
      <ResultadoArtefactos
        inferencia={inf}
        imagen={IMAGEN}
        nodulo={conArtefactos}
        nodulos={[conArtefactos, sinArtefactos]}
        indiceSeleccionado={1}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByRole('button', { name: 'Superposición' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    rerender(
      <ResultadoArtefactos
        inferencia={inf}
        imagen={IMAGEN}
        nodulo={sinArtefactos}
        nodulos={[conArtefactos, sinArtefactos]}
        indiceSeleccionado={2}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByRole('button', { name: 'Original' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const aviso = screen.getByText(
      'La vista seleccionada ya no está disponible. Se muestra la imagen original.',
    );
    expect(aviso).toHaveAttribute('role', 'status');
  });

  it('oculta Hallazgos si la geometría no es compatible y explica el motivo', () => {
    const fuera = nodulo(1, { x: 290, y: 10, w: 80, h: 80 });
    render(
      <ResultadoArtefactos
        inferencia={inferencia([fuera])}
        imagen={IMAGEN}
        nodulo={fuera}
        nodulos={[fuera]}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByText('Original')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hallazgos de IA' })).not.toBeInTheDocument();
    expect(screen.queryByText(/No se puede verificar/)).not.toBeInTheDocument();
  });

  it.each([
    [403, 'No tienes permiso para ver esta imagen o el enlace expiró.'],
    [410, 'La imagen original ya no está disponible para este análisis.'],
    [500, 'No se pudo cargar la imagen. Revisa la conexión e inténtalo de nuevo.'],
  ])('distingue el error de carga HTTP %s', async (status, mensaje) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status })),
    );
    const unico = nodulo(1, { x: null, y: null, w: null, h: null });
    render(
      <ResultadoArtefactos
        inferencia={inferencia([unico])}
        imagen={IMAGEN}
        nodulo={unico}
        nodulos={[unico]}
        onRefrescar={vi.fn(async () => {})}
      />,
    );
    fireEvent.error(await screen.findByRole('img', { name: 'Ecografía original' }));
    await waitFor(() => expect(screen.getByText(mensaje)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('usa Superposición por defecto, ofrece Original y conserva las cajas solo en Hallazgos', async () => {
    const user = userEvent.setup();
    const unico = nodulo(1, undefined, true);
    render(
      <ResultadoArtefactos
        inferencia={inferencia([unico])}
        imagen={IMAGEN}
        nodulo={unico}
        nodulos={[unico]}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    const selector = screen.getByRole('group', { name: 'Vista de la ecografía' });
    expect(within(selector).getAllByRole('button')).toHaveLength(3);
    expect(within(selector).getByRole('button', { name: 'Original' })).toBeInTheDocument();
    expect(within(selector).getByRole('button', { name: 'Hallazgos de IA' })).toBeInTheDocument();
    expect(within(selector).getByRole('button', { name: 'Superposición' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('button', { name: 'Máscara' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contorno' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Las marcas forman parte de esta imagen generada por el modelo.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Mostrar cajas de detección')).not.toBeInTheDocument();
    const opacidad = screen.getByLabelText('Opacidad');
    expect(opacidad).toHaveAttribute('min', '0');
    expect(opacidad).toHaveAttribute('max', '100');
    expect(opacidad).toHaveValue('100');
    expect(screen.queryByRole('button', { name: 'Pantalla completa' })).not.toBeInTheDocument();
    fireEvent.change(opacidad, { target: { value: '0' } });
    expect(screen.getByText('0 %')).toBeInTheDocument();

    await user.click(within(selector).getByRole('button', { name: 'Original' }));
    expect(
      screen.getByText('Imagen original; sin marcas añadidas por este visor.'),
    ).toBeInTheDocument();

    await user.click(within(selector).getByRole('button', { name: 'Hallazgos de IA' }));
    expect(screen.getByLabelText('Mostrar cajas de detección')).toBeInTheDocument();
    expect(
      screen.getByText('Marcas del modelo; su ubicación no ha sido validada clínicamente.'),
    ).toBeInTheDocument();

    await user.click(within(selector).getByRole('button', { name: 'Superposición' }));
    expect(
      screen.getAllByText('Las marcas forman parte de esta imagen generada por el modelo.'),
    ).toHaveLength(1);
    expect(screen.queryByLabelText('Mostrar cajas de detección')).not.toBeInTheDocument();
  });

  it('ofrece pantalla completa nativa cuando el navegador la soporta', async () => {
    const solicitar = vi.fn(async () => undefined);
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: solicitar,
    });
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    const unico = nodulo(1, undefined, true);
    render(
      <ResultadoArtefactos
        inferencia={inferencia([unico])}
        imagen={IMAGEN}
        nodulo={unico}
        nodulos={[unico]}
        onRefrescar={vi.fn(async () => {})}
      />,
    );

    const boton = await screen.findByRole('button', { name: 'Pantalla completa' });
    fireEvent.click(boton);
    expect(solicitar).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen');
    Reflect.deleteProperty(document, 'fullscreenEnabled');
  });
});
