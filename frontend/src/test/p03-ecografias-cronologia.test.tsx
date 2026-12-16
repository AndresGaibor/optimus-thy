import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Consentimiento } from '../api/consentimientos';
import type { HitoCronologia } from '../api/cronologia';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia } from '../api/resultados';
import { ConsentimientosCaso } from '../pages/medico/ConsentimientosCaso';
import { CronologiaCaso } from '../pages/medico/CronologiaCaso';
import { GaleriaImagenes } from '../pages/medico/GaleriaImagenes';
import { ResultadosDelCaso } from '../pages/medico/ResultadosDelCaso';
import {
  crearConsentimiento,
  ErrorMutacionConsentimiento,
  revocarConsentimiento,
} from '../api/consentimientos';
import { obtenerCronologia } from '../api/cronologia';
import { descargarReporte } from '../api/resultados';

vi.mock('../api/consentimientos', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/consentimientos')>();
  return {
    ...original,
    crearConsentimiento: vi.fn(),
    revocarConsentimiento: vi.fn(),
  };
});
vi.mock('../api/cronologia', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/cronologia')>();
  return { ...original, obtenerCronologia: vi.fn() };
});
vi.mock('../api/resultados', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/resultados')>();
  return { ...original, descargarReporte: vi.fn() };
});
vi.mock('../pages/medico/ResultadoInferencia', () => ({
  ResultadoInferencia: ({ inferencia }: { inferencia: Inferencia }) => (
    <p data-testid="resultado-renderizado">{inferencia.id}</p>
  ),
}));

const crear = vi.mocked(crearConsentimiento);
const revocar = vi.mocked(revocarConsentimiento);
const obtener = vi.mocked(obtenerCronologia);
const descargar = vi.mocked(descargarReporte);

const IMAGEN: ImagenCaso = {
  id: 'eco-1',
  caso_id: 'caso-demo',
  sha256: 'a'.repeat(64),
  formato: 'png',
  ancho: 320,
  alto: 240,
  tamano_bytes: 2048,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-05-10T09:00:00Z',
  url: 'https://storage.local/eco-1.png',
  url_expira_en: 600,
};

const RESULTADO: Inferencia = {
  id: 'inferencia-demo-123456789',
  imagen_id: IMAGEN.id,
  modelo: { id: 'modelo-1', nombre: 'Nodo', version: '2.4' },
  resultado: 'benigno',
  confianza: 0.91,
  revisada: false,
  tiempo_ms: 1000,
  ancho: 320,
  alto: 240,
  version_contrato: '1',
  huella_modelos: null,
  umbrales: null,
  creado_en: '2026-05-10T09:05:00Z',
  nodulos: [],
};

function Ubicacion() {
  const { pathname, search } = useLocation();
  return <output data-testid="ubicacion">{pathname + search}</output>;
}

function montarGaleria(propiedades: Partial<ComponentProps<typeof GaleriaImagenes>> = {}) {
  const onAnalizar = vi.fn();
  render(
    <MemoryRouter initialEntries={['/medico/casos/caso-demo?tab=ecografias']}>
      <Ubicacion />
      <GaleriaImagenes
        imagenes={[IMAGEN]}
        analizando={null}
        puedeAnalizar
        onAnalizar={onAnalizar}
        pacienteId="paciente-demo"
        {...propiedades}
      />
    </MemoryRouter>,
  );
  return { onAnalizar };
}

function consentimiento(id: string, cambios: Partial<Consentimiento> = {}): Consentimiento {
  return {
    id,
    caso_id: 'caso-demo',
    base_legal: 'atencion_de_salud',
    version_texto: '2026.2',
    otorgado_en: '2026-05-10T09:00:00Z',
    revocado_en: null,
    vigente: true,
    ...cambios,
  };
}

function montarConsentimientos(
  consentimientos: Consentimiento[],
  cambios: Partial<ComponentProps<typeof ConsentimientosCaso>> = {},
) {
  return render(
    <ConsentimientosCaso
      casoId="caso-demo"
      consentimientos={consentimientos}
      cargando={false}
      error={null}
      onReintentar={vi.fn()}
      onCambio={vi.fn().mockResolvedValue(undefined)}
      {...cambios}
    />,
  );
}

beforeEach(() => {
  crear.mockReset();
  revocar.mockReset();
  obtener.mockReset();
  descargar.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('P03 ecografías y resultados', () => {
  it('abre el análisis de la ecografía exacta sin iniciar un trabajo', async () => {
    const user = userEvent.setup();
    const { onAnalizar } = montarGaleria();

    await user.click(screen.getByRole('link', { name: /Abrir análisis/ }));

    expect(screen.getByTestId('ubicacion')).toHaveTextContent(
      '/medico/pacientes/paciente-demo/inferencia?caso=caso-demo&imagen=eco-1',
    );
    expect(onAnalizar).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: /Ecografía 1/ })).toBeInTheDocument();
  });

  it('explica el bloqueo por consentimiento y enlaza a su resolución', () => {
    montarGaleria({
      puedeAnalizar: false,
      motivoNoAnalizar: 'Falta un consentimiento de atención de salud vigente.',
    });

    expect(
      screen.getByText('Falta un consentimiento de atención de salud vigente.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a consentimientos' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=consentimientos',
    );
  });

  it('no presenta como sin analizar una consulta de resultados fallida', () => {
    montarGaleria({ errorResultados: 'No se pudieron cargar los resultados.' });

    expect(screen.getByText('No disponible')).toBeInTheDocument();
    expect(
      screen.getAllByText(/no se pudo verificar si hay análisis previos/i).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Sin analizar')).not.toBeInTheDocument();
  });

  it('muestra una sola vez el estado de revisión en la tarjeta con resultado', () => {
    montarGaleria({ resultados: [RESULTADO], revision: { [RESULTADO.id]: 'revisado' } });

    expect(screen.getAllByText('Resultado disponible')).toHaveLength(1);
    expect(screen.getByText('Resultado del modelo')).toBeInTheDocument();
  });

  it('conserva el resultado anterior al informar el fallo del nuevo análisis', () => {
    montarGaleria({
      resultados: [RESULTADO],
      revision: { [RESULTADO.id]: 'pendiente' },
      estadoTrabajo: 'error',
      trabajoImagenId: IMAGEN.id,
    });

    expect(screen.getAllByText('Pendiente de revisión')).toHaveLength(1);
    expect(
      screen.getByText(/El nuevo análisis falló; se conserva el resultado anterior/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sin analizar')).not.toBeInTheDocument();
  });

  it('abre el visor de la miniatura mediante teclado', async () => {
    const user = userEvent.setup();
    montarGaleria();
    const miniatura = screen.getByRole('button', { name: /Abrir visor de la ecografía 1/ });

    miniatura.focus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('distingue fecha, modelo y ecografía en el historial sin exponer identificadores', () => {
    const segundaImagen = { ...IMAGEN, id: 'eco-2', creado_en: '2026-05-11T09:00:00Z' };
    const segundoResultado = {
      ...RESULTADO,
      id: 'inferencia-demo-987654321',
      imagen_id: segundaImagen.id,
    };
    render(
      <ResultadosDelCaso
        resultados={[RESULTADO, segundoResultado]}
        casoId="caso-demo"
        imagenes={[IMAGEN, segundaImagen]}
        inferenciaId={RESULTADO.id}
        onSeleccionarInferencia={vi.fn()}
        onRefrescar={vi.fn().mockResolvedValue(undefined)}
        onRefrescarImagenes={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const selector = screen.getByRole('combobox', { name: 'Análisis' });
    const etiquetas = [...selector.querySelectorAll('option')].map(
      (opcion) => opcion.textContent ?? '',
    );
    expect(etiquetas.some((etiqueta) => etiqueta.includes('Ecografía 1'))).toBe(true);
    expect(etiquetas.some((etiqueta) => etiqueta.includes('Ecografía 2'))).toBe(true);
    expect(etiquetas.some((etiqueta) => etiqueta.includes('2.4'))).toBe(true);
    expect(etiquetas.join(' ')).not.toMatch(/inferencia-demo|eco-1|eco-2|img-\d/i);
    expect(screen.getByRole('link', { name: 'Ir a conclusión médica' })).toHaveAttribute(
      'href',
      '#conclusion-medica',
    );
  });

  it('descarga el informe PDF de la inferencia seleccionada con su nombre explícito', async () => {
    const user = userEvent.setup();
    const segundaImagen = { ...IMAGEN, id: 'eco-2', creado_en: '2026-05-11T09:00:00Z' };
    const segundoResultado = {
      ...RESULTADO,
      id: 'inferencia-exacta',
      imagen_id: segundaImagen.id,
      creado_en: '2026-05-11T09:05:00Z',
    };
    descargar.mockResolvedValue({
      contenido: new Blob(['pdf']),
      nombre: 'informe-ecografia-2.pdf',
    });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:informe');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    render(
      <ResultadosDelCaso
        resultados={[RESULTADO, segundoResultado]}
        casoId="caso-demo"
        imagenes={[IMAGEN, segundaImagen]}
        inferenciaId={segundoResultado.id}
        onSeleccionarInferencia={vi.fn()}
        onRefrescar={vi.fn().mockResolvedValue(undefined)}
        onRefrescarImagenes={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const boton = screen.getByRole('button', {
      name: 'Descargar informe de este análisis (PDF)',
    });

    await user.click(boton);

    await waitFor(() => expect(descargar).toHaveBeenCalledWith('caso-demo', segundoResultado.id));
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });
});

describe('P03 consentimientos', () => {
  it('exige finalidad, versión real y confirmación de registro de evidencia', async () => {
    const user = userEvent.setup();
    crear.mockResolvedValue(consentimiento('consentimiento-nuevo'));
    montarConsentimientos([]);

    await user.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));
    const dialog = await screen.findByRole('dialog');
    const finalidad = within(dialog).getByLabelText(/^Finalidad/);
    const version = within(dialog).getByLabelText(/^Versión del texto firmado/);
    const evidencia = within(dialog).getByRole('checkbox');
    expect(finalidad).toHaveValue('');
    expect(version).toHaveValue('');
    expect(evidencia).not.toBeChecked();
    expect(within(dialog).getByText(/no es una firma electrónica/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Registrar consentimiento' }));
    expect(
      await within(dialog).findByText(/Selecciona la finalidad aplicable/i),
    ).toBeInTheDocument();
    expect(crear).not.toHaveBeenCalled();

    await user.selectOptions(finalidad, 'atencion_de_salud');
    await user.type(version, '2026.2');
    await user.click(evidencia);
    await user.click(within(dialog).getByRole('button', { name: 'Registrar consentimiento' }));

    await waitFor(() =>
      expect(crear).toHaveBeenCalledWith('caso-demo', 'atencion_de_salud', '2026.2'),
    );
  });

  it('no equipara carga o error de consulta con ausencia de consentimiento', () => {
    const { rerender } = render(
      <ConsentimientosCaso
        casoId="caso-demo"
        consentimientos={[]}
        cargando
        error={null}
        onReintentar={vi.fn()}
        onCambio={vi.fn()}
      />,
    );
    expect(screen.getByText('Verificando consentimientos…')).toBeInTheDocument();
    expect(screen.queryByText('Sin consentimientos registrados')).not.toBeInTheDocument();
    expect(screen.queryByText(/habilitada para análisis/i)).not.toBeInTheDocument();

    rerender(
      <ConsentimientosCaso
        casoId="caso-demo"
        consentimientos={[]}
        cargando={false}
        error="fallo"
        onReintentar={vi.fn()}
        onCambio={vi.fn()}
      />,
    );
    expect(
      screen.getByText('No se pudo verificar el estado de los consentimientos.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sin consentimientos registrados')).not.toBeInTheDocument();
  });

  it('separa el registro confirmado de un fallo al refrescar la lista', async () => {
    const user = userEvent.setup();
    crear.mockResolvedValue(consentimiento('consentimiento-nuevo'));
    const onCambio = vi.fn().mockRejectedValue(new Error('refresh'));
    montarConsentimientos([], { onCambio });
    await user.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^Finalidad/), 'atencion_de_salud');
    await user.type(within(dialog).getByLabelText(/^Versión del texto firmado/), '2026.2');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(within(dialog).getByRole('button', { name: 'Registrar consentimiento' }));

    expect(
      await within(dialog).findByText(
        /El consentimiento se registró, pero no se pudo actualizar la lista/i,
      ),
    ).toBeInTheDocument();
    expect(crear).toHaveBeenCalledTimes(1);
    expect(within(dialog).getAllByRole('button', { name: 'Cerrar' }).length).toBeGreaterThan(0);
  });

  it('libera Cerrar tras un registro incierto reconciliado', async () => {
    const user = userEvent.setup();
    crear.mockRejectedValue(
      new ErrorMutacionConsentimiento('incierta', 'No se pudo confirmar el registro.'),
    );
    montarConsentimientos([]);
    await user.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^Finalidad/), 'atencion_de_salud');
    await user.type(within(dialog).getByLabelText(/^Versión del texto firmado/), '2026.2');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(within(dialog).getByRole('button', { name: 'Registrar consentimiento' }));

    expect(
      await within(dialog).findByText(/No se pudo confirmar si el consentimiento se registró/i),
    ).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole('button', { name: 'Cerrar' })
        .every((boton) => boton.hasAttribute('disabled') === false),
    ).toBe(true);
  });

  it('conserva la incertidumbre al cerrar y reabrir y exige actualizar antes de reintentar', async () => {
    const user = userEvent.setup();
    crear.mockRejectedValueOnce(
      new ErrorMutacionConsentimiento('incierta', 'No se pudo confirmar el registro.'),
    );
    const onCambio = vi.fn().mockResolvedValue(undefined);
    montarConsentimientos([], { onCambio });

    await user.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));
    let dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^Finalidad/), 'atencion_de_salud');
    await user.type(within(dialog).getByLabelText(/^Versión del texto firmado/), '2026.2');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(within(dialog).getByRole('button', { name: 'Registrar consentimiento' }));
    expect(
      await within(dialog).findByText(/No se pudo confirmar si el consentimiento se registró/i),
    ).toBeInTheDocument();
    expect(crear).toHaveBeenCalledTimes(1);

    const cerrarInicial = within(dialog).getAllByRole('button', { name: 'Cerrar' });
    await user.click(cerrarInicial[cerrarInicial.length - 1]!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));
    dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/No se pudo confirmar si el consentimiento se registró/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Finalidad/)).toBeDisabled();
    expect(within(dialog).getByLabelText(/^Versión del texto firmado/)).toHaveValue('2026.2');
    expect(
      within(dialog).queryByRole('button', { name: 'Registrar consentimiento' }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: 'Reintentar registro' }),
    ).not.toBeInTheDocument();

    const llamadasPrevias = onCambio.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: 'Actualizar estado' }));
    await waitFor(() => expect(onCambio.mock.calls.length).toBe(llamadasPrevias + 1));
    const reintentar = await within(dialog).findByRole('button', {
      name: 'Reintentar registro',
    });
    expect(reintentar).toBeEnabled();
    await user.click(reintentar);
    expect(within(dialog).getByLabelText(/^Finalidad/)).toBeEnabled();
    expect(crear).toHaveBeenCalledTimes(1);
  });

  it('trata como registrado el consentimiento incierto cuando aparece en la lista actualizada', async () => {
    const user = userEvent.setup();
    crear.mockRejectedValueOnce(
      new ErrorMutacionConsentimiento('incierta', 'No se pudo confirmar el registro.'),
    );
    const { rerender } = render(
      <ConsentimientosCaso
        casoId="caso-demo"
        consentimientos={[]}
        cargando={false}
        error={null}
        onReintentar={vi.fn()}
        onCambio={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^Finalidad/), 'atencion_de_salud');
    await user.type(within(dialog).getByLabelText(/^Versión del texto firmado/), '2026.2');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(within(dialog).getByRole('button', { name: 'Registrar consentimiento' }));
    await within(dialog).findByText(/No se pudo confirmar si el consentimiento se registró/i);

    rerender(
      <ConsentimientosCaso
        casoId="caso-demo"
        consentimientos={[consentimiento('cons-nuevo', { version_texto: '2026.2' })]}
        cargando={false}
        error={null}
        onReintentar={vi.fn()}
        onCambio={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(
      await within(dialog).findByText(/ya aparece registrado en la lista/i),
    ).toBeInTheDocument();
    expect(crear).toHaveBeenCalledTimes(1);
  });

  it('libera actualizar y cerrar tras una revocación incierta', async () => {
    const user = userEvent.setup();
    revocar.mockRejectedValue(
      new ErrorMutacionConsentimiento('incierta', 'No se pudo confirmar la revocación.'),
    );
    montarConsentimientos([consentimiento('cons-1')]);
    await user.click(screen.getByRole('button', { name: 'Revocar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar revocación' }));

    expect(
      await within(dialog).findByText(/No se pudo confirmar si la revocación se aplicó/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Actualizar estado' })).toBeEnabled();
    expect(
      within(dialog)
        .getAllByRole('button', { name: 'Cerrar' })
        .every((boton) => boton.hasAttribute('disabled') === false),
    ).toBe(true);
  });

  it('explica el efecto real de revocar uno de varios consentimientos vigentes', async () => {
    const user = userEvent.setup();
    montarConsentimientos([consentimiento('cons-1'), consentimiento('cons-2')]);

    await user.click(screen.getAllByRole('button', { name: 'Revocar' })[0]!);
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        /otro consentimiento vigente de atención de salud mantendrá habilitados los nuevos análisis/i,
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/trabajos ya iniciados o en cola no se cancelan automáticamente/i),
    ).toBeInTheDocument();
  });

  it('informa el bloqueo de nuevos análisis al revocar el único consentimiento vigente', async () => {
    const user = userEvent.setup();
    montarConsentimientos([consentimiento('cons-único')]);

    await user.click(screen.getByRole('button', { name: 'Revocar' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/no podrán iniciarse nuevos análisis/i)).toBeInTheDocument();
  });
});

describe('P03 cronología', () => {
  it('conserva eventos con IDs distintos, ordena por instante y enlaza solo recursos compatibles', async () => {
    const mismoContenido = {
      tipo: 'inferencia' as const,
      ocurrido_en: '2026-05-10T10:00:00Z',
      titulo: 'Análisis de IA completado',
      detalle: null,
      actor: 'Equipo médico',
      recurso: { tipo: 'inferencia' as const, id: 'inf-exacto' },
    };
    const items: HitoCronologia[] = [
      { ...mismoContenido, id: 'evento-1' },
      { ...mismoContenido, id: 'evento-1' },
      { ...mismoContenido, id: 'evento-2', recurso: null },
      {
        id: 'evento-no-autorizado',
        tipo: 'imagen',
        ocurrido_en: '2026-05-10T09:00:00Z',
        titulo: 'Ecografía sin enlace',
        detalle: null,
        actor: null,
        recurso: { tipo: 'consentimiento', id: 'cons-1' },
      },
      {
        id: 'evento-fecha-invalida',
        tipo: 'ficha',
        ocurrido_en: 'fecha-invalida',
        titulo: 'Ficha con fecha no válida',
        detalle: null,
        actor: null,
        recurso: { tipo: 'ficha', id: 'ficha-1' },
      },
    ];
    obtener.mockResolvedValue(items);
    render(
      <MemoryRouter initialEntries={['/medico/casos/caso-demo?tab=cronologia']}>
        <CronologiaCaso casoId="caso-demo" />
      </MemoryRouter>,
    );

    expect(await screen.findAllByText('Análisis de IA completado')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Análisis de IA completado' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=resultados&inferencia=inf-exacto',
    );
    expect(screen.getByText('Sin fecha')).toBeInTheDocument();
    expect(screen.getByText('Fecha no disponible')).toBeInTheDocument();
    expect(screen.getAllByText('05:00').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Ecografía sin enlace' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Más reciente/i)).not.toBeInTheDocument();
  });
});
