import type { NoduloInferencia } from '../../../api/resultados';
import type { VistaEcografia } from '../visor/useVistaEcografia';
import { ResultadoLienzoArtefacto } from './ResultadoLienzoArtefacto';
import type { CargaRecurso } from './useCargaRecurso';

interface ResultadoComparacionProps {
  ancho: number;
  alto: number;
  nodulo: NoduloInferencia | null;
  vista: VistaEcografia;
  urlOriginal: string | null;
  urlSuperposicion: string | null;
  cargaOriginal: CargaRecurso;
  cargaSuperposicion: CargaRecurso;
}

/**
 * ## Cuándo usarlo
 * Para comparar de forma provisional la ecografía original y su superposición con el mismo encuadre.
 * ## Cuándo no usarlo
 * No sustituye la vista principal ni se muestra cuando falta una de las dos representaciones.
 * ## Anatomía
 * Dos paneles con título visible, sin pie duplicado, que comparten zoom y desplazamiento.
 * ## Accesibilidad
 * Cada panel es una región con nombre y conserva los estados de carga, error y reintento.
 * ## Responsive
 * Los paneles se apilan en contenedores estrechos y mantienen proporción sin recortes.
 */
export function ResultadoComparacion({
  ancho,
  alto,
  nodulo,
  vista,
  urlOriginal,
  urlSuperposicion,
  cargaOriginal,
  cargaSuperposicion,
}: ResultadoComparacionProps) {
  return (
    <div
      className="resultado-comparacion"
      role="group"
      aria-label="Comparación de original y superposición"
    >
      <section className="resultado-comparacion-panel" aria-label="Ecografía original">
        <h3 className="resultado-comparacion-titulo">Original</h3>
        <ResultadoLienzoArtefacto
          tipo="original"
          url={urlOriginal}
          error={cargaOriginal.error}
          intento={cargaOriginal.intento}
          estado={cargaOriginal.estado}
          actualizando={cargaOriginal.actualizando}
          motivoError={cargaOriginal.motivoError}
          ancho={ancho}
          alto={alto}
          nodulo={nodulo}
          nodulos={[]}
          mostrarAnotaciones={false}
          hayCajas={false}
          vista={vista}
          ocultarPie
          onLoad={cargaOriginal.manejarCarga}
          onError={() => {
            if (urlOriginal) cargaOriginal.manejarError(urlOriginal);
          }}
          onReintentar={() => void cargaOriginal.reintentar()}
        />
      </section>
      <section className="resultado-comparacion-panel" aria-label="Superposición">
        <h3 className="resultado-comparacion-titulo">Superposición</h3>
        <ResultadoLienzoArtefacto
          tipo="superposicion"
          url={urlSuperposicion}
          error={cargaSuperposicion.error}
          intento={cargaSuperposicion.intento}
          estado={cargaSuperposicion.estado}
          actualizando={cargaSuperposicion.actualizando}
          motivoError={cargaSuperposicion.motivoError}
          ancho={ancho}
          alto={alto}
          nodulo={nodulo}
          nodulos={[]}
          mostrarAnotaciones={false}
          hayCajas={false}
          vista={vista}
          ocultarPie
          onLoad={cargaSuperposicion.manejarCarga}
          onError={() => {
            if (urlSuperposicion) cargaSuperposicion.manejarError(urlSuperposicion);
          }}
          onReintentar={() => void cargaSuperposicion.reintentar()}
        />
      </section>
    </div>
  );
}
