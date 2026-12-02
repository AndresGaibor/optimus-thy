import { Checkbox, Label, SearchInput } from '../../design-system';

export interface PacientesFiltrosProps {
  busqueda: string;
  onBuscar: (valor: string) => void;
  onLimpiar: () => void;
  incluirArchivados: boolean;
  onIncluirArchivados: (incluir: boolean) => void;
}

/** Búsqueda y filtro de archivados del listado de pacientes. */
export function PacientesFiltros({
  busqueda,
  onBuscar,
  onLimpiar,
  incluirArchivados,
  onIncluirArchivados,
}: PacientesFiltrosProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <SearchInput
        value={busqueda}
        onChange={(evento) => onBuscar(evento.target.value)}
        onClear={onLimpiar}
        placeholder="Buscar por código de paciente..."
        label="Buscar pacientes"
        containerClassName="w-full sm:max-w-md"
      />
      <div className="flex items-center gap-2">
        <Checkbox
          id="incluir-archivados"
          checked={incluirArchivados}
          onChange={(evento) => onIncluirArchivados(evento.target.checked)}
        />
        <Label htmlFor="incluir-archivados">Incluir archivados</Label>
      </div>
    </div>
  );
}
