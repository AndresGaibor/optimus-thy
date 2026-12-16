import { Field, Select } from '../../design-system';

export const SEXOS = [
  { valor: 'femenino', texto: 'Femenino' },
  { valor: 'masculino', texto: 'Masculino' },
  { valor: 'intersexual', texto: 'Intersexual' },
  { valor: 'no_especificado', texto: 'No especificado' },
] as const;

export const COMPOSICIONES = [
  { valor: 'quistico', texto: 'Quístico' },
  { valor: 'esponjiforme', texto: 'Espongiforme' },
  { valor: 'mixto', texto: 'Mixto' },
  { valor: 'solido', texto: 'Sólido' },
] as const;

export const ECOGENICIDADES = [
  { valor: 'anecoico', texto: 'Anecoico' },
  { valor: 'hiperecoico', texto: 'Hiperecoico' },
  { valor: 'isoecoico', texto: 'Isoecoico' },
  { valor: 'hipoecoico', texto: 'Hipoecoico' },
  { valor: 'muy_hipoecoico', texto: 'Muy hipoecoico' },
] as const;

export const FORMAS = [
  { valor: 'mas_ancha_que_alta', texto: 'Más ancha que alta' },
  { valor: 'mas_alta_que_ancha', texto: 'Más alta que ancha' },
] as const;

export const MARGENES = [
  { valor: 'lisos', texto: 'Lisos' },
  { valor: 'mal_definidos', texto: 'Mal definidos' },
  { valor: 'lobulados', texto: 'Lobulados' },
  { valor: 'irregulares', texto: 'Irregulares' },
  { valor: 'extension_extratiroidea', texto: 'Extensión extratiroidea' },
] as const;

export const FOCOS = [
  { valor: 'ninguno', texto: 'Ninguno' },
  { valor: 'puntiformes', texto: 'Focos puntiformes' },
  { valor: 'macrocalcificaciones', texto: 'Macrocalcificaciones' },
  { valor: 'calcificaciones_perifericas', texto: 'Calcificaciones periféricas' },
] as const;

export const TIRADS = ['TR1', 'TR2', 'TR3', 'TR4', 'TR5'] as const;

export const BETHESDA = [
  { valor: 'I', texto: 'I' },
  { valor: 'II', texto: 'II' },
  { valor: 'III', texto: 'III' },
  { valor: 'IV', texto: 'IV' },
  { valor: 'V', texto: 'V' },
  { valor: 'VI', texto: 'VI' },
] as const;

export const HISTOPATOLOGICOS = [
  { valor: 'benigno', texto: 'Benigno' },
  { valor: 'maligno', texto: 'Maligno' },
  { valor: 'no_concluyente', texto: 'No concluyente' },
] as const;

export const ESTADOS_MALIGNIDAD = [
  { valor: 'benigno', texto: 'Benigno' },
  { valor: 'maligno', texto: 'Maligno' },
] as const;

interface OpcionSelectProps {
  id?: string;
  etiqueta: string;
  valor: string;
  opciones: ReadonlyArray<{ valor: string; texto: string }>;
  deshabilitado: boolean;
  onCambiar: (valor: string) => void;
  vacio?: string;
}

export function OpcionSelect({
  id,
  etiqueta,
  valor,
  opciones,
  deshabilitado,
  onCambiar,
  vacio = 'Sin registrar',
}: OpcionSelectProps) {
  return (
    <Field label={etiqueta}>
      <Select
        id={id}
        value={valor}
        onChange={(evento) => onCambiar(evento.target.value)}
        disabled={deshabilitado}
      >
        <option value="">{vacio}</option>
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.texto}
          </option>
        ))}
      </Select>
    </Field>
  );
}
