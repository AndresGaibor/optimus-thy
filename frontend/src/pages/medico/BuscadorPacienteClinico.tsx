import { useEffect, useState, type ReactNode } from 'react';
import { DataPanel, Pagination } from '../../design-system';
import type { CoincidenciaIdentidad } from '../../api/pacientes';
import { LIMITE_RESULTADOS_IDENTIDAD } from './busquedaIdentidad';
import { PacientesFiltros } from './PacientesFiltros';
import {
  ResultadosBusquedaIdentidad,
  type OpcionesAperturaPaciente,
} from './ResultadosBusquedaIdentidad';
import { useBuscadorPacienteClinico } from './useBuscadorPacienteClinico';

export interface BuscadorPacienteClinicoProps {
  /** Búsqueda actual por código (listado seudonimizado compartido). */
  busquedaCodigo: string;
  onCambiarBusquedaCodigo: (valor: string) => void;
  onLimpiarBusquedaCodigo: () => void;
  incluirArchivados: boolean;
  onCambiarIncluirArchivados: (valor: boolean) => void;
  /** Listado inicial o por código; se muestra mientras no hay consulta identificativa. */
  children: ReactNode;
  footerListado?: ReactNode;
  etiquetaAccion: string;
  onAbrirPaciente: (paciente: CoincidenciaIdentidad, opciones: OpcionesAperturaPaciente) => void;
}

/**
 * Buscador clínico reutilizable para Pacientes, Análisis de IA y filtro de Resultados.
 *
 * ### Nombre y apellidos / Documento
 * La búsqueda identificativa exige «Buscar» o Enter, usa POST sin PII en la URL y
 * descarta respuestas tardías. Los resultados viven solo en memoria.
 * ### Código interno / listado inicial
 * Delega en el listado seudonimizado existente (`children`) y su paginación.
 */
export function BuscadorPacienteClinico({
  busquedaCodigo,
  onCambiarBusquedaCodigo,
  onLimpiarBusquedaCodigo,
  incluirArchivados,
  onCambiarIncluirArchivados,
  children,
  footerListado,
  etiquetaAccion,
  onAbrirPaciente,
}: BuscadorPacienteClinicoProps) {
  const [archivadosLocal, setArchivadosLocal] = useState(incluirArchivados);
  useEffect(() => setArchivadosLocal(incluirArchivados), [incluirArchivados]);
  const buscador = useBuscadorPacienteClinico({
    incluirArchivados: archivadosLocal,
    onCambiarIncluirArchivados: (valor) => {
      setArchivadosLocal(valor);
      onCambiarIncluirArchivados(valor);
    },
    onLimpiarBusquedaCodigo,
  });
  const esCodigo = buscador.modo === 'codigo';
  const consultaVisible = esCodigo ? busquedaCodigo : buscador.consulta;
  const identidadActiva =
    !esCodigo &&
    (buscador.cargando ||
      buscador.resultado !== null ||
      buscador.error !== null ||
      buscador.busquedaActiva !== null);
  const puedeLimpiar =
    consultaVisible !== '' ||
    buscador.resultado !== null ||
    buscador.busquedaActiva !== null ||
    buscador.error !== null;
  const pieIdentidad =
    identidadActiva &&
    buscador.resultado !== null &&
    !buscador.resultado.incompleta &&
    buscador.resultado.total > LIMITE_RESULTADOS_IDENTIDAD ? (
      <Pagination
        total={buscador.resultado.total}
        limit={LIMITE_RESULTADOS_IDENTIDAD}
        offset={buscador.busquedaActiva?.desplazamiento ?? 0}
        onOffsetChange={buscador.cambiarPagina}
        itemLabel="paciente"
      />
    ) : null;

  return (
    <DataPanel
      filters={
        <PacientesFiltros
          modo={buscador.modo}
          onCambiarModo={buscador.cambiarModo}
          consulta={consultaVisible}
          onCambiarConsulta={esCodigo ? onCambiarBusquedaCodigo : buscador.cambiarConsulta}
          onBuscar={buscador.enviarBusqueda}
          onLimpiar={buscador.limpiar}
          puedeLimpiar={puedeLimpiar}
          errorCampo={buscador.errorCampo}
          incluirArchivados={archivadosLocal}
          onIncluirArchivados={buscador.cambiarIncluirArchivados}
        />
      }
      footer={identidadActiva ? (pieIdentidad ?? undefined) : footerListado}
    >
      {identidadActiva ? (
        <ResultadosBusquedaIdentidad
          resultado={buscador.resultado}
          cargando={buscador.cargando}
          error={buscador.error}
          etiquetaAccion={etiquetaAccion}
          onReintentar={buscador.reintentar}
          onAbrirPaciente={onAbrirPaciente}
        />
      ) : (
        children
      )}
    </DataPanel>
  );
}
