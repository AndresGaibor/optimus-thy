import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { ErrorBoundary } from './components/ErrorBoundary';
import { instalarCapturaConsola, instalarCapturaErrores } from './lib/observabilidad';
import { instalarObservacionFetch } from './lib/observabilidadRed';
import { SessionProvider } from './session/SessionContext';
import './styles/tokens.css';

const temaGuardado = window.localStorage.getItem('optimus-tema');
if (temaGuardado === 'oscuro') {
  document.documentElement.classList.add('dark');
}

async function arrancar(): Promise<void> {
  instalarCapturaErrores();
  instalarCapturaConsola();
  instalarObservacionFetch();
  if (import.meta.env.DEV && import.meta.env.VITE_MSW === 'demo') {
    const { worker, instalarFalloDemoDesdeUrl } = await import('./mocks/browser');
    await worker.start({
      onUnhandledRequest: 'bypass',
      serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    });
    instalarFalloDemoDesdeUrl();
  }
  const container = document.getElementById('root');
  if (!container) {
    throw new Error('No se encontró el contenedor raíz');
  }
  createRoot(container).render(
    <StrictMode>
      <ErrorBoundary>
        <BrowserRouter>
          <SessionProvider>
            <AppRoutes />
          </SessionProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </StrictMode>,
  );
}

void arrancar();
