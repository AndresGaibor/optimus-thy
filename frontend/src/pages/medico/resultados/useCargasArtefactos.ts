import type { TipoArtefacto } from './resultadoArtefactosTipos';
import { useCargaRecurso } from './useCargaRecurso';

interface CargasArtefactosArgs {
  inferenciaId: string;
  identidadImagen: string | null;
  tipo: TipoArtefacto;
  url: string | null;
  urlOriginal: string | null;
  urlSuperposicion: string | null;
  comparando: boolean;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes?: (() => Promise<void>) | undefined;
}

export function useCargasArtefactos({
  inferenciaId,
  identidadImagen,
  tipo,
  url,
  urlOriginal,
  urlSuperposicion,
  comparando,
  onRefrescar,
  onRefrescarImagenes,
}: CargasArtefactosArgs) {
  const refrescarOriginal = onRefrescarImagenes ?? onRefrescar;
  const carga = useCargaRecurso({
    url,
    contexto: `${inferenciaId}:${identidadImagen}:${tipo}:${url ?? ''}`,
    refrescar: async () => {
      const refrescar =
        tipo === 'original' || tipo === 'hallazgos' ? refrescarOriginal : onRefrescar;
      await refrescar();
    },
  });
  const cargaOriginal = useCargaRecurso({
    url: comparando ? urlOriginal : null,
    contexto: `${inferenciaId}:${identidadImagen}:comparar-original:${urlOriginal ?? ''}`,
    refrescar: refrescarOriginal,
  });
  const cargaSuperposicion = useCargaRecurso({
    url: comparando ? urlSuperposicion : null,
    contexto: `${inferenciaId}:${identidadImagen}:comparar-superposicion:${urlSuperposicion ?? ''}`,
    refrescar: onRefrescar,
  });
  return { carga, cargaOriginal, cargaSuperposicion };
}
