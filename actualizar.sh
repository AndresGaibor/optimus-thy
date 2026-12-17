#!/usr/bin/env bash
# Actualiza el release activo desde origin/main sin intervención humana.
# Migraciones solo con --si o --auto-migrate. Nunca hace rollback de datos automático.
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$ROOT"
REPO_REMOTE="${REPO_REMOTE:-origin}"
MAIN_REF="${MAIN_REF:-origin/main}"
STATE_DIR="$APP_DIR/deployments"
STATE_FILE="$STATE_DIR/actualizacion.json"
LOCK_FILE="$STATE_DIR/actualizacion.lock"
LOG_FILE="$APP_DIR/logs/actualizar.log"

SOLO_CHECK=false
SI=false
AUTO_MIGRATE=false
FORCE=false
JSON=false

log() { printf '[actualizar] %s\n' "$*" >&2; }
die() { printf '[actualizar] ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Uso: ./actualizar.sh [--check] [--si] [--auto-migrate] [--force] [--json]

  --check  solo informa; no despliega
  --si     aprueba aplicar migraciones Alembic pendientes
  --auto-migrate  autoriza migraciones en el servicio automático
  --force  ignora el backoff (no reconstruye un commit ya activo)
  --json   emite un objeto JSON por stdout (diagnóstico por stderr)

Sin --check, despliega origin/main cuando hay cambios. Se niega a aplicar
migraciones sin --si o --auto-migrate. El backoff entre reintentos se guarda en
deployments/actualizacion.json.
EOF
}

while (($#)); do
  case "$1" in
    --check) SOLO_CHECK=true; shift ;;
    --si) SI=true; shift ;;
    --auto-migrate) AUTO_MIGRATE=true; shift ;;
    --force) FORCE=true; shift ;;
    --json) JSON=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "argumento desconocido: $1" ;;
  esac
done

[[ "$EUID" -ne 0 ]] || die "ejecuta como el usuario dueño del checkout, no como root"
[[ -e "$APP_DIR/.git" ]] || die "no es un checkout git: $APP_DIR"
[[ -f "$APP_DIR/deploy.sh" ]] || die "falta deploy.sh: ejecuta primero ./instalar.sh"
mkdir -p "$STATE_DIR" "$APP_DIR/logs"
chmod 700 "$STATE_DIR" "$APP_DIR/logs"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  if [[ "$JSON" == true ]]; then
    printf '{"result":"bloqueado","detalle":"ya hay una actualización en curso"}\n'
  else
    log "ya hay una actualización en curso"
  fi
  exit 0
fi

LAST_SEEN=""
LAST_ATTEMPT=""
LAST_SUCCESS=""
ATTEMPTS=0
NEXT_ATTEMPT=0
LAST_RESULT=""
LAST_DETAIL=""

if [[ -f "$STATE_FILE" ]]; then
  mapfile -t estado < <(python3 - "$STATE_FILE" <<'PY'
import json
import sys
try:
    with open(sys.argv[1], encoding='utf-8') as stream:
        datos = json.load(stream)
except (OSError, ValueError):
    datos = {}
for clave in ('last_seen', 'last_attempt', 'last_success'):
    print(datos.get(clave) or '')
print(datos.get('attempts') or 0)
print(datos.get('next_attempt') or 0)
PY
)
  LAST_SEEN="${estado[0]:-}"
  LAST_ATTEMPT="${estado[1]:-}"
  LAST_SUCCESS="${estado[2]:-}"
  ATTEMPTS="${estado[3]:-0}"
  NEXT_ATTEMPT="${estado[4]:-0}"
fi

[[ "$ATTEMPTS" =~ ^[0-9]+$ ]] || ATTEMPTS=0
[[ "$NEXT_ATTEMPT" =~ ^[0-9]+$ ]] || NEXT_ATTEMPT=0

write_state() {
  local tmp
  tmp="$(mktemp "$STATE_DIR/.actualizacion.XXXXXX")"
  python3 - "$tmp" "$LAST_SEEN" "$LAST_ATTEMPT" "$LAST_SUCCESS" "$ATTEMPTS" \
    "$NEXT_ATTEMPT" "$LAST_RESULT" "$LAST_DETAIL" <<'PY'
import json
import sys
destino, visto, intento, exito, intentos, siguiente, resultado, detalle = sys.argv[1:]
json.dump({
    'last_seen': visto or None,
    'last_attempt': intento or None,
    'last_success': exito or None,
    'attempts': int(intentos),
    'next_attempt': int(siguiente),
    'last_result': resultado or None,
    'last_detail': detalle or None,
}, open(destino, 'w', encoding='utf-8'), indent=2)
open(destino, 'a', encoding='utf-8').write('\n')
PY
  chmod 600 "$tmp"
  mv "$tmp" "$STATE_FILE"
}

finish() {
  local resultado="$1" detalle="$2" actual="${3:-}" objetivo="${4:-}"
  LAST_RESULT="$resultado"
  LAST_DETAIL="$detalle"
  if [[ "$SOLO_CHECK" == false ]]; then write_state; fi
  if [[ "$JSON" == true ]]; then
    python3 - "$resultado" "$detalle" "$actual" "$objetivo" "$ATTEMPTS" "$NEXT_ATTEMPT" <<'PY'
import json
import sys
from datetime import datetime, timezone
resultado, detalle, actual, objetivo, intentos, siguiente = sys.argv[1:]
proximo = None
if int(siguiente):
    proximo = datetime.fromtimestamp(int(siguiente), tz=timezone.utc).isoformat().replace('+00:00', 'Z')
salida = {
    'result': resultado,
    'detalle': detalle,
    'commit_actual': actual or None,
    'commit_objetivo': objetivo or None,
    'intentos': int(intentos),
    'proximo_intento': proximo,
}
print(json.dumps(salida, separators=(',', ':')))
PY
  else
    log "$resultado: $detalle"
  fi
  if [[ "$resultado" == "error" ]]; then
    exit 1
  fi
  exit 0
}

backoff() {
  local base="$1" factor=$(( ATTEMPTS > 10 ? 10 : ATTEMPTS ))
  local espera=$(( base * (1 << (factor > 0 ? factor - 1 : 0)) ))
  (( espera > 21600 )) && espera=21600
  NEXT_ATTEMPT=$(( $(date +%s) + espera ))
}

now_epoch="$(date +%s)"
now_iso="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

LAST_ATTEMPT="$now_iso"
if ! GIT_TERMINAL_PROMPT=0 timeout 120 git -C "$APP_DIR" fetch "$REPO_REMOTE" --prune --tags >/dev/null 2>&1; then
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 900
  finish "error" "no se pudo consultar $REPO_REMOTE" "$LAST_SEEN" ""
fi

target="$(git -C "$APP_DIR" rev-parse --verify "$MAIN_REF^{commit}" 2>/dev/null)" || {
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 900
  finish "error" "no se pudo resolver $MAIN_REF" "$LAST_SEEN" ""
}

current=""
if [[ -f "$APP_DIR/deployments/current.json" ]]; then
  current="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("release",""))' \
    "$APP_DIR/deployments/current.json" 2>/dev/null || true)"
fi
if [[ "$LAST_SEEN" != "$target" ]]; then
  ATTEMPTS=0
  NEXT_ATTEMPT=0
fi
LAST_SEEN="$target"

if [[ -f "$STATE_DIR/recovery-required" || -f "$STATE_DIR/access-recovery-required" ]]; then
  finish "error" "recuperación pendiente: revisar deployments/recovery-required; no se reintenta automáticamente" "$current" "$target"
fi
if [[ "$SOLO_CHECK" == false && "$SI" == false && "$FORCE" == false ]] && (( now_epoch < NEXT_ATTEMPT )); then
  finish "backoff" "reintento diferido; no se mantiene el proceso dormido" "$current" "$target"
fi

if [[ -z "$current" ]]; then
  NEXT_ATTEMPT=0
  finish "error" "no hay release activo; ejecuta ./instalar.sh" "" "$target"
fi
if ! git -C "$APP_DIR" merge-base --is-ancestor "$current" "$target"; then
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 1800
  finish "bloqueado" "el release actual no es ancestro de origin/main; revisa la historia" "$current" "$target"
fi
if [[ "$current" == "$target" ]]; then
  NEXT_ATTEMPT=0
  LAST_SUCCESS="$now_iso"
  ATTEMPTS=0
  if [[ "$SOLO_CHECK" == false ]]; then
    if ! "$APP_DIR/deploy.sh" status >/dev/null 2>&1; then
      ATTEMPTS=1
      backoff 900
      finish "error" "release activo no saludable; consulta ./optimus estado (no se reconstruye a ciegas)" "$current" "$target"
    fi
  fi
  finish "al-dia" "origin/main ya está desplegado" "$current" "$target"
fi

cambios="$(git -C "$APP_DIR" diff --name-only "$current" "$target")" || {
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 900
  finish "error" "no se pudo comparar $current..$target" "$current" "$target"
}

solo_docs=true
while IFS= read -r archivo; do
  [[ -z "$archivo" ]] && continue
  case "$archivo" in
    docs/*|openspec/*|.github/*|tests/*|*.md) ;;
    *) solo_docs=false; break ;;
  esac
done <<<"$cambios"

if [[ "$solo_docs" == true ]]; then
  LAST_SUCCESS="$now_iso"
  ATTEMPTS=0
  NEXT_ATTEMPT=0
  if [[ "$SOLO_CHECK" == false ]] && ! "$APP_DIR/deploy.sh" status >/dev/null 2>&1; then
    ATTEMPTS=1
    backoff 900
    finish "error" "release activo no saludable; consulta ./optimus estado" "$current" "$target"
  fi
  finish "omitido-docs" "solo cambian documentos; no se reconstruye" "$current" "$target"
fi

migraciones="$(git -C "$APP_DIR" diff --name-only "$current" "$target" -- backend/alembic/ || true)"
if [[ -n "$migraciones" ]]; then
  if [[ "$SI" != true && "$AUTO_MIGRATE" != true ]]; then
    ATTEMPTS=$(( ATTEMPTS + 1 ))
    backoff 1800
    finish "pendiente-migraciones" "hay migraciones Alembic; aprueba con --si" "$current" "$target"
  fi
  log "migraciones autorizadas"
fi

if [[ "$SOLO_CHECK" == true ]]; then
  NEXT_ATTEMPT=0
  finish "pendiente" "origin/main tiene cambios desplegables" "$current" "$target"
fi

backup_key="$(sed -n 's/^BACKUP_KEY_FILE=//p' "$APP_DIR/.env" | tail -n 1)"
if [[ -z "$backup_key" || ! -r "$backup_key" ]]; then
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 900
  finish "bloqueado" "BACKUP_KEY_FILE no existe o no es legible; no se despliega sin respaldo" "$current" "$target"
fi

# Acotar el registro local; bajo el lock del actualizador.
if [[ -f "$LOG_FILE" ]] && (( $(stat -c %s "$LOG_FILE") > 10485760 )); then
  for n in 3 2; do
    prev_log="$LOG_FILE.$((n-1))"
    if [[ -f "$prev_log" ]]; then mv -f "$prev_log" "$LOG_FILE.$n"; fi
  done
  mv -f "$LOG_FILE" "$LOG_FILE.1"
fi
{
  printf '\n=== %s actualización %s -> %s\n' "$now_iso" "$current" "$target"
} >>"$LOG_FILE"
chmod 600 "$LOG_FILE" 2>/dev/null || true

if ! "$APP_DIR/deploy.sh" deploy --yes --ref "$target" >>"$LOG_FILE" 2>&1; then
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 900
  finish "error" "falló deploy.sh; revisa logs/actualizar.log" "$current" "$target"
fi

desplegado="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("release",""))' \
  "$APP_DIR/deployments/current.json" 2>/dev/null || true)"
if [[ "$desplegado" != "$target" ]]; then
  ATTEMPTS=$(( ATTEMPTS + 1 ))
  backoff 900
  finish "error" "deploy.sh terminó pero el release activo no es $target" "$current" "$target"
fi

LAST_SUCCESS="$now_iso"
ATTEMPTS=0
NEXT_ATTEMPT=0
finish "desplegado" "release $target activo y saludable" "$current" "$target"
