import { useSubidaEcografia } from './useSubidaEcografia';

interface EntradaSubidaCaso {
  casoId: string;
  cargarImagenes: () => Promise<boolean>;
  cargarCaso: () => Promise<void>;
  alSubir: (cantidad: number) => void;
}

export function useSubidaCaso({ casoId, cargarImagenes, cargarCaso, alSubir }: EntradaSubidaCaso) {
  return useSubidaEcografia({
    casoId,
    alSubir: async (cantidad) => {
      if (cantidad > 0) {
        alSubir(cantidad);
      }
      const actualizadas = await cargarImagenes();
      await cargarCaso();
      if (!actualizadas) throw new Error('No se pudo refrescar el listado de ecografías.');
    },
  });
}
