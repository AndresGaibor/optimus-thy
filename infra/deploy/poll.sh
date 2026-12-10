#!/usr/bin/env bash
# Control plane: fast-forward only, no reset, no push, no branch switching.
set -Eeuo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ "$EUID" != 0 ]] || { echo 'Ejecutar como dueño del checkout' >&2; exit 1; }
umask 077
mkdir -p deployments
exec 8>deployments/poll.lock
flock -n 8 || { echo 'Otra consulta está en curso' >&2; exit 0; }
[[ "$(git symbolic-ref --short HEAD)" == main ]] || { echo 'Checkout debe estar en main' >&2; exit 1; }
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || { echo 'Cambios tracked locales: no se modifican' >&2; exit 1; }
export GIT_TERMINAL_PROMPT=0 REPO_REMOTE=origin MAIN_REF=origin/main
timeout 120 git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main >&2
git merge-base --is-ancestor HEAD origin/main || { echo 'Historia divergente: actualización bloqueada' >&2; exit 1; }
git merge --ff-only origin/main >&2
exec "$ROOT/actualizar.sh" "$@"
