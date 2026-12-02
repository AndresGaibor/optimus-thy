import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CasoPage } from '../pages/medico/CasoPage';

const CASO = {
  id: 'caso-demo',
  codigo: 'CASO-0001',
  paciente_id: 'pac-demo',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-05-01T09:00:00Z',
  tiene_ficha: false,
  documentos: 0,
  imagenes: 1,
  consentimientos: 1,
};
const IMAGEN = {
  id: 'img-1',
  caso_id: 'caso-demo',
  sha256: 'a'.repeat(64),
  formato: 'png',
  ancho: 300,
  alto: 300,
  tamano_bytes: 2048,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-05-01T09:05:00Z',
  url: 'https://storage.local/img.png',
  url_expira_en: 600,
};
const RESULTADO = {
  id: 'inf-1',
  imagen_id: 'img-1',
  modelo: { id: 'm1', nombre: 'Swin', version: '1.0' },
  resultado: 'benigno',
  confianza: 0.9,
  tiempo_ms: 1000,
  ancho: 300,
  alto: 300,
  version_contrato: '1.1',
  huella_modelos: 'a74d',
  umbrales: { max_nodulos: 3 },
  creado_en: '2026-05-01T09:10:00Z',
  nodulos: [],
};
const ATENCION = {
  id: 'cons-1',
  caso_id: 'caso-demo',
  base_legal: 'atencion_de_salud',
  version_texto: 'v1',
  otorgado_en: '2026-05-01T09:00:00Z',
  revocado_en: null,
  vigente: true,
};
const INVESTIGACION = { ...ATENCION, id: 'cons-2', base_legal: 'investigacion_con_anonimizacion' };
type ConsentimientoFixture = Omit<typeof ATENCION, 'revocado_en' | 'vigente'> & {
  revocado_en: string | null;
  vigente: boolean;
};

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function montar(ruta = '/casos/caso-demo') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/casos/:casoId" element={<CasoPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('espacio de trabajo del caso', () => {
  let consentimientos: ConsentimientoFixture[] = [INVESTIGACION];
  let fallarImagenes = false;
  let peticiones: string[];

  beforeEach(() => {
    consentimientos = [INVESTIGACION];
    fallarImagenes = false;
    peticiones = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const request = input instanceof Request ? input : null;
      const url = request ? request.url : String(input);
      const metodo = request?.method ?? 'GET';
      peticiones.push(`${metodo} ${new URL(url, 'http://localhost').pathname}`);
      if (url.endsWith('/casos/caso-demo') && metodo === 'GET') return json(CASO);
      if (url.endsWith('/casos/caso-demo/imagenes')) {
        return fallarImagenes
          ? json({ error: { code: 'interno' } }, 500)
          : json({ total: 1, items: [IMAGEN] });
      }
      if (url.endsWith('/casos/caso-demo/inferencias')) {
        return json({ total: 1, items: [RESULTADO] });
      }
      if (url.endsWith('/casos/caso-demo/consentimientos') && metodo === 'GET') {
        return json({ total: consentimientos.length, items: consentimientos });
      }
      if (url.endsWith('/casos/caso-demo/consentimientos') && metodo === 'POST') {
        const cuerpo = (await request?.clone().json()) as {
          base_legal: string;
          version_texto: string;
        };
        const creado = {
          ...ATENCION,
          id: 'cons-nuevo',
          base_legal: cuerpo.base_legal,
          version_texto: cuerpo.version_texto,
        };
        consentimientos = [...consentimientos, creado];
        return json(creado, 201);
      }
      if (url.includes('/consentimientos/') && url.endsWith('/revocar')) {
        const id = url.split('/').slice(-2)[0];
        consentimientos = consentimientos.map((consentimiento) =>
          consentimiento.id === id
            ? { ...consentimiento, vigente: false, revocado_en: '2026-12-01T10:00:00Z' }
            : consentimiento,
        );
        return json(consentimientos.find((consentimiento) => consentimiento.id === id));
      }
      if (url.endsWith('/casos/caso-demo/cronologia')) return json([]);
      if (url.endsWith('/casos/caso-demo/ficha')) {
        return json({
          caso_id: 'caso-demo',
          registrada: false,
          cerrada_en: null,
          cerrada_por_id: null,
          cerrada_por_nombre: null,
        });
      }
      if (url.endsWith('/casos/caso-demo/ficha/historial')) return json({ items: [] });
      return json({ error: { code: 'no_encontrado' } }, 404);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('cambia de pestaña sin repetir los recursos del caso', async () => {
    const usuario = userEvent.setup();
    montar('/casos/caso-demo?tab=resultados');

    expect(await screen.findByText('Resultados del caso')).toBeInTheDocument();
    expect(await screen.findByText('Benigno')).toBeInTheDocument();
    const antes = peticiones.filter(
      (peticion) => peticion === 'GET /casos/caso-demo/imagenes',
    ).length;

    await usuario.click(screen.getByRole('tab', { name: 'Ecografías' }));
    expect(await screen.findByText('Ecografías del caso')).toBeInTheDocument();
    expect(
      peticiones.filter((peticion) => peticion === 'GET /casos/caso-demo/imagenes'),
    ).toHaveLength(antes);
  });

  it('mantiene errores independientes y bloquea el análisis sin consentimiento válido', async () => {
    fallarImagenes = true;
    montar();

    expect(await screen.findByText('No se pudieron cargar las ecografías.')).toBeInTheDocument();
    const usuario = userEvent.setup();
    await usuario.click(screen.getByRole('tab', { name: 'Resultados' }));
    expect(await screen.findByText('Benigno')).toBeInTheDocument();

    await usuario.click(screen.getByRole('tab', { name: 'Consentimientos' }));
    expect(
      await screen.findByText(/no analizarlas hasta registrar un consentimiento vigente/i),
    ).toBeInTheDocument();
  });

  it('no habilita el análisis con un consentimiento de otra finalidad', async () => {
    const usuario = userEvent.setup();
    montar();

    await screen.findByText('Ecografías del caso');
    const analizar = await screen.findByRole('button', { name: 'Analizar' });
    expect(analizar).toBeDisabled();

    await usuario.click(screen.getByRole('tab', { name: 'Consentimientos' }));
    expect(
      await screen.findByText(/no analizarlas hasta registrar un consentimiento vigente/i),
    ).toBeInTheDocument();
  });

  it('registra un consentimiento con validación y refresca el requisito', async () => {
    const usuario = userEvent.setup();
    montar('/casos/caso-demo?tab=consentimientos');
    await screen.findByRole('heading', { name: 'Consentimientos' });
    await usuario.click(screen.getByRole('button', { name: 'Registrar consentimiento' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Registrar consentimiento' });
    const version = within(dialogo).getByLabelText(/Versión del texto firmado/i);
    await usuario.clear(version);
    await usuario.type(version, 'a b');
    await usuario.click(within(dialogo).getByRole('button', { name: 'Registrar consentimiento' }));
    expect(await within(dialogo).findByText(/Usa entre 1 y 32 caracteres/i)).toBeInTheDocument();
    expect(peticiones.filter((peticion) => peticion.startsWith('POST'))).toHaveLength(0);

    await usuario.clear(version);
    await usuario.type(version, 'v2');
    await usuario.click(within(dialogo).getByRole('button', { name: 'Registrar consentimiento' }));
    await waitFor(() =>
      expect(peticiones.filter((peticion) => peticion.startsWith('POST'))).toHaveLength(1),
    );
    expect(await screen.findByText('Atención de salud')).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Registrar consentimiento' }),
    ).not.toBeInTheDocument();
  });

  it('no revoca hasta confirmar y actualiza el estado real', async () => {
    consentimientos = [ATENCION];
    const usuario = userEvent.setup();
    montar('/casos/caso-demo?tab=consentimientos');
    await screen.findByText('Atención de salud');
    await usuario.click(screen.getByRole('button', { name: 'Revocar' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Revocar consentimiento' });
    expect(peticiones.filter((peticion) => peticion.includes('POST'))).toHaveLength(0);
    expect(within(dialogo).getByText(/efecto inmediato/i)).toBeInTheDocument();
    await usuario.click(within(dialogo).getByRole('button', { name: 'Confirmar revocación' }));

    await waitFor(() =>
      expect(peticiones.filter((peticion) => peticion.endsWith('/revocar'))).toHaveLength(1),
    );
    expect(await screen.findByText('Revocado')).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Revocar consentimiento' }),
    ).not.toBeInTheDocument();
  });
});
