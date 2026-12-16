import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Callout, Dialog } from '../../design-system';
import { useFichaContext } from './FichaContext';

interface EstadoHistorial {
  idx?: number;
}

/** Intercepta cambios de pestaña, enlaces, historial y salida del navegador si el borrador está sucio. */
export function GuardiaFicha() {
  const ficha = useFichaContext();
  const navigate = useNavigate();
  const location = useLocation();
  const urlActual = `${location.pathname}${location.search}${location.hash}`;
  const urlActualRef = useRef(urlActual);
  const indiceRef = useRef<number | null>(null);
  const restaurandoPopRef = useRef(false);
  const permitirPopRef = useRef(false);

  useEffect(() => {
    urlActualRef.current = urlActual;
    const indice = (window.history.state as EstadoHistorial | null)?.idx;
    if (typeof indice === 'number') indiceRef.current = indice;
  }, [urlActual]);

  useEffect(() => {
    if (!ficha.dirty) return;
    const advertir = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', advertir);
    return () => window.removeEventListener('beforeunload', advertir);
  }, [ficha.dirty]);

  useEffect(() => {
    if (!ficha.dirty) return;
    permitirPopRef.current = false;
    restaurandoPopRef.current = false;

    const interceptarEnlace = (evento: MouseEvent) => {
      if (
        evento.defaultPrevented ||
        evento.button !== 0 ||
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey ||
        !(evento.target instanceof Element)
      ) {
        return;
      }
      const enlace = evento.target.closest<HTMLAnchorElement>('a[href]');
      if (!enlace || enlace.hasAttribute('download') || enlace.target === '_blank') return;
      const destino = new URL(enlace.href, window.location.href);
      if (destino.protocol !== 'http:' && destino.protocol !== 'https:') return;
      const ruta = `${destino.pathname}${destino.search}${destino.hash}`;
      const mismaRuta =
        destino.origin === window.location.origin &&
        `${destino.pathname}${destino.search}` ===
          `${window.location.pathname}${window.location.search}`;
      if (mismaRuta || ruta === urlActualRef.current) return;

      evento.preventDefault();
      evento.stopPropagation();
      ficha.solicitarNavegacion(() => {
        if (destino.origin === window.location.origin) navigate(ruta);
        else window.location.assign(destino.href);
      });
    };

    const interceptarHistorial = (evento: PopStateEvent) => {
      if (permitirPopRef.current) {
        // Es la navegación real ya confirmada: deja que el router la procese.
        permitirPopRef.current = false;
        return;
      }
      if (restaurandoPopRef.current) {
        restaurandoPopRef.current = false;
        evento.stopImmediatePropagation();
        return;
      }
      const destino = new URL(window.location.href);
      const destinoRuta = `${destino.pathname}${destino.search}${destino.hash}`;
      const destinoIdx = (evento.state as EstadoHistorial | null)?.idx;
      const actualIdx = indiceRef.current;
      evento.stopImmediatePropagation();
      if (typeof destinoIdx === 'number' && actualIdx !== null && destinoIdx !== actualIdx) {
        // Vuelve a la entrada actual sin truncar el historial hacia adelante.
        const delta = destinoIdx - actualIdx;
        restaurandoPopRef.current = true;
        window.history.go(-delta);
        ficha.solicitarNavegacion(() => {
          // Tras guardar/descartar, recorre la entrada existente; no inserta una duplicada.
          permitirPopRef.current = true;
          window.history.go(delta);
        });
      } else {
        window.history.pushState(window.history.state, '', urlActualRef.current);
        ficha.solicitarNavegacion(() => navigate(destinoRuta));
      }
    };

    document.addEventListener('click', interceptarEnlace, true);
    window.addEventListener('popstate', interceptarHistorial, true);
    return () => {
      document.removeEventListener('click', interceptarEnlace, true);
      window.removeEventListener('popstate', interceptarHistorial, true);
    };
  }, [ficha.dirty, ficha.solicitarNavegacion, navigate]);

  return (
    <Dialog
      open={ficha.hayNavegacionPendiente}
      onOpenChange={(abierto) => {
        if (!abierto) void ficha.resolverNavegacion('seguir');
      }}
      title="Cambios sin guardar"
      description="Hay cambios clínicos sin guardar. Elige qué hacer antes de continuar."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => void ficha.resolverNavegacion('seguir')}>
            Seguir editando
          </Button>
          <Button variant="secondary" onClick={() => void ficha.resolverNavegacion('descartar')}>
            Descartar cambios
          </Button>
          {ficha.puedeGuardarDesdeGuardia ? (
            <Button onClick={() => void ficha.resolverNavegacion('guardar')}>
              Guardar y continuar
            </Button>
          ) : null}
        </div>
      }
    >
      {ficha.errorNavegacion ? (
        <Callout tone="danger" role="alert">
          {ficha.errorNavegacion}
        </Callout>
      ) : null}
    </Dialog>
  );
}
