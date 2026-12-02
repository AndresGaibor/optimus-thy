import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CorreoPage } from '../pages/admin/CorreoPage';
import { useServidorCorreo } from '../pages/admin/useServidorCorreo';

interface Peticion {
  url: string;
  metodo: string;
  cuerpo?: unknown;
}

const configuracion = {
  host: 'smtp.gmail.com',
  puerto: 587,
  seguridad: 'starttls' as const,
  usuario: 'ana.garcia@example.test',
  remitente: 'ana.garcia@example.test',
  remitente_nombre: 'OPTIMUS-THY',
  activo: true,
  tiene_password: true,
  ultima_prueba_en: null as string | null,
  ultima_prueba_ok: null as boolean | null,
};

const campos = {
  titulo: 'Restablece tu contraseña',
  mensaje: 'Recibimos una solicitud para restablecer la contraseña de tu cuenta.',
  boton: 'Elige una contraseña nueva',
  nota: 'El enlace caduca en {{expira_en}}.',
  pie: 'Si no fuiste tú, ignora este mensaje.',
};

const plantilla = {
  clave: 'recuperacion',
  asunto: 'Restablece tu contraseña',
  html: '<p>Hola {{nombre}}, <a href="{{enlace}}">elige una contraseña</a></p>',
  modo: 'visual' as const,
  campos,
  variables: ['enlace', 'expira_en', 'nombre'],
  de_fabrica: true,
};

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/administrador/correo']}>
      <CorreoPage />
    </MemoryRouter>,
  );
}

let configuracionActual: typeof configuracion;
let plantillaActual: typeof plantilla;
let fallarGuardado: boolean;
let fallarPrueba: boolean;
let fallarCargaPlantilla: boolean;
let fallarPreviewVeces: number;
let previewRespuestas: Array<{ html: string; demora: number }>;
let retenido: Promise<void> | null;
let liberarRetenido: (() => void) | null;
let retenidoPlantilla: Promise<void> | null;
let liberarPlantilla: (() => void) | null;
let retenidoRestaurar: Promise<void> | null;
let liberarRestaurar: (() => void) | null;
let peticiones: Peticion[];

beforeEach(() => {
  vi.restoreAllMocks();
  peticiones = [];
  configuracionActual = { ...configuracion };
  plantillaActual = { ...plantilla, campos: { ...campos } };
  fallarGuardado = false;
  fallarPrueba = false;
  fallarCargaPlantilla = false;
  fallarPreviewVeces = 0;
  previewRespuestas = [];
  retenido = null;
  liberarRetenido = null;
  retenidoPlantilla = null;
  liberarPlantilla = null;
  retenidoRestaurar = null;
  liberarRestaurar = null;

  const mock = vi.fn(async (entrada: Request) => {
    const cuerpo =
      entrada.method === 'GET'
        ? undefined
        : await entrada
            .clone()
            .json()
            .catch(() => undefined);
    peticiones.push({ url: entrada.url, metodo: entrada.method, cuerpo });

    if (entrada.url.includes('/plantillas-correo')) {
      if (entrada.url.endsWith('/preview')) {
        if (fallarPreviewVeces > 0) {
          fallarPreviewVeces -= 1;
          return responder({ error: { code: 'interno', message: 'Fallo de vista previa.' } }, 500);
        }
        const indice =
          peticiones.filter((peticion) => peticion.url.includes('/preview')).length - 1;
        const respuesta = previewRespuestas[indice] ?? { html: '<p>Hola Ana Pérez</p>', demora: 0 };
        if (respuesta.demora > 0) {
          await new Promise((resolver) => setTimeout(resolver, respuesta.demora));
        }
        return responder({ asunto: plantillaActual.asunto, html: respuesta.html });
      }
      if (entrada.url.endsWith('/restaurar')) {
        if (retenidoRestaurar) await retenidoRestaurar;
        plantillaActual = { ...plantilla };
        return responder(plantillaActual);
      }
      if (entrada.method === 'PUT') {
        if (retenidoPlantilla) await retenidoPlantilla;
        const datos = cuerpo as Partial<typeof plantilla>;
        plantillaActual = { ...plantillaActual, ...datos, de_fabrica: false };
        return responder(plantillaActual);
      }
      if (fallarCargaPlantilla) {
        return responder(
          { error: { code: 'interno', message: 'La plantilla no está disponible.' } },
          500,
        );
      }
      return responder(plantillaActual);
    }

    if (entrada.url.includes('/configuracion-correo/probar')) {
      if (fallarPrueba) {
        return responder(
          { error: { code: 'envio_fallido', message: 'El servidor rechazó el envío.' } },
          502,
        );
      }
      configuracionActual = {
        ...configuracionActual,
        ultima_prueba_en: '2026-12-01T14:30:00.000Z',
        ultima_prueba_ok: true,
      };
      return responder({ destinatario: 'ana.garcia@example.test' });
    }
    if (entrada.method === 'PUT') {
      if (retenido) await retenido;
      if (fallarGuardado) {
        return responder(
          { error: { code: 'remitente_invalido', message: 'El remitente no es válido.' } },
          422,
        );
      }
      const datos = cuerpo as Record<string, unknown>;
      const { password: nueva, ...resto } = datos;
      configuracionActual = {
        ...configuracionActual,
        ...(resto as Partial<typeof configuracion>),
        tiene_password: Boolean(nueva) || configuracionActual.tiene_password,
      };
      return responder(configuracionActual);
    }
    return responder(configuracionActual);
  });
  (globalThis as unknown as { fetch: typeof fetch }).fetch = mock as unknown as typeof fetch;
});

const guardarServidor = () => screen.getByRole('button', { name: /guardar cambios/i });

async function abrirPlantilla(usuario: UserEvent) {
  await usuario.click(await screen.findByRole('tab', { name: 'Plantilla de correo' }));
}

async function montarPlantilla(usuario: UserEvent) {
  montar();
  await abrirPlantilla(usuario);
  await screen.findByRole('button', { name: /guardar plantilla/i });
}

describe('configuración del correo: servidor', () => {
  it('muestra la pestaña del servidor con la contraseña guardada sin revelarla', async () => {
    montar();
    expect(await screen.findByLabelText('Usuario SMTP')).toHaveValue('ana.garcia@example.test');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
    expect(
      screen.getByText(/déjala vacía para conservar la contraseña guardada/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Contraseña almacenada')).toBeInTheDocument();
  });

  it('empieza sin cambios pendientes y con las acciones deshabilitadas', async () => {
    montar();
    await screen.findByLabelText('Usuario SMTP');
    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();
    expect(guardarServidor()).toBeDisabled();
    expect(screen.getByRole('button', { name: /^descartar$/i })).toBeDisabled();
  });

  it('muestra la ayuda y los enlaces de Gmail solo con el proveedor Gmail', async () => {
    const usuario = userEvent.setup();
    montar();
    await screen.findByLabelText('Usuario SMTP');

    const seguridad = screen.getByRole('link', { name: /verificación en dos pasos/i });
    expect(seguridad).toHaveAttribute('href', 'https://myaccount.google.com/security');
    expect(seguridad).toHaveAttribute('target', '_blank');
    expect(seguridad).toHaveAttribute('rel', 'noreferrer');
    expect(seguridad).toHaveAccessibleName(/se abre en una pestaña nueva/i);

    const aplicacion = screen.getByRole('link', { name: /contraseña de aplicación/i });
    expect(aplicacion).toHaveAttribute('href', 'https://myaccount.google.com/apppasswords');
    expect(aplicacion).toHaveAttribute('target', '_blank');

    await usuario.selectOptions(screen.getByLabelText('Proveedor'), 'otro');

    expect(
      screen.queryByRole('link', { name: /verificación en dos pasos/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /contraseña de aplicación/i }),
    ).not.toBeInTheDocument();
  });

  it('guarda sin enviar la contraseña cuando no se escribe una nueva', async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.type(await screen.findByLabelText('Nombre del remitente'), ' Equipo');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await usuario.click(guardarServidor());

    const guardado = peticiones.find(
      (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/configuracion-correo'),
    );
    expect(guardado?.cuerpo).not.toHaveProperty('password');
    expect(await screen.findByText('Configuración guardada.')).toBeInTheDocument();
    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();
  });

  it('envía la contraseña nueva cuando se escribe', async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.type(await screen.findByLabelText('Contraseña'), 'abcd efgh ijkl mnop');
    await usuario.click(guardarServidor());

    const guardado = peticiones.find(
      (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/configuracion-correo'),
    );
    const cuerpo = guardado?.cuerpo;
    const password =
      cuerpo && typeof cuerpo === 'object' && 'password' in cuerpo ? cuerpo.password : undefined;
    expect(password).toBe('abcd efgh ijkl mnop');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
  });

  it('no guarda con un remitente inválido y muestra el error junto al campo', async () => {
    const usuario = userEvent.setup();
    montar();
    const remitente = await screen.findByLabelText('Correo del remitente');
    await usuario.clear(remitente);
    await usuario.type(remitente, 'no-es-correo');
    await usuario.click(guardarServidor());

    expect(await screen.findByText('Escribe un correo válido.')).toBeInTheDocument();
    expect(peticiones.some((peticion) => peticion.metodo === 'PUT')).toBe(false);
  });

  it('muestra el error de la API sin perder el borrador', async () => {
    fallarGuardado = true;
    const usuario = userEvent.setup();
    montar();
    const nombre = await screen.findByLabelText('Nombre del remitente');
    await usuario.clear(nombre);
    await usuario.type(nombre, 'Equipo de soporte');
    await usuario.click(guardarServidor());

    expect(await screen.findByText('El remitente no es válido.')).toBeInTheDocument();
    expect(nombre).toHaveValue('Equipo de soporte');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('detecta el puerto vacío como cambio y lo restaura al descartar', async () => {
    const usuario = userEvent.setup();
    montar();
    const puerto = await screen.findByLabelText('Puerto');
    expect(puerto).toHaveValue('587');

    fireEvent.change(puerto, { target: { value: '' } });
    expect(await screen.findByText('Cambios sin guardar')).toBeInTheDocument();
    expect(guardarServidor()).toBeEnabled();

    await usuario.click(screen.getByRole('button', { name: /^descartar$/i }));
    expect(puerto).toHaveValue('587');
    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();
  });

  it('descartar restaura los campos y limpia la contraseña sin llamar a la API', async () => {
    const usuario = userEvent.setup();
    montar();
    const host = await screen.findByLabelText('Servidor');
    await usuario.clear(host);
    await usuario.type(host, 'smtp.example.test');
    await usuario.type(screen.getByLabelText('Contraseña'), 'nueva-clave');
    await usuario.click(screen.getByRole('button', { name: /^descartar$/i }));

    expect(host).toHaveValue('smtp.gmail.com');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();
    expect(peticiones.some((peticion) => peticion.metodo === 'PUT')).toBe(false);
  });

  it('el panel de estado lee la configuración guardada y no el borrador', async () => {
    const usuario = userEvent.setup();
    montar();
    const host = await screen.findByLabelText('Servidor');
    await usuario.clear(host);
    await usuario.type(host, 'smtp.example.test');
    await usuario.click(screen.getByRole('switch', { name: /habilitar correo saliente/i }));

    expect(screen.getByText('smtp.gmail.com:587')).toBeInTheDocument();
    expect(screen.getByText('Correo activo')).toBeInTheDocument();
  });

  it('bloquea la prueba mientras haya cambios sin guardar y explica por qué', async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.type(await screen.findByLabelText('Nombre del remitente'), ' Equipo');

    const prueba = screen.getByRole('button', { name: /^enviar prueba$/i });
    expect(prueba).toBeDisabled();
    expect(
      screen.getByText(/guarda o descarta los cambios antes de enviar una prueba/i),
    ).toBeInTheDocument();
  });

  it('envía una prueba con la configuración guardada y actualiza la última prueba', async () => {
    const usuario = userEvent.setup();
    montar();
    await screen.findByLabelText('Usuario SMTP');
    expect(
      screen.getByText(/todavía no se ha realizado una prueba registrada/i),
    ).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /^enviar prueba$/i }));

    expect(
      await screen.findByText(/correo de prueba enviado a ana\.garcia@example\.test/i),
    ).toBeInTheDocument();
    expect(await screen.findByText('Envío correcto')).toBeInTheDocument();
  });

  it('muestra el error real cuando la prueba falla', async () => {
    fallarPrueba = true;
    const usuario = userEvent.setup();
    montar();
    await screen.findByLabelText('Usuario SMTP');

    await usuario.click(screen.getByRole('button', { name: /^enviar prueba$/i }));

    expect(await screen.findByText('El servidor rechazó el envío.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^enviar prueba$/i })).toBeEnabled();
  });

  it('mantiene los cambios pendientes al cambiar de pestaña', async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.type(await screen.findByLabelText('Nombre del remitente'), ' Equipo');
    await abrirPlantilla(usuario);
    await usuario.click(screen.getByRole('tab', { name: 'Servidor SMTP' }));

    expect(screen.getByLabelText('Nombre del remitente')).toHaveValue('OPTIMUS-THY Equipo');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('no duplica el guardado con dos envíos seguidos', async () => {
    const usuario = userEvent.setup();
    // El tsconfig del frontend apunta a un lib anterior a ES2024, sin Promise.withResolvers.
    retenido = new Promise<void>((resolver) => {
      liberarRetenido = resolver;
    });
    montar();
    await usuario.type(await screen.findByLabelText('Nombre del remitente'), ' Equipo');

    fireEvent.click(guardarServidor());
    fireEvent.click(guardarServidor());

    await waitFor(() =>
      expect(
        peticiones.filter(
          (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/configuracion-correo'),
        ),
      ).toHaveLength(1),
    );
    liberarRetenido?.();
    expect(await screen.findByText('Configuración guardada.')).toBeInTheDocument();
  });
});

describe('refresco del estado guardado', () => {
  it('actualiza los metadatos sin pisar el borrador pendiente', async () => {
    const { result } = renderHook(() => useServidorCorreo());
    await act(async () => {
      await result.current.cargarServidor();
    });
    act(() => {
      result.current.cambiar({ remitente_nombre: 'Borrador local' });
    });

    configuracionActual = {
      ...configuracionActual,
      remitente_nombre: 'Cambiado en el servidor',
      ultima_prueba_en: '2026-12-01T14:30:00.000Z',
      ultima_prueba_ok: true,
    };
    await act(async () => {
      await result.current.refrescarEstado();
    });

    expect(result.current.borrador?.remitente_nombre).toBe('Borrador local');
    expect(result.current.guardada?.remitente_nombre).toBe('Cambiado en el servidor');
    expect(result.current.guardada?.ultima_prueba_ok).toBe(true);
    expect(result.current.avisoExterno).toMatch(/la configuración del servidor cambió/i);
  });

  it('sincroniza el borrador cuando no hay cambios pendientes', async () => {
    const { result } = renderHook(() => useServidorCorreo());
    await act(async () => {
      await result.current.cargarServidor();
    });

    configuracionActual = {
      ...configuracionActual,
      ultima_prueba_en: '2026-12-01T14:30:00.000Z',
      ultima_prueba_ok: false,
    };
    await act(async () => {
      await result.current.refrescarEstado();
    });

    expect(result.current.borrador?.ultima_prueba_ok).toBe(false);
    expect(result.current.avisoExterno).toBeNull();
  });

  it('conserva el resultado si la lectura posterior falla', async () => {
    const { result } = renderHook(() => useServidorCorreo());
    await act(async () => {
      await result.current.cargarServidor();
    });

    (globalThis as unknown as { fetch: typeof fetch }).fetch = vi.fn(async () =>
      responder({ error: { code: 'interno', message: 'Sin conexión.' } }, 500),
    ) as unknown as typeof fetch;

    await act(async () => {
      await result.current.refrescarEstado();
    });

    expect(result.current.avisoEstado).toMatch(/no se pudo actualizar el estado registrado/i);
    expect(result.current.guardada?.host).toBe('smtp.gmail.com');
  });
});

describe('editor de la plantilla', () => {
  it('muestra la barra de acciones con el estado real de la plantilla', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    expect(screen.getByRole('heading', { name: 'Recuperación de contraseña' })).toBeInTheDocument();
    expect(screen.getByText('Plantilla de fábrica')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /guardar plantilla/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /descartar/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /restaurar plantilla de fábrica/i })).toBeDisabled();
  });

  it('guarda el modo Diseño con sus campos', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Te enviamos un enlace para elegir otra contraseña.');

    await usuario.click(screen.getByRole('button', { name: /guardar plantilla/i }));

    const guardado = peticiones.find(
      (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/plantillas-correo'),
    );
    expect(guardado?.cuerpo).toMatchObject({
      modo: 'visual',
      campos: { mensaje: 'Te enviamos un enlace para elegir otra contraseña.' },
    });
    expect(await screen.findByText('Plantilla guardada.')).toBeInTheDocument();
    expect(await screen.findByText('Plantilla personalizada')).toBeInTheDocument();
  });

  it('avisa de los cambios sin guardar y bloquea guardar cuando no hay', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    expect(await screen.findByRole('button', { name: /guardar plantilla/i })).toBeDisabled();

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Otro texto.');

    expect(await screen.findByText('Cambios sin guardar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /guardar plantilla/i })).toBeEnabled();
  });

  it('conserva los dos borradores al cambiar de modo', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Texto visual propio.');

    await usuario.click(screen.getByRole('tab', { name: 'HTML' }));
    const html = screen.getByLabelText('Contenido HTML');
    await usuario.clear(html);
    await usuario.type(html, '<p>HTML propio</p>');

    await usuario.click(screen.getByRole('tab', { name: 'Diseño' }));
    expect(await screen.findByLabelText('Mensaje')).toHaveValue('Texto visual propio.');

    await usuario.click(screen.getByRole('tab', { name: 'HTML' }));
    expect(screen.getByLabelText('Contenido HTML')).toHaveValue('<p>HTML propio</p>');
  });

  it('inserta la variable reemplazando la selección del campo', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Te saluda el equipo.');

    const nodo = mensaje as HTMLTextAreaElement;
    const inicio = 'Te saluda el equipo.'.indexOf('equipo');
    nodo.setSelectionRange(inicio, inicio + 'equipo'.length);
    fireEvent.select(nodo);

    await usuario.click(screen.getByRole('button', { name: /añadir nombre en mensaje/i }));

    expect(mensaje).toHaveValue('Te saluda el {{nombre}}.');
  });

  it('inserta la variable del editor HTML en la selección', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);
    await usuario.click(screen.getByRole('tab', { name: 'HTML' }));

    const html = screen.getByLabelText('Contenido HTML');
    await usuario.clear(html);
    await usuario.type(html, '<p></p>');

    const nodo = html as HTMLTextAreaElement;
    nodo.setSelectionRange(3, 3);
    fireEvent.select(nodo);
    await usuario.click(
      screen.getByRole('button', { name: /insertar la variable enlace en el html/i }),
    );

    expect(html).toHaveValue('<p>{{enlace}}</p>');
  });

  it('valida la longitud del asunto antes de guardar', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const asunto = screen.getByLabelText('Asunto');
    fireEvent.change(asunto, { target: { value: 'x'.repeat(201) } });
    await usuario.click(screen.getByRole('button', { name: /guardar plantilla/i }));

    expect(
      await screen.findByText(/el asunto no puede superar 200 caracteres/i),
    ).toBeInTheDocument();
    expect(
      peticiones.some(
        (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/plantillas-correo'),
      ),
    ).toBe(false);
  });

  it('advierte cuando el HTML no incluye el enlace de recuperación', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);
    await usuario.click(screen.getByRole('tab', { name: 'HTML' }));
    fireEvent.change(screen.getByLabelText('Contenido HTML'), {
      target: { value: '<p>Hola {{nombre}}</p>' },
    });

    expect(await screen.findByText(/el html no incluye/i)).toBeInTheDocument();
  });

  it('descarta los cambios sin llamar a la API', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Otro texto.');
    await usuario.click(screen.getByRole('button', { name: /^descartar$/i }));

    expect(screen.getByLabelText('Mensaje')).toHaveValue(campos.mensaje);
    expect(screen.getByText('Plantilla de fábrica')).toBeInTheDocument();
    expect(peticiones.some((peticion) => peticion.metodo === 'PUT')).toBe(false);
  });

  it('bloquea la prueba con la plantilla sin guardar y explica por qué', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Otro texto.');

    const prueba = screen.getByRole('button', { name: /^enviar prueba$/i });
    expect(prueba).toBeDisabled();
    expect(screen.getByText(/guarda o descarta los cambios de la plantilla/i)).toBeInTheDocument();
  });

  it('bloquea la prueba con el servidor SMTP sin guardar', async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.type(await screen.findByLabelText('Nombre del remitente'), ' Equipo');
    await abrirPlantilla(usuario);
    await screen.findByRole('button', { name: /guardar plantilla/i });

    expect(screen.getByRole('button', { name: /^enviar prueba$/i })).toBeDisabled();
    expect(
      screen.getByText(/guarda o descarta los cambios del servidor smtp/i),
    ).toBeInTheDocument();
  });

  it('envía la prueba de la plantilla guardada', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    await usuario.click(screen.getByRole('button', { name: /^enviar prueba$/i }));

    const prueba = peticiones.find((peticion) =>
      peticion.url.includes('/configuracion-correo/probar'),
    );
    expect(prueba?.metodo).toBe('POST');
    expect(
      await screen.findByText(/correo de prueba con la plantilla actual enviado a/i),
    ).toBeInTheDocument();
  });

  it('no duplica el guardado de la plantilla', async () => {
    const usuario = userEvent.setup();
    retenidoPlantilla = new Promise<void>((resolver) => {
      liberarPlantilla = resolver;
    });
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Otro texto.');

    const guardar = screen.getByRole('button', { name: /guardar plantilla/i });
    fireEvent.click(guardar);
    fireEvent.click(guardar);

    await waitFor(() =>
      expect(
        peticiones.filter(
          (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/plantillas-correo'),
        ),
      ).toHaveLength(1),
    );
    liberarPlantilla?.();
    expect(await screen.findByText('Plantilla guardada.')).toBeInTheDocument();
  });

  it('pide confirmación y no duplica la restauración', async () => {
    plantillaActual = { ...plantillaActual, de_fabrica: false };
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    retenidoRestaurar = new Promise<void>((resolver) => {
      liberarRestaurar = resolver;
    });
    await usuario.click(screen.getByRole('button', { name: /restaurar plantilla de fábrica/i }));
    const dialogo = await screen.findByRole('dialog', { name: /restaurar plantilla de fábrica/i });

    const confirmar = within(dialogo).getByRole('button', { name: /^restaurar plantilla$/i });
    fireEvent.click(confirmar);
    fireEvent.click(confirmar);

    await waitFor(() =>
      expect(peticiones.filter((peticion) => peticion.url.includes('/restaurar'))).toHaveLength(1),
    );
    liberarRestaurar?.();
    expect(await screen.findByText('Plantilla de fábrica restaurada.')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: /restaurar plantilla de fábrica/i }),
      ).not.toBeInTheDocument(),
    );
  });

  it('muestra la vista previa que compone el servidor', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const marco = await screen.findByTitle('Vista previa del correo');
    await vi.waitFor(() => expect(marco.getAttribute('srcdoc')).toContain('Hola Ana Pérez'));
    const previa = peticiones.find((peticion) => peticion.url.includes('/preview'));
    const cuerpo = previa?.cuerpo;
    const modo = cuerpo && typeof cuerpo === 'object' && 'modo' in cuerpo ? cuerpo.modo : undefined;
    expect(modo).toBe('visual');
  });

  it('muestra el asunto real de la previsualización y el ancho móvil', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const marco = await screen.findByTitle('Vista previa del correo');
    await usuario.click(screen.getByRole('button', { name: /^móvil$/i }));
    expect(marco.parentElement?.className).toContain('max-w-80');
    expect(screen.getByText('Restablece tu contraseña')).toBeInTheDocument();
  });

  it('muestra el error de vista previa y permite reintentar', async () => {
    fallarPreviewVeces = 1;
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    expect(
      await screen.findByText(/no se pudo generar la vista previa/i, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /^reintentar$/i }));
    const marco = await screen.findByTitle('Vista previa del correo', undefined, { timeout: 3000 });
    expect(marco.getAttribute('srcdoc')).toContain('Hola Ana Pérez');
  });

  it('conserva la última vista y lo indica cuando falla una actualización', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const marco = await screen.findByTitle('Vista previa del correo');
    await vi.waitFor(() => expect(marco.getAttribute('srcdoc')).toContain('Hola Ana Pérez'));

    fallarPreviewVeces = 1;
    await usuario.type(screen.getByLabelText('Mensaje'), ' más');

    expect(
      await screen.findByText(/se muestra la última versión disponible/i, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
    expect(marco.getAttribute('srcdoc')).toContain('Hola Ana Pérez');
  });

  it('ignora una respuesta de vista previa que llega fuera de orden', async () => {
    previewRespuestas = [
      { html: '<p>VIEJO</p>', demora: 700 },
      { html: '<p>NUEVO</p>', demora: 0 },
    ];
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    await waitFor(
      () =>
        expect(peticiones.filter((peticion) => peticion.url.includes('/preview'))).toHaveLength(1),
      { timeout: 3000 },
    );

    const mensaje = screen.getByLabelText('Mensaje');
    await usuario.type(mensaje, ' más');

    const marco = await screen.findByTitle('Vista previa del correo', undefined, { timeout: 3000 });
    await vi.waitFor(() => expect(marco.getAttribute('srcdoc')).toContain('NUEVO'), {
      timeout: 3000,
    });
    await new Promise((resolver) => setTimeout(resolver, 900));
    expect(marco.getAttribute('srcdoc')).not.toContain('VIEJO');
  });

  it('invalida la vista previa en curso cuando el borrador pasa a inválido', async () => {
    previewRespuestas = [
      { html: '<p>BASE</p>', demora: 0 },
      { html: '<p>VIEJO</p>', demora: 700 },
    ];
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const marco = await screen.findByTitle('Vista previa del correo');
    await vi.waitFor(() => expect(marco.getAttribute('srcdoc')).toContain('BASE'));

    await usuario.type(screen.getByLabelText('Mensaje'), ' más');
    await waitFor(
      () =>
        expect(peticiones.filter((peticion) => peticion.url.includes('/preview'))).toHaveLength(2),
      { timeout: 3000 },
    );

    await usuario.clear(screen.getByLabelText('Asunto'));
    await new Promise((resolver) => setTimeout(resolver, 900));

    expect(marco.getAttribute('srcdoc')).toContain('BASE');
    expect(marco.getAttribute('srcdoc')).not.toContain('VIEJO');
  });

  it('advierte antes de guardar cambios pendientes del modo inactivo', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    await usuario.click(screen.getByRole('tab', { name: 'HTML' }));
    fireEvent.change(screen.getByLabelText('Contenido HTML'), {
      target: { value: '<p>Hola {{nombre}}, <a href="{{enlace}}">continúa</a></p>' },
    });
    await usuario.click(screen.getByRole('tab', { name: 'Diseño' }));

    const mensaje = screen.getByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Otro texto visual.');
    await usuario.click(screen.getByRole('button', { name: /guardar plantilla/i }));

    const dialogo = await screen.findByRole('dialog', { name: /guardar cambios pendientes/i });
    expect(within(dialogo).getByText(/el contenido de html tiene cambios/i)).toBeInTheDocument();
    expect(
      peticiones.some(
        (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/plantillas-correo'),
      ),
    ).toBe(false);

    await usuario.click(within(dialogo).getByRole('button', { name: /guardar de todos modos/i }));

    expect(await screen.findByText('Plantilla guardada.')).toBeInTheDocument();
    const guardado = peticiones.find(
      (peticion) => peticion.metodo === 'PUT' && peticion.url.includes('/plantillas-correo'),
    );
    expect(guardado?.cuerpo).toMatchObject({ modo: 'visual' });
  });

  it('comparte el bloqueo de operaciones entre servidor y plantilla', async () => {
    const usuario = userEvent.setup();
    retenidoPlantilla = new Promise<void>((resolver) => {
      liberarPlantilla = resolver;
    });
    await montarPlantilla(usuario);

    await usuario.type(screen.getByLabelText('Mensaje'), ' otro');
    await usuario.click(screen.getByRole('tab', { name: 'Servidor SMTP' }));
    await usuario.type(screen.getByLabelText('Nombre del remitente'), ' Equipo');
    await usuario.click(screen.getByRole('tab', { name: 'Plantilla de correo' }));

    fireEvent.click(await screen.findByRole('button', { name: /guardar plantilla/i }));
    await usuario.click(screen.getByRole('tab', { name: 'Servidor SMTP' }));

    expect(await screen.findByRole('button', { name: /guardar cambios/i })).toBeDisabled();
    liberarPlantilla?.();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /guardar cambios/i })).toBeEnabled(),
    );
  });

  it('inserta el marcador sin escribirlo a mano y avisa si está mal escrito', async () => {
    const usuario = userEvent.setup();
    await montarPlantilla(usuario);

    const mensaje = await screen.findByLabelText('Mensaje');
    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Te saluda el equipo. ');
    await usuario.click(screen.getByRole('button', { name: /añadir nombre en mensaje/i }));
    expect(mensaje).toHaveValue('Te saluda el equipo. {{nombre}}');
    expect(screen.getByText(/así se verá: te saluda el equipo\. ana pérez/i)).toBeInTheDocument();

    await usuario.clear(mensaje);
    await usuario.type(mensaje, 'Hola {{nombre}');
    expect(
      await screen.findByText(/los marcadores se escriben con dos llaves/i),
    ).toBeInTheDocument();
  });
});

describe('carga independiente', () => {
  it('muestra el error de la plantilla sin romper la pestaña del servidor', async () => {
    fallarCargaPlantilla = true;
    const usuario = userEvent.setup();
    montar();

    expect(await screen.findByLabelText('Usuario SMTP')).toHaveValue('ana.garcia@example.test');

    await abrirPlantilla(usuario);
    expect(await screen.findByText('La plantilla no está disponible.')).toBeInTheDocument();

    fallarCargaPlantilla = false;
    await usuario.click(screen.getByRole('button', { name: /^reintentar$/i }));
    expect(await screen.findByRole('button', { name: /guardar plantilla/i })).toBeInTheDocument();
  });
});
