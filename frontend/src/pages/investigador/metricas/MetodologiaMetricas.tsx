/** Definiciones, denominadores y límites de lectura de las métricas. */
export function MetodologiaMetricas() {
  return (
    <section aria-labelledby="metodologia-metricas" className="space-y-4">
      <div>
        <h2 id="metodologia-metricas" className="text-lg font-semibold text-foreground">
          Metodología
        </h2>
        <p className="text-sm text-muted-foreground">
          Cómo se leen los indicadores de esta página y qué queda fuera de su alcance.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="definiciones-metricas"
          className="rounded-card border border-border bg-surface p-4"
        >
          <h3 id="definiciones-metricas" className="text-sm font-semibold text-foreground">
            Definiciones y denominadores
          </h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="font-medium text-foreground">Predicciones (N)</dt>
              <dd className="text-muted-foreground">
                Inferencias registradas en el período, con todos los modelos o con el modelo
                filtrado. Es el denominador de la cobertura y del acuerdo.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Revisadas</dt>
              <dd className="text-muted-foreground">
                Inferencias con decisión médica registrada: acepta, corrige o descarta. Las
                pendientes no cuentan como revisadas.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Cobertura</dt>
              <dd className="text-muted-foreground">Revisadas / N.</dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Aceptación entre revisadas</dt>
              <dd className="text-muted-foreground">
                Acepta / revisadas. No incluye pendientes en el denominador.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Acuerdo</dt>
              <dd className="text-muted-foreground">
                Acepta / N. Los casos pendientes sí cuentan en el denominador.
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="alcance-metricas"
          className="rounded-card border border-border bg-surface p-4"
        >
          <h3 id="alcance-metricas" className="text-sm font-semibold text-foreground">
            Referencia y unidad de análisis
          </h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="font-medium text-foreground">Referencia</dt>
              <dd className="text-muted-foreground">
                La decisión médica registrada, no un estándar diagnóstico independiente.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Unidad de análisis</dt>
              <dd className="text-muted-foreground">
                La inferencia. Un caso con varias imágenes o modelos aporta varias unidades.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Muestra de distribuciones</dt>
              <dd className="text-muted-foreground">
                Inferencias benignas o malignas con referencia concluyente y probabilidad de
                malignidad. Las demás se excluyen de las visualizaciones.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">ROC y AUC</dt>
              <dd className="text-muted-foreground">
                No se muestran mientras la referencia sea la decisión médica; requieren una
                referencia diagnóstica validada.
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section
        aria-labelledby="limitaciones-metricas"
        className="rounded-card border border-border bg-surface p-4"
      >
        <h3 id="limitaciones-metricas" className="text-sm font-semibold text-foreground">
          Limitaciones
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>
            Cobertura, aceptación y acuerdo miden revisión y concordancia; no son exactitud
            diagnóstica.
          </li>
          <li>
            Los denominadores cambian con los filtros de fecha, modelo y cohorte: compara siempre
            períodos equivalentes.
          </li>
          <li>
            Los casos pendientes elevan N y reducen la cobertura y el acuerdo hasta que se revisan.
          </li>
          <li>
            Una muestra pequeña o poco representativa limita la lectura; la distribución excluye
            inferencias sin referencia concluyente o sin probabilidad de malignidad.
          </li>
        </ul>
      </section>
    </section>
  );
}
