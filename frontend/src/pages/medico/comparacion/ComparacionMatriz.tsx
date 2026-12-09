import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import {
  clasificarResultado,
  formatearConfianza,
  formatearProbabilidad,
  idCorto,
  partesFechaHora,
  probabilidadMaxima,
} from '../resultadosFormato';
import { claveVersion, type GrupoImagen } from './agrupacion';

interface ComparacionMatrizProps {
  grupo: GrupoImagen;
}

/**
 * Matriz transpuesta con una columna por ejecución registrada y filas de información común.
 *
 * ## Cuándo usarlo
 * En el detalle de un grupo para contrastar predicción, confianza, nódulos y probabilidades
 * máximas de todas las inferencias de una misma imagen.
 * ## Cuándo no usarlo
 * No usarlo como ranking de modelos ni para concluir qué resultado es correcto; tampoco agrupa
 * ejecuciones distintas de una misma versión.
 * ## Anatomía
 * - Región desplazable con tabla, primera columna «Información» y una columna por inferencia.
 * - Filas: Predicción del modelo, Confianza informada, Nódulos detectados, Máx. prob. benigno,
 *   Máx. prob. maligno y Ver resultado.
 * ## Accesibilidad
 * La tabla incluye `caption` y la región usa `role="region"`, nombre accesible y `tabIndex={0}`.
 * Los encabezados de fila usan `scope="row"`; las diferencias de predicción se refuerzan con
 * texto, no solo con el fondo warning.
 * ## Responsive
 * Primera columna de 208 px y columnas de inferencia de al menos 160 px; en pantallas estrechas
 * la región se desplaza horizontalmente sin desbordar la página.
 */
export function ComparacionMatriz({ grupo }: ComparacionMatrizProps) {
  const { filas } = grupo;
  const conteoVersiones = new Map<string, number>();
  for (const fila of filas) {
    const version = claveVersion(fila.modelo);
    conteoVersiones.set(version, (conteoVersiones.get(version) ?? 0) + 1);
  }

  const predicciones = new Set(
    filas.map((fila) => clasificarResultado(fila.resultado).codigo ?? 'sin-clasificar'),
  );
  const prediccionesDifieren = predicciones.size > 1;

  return (
    <Table caption={`Comparación de la imagen ${grupo.imagenId}`}>
      <TableHeader>
        <TableRow>
          <TableHead className="w-52 align-top">Información</TableHead>
          {filas.map((fila) => {
            const fecha = partesFechaHora(fila.creadoEn);
            const repetida = (conteoVersiones.get(claveVersion(fila.modelo)) ?? 0) > 1;

            return (
              <TableHead key={fila.id} scope="col" className="min-w-40 align-top">
                <span className="block font-semibold text-foreground">{fila.modelo.nombre}</span>
                <span className="block text-caption text-muted-foreground">
                  v{fila.modelo.version}
                </span>
                <span className="block text-caption text-muted-foreground">
                  {fecha.fecha} · {fecha.hora}
                </span>
                {repetida ? (
                  <span className="block text-caption text-muted-foreground">
                    id {idCorto(fila.id)}
                  </span>
                ) : null}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow className={prediccionesDifieren ? 'bg-warning/10' : undefined}>
          <TableHead scope="row" className="w-52 align-top text-small font-medium">
            Predicción del modelo
          </TableHead>
          {filas.map((fila) => {
            const clase = clasificarResultado(fila.resultado);
            return (
              <TableCell key={fila.id}>
                <Badge tone={clase.tono}>{clase.texto}</Badge>
              </TableCell>
            );
          })}
        </TableRow>

        <TableRow>
          <TableHead scope="row" className="w-52 align-top text-small font-medium">
            Puntuación informada
          </TableHead>
          {filas.map((fila) => (
            <TableCell key={fila.id} className="tabular-nums">
              {formatearConfianza(fila.confianza)}
            </TableCell>
          ))}
        </TableRow>

        <TableRow>
          <TableHead scope="row" className="w-52 align-top text-small font-medium">
            Nódulos detectados
          </TableHead>
          {filas.map((fila) => (
            <TableCell key={fila.id} className="tabular-nums">
              {fila.nodulos.length}
            </TableCell>
          ))}
        </TableRow>

        <TableRow>
          <TableHead scope="row" className="w-52 align-top text-small font-medium">
            Máx. prob. benigno
          </TableHead>
          {filas.map((fila) => {
            const valor = probabilidadMaxima(
              fila.nodulos.map((nodulo) => nodulo.probabilidad_benigno),
            );
            const texto = formatearProbabilidad(valor);
            return (
              <TableCell key={fila.id}>
                <span className="block tabular-nums">{texto}</span>
                {valor !== null ? (
                  <meter
                    className="resultado-medidor mt-1 block"
                    min={0}
                    max={1}
                    value={valor}
                    aria-label={`Máxima probabilidad benigna de ${fila.modelo.nombre} v${fila.modelo.version}: ${texto}`}
                  />
                ) : (
                  <span className="resultado-medidor-vacio mt-1" aria-hidden="true" />
                )}
              </TableCell>
            );
          })}
        </TableRow>

        <TableRow>
          <TableHead scope="row" className="w-52 align-top text-small font-medium">
            Máx. prob. maligno
          </TableHead>
          {filas.map((fila) => {
            const valor = probabilidadMaxima(
              fila.nodulos.map((nodulo) => nodulo.probabilidad_maligno),
            );
            const texto = formatearProbabilidad(valor);
            return (
              <TableCell key={fila.id}>
                <span className="block tabular-nums">{texto}</span>
                {valor !== null ? (
                  <meter
                    className="resultado-medidor mt-1 block"
                    min={0}
                    max={1}
                    value={valor}
                    aria-label={`Máxima probabilidad maligna de ${fila.modelo.nombre} v${fila.modelo.version}: ${texto}`}
                  />
                ) : (
                  <span className="resultado-medidor-vacio mt-1" aria-hidden="true" />
                )}
              </TableCell>
            );
          })}
        </TableRow>

        <TableRow>
          <TableHead scope="row" className="w-52 align-top text-small font-medium">
            Ver resultado
          </TableHead>
          {filas.map((fila) => {
            const repetida = (conteoVersiones.get(claveVersion(fila.modelo)) ?? 0) > 1;
            const etiqueta = `Ver resultado de ${fila.modelo.nombre} v${fila.modelo.version}${repetida ? ` (${idCorto(fila.id)})` : ''}`;
            const destino = `/medico/casos/${encodeURIComponent(grupo.casoId)}?tab=resultados&inferencia=${encodeURIComponent(fila.id)}`;

            return (
              <TableCell key={fila.id}>
                <Button asChild variant="link" size="sm" className="h-auto px-0">
                  <Link to={destino} aria-label={etiqueta}>
                    Ver resultado
                  </Link>
                </Button>
              </TableCell>
            );
          })}
        </TableRow>
      </TableBody>
    </Table>
  );
}
