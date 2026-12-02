import { Callout, Card, Field, Input, Select, Switch } from '../../design-system';
import type { ConfiguracionCorreo } from '../../api/correo';
import type { ErroresServidor } from './correoServidor';
import { CorreoServidorAcciones } from './CorreoServidorAcciones';
import { CorreoServidorSeccion } from './CorreoServidorSeccion';

export interface MensajeCorreo {
  tipo: 'ok' | 'error';
  texto: string;
}

export interface CorreoServidorFormProps {
  /** Última configuración guardada; solo se usa para saber si hay contraseña. */
  guardada: ConfiguracionCorreo;
  /** Borrador editable del formulario. */
  borrador: ConfiguracionCorreo;
  preset: 'gmail' | 'otro';
  password: string;
  puertoTexto: string;
  errores: ErroresServidor;
  guardando: boolean;
  probando: boolean;
  ocupado: boolean;
  sinGuardar: boolean;
  mensaje: MensajeCorreo | null;
  avisoExterno: string | null;
  onChange: (parcial: Partial<ConfiguracionCorreo>) => void;
  onPreset: (preset: 'gmail' | 'otro') => void;
  onPassword: (password: string) => void;
  onPuerto: (texto: string) => void;
  onGuardar: () => void;
  onDescartar: () => void;
}

/**
 * Formulario del servidor SMTP en cuatro secciones y un pie con las acciones.
 *
 * ## Cuándo usarlo
 * En la pestaña de servidor de la administración del correo, junto al panel de estado guardado.
 * ## Cuándo no usarlo
 * No lo uses para editar la plantilla ni para enviar la prueba: ambas acciones viven fuera.
 * ## Anatomía
 * Conexión, autenticación, identidad del remitente, correo saliente, avisos y acciones.
 * ## Accesibilidad
 * Envía con el formulario; cada campo asocia su etiqueta, ayuda y error; el interruptor tiene
 * nombre accesible y el estado de cambios se anuncia con `aria-live`.
 * ## Responsive
 * Una columna en móvil; en filas la conexión desde `sm` y dos columnas en autenticación e identidad.
 */
export function CorreoServidorForm({
  guardada,
  borrador,
  preset,
  password,
  puertoTexto,
  errores,
  guardando,
  probando,
  ocupado,
  sinGuardar,
  mensaje,
  avisoExterno,
  onChange,
  onPreset,
  onPassword,
  onPuerto,
  onGuardar,
  onDescartar,
}: CorreoServidorFormProps) {
  const ayudaPassword = guardada.tiene_password
    ? 'Déjala vacía para conservar la contraseña guardada.'
    : preset === 'gmail'
      ? 'En Gmail usa una contraseña de aplicación de 16 caracteres.'
      : 'Introduce la contraseña de tu servidor SMTP.';

  return (
    <form
      noValidate
      onSubmit={(evento) => {
        evento.preventDefault();
        onGuardar();
      }}
    >
      <Card className="shadow-none">
        {avisoExterno ? (
          <div className="p-4 pb-0 lg:p-6 lg:pb-0">
            <Callout tone="warning" role="alert">
              {avisoExterno}
            </Callout>
          </div>
        ) : null}

        <CorreoServidorSeccion
          titulo="Conexión SMTP"
          descripcion="Define el servidor que utilizará OPTIMUS-THY."
        >
          <Field
            label="Proveedor"
            className="sm:w-80"
            hint={preset === 'gmail' ? 'Gmail rellena el servidor y el cifrado por ti.' : undefined}
          >
            <Select
              value={preset}
              disabled={guardando}
              onChange={(evento) => onPreset(evento.target.value as 'gmail' | 'otro')}
            >
              <option value="gmail">Gmail</option>
              <option value="otro">Otro servidor</option>
            </Select>
          </Field>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:flex-wrap">
            <Field label="Servidor" className="min-w-0 sm:flex-1" error={errores.host}>
              <Input
                value={borrador.host}
                autoComplete="off"
                disabled={guardando}
                onChange={(evento) => onChange({ host: evento.target.value })}
              />
            </Field>
            <Field label="Puerto" className="sm:w-28" error={errores.puerto}>
              <Input
                inputMode="numeric"
                value={puertoTexto}
                disabled={guardando}
                onChange={(evento) => onPuerto(evento.target.value)}
              />
            </Field>
            <Field label="Cifrado" className="sm:w-44">
              <Select
                value={borrador.seguridad}
                disabled={guardando}
                onChange={(evento) =>
                  onChange({ seguridad: evento.target.value as 'starttls' | 'ssl' })
                }
              >
                <option value="starttls">STARTTLS</option>
                <option value="ssl">SSL/TLS</option>
              </Select>
            </Field>
          </div>
        </CorreoServidorSeccion>

        <CorreoServidorSeccion titulo="Autenticación" className="border-t border-border">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Usuario SMTP" error={errores.usuario}>
              <Input
                value={borrador.usuario}
                autoComplete="username"
                disabled={guardando}
                onChange={(evento) => onChange({ usuario: evento.target.value })}
              />
            </Field>
            <Field label="Contraseña" hint={ayudaPassword} error={errores.password}>
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                placeholder={guardada.tiene_password ? 'Sin cambios' : ''}
                disabled={guardando}
                onChange={(evento) => onPassword(evento.target.value)}
              />
            </Field>
          </div>
        </CorreoServidorSeccion>

        <CorreoServidorSeccion
          titulo="Identidad del remitente"
          descripcion="Información que verá el destinatario."
          className="border-t border-border"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Correo del remitente" error={errores.remitente}>
              <Input
                type="email"
                value={borrador.remitente}
                disabled={guardando}
                onChange={(evento) => onChange({ remitente: evento.target.value })}
              />
            </Field>
            <Field label="Nombre del remitente" error={errores.remitente_nombre}>
              <Input
                value={borrador.remitente_nombre ?? ''}
                disabled={guardando}
                onChange={(evento) => onChange({ remitente_nombre: evento.target.value })}
              />
            </Field>
          </div>
        </CorreoServidorSeccion>

        <section className="border-t border-border p-4 lg:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-semibold text-foreground">Habilitar correo saliente</h2>
              <p className="text-sm text-muted-foreground">
                Permite los envíos automáticos del sistema.
              </p>
            </div>
            <Switch
              aria-label="Habilitar correo saliente"
              checked={borrador.activo}
              disabled={guardando}
              onCheckedChange={(activo) => onChange({ activo })}
            />
          </div>
        </section>

        <CorreoServidorAcciones
          sinGuardar={sinGuardar}
          guardando={guardando}
          probando={probando}
          ocupado={ocupado}
          mensaje={mensaje}
          onDescartar={onDescartar}
        />
      </Card>
    </form>
  );
}
