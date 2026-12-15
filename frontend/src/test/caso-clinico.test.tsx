import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encolarInferencia, consultarTrabajo } from '../api/trabajos';
import { obtenerCaso } from '../api/casos';
import { listarConsentimientos } from '../api/consentimientos';
import { listarImagenes } from '../api/imagenes';
import { listarResultados } from '../api/resultados';
import { useCasoClinico } from '../pages/medico/useCasoClinico';

vi.mock('../api/casos', () => ({ obtenerCaso: vi.fn() }));
vi.mock('../api/consentimientos', () => ({ listarConsentimientos: vi.fn() }));
vi.mock('../api/imagenes', () => ({ listarImagenes: vi.fn(), subirImagen: vi.fn() }));
vi.mock('../api/resultados', () => ({ listarResultados: vi.fn() }));
vi.mock('../api/trabajos', () => ({
  encolarInferencia: vi.fn(),
  consultarTrabajo: vi.fn(),
  EncoladoInseguroError: class EncoladoInseguroError extends Error {},
  nuevaClaveIdempotencia: vi.fn(() => 'clave-clinica-0001'),
}));

const encolar = vi.mocked(encolarInferencia);
const consultar = vi.mocked(consultarTrabajo);

function diferir() {
  let resolver: (valor: unknown) => void = () => undefined;
  const promesa = new Promise((listo) => {
    resolver = listo;
  });
  return { promesa, resolver };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(obtenerCaso).mockResolvedValue({
    id: 'caso-1',
    codigo: 'CASO-0001',
    paciente_codigo: 'PAC-0001',
    paciente_id: 'p',
    creado_en: '2026-05-10T09:00:00Z',
    tiene_ficha: false,
    documentos: 0,
    imagenes: 0,
    consentimientos: 1,
  } as never);
  vi.mocked(listarImagenes).mockResolvedValue([]);
  vi.mocked(listarResultados).mockResolvedValue([]);
  vi.mocked(listarConsentimientos).mockResolvedValue([
    {
      id: 'c1',
      caso_id: 'caso-1',
      base_legal: 'atencion_de_salud',
      version_texto: 'v1',
      otorgado_en: '2026-05-10T09:00:00Z',
      revocado_en: null,
      vigente: true,
    },
  ]);
});

describe('coordinador del caso', () => {
  it('descarta una respuesta de encolado que llega tras desmontar', async () => {
    const espera = diferir();
    encolar.mockReturnValueOnce(espera.promesa as never);
    const { result, unmount } = renderHook(() => useCasoClinico('caso-1'));

    await waitFor(() => expect(result.current.puedeAnalizar).toBe(true));
    act(() => {
      void result.current.analizar({
        id: 'img-1',
        caso_id: 'caso-1',
        sha256: 'a'.repeat(64),
        formato: 'png',
        ancho: 320,
        alto: 240,
        tamano_bytes: 1024,
        sin_metadatos_exif_dicom: true,
        creado_en: '2026-05-10T09:00:00Z',
        url: 'https://storage.local/img.png',
        url_expira_en: 600,
      });
    });
    unmount();

    await act(async () => {
      espera.resolver({ id: 'trabajo-1', tipo: 'inferencia', estado: 'pendiente' });
      await Promise.resolve();
    });

    expect(consultar).not.toHaveBeenCalled();
  });

  it('impide dos encolados simultáneos aunque se pulse dos veces', async () => {
    const espera = diferir();
    encolar.mockReturnValueOnce(espera.promesa as never);
    const { result, unmount } = renderHook(() => useCasoClinico('caso-1'));
    const imagen = {
      id: 'img-1',
      caso_id: 'caso-1',
      sha256: 'a'.repeat(64),
      formato: 'png',
      ancho: 320,
      alto: 240,
      tamano_bytes: 1024,
      sin_metadatos_exif_dicom: true,
      creado_en: '2026-05-10T09:00:00Z',
      url: 'https://storage.local/img.png',
      url_expira_en: 600,
    };

    await waitFor(() => expect(result.current.puedeAnalizar).toBe(true));
    act(() => {
      void result.current.analizar(imagen);
      void result.current.analizar(imagen);
    });

    expect(encolar).toHaveBeenCalledTimes(1);
    await act(async () => {
      espera.resolver({ id: 'trabajo-1', tipo: 'inferencia', estado: 'pendiente' });
      await Promise.resolve();
    });
    unmount();
  });
});
