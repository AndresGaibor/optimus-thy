import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MAX_AJUSTE, MIN_AJUSTE, useVistaEcografia } from '../pages/medico/visor/useVistaEcografia';

describe('estado de presentación del visor', () => {
  it('limita zoom, pan, brillo y contraste', () => {
    const { result } = renderHook(() => useVistaEcografia('imagen-1'));

    for (let i = 0; i < 10; i += 1) act(() => result.current.acercar({ x: 100, y: 100 }));
    expect(result.current.zoom).toBe(2);

    act(() => result.current.moverPan({ x: 500, y: -500 }, { x: 100, y: 100 }));
    expect(result.current.pan).toEqual({ x: 100, y: -100 });

    act(() => result.current.cambiarBrillo(1000));
    act(() => result.current.cambiarContraste(-10));
    expect(result.current.brillo).toBe(MAX_AJUSTE);
    expect(result.current.contraste).toBe(MIN_AJUSTE);
  });

  it('reajusta el desplazamiento al reducir los límites del viewport', () => {
    const { result } = renderHook(() => useVistaEcografia('imagen-1'));
    act(() => result.current.acercar({ x: 100, y: 100 }));
    act(() => result.current.moverPan({ x: 80, y: -80 }, { x: 100, y: 100 }));
    expect(result.current.pan).toEqual({ x: 80, y: -80 });

    act(() => result.current.reajustarPan({ x: 20, y: 10 }));
    expect(result.current.pan).toEqual({ x: 20, y: -10 });
  });

  it('distingue ajustar a ventana de restablecer todos los ajustes', () => {
    const { result } = renderHook(() => useVistaEcografia('imagen-1'));
    act(() => result.current.acercar({ x: 100, y: 100 }));
    act(() => result.current.cambiarBrillo(120));
    act(() => result.current.cambiarContraste(90));
    act(() => result.current.moverPan({ x: 20, y: 10 }, { x: 100, y: 100 }));

    act(() => result.current.ajustarAVentana());
    expect(result.current.zoom).toBe(1);
    expect(result.current.pan).toEqual({ x: 0, y: 0 });
    expect(result.current.brillo).toBe(120);
    expect(result.current.contraste).toBe(90);

    act(() => result.current.restablecer());
    expect(result.current.brillo).toBe(100);
    expect(result.current.contraste).toBe(100);
  });

  it('reinicia todos los valores al cambiar de imagen', () => {
    const { result, rerender } = renderHook(({ id }) => useVistaEcografia(id), {
      initialProps: { id: 'imagen-1' },
    });
    act(() => result.current.acercar({ x: 100, y: 100 }));
    act(() => result.current.cambiarBrillo(130));

    rerender({ id: 'imagen-2' });
    expect(result.current.zoom).toBe(1);
    expect(result.current.pan).toEqual({ x: 0, y: 0 });
    expect(result.current.brillo).toBe(100);
    expect(result.current.contraste).toBe(100);
  });
});
