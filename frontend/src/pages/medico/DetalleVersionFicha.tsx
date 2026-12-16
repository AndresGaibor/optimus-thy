import { Callout, Dialog, DialogClose, Button } from '../../design-system';
import type { VersionFicha } from '../../api/fichas';

const ETIQUETAS: Record<string, string> = {
  tsh: 'TSH',
  tsh_unidad: 'Unidad de TSH',
  tsh_fecha: 'Fecha de TSH',
  t3: 'T3',
  t3_unidad: 'Unidad de T3',
  t3_fecha: 'Fecha de T3',
  t4: 'T4',
  t4_unidad: 'Unidad de T4',
  t4_fecha: 'Fecha de T4',
  tamano_nodulo_mm: 'Tamaño del nódulo (mm)',
  lateralidad: 'Lateralidad',
  edad_anios: 'Edad al registrar el caso',
  sexo: 'Sexo',
  antecedente_familiar_cancer_tiroideo: 'Antecedente familiar de cáncer tiroideo',
  composicion_nodulo: 'Composición del nódulo',
  ecogenicidad: 'Ecogenicidad',
  forma_nodulo: 'Forma del nódulo',
  margenes_nodulo: 'Márgenes del nódulo',
  focos_ecogenicos: 'Focos ecogénicos',
  tirads_puntaje: 'Puntaje calculado',
  tirads: 'Categoría TI-RADS registrada',
  bethesda: 'Bethesda',
  resultado_histopatologico: 'Resultado histopatológico',
  estado_malignidad: 'Estado de malignidad',
  cie10: 'CIE-10',
  tipo_diagnostico: 'Tipo de diagnóstico',
  tipo_consulta: 'Tipo de consulta',
};

const VALORES_LEGIBLES: Record<string, Record<string, string>> = {
  sexo: {
    femenino: 'Femenino',
    masculino: 'Masculino',
    intersexual: 'Intersexual',
    no_especificado: 'No especificado',
  },
  composicion_nodulo: {
    quistico: 'Quístico',
    esponjiforme: 'Espongiforme',
    mixto: 'Mixto',
    solido: 'Sólido',
  },
  ecogenicidad: {
    anecoico: 'Anecoico',
    hiperecoico: 'Hiperecoico',
    isoecoico: 'Isoecoico',
    hipoecoico: 'Hipoecoico',
    muy_hipoecoico: 'Muy hipoecoico',
  },
  forma_nodulo: {
    mas_ancha_que_alta: 'Más ancha que alta',
    mas_alta_que_ancha: 'Más alta que ancha',
  },
  margenes_nodulo: {
    lisos: 'Lisos',
    mal_definidos: 'Mal definidos',
    lobulados: 'Lobulados',
    irregulares: 'Irregulares',
    extension_extratiroidea: 'Extensión extratiroidea',
  },
  focos_ecogenicos: {
    ninguno: 'Ninguno',
    puntiformes: 'Focos puntiformes',
    macrocalcificaciones: 'Macrocalcificaciones',
    calcificaciones_perifericas: 'Calcificaciones periféricas',
  },
  resultado_histopatologico: {
    benigno: 'Benigno',
    maligno: 'Maligno',
    no_concluyente: 'No concluyente',
  },
  estado_malignidad: { benigno: 'Benigno', maligno: 'Maligno' },
};

function valor(registro: Record<string, string | null> | null, campo: string): string {
  if (!registro || !Object.prototype.hasOwnProperty.call(registro, campo)) {
    return 'No incluido';
  }
  const actual = registro[campo];
  if (actual === undefined) return 'No incluido';
  if (actual === null) return 'Sin valor';
  if (actual === '') return 'Vacío';
  const mapa = VALORES_LEGIBLES[campo];
  if (mapa) {
    return actual
      .split(', ')
      .map((parte) => mapa[parte] ?? parte)
      .join(', ');
  }
  return actual ?? 'No incluido';
}

function fechaHora(fechaIso: string): string {
  try {
    return new Intl.DateTimeFormat('es-EC', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(fechaIso));
  } catch {
    return fechaIso;
  }
}

interface DetalleVersionFichaProps {
  version: VersionFicha | null;
  onCerrar: () => void;
}

/** Inspector de solo lectura de una versión y sus campos cambiados. */
export function DetalleVersionFicha({ version, onCerrar }: DetalleVersionFichaProps) {
  const incluyePuntajeTirads = version?.campos_cambiados.includes('tirads_puntaje') ?? false;

  return (
    <Dialog
      open={version !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      side="right"
      className="sm:max-w-lg"
      title={version ? `Versión ${version.version}` : 'Versión'}
      description={
        version
          ? `${version.autor_nombre ?? 'Autor no disponible'} · ${fechaHora(version.creado_en)}`
          : undefined
      }
      footer={
        <DialogClose asChild>
          <Button variant="secondary">Cerrar</Button>
        </DialogClose>
      }
    >
      {version ? (
        <div className="flex flex-col gap-4">
          {incluyePuntajeTirads ? (
            <Callout tone="warning" role="note">
              Puntaje calculado con la regla vigente pendiente de validación clínica (P03-B19); no
              se recalcula al consultar versiones anteriores.
            </Callout>
          ) : null}
          <dl className="flex flex-col">
            {version.campos_cambiados.map((campo) => (
              <div
                key={campo}
                className="flex flex-col gap-2 border-b border-border-subtle py-4 last:border-b-0"
              >
                <dt className="text-sm font-medium text-foreground">{ETIQUETAS[campo] ?? campo}</dt>
                <dd className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <span className="text-small text-muted-foreground">Valor anterior</span>
                    <span className="break-words text-sm text-foreground">
                      {valor(version.antes, campo)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-small text-muted-foreground">Valor registrado</span>
                    <span className="break-words text-sm text-foreground">
                      {valor(version.despues, campo)}
                    </span>
                  </div>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </Dialog>
  );
}
