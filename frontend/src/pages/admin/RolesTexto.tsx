import { RoleBadge } from '../../design-system/components/molecules/RoleBadge';
import { mapBackendRoleToUi } from '../../session/roles';

/** Roles como insignias en una fila que envuelve; un código desconocido se muestra tal cual. */
export function RolesTexto({ roles }: { roles: string[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1 text-sm text-foreground">
      {roles.map((rol) => {
        const clave = mapBackendRoleToUi(rol);
        return clave ? (
          <RoleBadge key={rol} role={clave} />
        ) : (
          <span key={rol} className="whitespace-nowrap">
            {rol}
          </span>
        );
      })}
    </span>
  );
}
