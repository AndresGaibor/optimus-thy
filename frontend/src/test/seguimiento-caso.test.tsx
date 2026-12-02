import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consultarTrabajo } from '../api/trabajos';
import { useSeguimientoCaso } from '../pages/medico/useSeguimientoCaso';

vi.mock('../api/trabajos', () => ({ consultarTrabajo: vi.fn() }));
const consultar = vi.mocked(consultarTrabajo);

function diferir() {
  let resolver: (valor: unknown) => void = () => undefined;
  const promesa = new Promise((listo) => {
    resolver = listo;
  });
  return { promesa, resolver };
}

function trabajo(estado = 'pendiente') {
  return {
    id: 'trabajo-1',
    tipo: 'inferencia',
    estado,
    intentos: 0,
    max_intentos: 3,
  } as never;
}

describe('seguimiento de inferencia del caso', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('no solapa consultas mientras una respuesta sigue pendiente', async () => {
    const espera = diferir();
    consultar.mockReturnValueOnce(espera.promesa as never);
    const alCompletar = vi.fn();
    const { result } = renderHook(() =>
      useSeguimientoCaso({
        casoId: 'caso-1',
        alCompletar,
        alFallar: vi.fn(),
      }),
    );

    act(() => result.current.iniciar(trabajo(), 'imagen-1'));
    expect(result.current.analizando).toBe('imagen-1');
    act(() => vi.advanceTimersByTime(3000));
    expect(consultar).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(9000));
    expect(consultar).toHaveBeenCalledTimes(1);

    const segunda = diferir();
    consultar.mockReturnValueOnce(segunda.promesa as never);
    await act(async () => {
      espera.resolver({ estado: 'en_proceso' });
      await Promise.resolve();
    });
    act(() => vi.advanceTimersByTime(3000));
    expect(consultar).toHaveBeenCalledTimes(2);

    await act(async () => {
      segunda.resolver({ estado: 'completado' });
      await Promise.resolve();
    });
    expect(alCompletar).toHaveBeenCalledWith('caso-1');
    expect(result.current.analizando).toBeNull();
  });

  it('distingue un fallo de consulta de un trabajo fallido', async () => {
    consultar.mockRejectedValueOnce(new Error('sin red'));
    const alFallar = vi.fn();
    const { result } = renderHook(() =>
      useSeguimientoCaso({ casoId: 'caso-1', alCompletar: vi.fn(), alFallar }),
    );

    act(() => result.current.iniciar(trabajo(), 'imagen-1'));
    act(() => vi.advanceTimersByTime(3000));
    await act(async () => {
      await Promise.resolve();
    });

    expect(alFallar).not.toHaveBeenCalled();
    expect(result.current.errorConsulta).toContain('puede seguir en el servidor');
    expect(result.current.analizando).toBe('imagen-1');
    expect(result.current.estadoTrabajo).toBe('sin_confirmar');
  });

  it('reintenta la consulta del mismo trabajo sin volver a encolar', async () => {
    consultar.mockRejectedValueOnce(new Error('sin red'));
    const alCompletar = vi.fn();
    const { result } = renderHook(() =>
      useSeguimientoCaso({ casoId: 'caso-1', alCompletar, alFallar: vi.fn() }),
    );

    act(() => result.current.iniciar(trabajo(), 'imagen-1'));
    act(() => vi.advanceTimersByTime(3000));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.estadoTrabajo).toBe('sin_confirmar');

    consultar.mockResolvedValueOnce({ estado: 'completado' } as never);
    act(() => result.current.reintentarConsulta());
    await act(async () => {
      await Promise.resolve();
    });

    expect(consultar).toHaveBeenLastCalledWith('trabajo-1');
    expect(alCompletar).toHaveBeenCalledWith('caso-1');
    expect(result.current.estadoTrabajo).toBe('completado');
    expect(result.current.analizando).toBeNull();
  });

  it('descarta respuestas de un caso anterior', async () => {
    const espera = diferir();
    consultar.mockReturnValueOnce(espera.promesa as never);
    const alCompletar = vi.fn();
    const { result, rerender } = renderHook(
      ({ casoId }) => useSeguimientoCaso({ casoId, alCompletar, alFallar: vi.fn() }),
      { initialProps: { casoId: 'caso-1' } },
    );

    act(() => result.current.iniciar(trabajo(), 'imagen-1'));
    act(() => vi.advanceTimersByTime(3000));
    rerender({ casoId: 'caso-2' });
    await act(async () => {
      espera.resolver({ estado: 'completado' });
      await Promise.resolve();
    });

    expect(alCompletar).not.toHaveBeenCalled();
    expect(result.current.analizando).toBeNull();
  });
});
