/** Roles como texto: cada uno es un elemento propio, así el salto ocurre entre roles. */
export function RolesTexto({ roles }: { roles: string[] }) {
  return (
    <span className="flex flex-wrap gap-x-1 gap-y-1 text-sm text-foreground">
      {roles.map((rol, indice) => (
        // El punto viaja con su rol: al cortar línea queda al final, nunca suelto al inicio.
        <span key={rol} className="whitespace-nowrap">
          {rol}
          {indice < roles.length - 1 ? ' · ' : ''}
        </span>
      ))}
    </span>
  );
}
