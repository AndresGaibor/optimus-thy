#!/usr/bin/env bash
# Cooperative host-wide resource budget, compatible with ElCaliz's heavy lane.
set -euo pipefail
[[ $# -gt 0 && "$1" != -* ]] || { echo 'Uso: scripts/agent-heavy.sh comando [args...]' >&2; exit 2; }
if [[ "${ELCALIZ_CARRIL_ACTIVO:-}" == heavy ]]; then exec "$@"; fi
[[ -z "${ELCALIZ_CARRIL_ACTIVO:-}" ]] || { echo 'No anidar carriles distintos' >&2; exit 75; }
dir="${ELCALIZ_LOCK_DIR:-$HOME/.cache/elcaliz-agentdx}"
umask 077
mkdir -p -- "$dir"
[[ ! -L "$dir" && ! -L "$dir/heavy.lock" ]] || { echo 'Cerrojo no válido' >&2; exit 2; }
command -v flock >/dev/null || { echo 'Falta flock; no iniciar gate pesado sin coordinación' >&2; exit 75; }
wait_s="${ELCALIZ_LOCK_TIMEOUT_S:-600}"
[[ "$wait_s" =~ ^[1-9][0-9]{0,3}$ ]] || { echo 'Tiempo de espera inválido' >&2; exit 2; }
# --no-fork preserves the lock across exec and until the command exits.
exec flock --exclusive --timeout "$wait_s" --conflict-exit-code 75 --no-fork "$dir/heavy.lock" env ELCALIZ_CARRIL_ACTIVO=heavy VITEST_MAX_WORKERS=2 "$@"
