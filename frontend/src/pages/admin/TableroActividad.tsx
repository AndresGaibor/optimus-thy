import { Link } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../design-system';
import type { TableroAdministrador } from '../../api/tablero';
import { fechaHora } from '../../lib/fecha';

const ETIQUETAS: Record<string, string> = {
  'AUTH.SESSION_START': 'Inicio de sesión',
  'AUTH.SESSION_END': 'Cierre de sesión',
  'AUTH.LOGIN_FAILED': 'Inicio de sesión fallido',
  'AUTH.ROLE_SWITCH': 'Cambio de área de trabajo',
  'AUTH.PASSWORD_CHANGE': 'Cambio de contraseña',
  'AUTH.PASSWORD_RESET': 'Restablecimiento de contraseña',
  'PATIENTS.PATIENT_READ': 'Consulta de paciente',
  'PATIENTS.PATIENT_CREATE': 'Alta de paciente',
  'PATIENTS.PATIENT_UPDATE': 'Actualización de paciente',
  'PATIENTS.PATIENT_ARCHIVE': 'Archivado de paciente',
  'PATIENTS.CASE_CREATE': 'Alta de caso',
  'CLINICAL.RECORD_READ': 'Consulta de ficha',
  'CLINICAL.RECORD_UPDATE': 'Actualización de ficha',
  'CLINICAL.RECORD_CLOSE': 'Cierre de ficha',
  'CLINICAL.RECORD_REOPEN': 'Reapertura de ficha',
  'PATIENTS.RECORD_READ': 'Consulta de ficha',
  'FILES.DOCUMENT_UPLOAD': 'Carga de documento',
  'FILES.IMAGE_UPLOAD': 'Carga de imagen',
  'INFERENCE.INFERENCE_REQUEST': 'Solicitud de inferencia',
  'INFERENCE.INFERENCE_READ': 'Consulta de inferencia',
  'INFERENCE.INFERENCE_DECISION': 'Decisión clínica',
  'ADMIN.USER_CREATE': 'Alta de usuario',
  'ADMIN.USER_UPDATE': 'Actualización de usuario',
  'ADMIN.USER_ROLE_CHANGE': 'Cambio de roles',
  'ADMIN.INSTITUTION_CREATE': 'Alta de institución',
  'ADMIN.INSTITUTION_UPDATE': 'Actualización de institución',
  'ADMIN.PERMISSION_CHANGE': 'Cambio de permisos',
  'ADMIN.SETTINGS_CHANGE': 'Cambio de configuración',
  'ADMIN.RECORD_READ': 'Consulta del tablero',
  'RESEARCH.RECORD_READ': 'Consulta de cohorte',
  'ADMIN.RIGHTS_REQUEST_READ': 'Consulta de solicitud de derechos',
  'ADMIN.RIGHTS_REQUEST_CREATE': 'Creación de solicitud de derechos',
  'ADMIN.RIGHTS_REQUEST_UPDATE': 'Actualización de solicitud de derechos',
  'RESEARCH.DATASET_CREATE': 'Creación de conjunto',
  'RESEARCH.DATASET_READ': 'Consulta de conjunto',
  'RESEARCH.DATASET_EXPORT': 'Exportación de conjunto',
  'EXPORT.EXPORT': 'Exportación de datos',
  'AUDIT.AUDIT_READ': 'Consulta de auditoría',
  'AUDIT.ACCESS_DENIED': 'Acceso denegado',
};

function fechaDe(valor: string): Date | null {
  const fecha = new Date(valor);
  return Number.isFinite(fecha.getTime()) ? fecha : null;
}

function fechaRelativa(fecha: Date): string {
  const segundos = Math.round((fecha.getTime() - Date.now()) / 1000);
  const unidades: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  const unidad = unidades.find(([, duracion]) => Math.abs(segundos) >= duracion);
  const formato = new Intl.RelativeTimeFormat('es-EC', { numeric: 'auto' });
  if (!unidad) return formato.format(segundos, 'second');
  return formato.format(Math.round(segundos / unidad[1]), unidad[0]);
}

/** Actividad agrupada de los últimos siete días, con etiqueta humana y código. */
export function TableroActividad({ actividad }: { actividad: TableroAdministrador['actividad'] }) {
  return (
    <section aria-labelledby="actividad-titulo">
      <div className="rounded-card border border-border bg-surface">
        <div className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="actividad-titulo" className="text-title text-foreground">
              Actividad reciente
            </h2>
            <p className="mt-1 text-small text-muted-foreground">
              Resumen agrupado por tipo de evento.
            </p>
          </div>
          <Link
            to="/administrador/auditoria"
            className="inline-flex min-h-7 items-center text-small font-medium text-primary hover:underline"
          >
            Ver auditoría
          </Link>
        </div>

        {actividad.length ? (
          <Table caption="Actividad de los últimos siete días" containerClassName="rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead className="w-24 text-right">Total</TableHead>
                <TableHead className="w-44 text-right">Última actividad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {actividad.map((evento) => {
                const etiqueta = ETIQUETAS[evento.accion] ?? 'Otro evento';
                const fecha = fechaDe(evento.ultima);
                return (
                  <TableRow key={evento.accion}>
                    <TableCell className="py-2">
                      <span className="block font-medium text-foreground">{etiqueta}</span>
                      <code className="block text-caption text-muted-foreground">
                        {evento.accion}
                      </code>
                    </TableCell>
                    <TableCell className="py-2 text-right tabular-nums">{evento.total}</TableCell>
                    <TableCell className="py-2 text-right">
                      <time
                        dateTime={evento.ultima}
                        title={fechaHora(evento.ultima) ?? 'Fecha no disponible'}
                      >
                        {fecha ? fechaRelativa(fecha) : 'Fecha no disponible'}
                      </time>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <p className="p-4 text-small text-muted-foreground">
            No hay actividad registrada en los últimos siete días.
          </p>
        )}
      </div>
    </section>
  );
}
