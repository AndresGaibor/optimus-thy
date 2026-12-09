import { Input } from '../../design-system/components/atoms/Input';
import { Label } from '../../design-system/components/atoms/Label';
import { Select } from '../../design-system/components/atoms/Select';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';
import { GRUPOS_EVENTO, etiquetaEvento, etiquetaRecurso } from './etiquetas-evento';
import { RECURSOS_AUDITORIA } from '../../api/auditoria';

export interface FiltrosAuditoria {
  usuario: string;
  accion: string;
  recurso: string;
  desde: string;
  hasta: string;
}

export const FILTROS_VACIOS: FiltrosAuditoria = {
  usuario: '',
  accion: '',
  recurso: '',
  desde: '',
  hasta: '',
};

export interface AuditoriaFiltrosProps {
  filtros: FiltrosAuditoria;
  usuarios: { id: string; correo: string }[];
  rangoInvalido: boolean;
  onCambio: (filtros: FiltrosAuditoria) => void;
  /** Clases de la barra; permite integrarla en una superficie ya enmarcada. */
  className?: string;
}

/** Filtros de la bitácora. */
export function AuditoriaFiltros({
  filtros,
  usuarios,
  rangoInvalido,
  onCambio,
  className,
}: AuditoriaFiltrosProps) {
  const hayFiltros = Object.values(filtros).some((valor) => valor !== '');
  const cambiar = (parcial: Partial<FiltrosAuditoria>) => onCambio({ ...filtros, ...parcial });
  const correoSeleccionado = usuarios.find((fila) => fila.id === filtros.usuario)?.correo;
  const accionConocida = GRUPOS_EVENTO.some((grupo) =>
    grupo.opciones.some((opcion) => opcion.accion === filtros.accion),
  );

  return (
    <FilterBar
      label="Filtros de la bitácora"
      {...(className === undefined ? {} : { className })}
      {...(hayFiltros ? { onReset: () => onCambio(FILTROS_VACIOS) } : {})}
    >
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="flex flex-col gap-1">
          <Label htmlFor="bitacora-usuario">Usuario</Label>
          <Select
            id="bitacora-usuario"
            value={filtros.usuario}
            className="truncate"
            containerClassName="min-w-0"
            {...(correoSeleccionado ? { title: correoSeleccionado } : {})}
            onChange={(evento) => cambiar({ usuario: evento.target.value })}
          >
            <option value="">Todos los usuarios</option>
            {usuarios.map((fila) => (
              <option key={fila.id} value={fila.id} title={fila.correo}>
                {fila.correo}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="bitacora-evento">Evento</Label>
          <Select
            id="bitacora-evento"
            value={filtros.accion}
            onChange={(evento) => cambiar({ accion: evento.target.value })}
          >
            <option value="">Todos los eventos</option>
            {filtros.accion && !accionConocida ? (
              <option value={filtros.accion}>
                {etiquetaEvento(filtros.accion).titulo} ({filtros.accion})
              </option>
            ) : null}
            {GRUPOS_EVENTO.map((grupo) => (
              <optgroup key={grupo.titulo} label={grupo.titulo}>
                {grupo.opciones.map(({ accion, titulo }) => (
                  <option key={accion} value={accion}>
                    {titulo}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="bitacora-recurso">Recurso</Label>
          <Select
            id="bitacora-recurso"
            value={filtros.recurso}
            onChange={(evento) => cambiar({ recurso: evento.target.value })}
          >
            <option value="">Todos los recursos</option>
            {RECURSOS_AUDITORIA.map((valor) => (
              <option key={valor} value={valor}>
                {etiquetaRecurso(valor)}
              </option>
            ))}
          </Select>
        </div>
        <div
          role="group"
          aria-label="Período"
          className="grid grid-cols-2 gap-3 sm:col-span-2 xl:col-span-2"
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="bitacora-desde">Desde</Label>
            <Input
              id="bitacora-desde"
              type="date"
              value={filtros.desde}
              aria-invalid={rangoInvalido}
              aria-describedby={rangoInvalido ? 'bitacora-rango-error' : undefined}
              onChange={(evento) => cambiar({ desde: evento.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="bitacora-hasta">Hasta</Label>
            <Input
              id="bitacora-hasta"
              type="date"
              value={filtros.hasta}
              aria-invalid={rangoInvalido}
              aria-describedby={rangoInvalido ? 'bitacora-rango-error' : undefined}
              onChange={(evento) => cambiar({ hasta: evento.target.value })}
            />
          </div>
        </div>
      </div>
    </FilterBar>
  );
}
