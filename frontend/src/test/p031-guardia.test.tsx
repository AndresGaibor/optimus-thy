import { useCallback, useEffect, useRef } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { Ficha } from '../api/fichas';
import { FichaContextProvider, useFichaContext } from '../pages/medico/FichaContext';
import { GuardiaFicha } from '../pages/medico/GuardiaFicha';

const fichaBase: Ficha = {
  caso_id: 'caso-1',
  tsh: '2.300',
  tsh_unidad: 'µUI/mL',
  tsh_fecha: null,
  t3: null,
  t3_unidad: null,
  t3_fecha: null,
  t4: null,
  t4_unidad: null,
  t4_fecha: null,
  tamano_nodulo_mm: null,
  lateralidad: null,
  edad_anios: 46,
  sexo: 'femenino',
  antecedente_familiar_cancer_tiroideo: true,
  composicion_nodulo: null,
  ecogenicidad: null,
  forma_nodulo: null,
  margenes_nodulo: null,
  focos_ecogenicos: [],
  tirads_puntaje: null,
  tirads: null,
  bethesda: null,
  resultado_histopatologico: null,
  estado_malignidad: null,
  cie10: null,
  tipo_diagnostico: null,
  tipo_consulta: null,
};

function Ubicacion() {
  const { pathname, search } = useLocation();
  return <output data-testid="ubicacion">{pathname + search}</output>;
}

function Editor() {
  const ficha = useFichaContext();
  const iniciado = useRef(false);
  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    ficha.inicializar(fichaBase);
  }, [ficha]);

  const guardar = useCallback(async () => {
    ficha.confirmarGuardado({ ...fichaBase, tsh: '3.5' });
    return { ok: true, mensaje: 'Guardado' };
  }, [ficha.confirmarGuardado]);
  useEffect(() => ficha.registrarGuardar(guardar), [ficha.registrarGuardar, guardar]);

  return (
    <>
      <output data-testid="valor-tsh">{ficha.valores?.tsh ?? ''}</output>
      <button type="button" onClick={() => ficha.setValores((v) => ({ ...v, tsh: '3.5' }))}>
        Editar TSH
      </button>
      <Link to="/caso/b">Ir a caso B</Link>
      <Link to="/caso/c">Ir a caso C</Link>
      <Link to="/caso/d">Ir a caso D</Link>
      <Routes>
        <Route path="/caso/:id" element={<Ubicacion />} />
      </Routes>
      <GuardiaFicha />
    </>
  );
}

function montar() {
  return render(
    <BrowserRouter>
      <FichaContextProvider casoId="caso-1">
        <Editor />
      </FichaContextProvider>
    </BrowserRouter>,
  );
}

describe('guardia de ficha P03.1', () => {
  it('intercepta enlaces y cancelaciones reiteradas sin perder el borrador', async () => {
    window.history.replaceState(null, '', '/caso/a');
    const user = userEvent.setup();
    montar();
    await waitFor(() => expect(screen.getByTestId('valor-tsh')).toHaveTextContent('2.300'));
    await user.click(screen.getByRole('button', { name: 'Editar TSH' }));
    expect(screen.getByTestId('valor-tsh')).toHaveTextContent('3.5');

    for (let intento = 0; intento < 2; intento += 1) {
      await user.click(screen.getByRole('link', { name: 'Ir a caso B' }));
      expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/a');
      await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('valor-tsh')).toHaveTextContent('3.5');
    }
  });

  it('intercepta atrás con borrador y conserva el destino hasta cancelar', async () => {
    window.history.replaceState(null, '', '/caso/a');
    const user = userEvent.setup();
    montar();
    await waitFor(() => expect(screen.getByTestId('valor-tsh')).toHaveTextContent('2.300'));

    await user.click(screen.getByRole('link', { name: 'Ir a caso B' }));
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/b'));
    await user.click(screen.getByRole('button', { name: 'Editar TSH' }));

    for (let intento = 0; intento < 2; intento += 1) {
      window.history.back();
      await waitFor(() =>
        expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument(),
      );
      await waitFor(() => expect(window.location.pathname).toBe('/caso/b'));
      expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/b');
      await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
      expect(screen.getByTestId('valor-tsh')).toHaveTextContent('3.5');
    }
  });

  it.each([
    { direccion: 'atrás', resolucion: 'Descartar cambios' },
    { direccion: 'atrás', resolucion: 'Guardar y continuar' },
    { direccion: 'adelante', resolucion: 'Descartar cambios' },
    { direccion: 'adelante', resolucion: 'Guardar y continuar' },
  ])(
    'conserva el historial completo al confirmar $direccion con «$resolucion»',
    async ({ direccion, resolucion }) => {
      window.history.replaceState({ idx: 0, key: 'inicial' }, '', '/caso/a');
      const largoBase = window.history.length;
      const user = userEvent.setup();
      montar();
      await waitFor(() => expect(screen.getByTestId('valor-tsh')).toHaveTextContent('2.300'));

      await user.click(screen.getByRole('link', { name: 'Ir a caso B' }));
      await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/b'));
      await user.click(screen.getByRole('link', { name: 'Ir a caso C' }));
      await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/c'));
      if (direccion === 'adelante') {
        await user.click(screen.getByRole('link', { name: 'Ir a caso D' }));
        await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/d'));
        expect(window.history.length).toBe(largoBase + 3);
        window.history.back();
        await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/c'));
      } else {
        expect(window.history.length).toBe(largoBase + 2);
      }
      if (direccion === 'adelante') {
        window.history.back();
        await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/b'));
      }
      await waitFor(() => expect(screen.getByTestId('valor-tsh')).toHaveTextContent('2.300'));
      await user.click(screen.getByRole('button', { name: 'Editar TSH' }));

      if (direccion === 'atrás') window.history.back();
      else window.history.forward();
      await waitFor(() =>
        expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument(),
      );
      await user.click(screen.getByRole('button', { name: resolucion }));
      const esperado = direccion === 'atrás' ? '/caso/b' : '/caso/c';
      const largoEsperado = largoBase + (direccion === 'adelante' ? 3 : 2);
      await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent(esperado));
      expect(window.history.length).toBe(largoEsperado);

      window.history.back();
      await waitFor(() =>
        expect(screen.getByTestId('ubicacion')).toHaveTextContent(
          direccion === 'atrás' ? '/caso/a' : '/caso/b',
        ),
      );
      expect(window.history.length).toBe(largoEsperado);
      window.history.forward();
      await waitFor(() =>
        expect(screen.getByTestId('ubicacion')).toHaveTextContent(
          direccion === 'atrás' ? '/caso/b' : '/caso/c',
        ),
      );
      window.history.forward();
      await waitFor(() =>
        expect(screen.getByTestId('ubicacion')).toHaveTextContent(
          direccion === 'atrás' ? '/caso/c' : '/caso/d',
        ),
      );
    },
  );

  it('restaura atrás/adelante sin truncar el historial hacia adelante', async () => {
    window.history.replaceState(null, '', '/caso/a');
    const user = userEvent.setup();
    montar();
    await waitFor(() => expect(screen.getByTestId('valor-tsh')).toHaveTextContent('2.300'));

    await user.click(screen.getByRole('link', { name: 'Ir a caso B' }));
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/b'));
    window.history.back();
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/a'));

    await user.click(screen.getByRole('button', { name: 'Editar TSH' }));
    expect(screen.getByTestId('valor-tsh')).toHaveTextContent('3.5');

    window.history.forward();
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument(),
    );
    await waitFor(() => expect(window.location.pathname).toBe('/caso/a'));
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/a');
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByTestId('valor-tsh')).toHaveTextContent('3.5');

    window.history.forward();
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument(),
    );
    await waitFor(() => expect(window.location.pathname).toBe('/caso/a'));
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/caso/a');
  });
});
