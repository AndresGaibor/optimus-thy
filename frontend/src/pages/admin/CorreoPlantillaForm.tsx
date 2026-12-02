import { useState } from 'react';
import { Button, Callout, Tabs, TabsContent, TabsList, TabsTrigger } from '../../design-system';
import type { MensajeCorreo } from './CorreoServidorForm';
import { CorreoCampoPlantilla } from './CorreoCampoPlantilla';
import { CorreoEditorHtml } from './CorreoEditorHtml';
import { CorreoPlantillaAcciones, type EstadoPlantilla } from './CorreoPlantillaAcciones';
import { CorreoVistaPrevia } from './CorreoVistaPrevia';
import type {
  BorradorPlantilla,
  ErroresPlantilla,
  EstadoVista,
  ModoPlantilla,
  VistaCorreo,
} from './plantillaCorreo';
import { ASUNTO_CAMPO, CAMPOS } from './plantilla-marcadores';

export interface CorreoPlantillaFormProps {
  borrador: BorradorPlantilla;
  errores: ErroresPlantilla;
  valido: boolean;
  sinGuardar: boolean;
  estado: EstadoPlantilla;
  deFabrica: boolean;
  modoGuardado: ModoPlantilla;
  mensaje: MensajeCorreo | null;
  guardando: boolean;
  restaurando: boolean;
  probando: boolean;
  ocupado: boolean;
  motivoPrueba: string | null;
  vista: VistaCorreo | null;
  vistaEstado: EstadoVista;
  vistaError: string | null;
  onCambiar: (parcial: Partial<BorradorPlantilla>) => void;
  onDescartar: () => void;
  onGuardar: () => void;
  onProbar: () => void;
  onRestaurar: () => void;
  onReintentarVista: () => void;
}

/**
 * Editor del correo de recuperación con barra de acciones, edición y vista previa.
 *
 * ## Cuándo usarlo
 * En `/administrador/correo`, pestaña Plantilla, para cambiar el asunto y el cuerpo del correo.
 * ## Cuándo no usarlo
 * No sirve para cambiar el servidor SMTP ni para otras plantillas que no existan todavía.
 * ## Anatomía
 * Barra de acciones, panel con asunto, modo Diseño/HTML y restauración secundaria, y a la derecha
 * la vista previa compuesta por el servidor.
 * ## Accesibilidad
 * Etiquetas visibles y errores asociados a cada campo; el resultado se anuncia con `role="status"`
 * y el selector de ancho con `aria-pressed`.
 * ## Responsive
 * Una columna por debajo de `xl`; desde ahí, editor y vista previa lado a lado sin desbordar.
 */
export function CorreoPlantillaForm({
  borrador,
  errores,
  valido,
  sinGuardar,
  estado,
  deFabrica,
  modoGuardado,
  mensaje,
  guardando,
  restaurando,
  probando,
  ocupado,
  motivoPrueba,
  vista,
  vistaEstado,
  vistaError,
  onCambiar,
  onDescartar,
  onGuardar,
  onProbar,
  onRestaurar,
  onReintentarVista,
}: CorreoPlantillaFormProps) {
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [intentado, setIntentado] = useState(false);
  const bloqueado = guardando || restaurando;
  const visible = (clave: string) => intentado || Boolean(tocados[clave]);
  const tocar = (clave: string) => setTocados((actual) => ({ ...actual, [clave]: true }));

  const guardar = () => {
    setIntentado(true);
    if (valido) onGuardar();
  };

  return (
    <div className="grid gap-4">
      <CorreoPlantillaAcciones
        estado={estado}
        guardando={guardando}
        restaurando={restaurando}
        probando={probando}
        ocupado={ocupado}
        motivoPrueba={motivoPrueba}
        onDescartar={onDescartar}
        onGuardar={guardar}
        onProbar={onProbar}
      />

      <div className="grid min-w-0 gap-5 xl:grid-cols-11 xl:items-start">
        <section className="min-w-0 rounded-card border border-border bg-surface p-4 lg:p-5 xl:col-span-5">
          <h2 className="text-base font-semibold text-foreground">Contenido del correo</h2>

          <div className="mt-4">
            <CorreoCampoPlantilla
              campo={ASUNTO_CAMPO}
              valor={borrador.asunto}
              error={errores.asunto}
              mostrarError={visible('asunto')}
              deshabilitado={bloqueado}
              onCambio={(asunto) => onCambiar({ asunto })}
              onTocar={() => tocar('asunto')}
            />
          </div>

          <div className="my-4 border-t border-border" />

          <Tabs
            value={borrador.modo}
            onValueChange={(valor) => onCambiar({ modo: valor as ModoPlantilla })}
          >
            <TabsList className="h-9 w-auto items-center gap-1 rounded-control border border-border bg-surface-subtle p-1">
              <TabsTrigger
                value="visual"
                className="h-7 rounded-control border-b-0 px-3 text-small data-[state=active]:bg-surface data-[state=active]:text-foreground"
                disabled={bloqueado}
              >
                Diseño
              </TabsTrigger>
              <TabsTrigger
                value="html"
                className="h-7 rounded-control border-b-0 px-3 text-small data-[state=active]:bg-surface data-[state=active]:text-foreground"
                disabled={bloqueado}
              >
                HTML
              </TabsTrigger>
            </TabsList>

            <TabsContent value="visual" className="grid gap-4 pt-4">
              <h3 className="text-small font-semibold text-foreground">Cuerpo del mensaje</h3>
              {CAMPOS.map((campo) => (
                <CorreoCampoPlantilla
                  key={campo.clave}
                  campo={campo}
                  valor={borrador.campos[campo.clave] ?? ''}
                  error={errores[campo.clave]}
                  mostrarError={visible(campo.clave)}
                  deshabilitado={bloqueado}
                  onCambio={(valor) =>
                    onCambiar({ campos: { ...borrador.campos, [campo.clave]: valor } })
                  }
                  onTocar={() => tocar(campo.clave)}
                />
              ))}
            </TabsContent>

            <TabsContent value="html" className="pt-4">
              <CorreoEditorHtml
                valor={borrador.html}
                error={errores.html}
                mostrarError={visible('html')}
                deshabilitado={bloqueado}
                onCambio={(html) => onCambiar({ html })}
                onTocar={() => tocar('html')}
              />
            </TabsContent>
          </Tabs>

          <p className="mt-4 text-small text-muted-foreground">
            Cambiar de modo no convierte el contenido: Diseño y HTML son borradores distintos.
          </p>
          {sinGuardar && borrador.modo !== modoGuardado ? (
            <p className="mt-1 text-small text-warning" role="status">
              Se guardará solo el modo {borrador.modo === 'html' ? 'HTML' : 'Diseño'}.
            </p>
          ) : null}
          <div className="mt-4 border-t border-border pt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onRestaurar}
              disabled={deFabrica || bloqueado || ocupado}
            >
              Restaurar plantilla de fábrica
            </Button>
            {deFabrica ? (
              <p className="text-small text-muted-foreground">Usando la plantilla de fábrica.</p>
            ) : null}
          </div>
        </section>

        <div className="min-w-0 xl:col-span-6">
          <CorreoVistaPrevia
            vista={vista}
            estado={vistaEstado}
            error={vistaError}
            onReintentar={onReintentarVista}
          />
        </div>
      </div>

      {mensaje ? (
        <Callout
          tone={mensaje.tipo === 'ok' ? 'success' : 'danger'}
          role={mensaje.tipo === 'ok' ? 'status' : 'alert'}
        >
          {mensaje.texto}
        </Callout>
      ) : null}
    </div>
  );
}
