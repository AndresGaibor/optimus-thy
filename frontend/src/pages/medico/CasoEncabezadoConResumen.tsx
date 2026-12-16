import type { CasoDetalle } from '../../api/casos';
import { CasoEncabezado } from './CasoEncabezado';
import { CasoResumen } from './CasoResumen';

interface Props {
  caso: CasoDetalle;
  errorExportacion: string | null;
  onErrorExportacion: (mensaje: string | null) => void;
  cargandoCaso: boolean;
  errorCaso: string | null;
  cantidadResultados: number;
  cargandoResultados: boolean;
  errorResultados: string | null;
}

/** Encabezado del caso con el resumen compacto de conteos integrado. */
export function CasoEncabezadoConResumen({
  caso,
  errorExportacion,
  onErrorExportacion,
  cargandoCaso,
  errorCaso,
  cantidadResultados,
  cargandoResultados,
  errorResultados,
}: Props) {
  return (
    <CasoEncabezado
      caso={caso}
      errorExportacion={errorExportacion}
      onErrorExportacion={onErrorExportacion}
      resumen={
        <CasoResumen
          caso={caso}
          cargandoCaso={cargandoCaso}
          errorCaso={errorCaso}
          cantidadResultados={cantidadResultados}
          cargandoResultados={cargandoResultados}
          errorResultados={errorResultados}
        />
      }
    />
  );
}
