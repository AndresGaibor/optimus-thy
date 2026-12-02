export interface ExclusionCorreo {
  /** Reserva la operación de forma síncrona; `false` si ya hay otra en curso. */
  iniciar: (clave: string) => boolean;
  /** Libera la operación solo si sigue siendo la reservada. */
  terminar: (clave: string) => void;
  /** Indica si hay una operación reservada, sin depender del render. */
  ocupada: () => boolean;
}

/** Exclusión nula para usar los hooks aislados en pruebas o fuera de la página. */
export const SIN_EXCLUSION: ExclusionCorreo = {
  iniciar: () => true,
  terminar: () => undefined,
  ocupada: () => false,
};
