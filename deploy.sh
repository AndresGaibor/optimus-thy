#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "$ROOT/infra/deploy/lib.sh"
source "$ROOT/infra/deploy/preflight.sh"
source "$ROOT/infra/deploy/release.sh"
source "$ROOT/infra/deploy/migrate.sh"
source "$ROOT/infra/deploy/health.sh"
source "$ROOT/infra/deploy/rollback.sh"
source "$ROOT/infra/deploy/adoptar.sh"

usage() {
  cat <<'EOF'
Uso: ./deploy.sh <comando> [--ref REF] [--yes]

Comandos:
  help       muestra esta ayuda (no requiere root ni .env)
  status     release actual, imágenes, revisión DB, salud y último backup
  check      valida prerequisitos de host, Git, .env y Compose
  adopt      inspecciona una instalación Compose existente y emite un plan de adopción (solo lectura; --json)
  backup     crea y valida un respaldo
  deploy     construye y despliega un release por commit
  rollback   vuelve a la aplicación del release anterior compatible con la DB

Configuración por entorno: APP_DIR, ENV_FILE, COMPOSE_SERVER, RELEASES_DIR,
DEPLOYMENTS_DIR, COMPOSE_PROJECT_NAME, REPO_REMOTE, MAIN_REF, PUBLIC_URL.
APP_DIR puede contener .env y compose.server.yaml. El overlay de producción
requiere RELEASE, TAILSCALE_IP, APP_DIR y RELEASE_DIR.
Notas: adopt es solo lectura (sin lock ni confirmación) y funciona sin release previo.
EOF
}

confirm() {
  [[ "${YES:-false}" == true ]] && return 0
  [[ -t 0 ]] || die "operación interactiva requerida; usa --yes para confirmar explícitamente"
  local answer
  read -r -p "¿Continuar? [y/N] " answer
  [[ "$answer" == y || "$answer" == Y || "$answer" == yes || "$answer" == YES ]] || die "operación cancelada"
}

run_backup() {
  local output line db='' files='' sums=''
  verify_environment
  [[ -n "$COMPOSE_PROJECT_NAME" ]] || die "COMPOSE_PROJECT_NAME vacío: no se puede ejecutar respaldo"
  output="$(RAIZ="$APP_DIR" COMPOSE_PROJECT_NAME="$COMPOSE_PROJECT_NAME" "$APP_DIR/infra/scripts/respaldo.sh")" || die "falló el respaldo para project=$COMPOSE_PROJECT_NAME"
  while IFS= read -r line; do
    case "$line" in
      BACKUP_DB=*) db="${line#BACKUP_DB=}" ;;
      BACKUP_FILES=*) files="${line#BACKUP_FILES=}" ;;
      BACKUP_SHA256SUMS=*) sums="${line#BACKUP_SHA256SUMS=}" ;;
    esac
  done <<<"$output"
  [[ -n "$db" && -f "$db" ]] || die "respaldo no reportó BACKUP_DB existente"
  [[ -n "$files" && -f "$files" ]] || die "respaldo no reportó BACKUP_FILES existente"
  [[ -n "$sums" && -f "$sums" ]] || die "respaldo no reportó BACKUP_SHA256SUMS existente"
  (cd "$(dirname "$sums")" && sha256sum -c "$(basename "$sums")") >/dev/null || die "falló la verificación de checksums del respaldo"
  python3 - "$db" "$files" "$sums" <<'PY'
import json, sys
print(json.dumps({'db': sys.argv[1], 'files': sys.argv[2], 'sha256sums': sys.argv[3]}))
PY
}

stack_has_postgres() {
  local rows
  verify_environment
  rows="$(compose ps -a --format json)" || die "no se pudo detectar el estado de PostgreSQL"
  local present
  present="$(python3 - "$rows" <<'PY'
import json, sys
raw = sys.argv[1].strip()
if raw:
    try: rows = json.loads(raw)
    except json.JSONDecodeError: rows = [json.loads(line) for line in raw.splitlines() if line.strip()]
else: rows = []
print('yes' if any(row.get('Service', row.get('service')) == 'postgres' for row in rows) else 'no')
PY
)" || die "estado de Docker Compose ilegible"
  [[ "$present" == yes ]]
}

show_status() {
  local current_file='' release='' deployed_at='' previous='' last_backup='' health_ok=false env_ok=false
  if [[ -f "$ENV_FILE" ]]; then
    if ( set -Eeuo pipefail; load_env >/dev/null 2>&1 ); then
      load_env
      if ( set -Eeuo pipefail; verify_environment >/dev/null 2>&1 ); then env_ok=true; fi
    fi
  fi
  if [[ "$env_ok" == true ]]; then
    log "entorno: ${DEPLOY_ENV} project=${COMPOSE_PROJECT_NAME} prefix=${IMAGE_PREFIX} network=${COMPOSE_NETWORK}"
    DEPLOYMENTS_DIR="${DEPLOYMENTS_DIR:-$APP_DIR/deployments}"
    RELEASES_DIR="${RELEASES_DIR:-$APP_DIR/releases}"
    current_file="$DEPLOYMENTS_DIR/current.json"
  else
    log "entorno: no verificado (falta/corrupto $ENV_FILE o variables de identidad requeridas)"
    DEPLOYMENTS_DIR="${DEPLOYMENTS_DIR:-$APP_DIR/deployments}"
    RELEASES_DIR="${RELEASES_DIR:-$APP_DIR/releases}"
    current_file="$DEPLOYMENTS_DIR/current.json"
  fi
  if [[ -f "$current_file" ]]; then
    release="$(json_get "$current_file" release 2>/dev/null || true)"
    deployed_at="$(json_get "$current_file" deployed_at 2>/dev/null || true)"
    previous="$(json_get "$current_file" previous 2>/dev/null || true)"
    last_backup="$(json_get "$current_file" backup.db 2>/dev/null || true)"
  fi
  log "release actual: ${release:-ninguno}"
  log "fecha despliegue: ${deployed_at:-desconocida}"
  log "release anterior: ${previous:-ninguno}"
  log "último backup: ${last_backup:-ninguno registrado}"
  if [[ "$env_ok" == true && -n "$release" && -n "${COMPOSE_PROJECT_NAME:-}" && -n "${DEPLOY_ENV:-}" ]]; then
    export RELEASE="$release" RELEASE_DIR="$RELEASES_DIR/$release"
    if check_health "$release" >/dev/null 2>&1; then
      log "salud: OK"
      health_ok=true
    else
      warn "salud: fallo en una o más comprobaciones"
    fi
    COMPOSE_PROJECT_DIR="$RELEASE_DIR" compose ps || warn "no se pudo consultar docker compose ps"
  else
    log "salud: no comprobada (sin release actual y/o entorno no verificado)"
  fi
  [[ "$health_ok" == true ]]
}

SCRIPT_DIR="$ROOT/infra/deploy"
command_name="${1:-help}"
[[ "$command_name" == help || "$command_name" == -h || "$command_name" == --help ]] && { usage; exit 0; }
shift || true
REF="main"
REF_GIVEN=false
YES=false
ADOPT_ARGS=()
while (($#)); do
  case "$1" in
    --ref) (($# >= 2)) || die "--ref requiere un valor"; REF="$2"; REF_GIVEN=true; shift 2 ;;
    --yes|-y) YES=true; shift ;;
    --json)
      if [[ "$command_name" == adopt ]]; then ADOPT_ARGS+=(--json); shift; else die "argumento desconocido: $1"; fi
      ;;
    *) [[ "$command_name" == rollback && -z "${ROLLBACK_TARGET:-}" ]] || die "argumento desconocido: $1"; ROLLBACK_TARGET="$1"; shift ;;
  esac
done

case "$command_name" in
  check)
    load_env
    verify_environment
    resolved="$(preflight "$REF")"
    log "prerequisitos válidos; commit: $resolved (env=$DEPLOY_ENV project=$COMPOSE_PROJECT_NAME)"
    ;;
  adopt)
    # Solo lectura: sin lock ni confirm. Funciona también sin release previo.
    load_env
    verify_environment
    adopt_plan "${ADOPT_ARGS[@]}"
    ;;
  status)
    show_status
    ;;
  backup)
    lock_deploy; load_env; verify_environment; confirm
    [[ ! -e "$DEPLOYMENTS_DIR/recovery-required" && ! -e "$DEPLOYMENTS_DIR/access-recovery-required" ]] || die "recuperación pendiente: no ejecutar retención de respaldos"
    backup_json="$(run_backup)"
    log "backup y checksums verificados: $backup_json"
    ;;
  deploy)
    lock_deploy
    load_env
    verify_environment
    confirm
    [[ ! -e "$DEPLOYMENTS_DIR/recovery-required" && ! -e "$DEPLOYMENTS_DIR/access-recovery-required" ]] || die "recuperación pendiente; revisar $DEPLOYMENTS_DIR/recovery-required"
    # Solo restaurar automáticamente código si nunca comenzó una migración.
    # Un fallo de DB o un estado ambiguo exige recuperación explícita.
    phase=prepare
    previous=''
    recovery_notice() {
      local status=$?
      trap - EXIT
      if (( status != 0 )) && [[ -f "$DEPLOYMENTS_DIR/recovery-required" ]]; then
        if [[ "$phase" == activation || "$phase" == quiesce ]] && [[ -n "$previous" && "$previous" != "${sha:-}" ]]; then
          warn "fallo antes de una migración efectiva; intentando recuperar el release anterior"
          if (restore_previous_release "$previous"); then
            rm -f "$DEPLOYMENTS_DIR/recovery-required"
            warn "release anterior restaurado y saludable; se conserva el error de actualización"
          else
            warn "no se pudo verificar la recuperación automática"
          fi
        fi
        if [[ -f "$DEPLOYMENTS_DIR/recovery-required" ]]; then
          warn "operación interrumpida en fase $phase; no se restaura ni degrada la base automáticamente"
          warn "consulta ./optimus recuperar y el registro deployments/recovery-required"
        fi
      fi
      exit "$status"
    }
    trap recovery_notice EXIT
    trap 'exit 143' TERM
    trap 'exit 130' INT
    sha="$(preflight "$REF")"
    export RELEASE="$sha"
    export RELEASE_DIR="$RELEASES_DIR/$sha"
    previous=''
    if [[ -e "$DEPLOYMENTS_DIR/current.json" ]]; then
      previous="$(json_get "$DEPLOYMENTS_DIR/current.json" release)" || die "metadata activa inválida"
      [[ "$previous" =~ ^[0-9a-f]{40}$ ]] || die "release activo inválido"
      [[ -f "$DEPLOYMENTS_DIR/$previous.json" ]] || die "falta metadata del release activo"
    fi
    build_output="$(build_release "$sha")" || die "falló la construcción"
    [[ "$(printf '%s\n' "$build_output" | wc -l)" -eq 3 ]] || die "build no devolvió exactamente tres imágenes"
    image_ids='{}'
    while IFS='=' read -r service image_id; do
      case "$service" in backend|frontend|ia) ;; *) continue ;; esac
      image_ids="$(python3 - "$image_ids" "$service" "$image_id" <<'PY'
import json, sys
value = json.loads(sys.argv[1]); value[sys.argv[2]] = sys.argv[3]; print(json.dumps(value, separators=(',', ':')))
PY
)"
    done <<<"$build_output"
    images="$(python3 - "$IMAGE_PREFIX" "$sha" <<'PY'
import json, sys
prefix, sha = sys.argv[1:]
print(json.dumps({name: f'{prefix}-{name}:{sha}' for name in ('backend', 'frontend', 'ia')}, separators=(',', ':')))
PY
)"
    [[ "$(python3 -c 'import json,sys; print(len(json.load(sys.stdin)))' <<<"$images")" -eq 3 ]] || die "no se registraron todas las etiquetas de imagen"
    [[ "$(python3 -c 'import json,sys; print(len(json.load(sys.stdin)))' <<<"$image_ids")" -eq 3 ]] || die "no se registraron todos los IDs de imagen"
    guard_persistent_changes "$previous" "$sha"
    if [[ -n "$previous" ]]; then (verify_previous_release "$previous") || die "release anterior no verificable; no se inicia actualización"; fi
    edge_image="$(compose config --images edge)" || die "no se pudo resolver imagen del proxy"
    [[ -n "$edge_image" && "$edge_image" != *$'\n'* ]] || die "imagen del proxy ambigua"
    if ! docker image inspect "$edge_image" >/dev/null 2>&1; then
      compose pull edge || die "no se pudo descargar el proxy"
    fi
    backup_json=null
    if stack_has_postgres; then
      running_services="$(compose ps --status running --services)" || die "no se pudo consultar el estado del stack"
      grep -Fxq postgres <<<"$running_services" || die "Postgres existe pero no está corriendo; no se migrará una base detenida"
      grep -Fxq storage <<<"$running_services" || die "MinIO no está corriendo"
      for service in postgres storage; do
        cid="$(compose ps -q "$service")"
        [[ -n "$cid" && "$(docker inspect --format '{{.State.Health.Status}}' "$cid")" == healthy ]] || die "$service no saludable"
      done
      # Planificar antes de detener nada. Los cambios de esquema no se
      # ejecutan mientras backend/worker pueden escribir en el almacenamiento.
      plan="$(migration_plan)" || die "plan de migración inválido"
      db_before="${plan%$'\n'*}"; target_head="${plan##*$'\n'}"
      if [[ "$db_before" != "$target_head" && -n "$previous" ]]; then
        phase=quiesce
        write_recovery_marker "$sha" "$previous" "$phase" "$backup_json"
        compose stop --timeout 60 backend worker || die "no se pudieron detener los escritores"
      elif [[ "$db_before" != "$target_head" ]]; then
        if grep -Eq '^(backend|worker)$' <<<"$running_services"; then
          die "stack no gestionado con escritores activos: requiere adopción y ventana de mantenimiento"
        fi
      fi
      backup_json="$(run_backup)" || die "no se pudo verificar el respaldo"
      log "respaldo previo verificado"
    else
      [[ -z "$previous" ]] || die "release registrado pero PostgreSQL ausente: no se inicializa una base nueva"
      for volume in "${COMPOSE_PROJECT_NAME}_pgdata" "${COMPOSE_PROJECT_NAME}_miniodata"; do
        if docker volume inspect "$volume" >/dev/null 2>&1; then
          die "volumen existente sin PostgreSQL activo ($volume): usa el procedimiento de recuperación"
        fi
      done
      log "primer despliegue: inicializando postgres y storage antes de migrar; se omite el backup"
      compose up -d --no-build --wait --wait-timeout 180 postgres storage
      plan="$(migration_plan)" || die "plan de migración inicial inválido"
      db_before="${plan%$'\n'*}"; target_head="${plan##*$'\n'}"
    fi
    if [[ "$db_before" != "$target_head" ]]; then
      phase=migration
    else
      phase=activation
    fi
    write_recovery_marker "$sha" "$previous" "$phase" "$backup_json"
    revision_output="$(migrate_release "$db_before" "$target_head")" || die "falló la migración"
    mapfile -t revisions <<<"$revision_output"
    (( ${#revisions[@]} == 2 )) || die "no se pudieron registrar revisiones Alembic"
    [[ "${revisions[0]}" == "$db_before" && "${revisions[1]}" == "$target_head" ]] || die "cambió la revisión durante el despliegue"
    db_after="${revisions[1]}"
    verify_compose_target || die "configuración de activación inválida"
    compose up -d --no-deps --no-build --pull never --wait --wait-timeout 180 backend frontend ia edge worker
    check_health "$sha" >/dev/null
    phase=metadata
    write_recovery_marker "$sha" "$previous" "$phase" "$backup_json"
    # Reaplicar el mismo release no destruye el puntero al rollback previo.
    if [[ "$previous" == "$sha" ]]; then previous="$(json_get "$DEPLOYMENTS_DIR/current.json" previous)" || die "metadata anterior inválida"; fi
    deployed_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    result='success'
    metadata="$(python3 - "$sha" "$previous" "$deployed_at" "$images" "$image_ids" "$db_before" "$db_after" "${backup_json:-null}" "$result" "$DEPLOY_ENV" "$COMPOSE_PROJECT_NAME" "$IMAGE_PREFIX" "$COMPOSE_NETWORK" <<'PY'
import json, sys
release, previous, deployed_at, images, image_ids, before, after, backup, result, env, project, prefix, network = sys.argv[1:]
print(json.dumps({'release': release, 'previous': previous or None, 'deployed_at': deployed_at, 'environment': env, 'project': project, 'image_prefix': prefix, 'network': network, 'images': json.loads(images), 'image_ids': json.loads(image_ids), 'db_revision_before': before or None, 'db_revision_after': after, 'backup': json.loads(backup) if backup != 'null' else None, 'result': result}))
PY
)"
    json_write "$DEPLOYMENTS_DIR/$sha.json" "$metadata"
    json_write "$DEPLOYMENTS_DIR/deploy-$deployed_at-$sha.json" "$metadata"
    json_write "$DEPLOYMENTS_DIR/current.json" "$metadata"
    rm -f "$DEPLOYMENTS_DIR/recovery-required"
    log "release $sha desplegado correctamente (env=$DEPLOY_ENV project=$COMPOSE_PROJECT_NAME)"
    ;;
  rollback)
    lock_deploy; load_env; verify_environment; confirm
    rollback_target="${ROLLBACK_TARGET:-}"
    if [[ -z "$rollback_target" && "$REF_GIVEN" == true ]]; then rollback_target="$REF"; fi
    rollback_release "$rollback_target"
    ;;
  *) die "comando desconocido: $command_name (usa help)" ;;
esac
