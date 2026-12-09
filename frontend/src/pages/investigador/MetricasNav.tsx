const ANCLAS = [
  ['resumen', 'Resumen'],
  ['detalle', 'Detalle por modelo'],
  ['comparativa', 'Comparativa'],
  ['metodologia', 'Metodología'],
] as const;

/** Navegación local entre las secciones de la página de métricas. */
export function MetricasNav() {
  return (
    <nav
      aria-label="Secciones de métricas"
      className="flex flex-wrap gap-x-4 gap-y-1 border-b border-border pb-2"
    >
      {ANCLAS.map(([ancla, texto]) => (
        <a
          key={ancla}
          href={`#${ancla}`}
          className="text-small font-medium text-muted-foreground hover:text-foreground"
        >
          {texto}
        </a>
      ))}
    </nav>
  );
}
