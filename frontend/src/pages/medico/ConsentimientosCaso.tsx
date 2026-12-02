import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  DataPanel,
  EmptyState,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import type { Consentimiento } from '../../api/consentimientos';
import { ConsentimientoDialog } from './ConsentimientoDialog';
import { RevocarConsentimientoDialog } from './RevocarConsentimientoDialog';
import { FINALIDADES } from './casoUtils';
import { formatearFecha } from './formato';

interface ConsentimientosCasoProps {
  casoId: string;
  consentimientos: Consentimiento[];
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
  onCambio: () => void | Promise<void>;
}

/** Consentimientos del caso: requisito visible, registro, listado y revocación confirmada. */
export function ConsentimientosCaso({
  casoId,
  consentimientos,
  cargando,
  error,
  onReintentar,
  onCambio,
}: ConsentimientosCasoProps) {
  const [registrando, setRegistrando] = useState(false);
  const [revocando, setRevocando] = useState<Consentimiento | null>(null);
  const tieneAtencion = consentimientos.some(
    (consentimiento) => consentimiento.vigente && consentimiento.base_legal === 'atencion_de_salud',
  );

  return (
    <section className="flex flex-col gap-4">
      <DataPanel
        filters={
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-foreground">Consentimientos</h2>
              <Button onClick={() => setRegistrando(true)}>
                <Plus aria-hidden="true" className="size-4" />
                Registrar consentimiento
              </Button>
            </div>
            {error ? (
              <Callout tone="danger" role="alert">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>No se pudo verificar el estado de los consentimientos.</span>
                  <Button variant="secondary" size="sm" onClick={onReintentar}>
                    Reintentar
                  </Button>
                </div>
              </Callout>
            ) : cargando ? (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner /> Verificando consentimientos…
              </p>
            ) : tieneAtencion ? (
              <Callout tone="success">Consentimiento de atención de salud vigente.</Callout>
            ) : (
              <Callout tone="warning">
                Puedes cargar ecografías, pero no analizarlas hasta registrar un consentimiento
                vigente de atención de salud.
              </Callout>
            )}
          </div>
        }
      >
        {!error && !cargando ? (
          consentimientos.length === 0 ? (
            <div className="p-6">
              <EmptyState
                as="h3"
                title="Sin consentimientos registrados"
                description="Registra la finalidad y la versión del texto firmado."
              />
            </div>
          ) : (
            <Table caption="Consentimientos del caso">
              <TableHeader>
                <TableRow>
                  <TableHead>Finalidad</TableHead>
                  <TableHead>Versión del texto</TableHead>
                  <TableHead>Fecha de registro</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consentimientos.map((consentimiento) => (
                  <TableRow key={consentimiento.id}>
                    <TableCell className="text-sm">
                      {FINALIDADES[consentimiento.base_legal] ?? consentimiento.base_legal}
                    </TableCell>
                    <TableCell>{consentimiento.version_texto}</TableCell>
                    <TableCell>
                      <span className="block text-sm text-foreground">
                        {consentimiento.otorgado_en
                          ? formatearFecha(consentimiento.otorgado_en)
                          : 'No disponible'}
                      </span>
                      {consentimiento.revocado_en ? (
                        <span className="block text-small text-muted-foreground">
                          Revocado el {formatearFecha(consentimiento.revocado_en)}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge tone={consentimiento.vigente ? 'success' : 'neutral'}>
                        {consentimiento.vigente ? 'Vigente' : 'Revocado'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {consentimiento.vigente ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-primary"
                          onClick={() => setRevocando(consentimiento)}
                        >
                          Revocar
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        ) : null}
      </DataPanel>

      <ConsentimientoDialog
        abierto={registrando}
        casoId={casoId}
        onAbiertoChange={setRegistrando}
        onRegistrado={onCambio}
      />
      <RevocarConsentimientoDialog
        consentimiento={revocando}
        casoId={casoId}
        onCerrar={() => setRevocando(null)}
        onRevocado={onCambio}
      />
    </section>
  );
}
