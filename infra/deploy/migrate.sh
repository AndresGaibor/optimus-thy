#!/usr/bin/env bash
set -Eeuo pipefail

migration_output() {
  local mode="$1"; shift
  verify_environment
  COMPOSE_PROJECT_DIR="$RELEASE_DIR" compose run --rm --no-deps --pull never backend alembic "$mode" "$@"
}

migration_revision() {
  local mode="$1" output
  output="$(migration_output "$mode")" || return 1
  python3 -c 'import re,sys; print("\n".join(m.group(1) for line in sys.stdin for m in [re.match(r"^\s*([0-9a-f]+)(?:\s|$)", line, re.I)] if m))' <<<"$output"
}

migration_plan() {
  local heads before history
  verify_environment
  heads="$(migration_revision heads)" || die "no se pudo consultar heads"
  [[ -n "$heads" && "$(printf '%s\n' "$heads" | wc -l)" -eq 1 ]] || die "la imagen debe declarar exactamente un head Alembic"
  before="$(migration_revision current)" || die "no se pudo consultar revisión actual"
  [[ "$before" != *$'\n'* ]] || die "hay múltiples revisiones en la base; requiere intervención"
  if [[ -n "$before" && "$before" != "$heads" ]]; then
    history="$(migration_output history -r "${before}:head")" || die "la revisión actual no pertenece a la línea del head del release; se rechaza la migración"
    [[ -n "$history" ]] || die "la revisión actual no es ancestro del head del release; se rechaza la migración"
  fi
  printf '%s\n' "$before" "$heads"
}

migrate_release() {
  local plan before heads after
  plan="$(migration_plan)" || die "plan de migración inválido"
  before="${plan%$'\n'*}"; heads="${plan##*$'\n'}"
  [[ "$before" == "$1" && "$heads" == "$2" ]] || die "el plan Alembic cambió antes de migrar"
  if [[ "$before" != "$heads" ]]; then
    COMPOSE_PROJECT_DIR="$RELEASE_DIR" compose run --rm --no-deps --pull never backend alembic upgrade head >&2 || die "falló alembic upgrade head"
  fi
  after="$(migration_revision current)" || die "no se pudo consultar revisión final"
  [[ "$after" == "$heads" ]] || die "la revisión final de base no coincide con head"
  printf '%s\n' "$before" "$after"
}
