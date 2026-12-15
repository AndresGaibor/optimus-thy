import { Search, X } from 'lucide-react';
import { Button, Checkbox, Field, Input, Label, SegmentedControl } from '../../design-system';
import type { ModoBusquedaPaciente } from './busquedaIdentidad';

const MODOS: ReadonlyArray<{ value: ModoBusquedaPaciente; label: string }> = [
  { value: 'nombre', label: 'Nombre y apellidos' },
  { value: 'documento', label: 'Documento' },
  { value: 'codigo', label: 'Código interno' },
];

const ETIQUETAS: Record<ModoBusquedaPaciente, string> = {
  nombre: 'Buscar por nombre y apellidos',
  documento: 'Buscar por documento',
  codigo: 'Buscar por código interno',
};

const PLACEHOLDERS: Record<ModoBusquedaPaciente, string> = {
  nombre: 'Nombre y apellidos',
  documento: 'Documento completo',
  codigo: 'Código interno',
};

export interface PacientesFiltrosProps {
  modo: ModoBusquedaPaciente;
  onCambiarModo: (modo: ModoBusquedaPaciente) => void;
  consulta: string;
  onCambiarConsulta: (valor: string) => void;
  onBuscar: () => void;
  onLimpiar: () => void;
  puedeLimpiar: boolean;
  errorCampo: string | null;
  incluirArchivados: boolean;
  onIncluirArchivados: (incluir: boolean) => void;
}

/** Controles del buscador clínico; el envío identificativo siempre es explícito. */
export function PacientesFiltros({
  modo,
  onCambiarModo,
  consulta,
  onCambiarConsulta,
  onBuscar,
  onLimpiar,
  puedeLimpiar,
  errorCampo,
  incluirArchivados,
  onIncluirArchivados,
}: PacientesFiltrosProps) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        onBuscar();
      }}
    >
      <div className="flex flex-col gap-2">
        <SegmentedControl
          label="Tipo de búsqueda de paciente"
          options={MODOS}
          value={modo}
          onChange={onCambiarModo}
        />
        <p className="text-small text-muted-foreground">
          Busca por nombre, documento o código para localizar a un paciente
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex w-full flex-col gap-3 sm:max-w-xl">
          <div className="flex flex-wrap items-start gap-2">
            <Field label={ETIQUETAS[modo]} error={errorCampo} className="min-w-0 flex-1">
              <Input
                type="search"
                value={consulta}
                onChange={(evento) => onCambiarConsulta(evento.target.value)}
                placeholder={PLACEHOLDERS[modo]}
                autoComplete="off"
                spellCheck={false}
                startIcon={<Search aria-hidden="true" className="size-4" />}
              />
            </Field>
            {modo !== 'codigo' ? (
              <Button type="submit" size="sm" className="mt-6">
                Buscar
              </Button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:pt-6">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onLimpiar}
            disabled={!puedeLimpiar}
          >
            <X aria-hidden="true" className="size-4" />
            Limpiar
          </Button>
          <div className="flex items-center gap-2">
            <Checkbox
              id="incluir-archivados"
              checked={incluirArchivados}
              onChange={(evento) => onIncluirArchivados(evento.target.checked)}
            />
            <Label htmlFor="incluir-archivados">Incluir archivados</Label>
          </div>
        </div>
      </div>
    </form>
  );
}
