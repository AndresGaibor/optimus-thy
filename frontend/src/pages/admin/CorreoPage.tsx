import { useState } from 'react';
import {
  Button,
  Callout,
  PageHeader,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../design-system';
import { CorreoConfirmaciones } from './CorreoConfirmaciones';
import { CorreoEstadoServidor } from './CorreoEstadoServidor';
import { CorreoPlantillaForm } from './CorreoPlantillaForm';
import type { EstadoPlantilla } from './CorreoPlantillaAcciones';
import { CorreoServidorForm } from './CorreoServidorForm';
import { hayCambiosEnModoInactivo } from './plantillaCorreo';
import { useCorreo } from './useCorreo';

/**
 * Configura el servidor de correo y la plantilla que usan los envíos.
 *
 * ## Cuándo usarlo
 * Es la pantalla de administración del correo saliente; requiere `ajustes.gestionar`.
 * ## Cuándo no usarlo
 * No muestra ni edita la contraseña guardada, y no gestiona usuarios ni plantillas nuevas.
 * ## Anatomía
 * Encabezado, dos pestañas (Servidor SMTP y Plantilla de correo), el formulario con su panel de
 * estado guardado y el editor de la plantilla con su vista previa.
 * ## Accesibilidad
 * Cada campo lleva etiqueta visible; los avisos se anuncian con `role="status"` o `role="alert"`
 * y el diálogo de restauración conserva el foco y bloquea el cierre mientras opera.
 * ## Responsive
 * Una columna en móvil; formulario y panel, o editor y vista previa, se colocan lado a lado desde
 * el breakpoint `xl`.
 */
export function CorreoPage() {
  const correo = useCorreo();
  const { servidor, plantilla } = correo;
  const [confirmarRestaurar, setConfirmarRestaurar] = useState(false);
  const [confirmarGuardado, setConfirmarGuardado] = useState(false);

  const modoInactivo = plantilla.borrador.modo === 'visual' ? 'HTML' : 'Diseño';
  const estadoPlantilla: EstadoPlantilla = plantilla.sinGuardar
    ? 'cambios'
    : plantilla.guardada?.de_fabrica
      ? 'fabrica'
      : 'personalizada';

  const motivoPruebaPlantilla = (() => {
    if (correo.ocupado) return 'Espera a que termine la operación en curso.';
    if (plantilla.sinGuardar) {
      return 'Guarda o descarta los cambios de la plantilla antes de enviar una prueba.';
    }
    if (servidor.sinGuardar) {
      return 'Guarda o descarta los cambios del servidor SMTP antes de enviar una prueba.';
    }
    if (!servidor.guardada?.activo) {
      return 'Activa el correo saliente y guarda los cambios para enviar una prueba.';
    }
    if (!servidor.guardada?.tiene_password) {
      return 'Guarda una contraseña SMTP para enviar una prueba.';
    }
    return null;
  })();

  const motivoPruebaServidor = correo.ocupado
    ? 'Hay una operación en curso; espera para enviar la prueba.'
    : null;

  const restaurar = async () => {
    if (await plantilla.restaurar()) setConfirmarRestaurar(false);
  };

  const guardarPlantilla = async () => {
    if (correo.ocupado || plantilla.guardando || plantilla.restaurando) return;
    if (hayCambiosEnModoInactivo(plantilla.guardada, plantilla.borrador)) {
      setConfirmarGuardado(true);
      return;
    }
    await plantilla.guardar();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Correo"
        description="Configura los envíos del sistema y las plantillas de recuperación."
      />

      <Tabs defaultValue="servidor">
        <TabsList>
          <TabsTrigger value="servidor">Servidor SMTP</TabsTrigger>
          <TabsTrigger value="plantilla">Plantilla de correo</TabsTrigger>
        </TabsList>

        <TabsContent value="servidor">
          {correo.cargandoServidor ? (
            <Spinner size="lg" label="Cargando configuración del correo" />
          ) : null}

          {!correo.cargandoServidor && correo.errorServidor && !servidor.guardada ? (
            <div className="space-y-4">
              <Callout tone="danger" title="No se pudo cargar la configuración">
                {correo.errorServidor}
              </Callout>
              <Button variant="outline" onClick={() => void correo.recargarServidor()}>
                Reintentar
              </Button>
            </div>
          ) : null}

          {!correo.cargandoServidor && servidor.guardada && servidor.borrador ? (
            <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
              <div className="min-w-0 flex-1 xl:max-w-200">
                <CorreoServidorForm
                  guardada={servidor.guardada}
                  borrador={servidor.borrador}
                  preset={servidor.preset}
                  password={servidor.password}
                  puertoTexto={servidor.puertoTexto}
                  errores={servidor.errores}
                  guardando={servidor.guardando}
                  probando={servidor.probando}
                  ocupado={correo.ocupado}
                  sinGuardar={servidor.sinGuardar}
                  mensaje={servidor.mensaje}
                  avisoExterno={servidor.avisoExterno}
                  onChange={servidor.cambiar}
                  onPreset={servidor.elegirPreset}
                  onPassword={servidor.setPassword}
                  onPuerto={servidor.cambiarPuerto}
                  onGuardar={() => void correo.guardarServidor()}
                  onDescartar={servidor.descartar}
                />
              </div>
              <div className="xl:w-80 xl:shrink-0">
                <CorreoEstadoServidor
                  guardada={servidor.guardada}
                  guardando={servidor.guardando}
                  probando={servidor.probando}
                  sinGuardar={servidor.sinGuardar}
                  bloqueoPlantilla={motivoPruebaServidor}
                  mensaje={servidor.mensajePrueba}
                  avisoEstado={servidor.avisoEstado}
                  onProbar={() => void correo.enviarPrueba()}
                />
              </div>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="plantilla">
          {correo.cargandoPlantilla ? (
            <Spinner size="lg" label="Cargando plantilla del correo" />
          ) : null}

          {!correo.cargandoPlantilla && correo.errorPlantilla && !plantilla.guardada ? (
            <div className="space-y-4">
              <Callout tone="danger" title="No se pudo cargar la plantilla">
                {correo.errorPlantilla}
              </Callout>
              <Button variant="outline" onClick={() => void correo.recargarPlantilla()}>
                Reintentar
              </Button>
            </div>
          ) : null}

          {!correo.cargandoPlantilla && plantilla.guardada ? (
            <CorreoPlantillaForm
              borrador={plantilla.borrador}
              errores={plantilla.errores}
              valido={plantilla.valido}
              sinGuardar={plantilla.sinGuardar}
              estado={estadoPlantilla}
              deFabrica={plantilla.guardada.de_fabrica === true}
              modoGuardado={plantilla.guardada.modo}
              mensaje={plantilla.mensaje}
              guardando={plantilla.guardando}
              restaurando={plantilla.restaurando}
              probando={servidor.probando}
              ocupado={correo.ocupado}
              motivoPrueba={motivoPruebaPlantilla}
              vista={plantilla.vista}
              vistaEstado={plantilla.vistaEstado}
              vistaError={plantilla.vistaError}
              onCambiar={plantilla.cambiar}
              onDescartar={plantilla.descartar}
              onGuardar={() => void guardarPlantilla()}
              onProbar={() => void correo.enviarPruebaPlantilla()}
              onRestaurar={() => setConfirmarRestaurar(true)}
              onReintentarVista={plantilla.reintentarVista}
            />
          ) : null}
        </TabsContent>
      </Tabs>

      <CorreoConfirmaciones
        guardadoPendiente={confirmarGuardado}
        modoActivo={plantilla.borrador.modo === 'visual' ? 'Diseño' : 'HTML'}
        modoInactivo={modoInactivo}
        onCambiarGuardado={setConfirmarGuardado}
        onGuardarDeTodosModos={() => {
          setConfirmarGuardado(false);
          void plantilla.guardar();
        }}
        restaurarAbierto={confirmarRestaurar}
        restaurando={plantilla.restaurando}
        onCambiarRestaurar={setConfirmarRestaurar}
        onRestaurar={() => void restaurar()}
      />
    </div>
  );
}
