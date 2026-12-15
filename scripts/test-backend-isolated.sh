#!/usr/bin/env bash
# PostgreSQL de pruebas privado por invocación; nunca reutiliza ni elimina otro contenedor.
set -euo pipefail
if [[ ${1:-} == --help ]]; then
  printf '%s\n' 'Uso: scripts/test-backend-isolated.sh [argumentos de pytest]' 'Requiere Docker, imagen postgres:16-alpine local y backend/.venv (o OPTIMUS_TEST_PYTHON absoluto).' 'Guarda JUnit privado y muestra los 10 casos más lentos sin repetir la suite.'
  exit 0
fi
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ "${ELCALIZ_CARRIL_ACTIVO:-}" != heavy ]]; then exec "$root/scripts/agent-heavy.sh" bash "$root/scripts/test-backend-isolated.sh" "$@"; fi
python="${OPTIMUS_TEST_PYTHON:-$root/backend/.venv/bin/python}"
[[ "$python" == /* && -x "$python" ]] || { echo 'Python de pruebas no disponible; configura OPTIMUS_TEST_PYTHON absoluto.' >&2; exit 2; }
if [[ -e "$root/backend/.env" ]]; then
  echo 'Usa un worktree de pruebas sin backend/.env para evitar configuraciones reales.' >&2
  exit 2
fi
docker image inspect postgres:16-alpine >/dev/null 2>&1 || { echo 'Falta imagen local postgres:16-alpine; descárgala explícitamente antes de ejecutar.' >&2; exit 2; }
umask 077
private="$(mktemp -d "${TMPDIR:-/tmp}/optimus-pg-test.XXXXXXXX")"
mkdir -m 700 "$private/home"
cid=''
name="optimus-pg-${private##*.}"
start="$(date +%s%3N)"
phase=preflight
ready_ms=0
pytest_ms=0
cleanup() {
  local rc=$? begin cleanup_ms cleanup_ok=true
  trap - EXIT INT TERM
  begin="$(date +%s%3N)"
  if [[ -z "$cid" ]]; then
    cid="$(docker ps -aq --filter "label=optimus.test.run=$name" 2>/dev/null || true)"
  fi
  if [[ -n "$cid" ]]; then timeout 15s docker rm -f "$cid" >/dev/null 2>&1 || true; fi
  if ! remaining="$(docker ps -aq --filter "label=optimus.test.run=$name" 2>/dev/null)" || [[ -n "$remaining" ]]; then
    cleanup_ok=false
    if (( rc == 0 )); then rc=1; fi
  fi
  cleanup_ms=$(( $(date +%s%3N)-begin ))
  rm -rf -- "$private/home"
  printf '{"exit_code":%s,"phase":"%s","postgres_ready_ms":%s,"pytest_ms":%s,"cleanup_ms":%s,"cleanup_ok":%s,"total_ms":%s}\n' "$rc" "$phase" "$ready_ms" "$pytest_ms" "$cleanup_ms" "$cleanup_ok" "$(( $(date +%s%3N)-start ))" > "$private/receipt.json"
  cat "$private/receipt.json"
  printf 'Evidencia privada: %s\n' "$private"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
phase=container
cid="$(timeout 25s docker run -d --rm --pull=never --name "$name" --label optimus.test.ephemeral=true --label "optimus.test.run=$name" \
  --memory 768m --cpus 1.5 --tmpfs /var/lib/postgresql/data:rw,size=512m \
  -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test \
  -p 127.0.0.1::5432 postgres:16-alpine)"
port="$(docker port "$cid" 5432/tcp)"
[[ "$port" =~ ^127\.0\.0\.1:([0-9]+)$ ]] || { echo 'No se obtuvo un puerto local seguro.' >&2; exit 2; }
url="postgresql+psycopg://postgres:test@127.0.0.1:${BASH_REMATCH[1]}/test"
phase=readiness
ready=0
for ((i=0;i<80;i++)); do
  if timeout 2s docker exec "$cid" pg_isready -h 127.0.0.1 -U postgres -d test >/dev/null 2>&1; then ready=1; break; fi
  sleep .25
done
[[ "$ready" == 1 ]] || { echo 'PostgreSQL desechable no está disponible.' >&2; exit 1; }
timeout 5s docker exec -e PGPASSWORD=test "$cid" psql -h 127.0.0.1 -U postgres -d test -Atqc "SELECT 1" | grep -qx 1
ready_ms=$(( $(date +%s%3N)-start ))
phase=pytest
cd "$root/backend"
pytest_start="$(date +%s%3N)"
set +e
env -i HOME="$private/home" PATH="$PATH" PYTHONPATH="$root/backend" PYTHONDONTWRITEBYTECODE=1 \
  ENVIRONMENT=local AWS_EC2_METADATA_DISABLED=true \
  TEST_DATABASE_URL="$url" DATABASE_URL="$url" REQUIRE_TEST_DB=1 \
  S3_ENDPOINT=http://127.0.0.1:1 IA_URL=http://127.0.0.1:1 \
  "$python" -m pytest --durations=10 --junitxml="$private/pytest.xml" "$@"
rc=$?
set -e
pytest_ms=$(( $(date +%s%3N)-pytest_start ))
if (( rc == 0 )); then phase=complete; fi
exit "$rc"
