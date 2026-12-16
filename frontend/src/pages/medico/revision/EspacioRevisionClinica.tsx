import type { ReactNode } from 'react';

interface EspacioRevisionClinicaProps {
  /** Visor o galería de ecografías del caso. */
  izquierda: ReactNode;
  /** Resultado de IA y conclusión médica activos. */
  derecha: ReactNode;
}

/**
 * Composición clínica compartida por Resultados del caso y Análisis de IA.
 *
 * Cuándo usarlo: para revisar una ecografía junto al resultado y la conclusión.
 * Cuándo no usarlo: fuera de un caso verificado o sin resultado seleccionado.
 * Anatomía: columna de visor a la izquierda y columna clínica a la derecha.
 * Accesibilidad: mantiene el orden de lectura visor → resultado → conclusión.
 * Responsive: dos columnas desde 760 px de contenedor; una columna en anchos menores.
 */
export function EspacioRevisionClinica({ izquierda, derecha }: EspacioRevisionClinicaProps) {
  return (
    <div className="espacio-revision-contenedor">
      <div className="espacio-revision">
        <div className="espacio-revision-visor">{izquierda}</div>
        <div className="espacio-revision-clinica">{derecha}</div>
      </div>
    </div>
  );
}
