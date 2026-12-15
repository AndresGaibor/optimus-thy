#!/usr/bin/env bash
# PostgreSQL de pruebas privado por invocación; nunca reutiliza ni elimina otro contenedor.
set -euo pipefail
if [[ ${1:-} == --help ]]; then
  printf '%s\n' 'Uso: scripts/test-backend-isolated.sh [argumentos de pytest]' 'Requiere Docker, imagen postgres:16-alpine local y backend/.venv (o OPTIMUS_TEST_PYTHON absoluto).'
  exit 0
fi
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
python="${OPTIMUS_TEST_PYTHON:-$root/backend/.venv/bin/python}"
[[ "$python" == /* && -x "$python" ]] || { echo 'Python de pruebas no disponible; configura OPTIMUS_TEST_PYTHON absoluto.' >&2; exit 2; }
if [[ -e "$root/backend/.env" ]]; then
  echo 'Usa un worktree de pruebas sin backend/.env para evitar configuraciones reales.' >&2
  exit 2
fi
docker image inspect postgres:16-alpine >/dev/null 2>&1 || { echo 'Falta imagen local postgres:16-alpine; descárgala explícitamente antes de ejecutar.' >&2; exit 2; }
umask 077
private="$(mktemp -d)"
cid=''
cleanup() {
  if [[ -n "$cid" ]]; then docker rm -f "$cid" >/dev/null 2>&1 || true; fi
  rm -rf -- "$private"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
cid="$(docker run -d --rm --pull=never --label optimus.test.ephemeral=true \
  --memory 768m --cpus 1.5 --tmpfs /var/lib/postgresql/data:rw,size=512m \
  -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test \
  -p 127.0.0.1::5432 postgres:16-alpine)"
port="$(docker port "$cid" 5432/tcp)"
[[ "$port" =~ ^127\.0\.0\.1:([0-9]+)$ ]] || { echo 'No se obtuvo un puerto local seguro.' >&2; exit 2; }
url="postgresql+psycopg://postgres:test@127.0.0.1:${BASH_REMATCH[1]}/test"
ready=0
for ((i=0;i<80;i++)); do
  if docker exec "$cid" pg_isready -h 127.0.0.1 -U postgres -d test >/dev/null 2>&1; then ready=1; break; fi
  sleep .25
done
[[ "$ready" == 1 ]] || { echo 'PostgreSQL desechable no está disponible.' >&2; exit 1; }
cd "$root/backend"
env -i HOME="$private" PATH="$PATH" PYTHONPATH="$root/backend" PYTHONDONTWRITEBYTECODE=1 \
  ENVIRONMENT=local AWS_EC2_METADATA_DISABLED=true \
  TEST_DATABASE_URL="$url" DATABASE_URL="$url" REQUIRE_TEST_DB=1 \
  S3_ENDPOINT=http://127.0.0.1:1 IA_URL=http://127.0.0.1:1 \
  "$python" -m pytest "$@"
