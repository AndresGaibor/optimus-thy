#!/usr/bin/env bash
# Valida el overlay de producción y los puertos publicados sin secretos reales.
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

cat > "$TMP" <<'EOF'
DEPLOY_ENV=production
COMPOSE_PROJECT_NAME=optimus-thy
IMAGE_PREFIX=optimus-thy
COMPOSE_NETWORK=optimus-thy-net
POSTGRES_USER=optimus
POSTGRES_PASSWORD=prueba
POSTGRES_DB=optimus
DATABASE_URL=postgresql+psycopg://optimus:prueba@postgres:5432/optimus
PII_ENCRYPTION_KEY=prueba
S3_ACCESS_KEY=prueba
S3_SECRET_KEY=prueba
S3_BUCKET=optimus
S3_PUBLIC_PORT=9100
ALLOWED_ORIGINS=https://127.0.0.1:18443
SESSION_COOKIE_SECURE=true
ENVIRONMENT=production
TAILSCALE_IP=127.0.0.1
HTTPS_PORT=18443
PUBLIC_URL=https://127.0.0.1:18443
IA_MODELOS_DIR=./var/modelos
EOF
chmod 600 "$TMP"

APP_DIR="$ROOT" RELEASE_DIR="$ROOT" RELEASE=test ENV_FILE="$TMP" \
  COMPOSE_SERVER="$ROOT/compose.server.example.yaml" \
  bash -c 'source "$1/infra/deploy/lib.sh"; load_env; verify_compose_target' _ "$ROOT"

servicios="$(APP_DIR="$ROOT" RELEASE_DIR="$ROOT" RELEASE=test \
  docker compose -p optimus-thy --project-directory "$ROOT" --env-file "$TMP" \
  -f "$ROOT/docker-compose.yml" -f "$ROOT/compose.server.example.yaml" config --services)"
for esperado in postgres storage backend worker frontend ia edge; do
  grep -Fxq "$esperado" <<<"$servicios" || { printf 'FALTA servicio: %s\n' "$esperado" >&2; exit 1; }
done

if grep -Fxq ocr <<<"$servicios"; then
  printf 'ERROR: OCR no pertenece al producto operativo (ADR-020)\n' >&2
  exit 1
fi
printf 'OK\n'

# Validar cambios de motor/almacenamiento sin iniciar contenedores.
FIX="$(mktemp -d)"
trap 'rm -f "$TMP"; rm -rf "$FIX"' EXIT
old=1111111111111111111111111111111111111111
new=2222222222222222222222222222222222222222
mkdir -p "$FIX/$old" "$FIX/$new"
for sha in "$old" "$new"; do
  cp "$ROOT/docker-compose.yml" "$ROOT/compose.server.example.yaml" "$FIX/$sha/"
done
run_guard() {
  APP_DIR="$ROOT" RELEASES_DIR="$FIX" ENV_FILE="$TMP" \
    COMPOSE_SERVER="$ROOT/compose.server.example.yaml" \
    bash -c 'source "$1/infra/deploy/lib.sh"; load_env; guard_persistent_changes "$2" "$3"' _ "$ROOT" "$old" "$new"
}
run_guard
printf 'OK: servicios persistentes sin cambios\n'
sed -i 's/image: postgres:16-alpine/image: postgres:17-alpine/' "$FIX/$new/docker-compose.yml"
if run_guard; then
  printf 'ERROR: se permitió cambiar PostgreSQL\n' >&2; exit 1
fi
printf 'OK: cambio de PostgreSQL bloqueado\n'
cp "$ROOT/docker-compose.yml" "$FIX/$new/docker-compose.yml"
sed -i 's|image: bitnamilegacy/minio@.*|image: minio/minio:latest|' "$FIX/$new/docker-compose.yml"
if run_guard; then
  printf 'ERROR: se permitió cambiar MinIO\n' >&2; exit 1
fi
printf 'OK: cambio de MinIO bloqueado\n'
