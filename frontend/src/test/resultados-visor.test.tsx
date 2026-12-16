import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import { ResultadoNodulo } from '../pages/medico/ResultadoNodulo';
import {
  formatearPuntuacion,
  formatearPuntuacionAuditada,
} from '../pages/medico/resultados/resultadoPuntuaciones';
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
    expect(formatearPuntuacion(0.99999)).toBe('99,999 %');
    expect(formatearPuntuacion(1)).toBe('100 %');
  });

  it('con solo Original disponible muestra texto sin controles de disponibilidad', () => {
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

    expect(screen.queryByLabelText('Vista de la ecografía')).not.toBeInTheDocument();
    expect(screen.getByText('Original')).toBeInTheDocument();
    expect(screen.queryByText(/No se puede verificar/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No hay un archivo disponible/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mostrar cajas de detección')).not.toBeInTheDocument();
  });

  it('con varias vistas usa botones segmentados y solo ofrece las disponibles', () => {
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

    const selector = screen.getByRole('group', { name: 'Vista de la ecografía' });
    expect(within(selector).getByRole('button', { name: 'Original' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(selector).getByRole('button', { name: 'Hallazgos de IA' })).toBeInTheDocument();
    expect(
      within(selector).queryByRole('button', { name: 'Superposición' }),
    ).not.toBeInTheDocument();
    expect(within(selector).queryByRole('button', { name: 'Máscara' })).not.toBeInTheDocument();
    expect(within(selector).queryByRole('button', { name: 'Contorno' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mostrar cajas de detección')).not.toBeInTheDocument();
    fireEvent.click(within(selector).getByRole('button', { name: 'Hallazgos de IA' }));
    expect(onCambiar).toHaveBeenCalledWith('hallazgos');
  });

  it('presenta valores inválidos con su valor original sin calcular complementos', () => {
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

    expect(screen.getByText('Puntuación de clase benigna')).toBeInTheDocument();
    expect(screen.getByText('Puntuación de clase maligna')).toBeInTheDocument();
    expect(screen.getByText(/Puntuación global: Fuera de rango \(NaN\)/)).toBeInTheDocument();
    expect(screen.getByText('Fuera de rango (NaN)')).toBeInTheDocument();
    expect(screen.getByText('Fuera de rango (1.01)')).toBeInTheDocument();
    expect(
      screen.getByText('Datos de la inferencia inconsistentes o incompletos'),
    ).toBeInTheDocument();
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

  it('permite opacidad 0 % y 100 % con valor accesible y conserva el valor original ante datos fuera de rango', () => {
    expect(formatearPuntuacionAuditada(1.2)).toBe('Fuera de rango (1.2)');
    expect(formatearPuntuacionAuditada(null)).toBe('No disponible');
    const onCambiarOpacidad = vi.fn();
    const props = {
      tipo: 'superposicion' as const,
      onCambiar: vi.fn(),
      mostrarAnotaciones: true,
      onAlternarAnotaciones: vi.fn(),
      hayCajas: true,
      imagen,
      nodulo: {
        ...nodulo,
        artefactos: {
          ...nodulo.artefactos,
          superposicion_url: 'https://storage.local/superposicion.png',
        },
      },
      onCambiarOpacidadSuperposicion: onCambiarOpacidad,
    };
    const { rerender } = render(<ResultadoControles {...props} opacidadSuperposicion={1} />);
    const opacidad = screen.getByLabelText('Opacidad');
    expect(opacidad).toHaveAttribute('min', '0');
    expect(opacidad).toHaveAttribute('max', '100');
    expect(opacidad).toHaveValue('100');
    expect(screen.getByText('100 %')).toBeInTheDocument();
    fireEvent.change(opacidad, { target: { value: '0' } });
    expect(onCambiarOpacidad).toHaveBeenCalledWith(0);
    rerender(<ResultadoControles {...props} opacidadSuperposicion={0} />);
    expect(screen.getByLabelText('Opacidad')).toHaveValue('0');
    expect(screen.getByText('0 %')).toBeInTheDocument();
  });
});
