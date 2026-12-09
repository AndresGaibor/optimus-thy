import { useEffect, useRef, useState } from 'react';
import type { Usuario } from '../../api/usuarios';
import { Button } from '../../design-system';
import { Input } from '../../design-system/components/atoms/Input';
import { Label } from '../../design-system/components/atoms/Label';
import { Select } from '../../design-system/components/atoms/Select';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';
import { SearchInput } from '../../design-system/components/molecules/SearchInput';
import { LIMITES_PAGINA, type LimitePagina } from './auditoriaFiltrosUrl';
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
  usuarios: Usuario[];
  limite: LimitePagina;
  rangoInvalido: boolean;
  onCambio: (filtros: FiltrosAuditoria) => void;
  onLimite: (limite: LimitePagina) => void;
  /** Busca usuarios en el backend (`q`), más allá de la primera página. */
  onBuscarUsuarios: (q: string) => void;
  onExportar: () => void;
  exportando?: boolean;
  /** Clases de la barra; permite integrarla en una superficie ya enmarcada. */
  className?: string;
}

/** Barra compacta de filtros, búsqueda de usuarios y exportación. */
export function AuditoriaFiltros({
  filtros,
  usuarios,
  limite,
  rangoInvalido,
  onCambio,
  onLimite,
  onBuscarUsuarios,
  onExportar,
  exportando = false,
  className,
}: AuditoriaFiltrosProps) {
  const [busquedaUsuario, setBusquedaUsuario] = useState('');
  const primeraBusqueda = useRef(true);
  const hayFiltros = Object.values(filtros).some((valor) => valor !== '') || busquedaUsuario !== '';
  const cambiar = (parcial: Partial<FiltrosAuditoria>) => onCambio({ ...filtros, ...parcial });
  const usuarioSeleccionado = usuarios.find((fila) => fila.id === filtros.usuario);
  const accionConocida = GRUPOS_EVENTO.some((grupo) =>
    grupo.opciones.some((opcion) => opcion.accion === filtros.accion),
  );

  useEffect(() => {
    if (primeraBusqueda.current) {
      primeraBusqueda.current = false;
      return;
    }
    const temporizador = window.setTimeout(() => onBuscarUsuarios(busquedaUsuario), 300);
    return () => window.clearTimeout(temporizador);
  }, [busquedaUsuario, onBuscarUsuarios]);

  const limpiar = () => {
    setBusquedaUsuario('');
    onCambio(FILTROS_VACIOS);
  };

  return (
    <FilterBar
      label="Filtros de la bitácora"
      {...(className === undefined ? {} : { className })}
      {...(hayFiltros ? { onReset: limpiar } : {})}
    >
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor="bitacora-buscar-usuario">Buscar usuario</Label>
          <SearchInput
            id="bitacora-buscar-usuario"
            label="Buscar usuario"
            value={busquedaUsuario}
            onChange={(evento) => setBusquedaUsuario(evento.target.value)}
            onClear={() => setBusquedaUsuario('')}
            placeholder="Nombre o correo"
            containerClassName="min-w-0"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="bitacora-usuario">Usuario</Label>
          <Select
            id="bitacora-usuario"
            value={filtros.usuario}
            className="truncate"
            containerClassName="min-w-0"
            {...(usuarioSeleccionado ? { title: usuarioSeleccionado.correo } : {})}
            onChange={(evento) => cambiar({ usuario: evento.target.value })}
          >
            <option value="">Todos los usuarios</option>
            {filtros.usuario && !usuarioSeleccionado ? (
              <option value={filtros.usuario}>{filtros.usuario} (seleccionado)</option>
            ) : null}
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
        <div className="flex flex-col gap-1">
          <Label htmlFor="bitacora-limite">Por página</Label>
          <Select
            id="bitacora-limite"
            value={String(limite)}
            onChange={(evento) => {
              const siguiente = Number(evento.target.value);
              if ((LIMITES_PAGINA as readonly number[]).includes(siguiente)) {
                onLimite(siguiente as LimitePagina);
              }
            }}
          >
            {LIMITES_PAGINA.map((valor) => (
              <option key={valor} value={valor}>
                {valor} por página
              </option>
            ))}
          </Select>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        loading={exportando}
        disabled={rangoInvalido || exportando}
        onClick={onExportar}
      >
        Exportar CSV
      </Button>
    </FilterBar>
  );
}
