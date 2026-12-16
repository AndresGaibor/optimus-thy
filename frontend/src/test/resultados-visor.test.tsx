import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import { ResultadoNodulo } from '../pages/medico/ResultadoNodulo';
import { formatearPuntuacion } from '../pages/medico/resultados/resultadoPuntuaciones';
import { ResultadoAmpliado } from '../pages/medico/resultados/ResultadoAmpliado';
import { ResultadoControles } from '../pages/medico/resultados/ResultadoControles';

const imagen: ImagenCaso = {
  id: 'imagen-demo',
  caso_id: 'caso-demo',
  url: 'https://storage.local/ecografia.png',
  formato: 'png',
  ancho: 314,
  alto: 402,
  creado_en: '2026-05-10T09:00:00Z',
  sha256: 'a'.repeat(64),
  tamano_bytes: 1024,
  sin_metadatos_exif_dicom: true,
  url_expira_en: 1893456000,
};

const nodulo: NoduloInferencia = {
  indice: 1,
  clase: 'benigno',
  confianza: 0.8,
  probabilidad_benigno: 0,
  probabilidad_maligno: 0,
  caja: { x: 20, y: 20, w: 60, h: 60 },
  region_analizada: { xmin: 0, ymin: 0, xmax: 100, ymax: 100 },
  pixeles_mascara: 120,
  artefactos: {
    mascara_url: null,
    mgac_url: null,
    xml_url: null,
    superposicion_url: null,
  },
};

const inferencia: Inferencia = {
  id: 'inferencia-demo',
  imagen_id: imagen.id,
  modelo: { id: 'modelo-demo', nombre: 'Nodo', version: '1.0' },
  resultado: 'benigno',
  confianza: 0.93,
  revisada: false,
  tiempo_ms: 100,
  ancho: imagen.ancho,
  alto: imagen.alto,
  version_contrato: '1.1',
  huella_modelos: 'a74d',
  umbrales: {},
  creado_en: '2026-05-10T09:05:00Z',
  nodulos: [nodulo],
};

describe('visor de resultados', () => {
  it('distingue cero real, null, valores cercanos a uno y uno exacto', () => {
    expect(formatearPuntuacion(0)).toBe('0 %');
    expect(formatearPuntuacion(null)).toBe('No disponible');
    expect(formatearPuntuacion(0.9999)).toBe('99,99 %');
    expect(formatearPuntuacion(0.99999)).toBe('<100 %');
    expect(formatearPuntuacion(1)).toBe('100 %');
  });

  it('con solo Original disponible muestra texto y disponibilidad bajo demanda', () => {
    render(
      <ResultadoControles
        tipo="original"
        onCambiar={vi.fn()}
        mostrarAnotaciones
        onAlternarAnotaciones={vi.fn()}
        hayCajas={false}
        imagen={imagen}
        nodulo={nodulo}
      />,
    );

    expect(screen.queryByLabelText('Vista')).not.toBeInTheDocument();
    expect(screen.getByText('Original')).toBeInTheDocument();
    expect(screen.queryByText(/No se puede verificar/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Otras vistas no disponibles' }));
    expect(
      screen.getByText('No se puede verificar la ubicación de las marcas del modelo.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('No hay un archivo disponible para este análisis.')).toHaveLength(1);
    expect(screen.queryByLabelText('Mostrar cajas de detección')).not.toBeInTheDocument();
  });

  it('con varias vistas usa «Vista» y explica las ausencias en divulgación', () => {
    const onCambiar = vi.fn();
    render(
      <ResultadoControles
        tipo="original"
        onCambiar={onCambiar}
        mostrarAnotaciones
        onAlternarAnotaciones={vi.fn()}
        hayCajas
        imagen={imagen}
        nodulo={nodulo}
      />,
    );

    const selector = screen.getByLabelText('Vista');
    expect(selector).toHaveValue('original');
    expect(screen.getByRole('option', { name: 'Hallazgos de IA' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'Superposición' })).toBeDisabled();
    expect(screen.queryByRole('option', { name: 'Máscara' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Contorno' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Disponibilidad de vistas' }));
    expect(screen.getByText('Superposición:')).toBeInTheDocument();
    expect(screen.queryByText('Máscara:')).not.toBeInTheDocument();
    expect(screen.getAllByText('No hay un archivo disponible para este análisis.')).toHaveLength(1);
    expect(screen.queryByLabelText('Mostrar cajas de detección')).not.toBeInTheDocument();
    fireEvent.change(selector, { target: { value: 'hallazgos' } });
    expect(onCambiar).toHaveBeenCalledWith('hallazgos');
  });

  it('presenta valores inválidos como no disponibles sin calcular complementos', () => {
    const resultado = {
      ...inferencia,
      confianza: Number.NaN,
      nodulos: [{ ...nodulo, probabilidad_benigno: Number.NaN, probabilidad_maligno: 1.01 }],
    };
    render(
      <ResultadoNodulo
        inferencia={resultado}
        nodulo={resultado.nodulos[0] ?? null}
        indiceSeleccionado={1}
        onSeleccionarIndice={vi.fn()}
      />,
    );

    expect(screen.getByText('Benigno')).toBeInTheDocument();
    expect(screen.getByText('Maligno')).toBeInTheDocument();
    expect(
      screen.getByText(/Puntuación global \(clase informada\): No disponible/),
    ).toBeInTheDocument();
    expect(screen.getAllByText('No disponible')).toHaveLength(2);
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });

  it('conserva el cero real en ambas puntuaciones', () => {
    render(
      <ResultadoNodulo
        inferencia={inferencia}
        nodulo={nodulo}
        indiceSeleccionado={1}
        onSeleccionarIndice={vi.fn()}
      />,
    );

    expect(screen.getAllByText('0 %')).toHaveLength(2);
  });

  it('amplía y restablece la vista sin separar imagen y anotaciones', () => {
    render(
      <ResultadoAmpliado
        abierto
        onOpenChange={vi.fn()}
        tipo="hallazgos"
        indiceNodulo={1}
        ancho={imagen.ancho}
        alto={imagen.alto}
        url={imagen.url}
        error={false}
        onError={vi.fn()}
        anotaciones={{
          ancho: imagen.ancho,
          alto: imagen.alto,
          nodulos: [nodulo],
          indiceSeleccionado: 1,
          mostrar: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Acercar imagen' }));
    expect(screen.getByText('125 %')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restablecer zoom' }));
    expect(screen.getByText('100 %')).toBeInTheDocument();
  });
});
