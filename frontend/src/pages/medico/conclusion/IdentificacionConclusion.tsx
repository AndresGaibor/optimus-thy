/** Identificación completa de la inferencia y su contexto clínico en el diálogo. */
export function IdentificacionConclusion({
  casoId,
  inferenciaId,
  imagenId,
}: {
  casoId: string;
  inferenciaId: string;
  imagenId?: string | undefined;
}) {
  return (
    <dl className="mb-4 grid gap-2 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-muted-foreground">Caso</dt>
        <dd className="break-all">{casoId}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Inferencia</dt>
        <dd className="break-all">{inferenciaId}</dd>
      </div>
      {imagenId ? (
        <div>
          <dt className="text-muted-foreground">Imagen</dt>
          <dd className="break-all">{imagenId}</dd>
        </div>
      ) : null}
    </dl>
  );
}
