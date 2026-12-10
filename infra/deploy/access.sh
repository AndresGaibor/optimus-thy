#!/usr/bin/env bash
# Cambia el origen público del release activo, sin migrar ni recrear datos.
set -Eeuo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT/infra/deploy/lib.sh"
source "$ROOT/infra/deploy/migrate.sh"
source "$ROOT/infra/deploy/health.sh"
mode="${1:-}"
url="${2:-}"
[[ "$mode" == tailnet || "$mode" == cloudflare ]] || die "modo: tailnet|cloudflare"
[[ "$url" =~ ^https://[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z0-9]+$ ]] || die "indica HTTPS con dominio sin ruta ni puerto"
if [[ "$mode" == tailnet ]]; then [[ "$url" == *.ts.net ]] || die "requiere nombre MagicDNS .ts.net"; fi
[[ "$EUID" != 0 ]] || die "ejecuta como propietario del checkout"
lock_deploy
load_env
[[ "$DEPLOY_ENV" == production ]] || die "solo producción"
[[ ! -e "$DEPLOYMENTS_DIR/recovery-required" && ! -e "$DEPLOYMENTS_DIR/access-recovery-required" ]] || die "hay recuperación pendiente"
release="$(json_get "$DEPLOYMENTS_DIR/current.json" release)" || die "no hay release instalado"
[[ "$release" =~ ^[a-f0-9]{40}$ ]] || die "release inválido"
export RELEASE="$release" RELEASE_DIR="$RELEASES_DIR/$release"
[[ -d "$RELEASE_DIR" ]] || die "release ausente"
grep -q 'ORIGIN_HTTP_PORT' "$RELEASE_DIR/compose.server.example.yaml" || die "actualiza primero a un release compatible"
[[ "$COMPOSE_SERVER" == "$APP_DIR/compose.server.example.yaml" ]] || die "overlay local personalizado: requiere revisión manual"
backup="$(mktemp "$DEPLOYMENTS_DIR/access-env.XXXXXX")"
chmod 600 "$backup"
cp "$ENV_FILE" "$backup"
restore() {
  rc=$?
  trap - EXIT
  if (( rc != 0 )); then
    warn "falló el cambio; restaurando configuración anterior"
    cp "$backup" "$ENV_FILE"
    if (unset ACCESS_MODE PUBLIC_URL APP_PUBLIC_URL ALLOWED_ORIGINS S3_PUBLIC_ENDPOINT TAILSCALE_IP ACCESS_PUBLIC_HOST ACCESS_ALLOW_OTHER_HOSTS; load_env; compose up -d --no-build --no-deps --wait --wait-timeout 180 backend edge && check_health "$release" >/dev/null); then
      warn "configuración anterior restaurada"
      rm -f "$DEPLOYMENTS_DIR/access-recovery-required"
      rm -f "$backup"
    else
      warn "recuperación manual requerida: $backup"
    fi
  fi
  exit "$rc"
}
printf '%s\n' "$backup" > "$DEPLOYMENTS_DIR/access-recovery-required"
chmod 600 "$DEPLOYMENTS_DIR/access-recovery-required"
trap restore EXIT
python3 - "$ENV_FILE" "$mode" "$url" <<'PY'
import os, sys, tempfile
from pathlib import Path
p=Path(sys.argv[1]); mode,url=sys.argv[2:]
values={"ACCESS_MODE":mode,"TAILSCALE_IP":"127.0.0.1","PUBLIC_URL":url,"APP_PUBLIC_URL":url,"ALLOWED_ORIGINS":url,"S3_PUBLIC_ENDPOINT":url}
lines=[x for x in p.read_text().splitlines() if x.partition("=")[0] not in values]
lines.extend(f"{k}={v}" for k,v in values.items())
fd,tmp=tempfile.mkstemp(dir=p.parent)
with os.fdopen(fd,"w") as out: out.write("\n".join(lines)+"\n")
os.chmod(tmp,0o600); os.replace(tmp,p)
PY
load_env
verify_compose_target
compose up -d --no-build --no-deps --wait --wait-timeout 180 backend edge
check_health "$release" >/dev/null
rm -f "$DEPLOYMENTS_DIR/access-recovery-required"
trap - EXIT
mv -f "$backup" "$DEPLOYMENTS_DIR/access-env.previous"
log "Origen local saludable. URL configurada: $url; verifica el acceso externo antes de usarlo."
