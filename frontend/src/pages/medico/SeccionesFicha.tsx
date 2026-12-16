import { Button, Disclosure } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { CampoTexto, ErroresFicha, FormularioFicha as ValoresFicha } from './fichaFormulario';
import { SECCIONES, type SeccionFicha } from './fichaSecciones';
import { ContenidoAntecedentes, ContenidoLaboratorio } from './SeccionDemografiaLaboratorio';
import { ContenidoCaracteristicas } from './SeccionCaracteristicas';
import { ContenidoDiagnostico } from './SeccionDiagnostico';

interface SeccionesFichaProps {
  onNavegar: (seccion: SeccionFicha, id: string) => void;
  ficha: Ficha | null;
  baseline: ValoresFicha;
  valores: ValoresFicha;
  errores: ErroresFicha;
  abiertas: Record<SeccionFicha, boolean>;
  deshabilitado: boolean;
  prefijo: string;
  cambiarTexto: (campo: CampoTexto, valor: string) => void;
  cambiarAntecedente: (valor: '' | 'si' | 'no') => void;
  alternarFoco: (foco: string) => void;
  onCambiarAbierta: (seccion: SeccionFicha, abierto: boolean) => void;
}

/** Cuatro secciones plegables independientes que comparten el borrador del formulario. */
export function SeccionesFicha({
  onNavegar,
  ficha,
  baseline,
  valores,
  errores,
  abiertas,
  deshabilitado,
  prefijo,
  cambiarTexto,
  cambiarAntecedente,
  alternarFoco,
  onCambiarAbierta,
}: SeccionesFichaProps) {
  const contenido = (seccion: SeccionFicha) => {
    if (seccion === 'antecedentes') {
      return (
        <ContenidoAntecedentes
          valores={valores}
          deshabilitado={deshabilitado}
          cambiarTexto={cambiarTexto}
          cambiarAntecedente={cambiarAntecedente}
          ficha={ficha}
        />
      );
    }
    if (seccion === 'laboratorio') {
      return (
        <ContenidoLaboratorio
          valores={valores}
          errores={errores}
          deshabilitado={deshabilitado}
          cambiarTexto={cambiarTexto}
        />
      );
    }
    if (seccion === 'caracteristicas') {
      return (
        <ContenidoCaracteristicas
          valores={valores}
          baseline={baseline}
          errores={errores}
          deshabilitado={deshabilitado}
          cambiarTexto={cambiarTexto}
          alternarFoco={alternarFoco}
          prefijo={prefijo}
          ficha={ficha}
        />
      );
    }
    return (
      <ContenidoDiagnostico
        valores={valores}
        errores={errores}
        deshabilitado={deshabilitado}
        cambiarTexto={cambiarTexto}
      />
    );
  };

  return (
    <>
      <nav aria-label="Secciones de la ficha" className="flex flex-wrap gap-2">
        {SECCIONES.map((seccion) => (
          <Button
            key={seccion.clave}
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onNavegar(seccion.clave, seccion.id)}
          >
            {seccion.titulo}
          </Button>
        ))}
      </nav>
      {SECCIONES.map((seccion) => (
        <Disclosure
          key={seccion.clave}
          id={seccion.id}
          title={seccion.titulo}
          className="scroll-mb-24"
          open={abiertas[seccion.clave]}
          onOpenChange={(abierto) => onCambiarAbierta(seccion.clave, abierto)}
        >
          {contenido(seccion.clave)}
        </Disclosure>
      ))}
    </>
  );
}
