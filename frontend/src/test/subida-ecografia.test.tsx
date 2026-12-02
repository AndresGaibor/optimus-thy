import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ImagenCaso } from '../api/imagenes';
import { DialogoSubida } from '../pages/medico/inferencia/DialogoSubida';
import { useSubidaEcografia } from '../pages/medico/inferencia/useSubidaEcografia';

const IMAGEN: ImagenCaso = {
  id: 'img-nueva',
  caso_id: 'caso-demo',
  sha256: 'b'.repeat(64),
  formato: 'png',
  ancho: 320,
  alto: 240,
  tamano_bytes: 1024,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-05-10T09:00:00Z',
  url: 'https://storage.local/nueva.png',
  url_expira_en: 600,
};

function respuestaOk() {
  return new Response(JSON.stringify(IMAGEN), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}

function archivo(nombre: string, tipo = 'image/png') {
  return new File(['imagen sintética'], nombre, { type: tipo });
}

function SubidaPrueba({ alSubir = vi.fn() }: { alSubir?: (subidas: number) => void }) {
  const subida = useSubidaEcografia({ casoId: 'caso-demo', alSubir });
  return (
    <>
      <button onClick={subida.abrir}>Abrir carga</button>
      <DialogoSubida
        abierto={subida.abierta}
        archivos={subida.archivos}
        guardando={subida.guardando}
        errorReconciliacion={subida.errorReconciliacion}
        onCambiarApertura={subida.cambiarApertura}
        onArchivo={subida.elegir}
        onRechazo={subida.rechazar}
        onQuitar={subida.quitar}
        onSubir={() => void subida.subir()}
      />
    </>
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('subida múltiple de ecografías', () => {
  it('mantiene archivos fallidos y reintenta solo los pendientes', async () => {
    const user = userEvent.setup();
    const alSubir = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respuestaOk())
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { code: 'storage_error', message: 'No se pudo subir.' } }),
          { status: 502, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(respuestaOk());
    vi.stubGlobal('fetch', fetchMock);
    render(<SubidaPrueba alSubir={alSubir} />);

    await user.click(screen.getByRole('button', { name: 'Abrir carga' }));
    await user.upload(await screen.findByLabelText(/una o varias ecografías/), [
      archivo('primera.png'),
      archivo('segunda.png'),
    ]);
    await user.click(screen.getByRole('button', { name: 'Subir ecografía' }));

    expect(await screen.findByText('1 de 2 archivos guardados.')).toBeInTheDocument();
    expect(screen.getByText('No se pudo subir.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Subir ecografías' })).toBeInTheDocument();
    expect(alSubir).toHaveBeenCalledWith(1);

    await user.click(screen.getByRole('button', { name: 'Reintentar subida' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Subir ecografías' })).not.toBeInTheDocument(),
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(alSubir).toHaveBeenCalledTimes(2);
  });

  it('muestra archivos rechazados y permite retirarlos antes de subir', async () => {
    const user = userEvent.setup();
    render(<SubidaPrueba />);

    await user.click(screen.getByRole('button', { name: 'Abrir carga' }));
    const selector = await screen.findByLabelText(/una o varias ecografías/);
    fireEvent.change(selector, {
      target: { files: [archivo('invalida.txt', 'text/plain'), archivo('valida.png')] },
    });

    expect(await screen.findByText(/Solo se aceptan imágenes PNG o JPEG/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar valida.png' }));
    expect(screen.queryByText('valida.png')).not.toBeInTheDocument();
  });

  it('marca como incierta una pérdida de respuesta y no la reintenta automáticamente', async () => {
    const user = userEvent.setup();
    const alSubir = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('sin red')));
    render(<SubidaPrueba alSubir={alSubir} />);

    await user.click(screen.getByRole('button', { name: 'Abrir carga' }));
    await user.upload(
      await screen.findByLabelText(/una o varias ecografías/),
      archivo('dudosa.png'),
    );
    await user.click(screen.getByRole('button', { name: 'Subir ecografía' }));

    expect(await screen.findByText('Sin confirmar')).toBeInTheDocument();
    expect(screen.getByText(/No se pudo confirmar si la ecografía se guardó/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar subida' })).not.toBeInTheDocument();
    expect(alSubir).toHaveBeenCalledWith(0);
  });

  it('impide envíos duplicados y cierres durante la subida', async () => {
    let resolver: (valor: Response) => void = () => undefined;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((listo) => {
        resolver = listo;
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const alSubir = vi.fn();
    const { result } = renderHook(() => useSubidaEcografia({ casoId: 'caso-demo', alSubir }));

    act(() => result.current.abrir());
    act(() => result.current.elegir([archivo('unica.png')]));
    act(() => {
      void result.current.subir();
      void result.current.subir();
    });
    expect(result.current.guardando).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    act(() => result.current.cambiarApertura(false));
    expect(result.current.abierta).toBe(true);

    await act(async () => {
      resolver(respuestaOk());
      await Promise.resolve();
    });
    expect(alSubir).toHaveBeenCalledWith(1);
    expect(result.current.abierta).toBe(false);
  });
});
