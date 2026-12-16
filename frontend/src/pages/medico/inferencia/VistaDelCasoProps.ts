import type { CasoResumen, PacienteDetalle } from '../../../api/pacientes';

export interface VistaDelCasoProps {
  paciente: PacienteDetalle;
  casoSeleccionado: CasoResumen;
  casos: CasoResumen[];
  imagenUrl?: string | null;
  onCambiarImagenUrl?: (id: string | null) => void;
  onCambiarCaso: (id: string) => void;
}
