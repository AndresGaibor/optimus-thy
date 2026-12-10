#!/usr/bin/env bash
# Control plane: fast-forward only, no reset, no push, no branch switching.
set -Eeuo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ "$EUID" != 0 ]] || { echo 'Ejecutar como dueño del checkout' >&2; exit 1; }
umask 077
mkdir -p deployments
exec 8>deployments/poll.lock
flock -n 8 || { echo 'Otra consulta está en curso' >&2; exit 75; }
[[ "$(git symbolic-ref --short HEAD)" == main ]] || { echo 'Checkout debe estar en main' >&2; exit 1; }
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo 'Cambios tracked locales: no se modifican' >&2; exit 1; }
export GIT_TERMINAL_PROMPT=0 REPO_REMOTE=origin MAIN_REF=origin/main
# Red transitoria: reintentos acotados antes de tocar el checkout.
fetched=false
for attempt in 1 2 3; do
  if timeout 120 git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main >&2; then
    fetched=true
    break
  fi
  echo "No se pudo consultar origin/main (intento $attempt/3)" >&2
  if (( attempt < 3 )); then sleep "$((attempt * 5))"; fi
done
[[ "$fetched" == true ]] || { echo 'Remoto no disponible; release actual intacto' >&2; exit 75; }
# No cambiar los scripts del checkout mientras un despliegue, respaldo o
# cambio de dominio está usando esa misma instalación.
exec 7>.deploy.lock
flock -n 7 || { echo 'Mantenimiento en curso; se reintentará' >&2; exit 75; }
[[ "$(git symbolic-ref --short HEAD)" == main ]] || exit 1
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || exit 1
git merge-base --is-ancestor HEAD origin/main || { echo 'Historia divergente: actualización bloqueada' >&2; exit 1; }
git merge --ff-only origin/main >&2
flock -u 7
exec 7>&-
exec "$ROOT/actualizar.sh" "$@"
