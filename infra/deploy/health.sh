#!/usr/bin/env bash
set -Eeuo pipefail

check_health() {
  local release="$1" code health_json revision endpoint
  verify_environment
  export RELEASE="$release"
  # shellcheck disable=SC2153
  export RELEASE_DIR="$RELEASES_DIR/$release"
  [[ -n "$PUBLIC_URL" ]] || die "PUBLIC_URL no está configurada en $ENV_FILE"
  local -a host_header=()
  endpoint="$PUBLIC_URL"
  if [[ "${ACCESS_MODE:-direct}" != direct ]]; then
    endpoint="http://127.0.0.1:${ORIGIN_HTTP_PORT:-18081}"
    host_header=(-H "Host: ${PUBLIC_URL#https://}")
  fi
  curl "${host_header[@]}" --connect-timeout 5 --max-time 15 -kfsS "$endpoint/healthz" >/dev/null || die "falló GET /healthz"
  curl "${host_header[@]}" --connect-timeout 5 --max-time 15 -kfsS "$endpoint/api/health" >/dev/null || die "falló GET /api/health"
  code="$(curl "${host_header[@]}" --connect-timeout 5 --max-time 15 -ksS -o /dev/null -w '%{http_code}' -I "$endpoint/")"
  [[ "$code" == 200 ]] || die "HEAD / devolvió HTTP $code, se esperaba 200"
  code="$(curl "${host_header[@]}" --connect-timeout 5 --max-time 15 -ksS -o /dev/null -w '%{http_code}' "$endpoint/api/auth/me")"
  [[ "$code" == 401 ]] || die "/api/auth/me devolvió HTTP $code, se esperaba 401"

  health_json="$(COMPOSE_PROJECT_DIR="$RELEASE_DIR" compose ps -a --format json)" || die "no se pudo consultar estado de contenedores"
  python3 - "$health_json" <<'PY' || die "servicios no saludables"
import json, sys
raw = sys.argv[1].strip()
if not raw:
    raise SystemExit('no hay servicios Compose')
try:
    rows = json.loads(raw)
except json.JSONDecodeError:
    rows = [json.loads(line) for line in raw.splitlines() if line.strip()]
expected = {'postgres','storage','backend','frontend','worker','ia','edge'}
seen = set()
for row in rows:
    service = row.get('Service', row.get('service'))
    if service not in expected:
        continue
    seen.add(service)
    state = str(row.get('State', row.get('state', ''))).lower()
    health = str(row.get('Health', row.get('health', ''))).lower()
    if state != 'running' or (service != 'worker' and health != 'healthy'):
        raise SystemExit(f"servicio en estado no saludable: {row.get('Service', row.get('Name', 'desconocido'))}")
if not expected <= seen:
    raise SystemExit(f'servicios faltantes: {expected - seen}')
PY
  # Un HTTP 200 no demuestra que se ejecutó el release solicitado.
  local service cid actual expected_image
  for service in backend frontend ia worker; do
    cid="$(compose ps -q "$service")" || die "no se pudo consultar $service"
    [[ -n "$cid" && "$cid" != *$'\n'* ]] || die "$service no tiene un único contenedor activo"
    local image_service="$service"
    [[ "$service" != worker ]] || image_service=backend
    expected_image="$(docker image inspect --format '{{.Id}}' "${IMAGE_PREFIX}-${image_service}:${release}")" || die "imagen esperada de $service no disponible"
    actual="$(docker inspect --format '{{.Image}}' "$cid")" || die "no se pudo comprobar la imagen de $service"
    [[ "$actual" == "$expected_image" ]] || die "$service ejecuta una imagen diferente a la del release"
  done
  revision="$(migration_revision current)" || die "no se pudo consultar Alembic"
  local head
  head="$(migration_revision heads)" || die "no se pudo consultar head"
  [[ "$revision" == "$head" ]] || die "revisión DB distinta del head del release"
  [[ -n "$revision" ]] || die "no se pudo leer la revisión Alembic actual"
  printf '%s\n' "$revision"
}
