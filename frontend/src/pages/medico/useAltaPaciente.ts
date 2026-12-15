import { useCallback, useRef, useState } from 'react';
import { crearPaciente, esDocumentoDuplicado, type Paciente } from '../../api/pacientes';
import {
  FORMULARIO_ALTA_VACIO,
  validarFormularioAlta,
  type ErroresAltaPaciente,
  type FormularioAltaPaciente,
} from './altaPaciente';

/**
 * Estado y envío del diálogo de alta de paciente.
 *
 * Una guardia síncrona impide envíos duplicados; el diálogo no se cierra ni se descartan los
 * datos hasta que la API confirma el alta. La confirmación de duplicado solo se envía desde su
 * acción explícita y queda invalidada si cambia el documento.
 */
export function useAltaPaciente(onCreado: (paciente: Paciente) => void) {
  const [abierto, setAbierto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioAltaPaciente>(FORMULARIO_ALTA_VACIO);
  const [errores, setErrores] = useState<ErroresAltaPaciente>({});
  const [error, setError] = useState<string | null>(null);
  const [duplicado, setDuplicado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);

  const limpiar = useCallback(() => {
    setFormulario(FORMULARIO_ALTA_VACIO);
    setErrores({});
    setError(null);
    setDuplicado(false);
  }, []);

  const abrir = useCallback(() => {
    limpiar();
    setAbierto(true);
  }, [limpiar]);

  const cambiarApertura = useCallback(
    (siguiente: boolean) => {
      if (siguiente) {
        setAbierto(true);
        return;
      }
      if (enviando.current) return;
      setAbierto(false);
      limpiar();
    },
    [limpiar],
  );

  const cambiar = useCallback((campo: keyof FormularioAltaPaciente, valor: string) => {
    setFormulario((anterior) => ({ ...anterior, [campo]: valor }));
    if (campo === 'documento') {
      setDuplicado(false);
      setError(null);
    }
  }, []);

  const guardar = useCallback(
    async (confirmarDuplicado = false) => {
      if (enviando.current) return;
      const encontrados = validarFormularioAlta(formulario);
      setErrores(encontrados);
      if (Object.keys(encontrados).length > 0) return;

      enviando.current = true;
      setGuardando(true);
      setError(null);
      try {
        const resultado = await crearPaciente(
          {
            nombres: formulario.nombres.trim(),
            apellidos: formulario.apellidos.trim(),
            documento: formulario.documento.trim(),
            fecha_nacimiento: formulario.fecha_nacimiento,
          },
          confirmarDuplicado,
        );
        if (!resultado.ok) {
          if (resultado.status === 409 && esDocumentoDuplicado(resultado.error)) {
            setDuplicado(true);
            setError('Ya existe un registro con ese documento.');
          } else if (resultado.status === 422) {
            setError('Revisa los datos introducidos. Hay campos con errores.');
          } else {
            setError('No se pudo crear el paciente. Reintenta la operación.');
          }
          return;
        }
        limpiar();
        setAbierto(false);
        onCreado(resultado.data);
      } catch {
        setError('No se pudo crear el paciente. Reintenta la operación.');
      } finally {
        enviando.current = false;
        setGuardando(false);
      }
    },
    [formulario, limpiar, onCreado],
  );

  return {
    abierto,
    formulario,
    cambiar,
    errores,
    error,
    duplicado,
    guardando,
    abrir,
    cambiarApertura,
    guardar,
  };
}
