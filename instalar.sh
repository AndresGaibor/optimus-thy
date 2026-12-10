#!/usr/bin/env bash
# Instalación de un servidor Debian/Ubuntu para OPTIMUS-THY.
# Prepara Docker, secretos, certificado, overlay, primer release y timers.
# Idempotente: no reescribe .env, certificados ni volúmenes existentes.
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$ROOT"
PLANTILLA="$ROOT/infra/deploy/env.produccion.plantilla"
CERT_SCRIPT="$ROOT/infra/scripts/generar-certificado-servidor.sh"
SYSTEMD_SRC="$ROOT/infra/systemd/labturingserver"

PERFIL=""
PUBLIC_URL=""
IP=""
HTTPS_PORT="18443"
HTTPS_PORT_EXPLICIT=false
APP_USER=""
SIN_DOCKER=false
SIMULAR=false
AUTO_UPDATE=true
ACCESS_MODE=direct
if [[ "${1:-}" == --wizard ]]; then shift; exec "$ROOT/optimus.sh" instalar "$@"; fi
if (( $# == 0 && EUID != 0 )); then
  exec "$ROOT/optimus.sh" instalar
fi

log() { printf '[instalar] %s\n' "$*"; }
warn() { printf '[instalar] AVISO: %s\n' "$*" >&2; }
die() { printf '[instalar] ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Uso: sudo ./instalar.sh [--perfil labturingserver] [--acceso direct|tailnet|cloudflare] [--url URL] [--ip IP]
                        [--https-port 18443] [--usuario USUARIO]
                        [--sin-docker] [--sin-autoactualizar] [--simular]
       ./instalar.sh --wizard

  --perfil labturingserver  usuario ubuntu y puerto 18443 por defecto
  --acceso MODO             direct (legado), tailnet o cloudflare (loopback)
  --url URL                 URL pública HTTPS (por defecto https://<ip>:<puerto>)
  --ip IP                   IP de la tailnet; si falta se lee de `tailscale ip -4`
  --https-port PUERTO       puerto HTTPS del borde (18443)
  --usuario USUARIO         dueño del checkout y de los contenedores (ubuntu)
  --sin-docker              no instala Docker; exige que ya esté disponible
  --sin-autoactualizar      deja pausado el timer de actualizaciones
  --wizard                  instalación guiada (ejecutar sin sudo)
  --simular                 valida y muestra el plan sin escribir ni ejecutar nada

El instalador opera sobre el checkout que lo contiene. Clona el repo en la ruta
deseada antes de ejecutarlo. No imprime secretos.
EOF
}

while (($#)); do
  case "$1" in
    --acceso) (($# >= 2)) || die "--acceso requiere valor"; ACCESS_MODE="$2"; shift 2 ;;
    --perfil) (($# >= 2)) || die "--perfil requiere un valor"; PERFIL="$2"; shift 2 ;;
    --url) (($# >= 2)) || die "--url requiere un valor"; PUBLIC_URL="$2"; shift 2 ;;
    --ip) (($# >= 2)) || die "--ip requiere un valor"; IP="$2"; shift 2 ;;
    --https-port) (($# >= 2)) || die "--https-port requiere un valor"; HTTPS_PORT="$2"; HTTPS_PORT_EXPLICIT=true; shift 2 ;;
    --usuario) (($# >= 2)) || die "--usuario requiere un valor"; APP_USER="$2"; shift 2 ;;
    --sin-docker) SIN_DOCKER=true; shift ;;
    --sin-autoactualizar) AUTO_UPDATE=false; shift ;;
    --simular) SIMULAR=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "argumento desconocido: $1" ;;
  esac
done

case "$PERFIL" in
  ""|labturingserver) ;;
  *) die "perfil desconocido: $PERFIL (usa labturingserver)" ;;
esac
if [[ ! "$HTTPS_PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( HTTPS_PORT > 65535 )); then die "puerto inválido"; fi

case "$ACCESS_MODE" in
  direct) ;;
  tailnet|cloudflare)
    [[ -n "$PUBLIC_URL" && "$PUBLIC_URL" =~ ^https://[A-Za-z0-9.-]+$ ]] || die "indica --url https://dominio sin puerto"
    [[ -z "$IP" || "$IP" == 127.0.0.1 ]] || die "modo proxy solo permite loopback"
    IP=127.0.0.1
    if [[ "$ACCESS_MODE" == tailnet ]]; then [[ "$PUBLIC_URL" == *.ts.net ]] || die "tailnet requiere nombre MagicDNS .ts.net"; fi
    ;;
  *) die "modo de acceso inválido" ;;
esac
if [[ -n "$PUBLIC_URL" ]]; then
  [[ "$PUBLIC_URL" =~ ^https://[A-Za-z0-9.-]+(:[1-9][0-9]{0,4})?$ ]] || die "--url debe ser un origen HTTPS sin ruta ni credenciales"
  resto="${PUBLIC_URL#https://}"
  hostpuerto="${resto%%/*}"
  if [[ "$hostpuerto" == *:* ]]; then
    host="${hostpuerto%:*}"
    url_port="${hostpuerto##*:}"
    if [[ ! "$url_port" =~ ^[1-9][0-9]{0,4}$ ]] || (( url_port > 65535 )); then die "puerto inválido en --url"; fi
    if [[ "$HTTPS_PORT_EXPLICIT" == true && "$url_port" != "$HTTPS_PORT" ]]; then
      die "--https-port ($HTTPS_PORT) no coincide con el puerto de --url ($url_port)"
    fi
    HTTPS_PORT="$url_port"
  else
    host="$hostpuerto"
  fi
else
  host=""
fi

if [[ -z "$IP" ]]; then
  if [[ "$host" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    IP="$host"
  else
    command -v tailscale >/dev/null 2>&1 || die "falta --ip y tailscale no está instalado"
    mapfile -t ips < <(tailscale ip -4 2>/dev/null || true)
    ((${#ips[@]} == 1)) || die "no se pudo resolver una única IP de tailscale; pasa --ip"
    IP="${ips[0]}"
  fi
fi
[[ "$IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "IP IPv4 inválida"
IFS=. read -r -a octets <<<"$IP"
for octet in "${octets[@]}"; do
  if [[ ! "$octet" =~ ^(0|[1-9][0-9]{0,2})$ ]] || (( octet > 255 )); then die "IP IPv4 inválida"; fi
done
[[ -n "$PUBLIC_URL" ]] || PUBLIC_URL="https://$IP:$HTTPS_PORT"
[[ -n "$host" ]] || host="${PUBLIC_URL#https://}"
host="${host%%:*}"
[[ -n "$host" ]] || die "no se pudo derivar el host de $PUBLIC_URL"

if [[ -z "$APP_USER" ]]; then
  if [[ -n "${SUDO_USER:-}" && "${SUDO_USER}" != "root" ]]; then
    APP_USER="$SUDO_USER"
  else
    APP_USER="ubuntu"
  fi
fi
id -u "$APP_USER" >/dev/null 2>&1 || die "el usuario no existe: $APP_USER"
APP_HOME="$(getent passwd "$APP_USER" | cut -d: -f6)"
[[ -n "$APP_HOME" ]] || die "no se pudo resolver el HOME de $APP_USER"

if [[ "$SIMULAR" == true ]]; then
  cat <<EOF
[instalar] SIMULACIÓN (no se escribe nada)
  APP_DIR=$APP_DIR
  usuario=$APP_USER (HOME=$APP_HOME)
  PUBLIC_URL=$PUBLIC_URL
  host=$host
  IP=$IP
  HTTPS_PORT=$HTTPS_PORT
  acceso=$ACCESS_MODE
  perfil=${PERFIL:-ninguno}
  autoactualización=$AUTO_UPDATE
  acciones: paquetes base; Docker si falta; guarda de adopción; .env si falta;
  certificado si falta; clave y directorio de respaldo; deploy.sh check;
  primer deploy si no hay release; unidades de respaldo y actualización.
EOF
  exit 0
fi

[[ "$EUID" -eq 0 ]] || die "ejecuta con sudo: sudo ./instalar.sh ..."
# Validar antes de instalar paquetes o generar secretos.
[[ "$(stat -c %u "$APP_DIR")" == "$(id -u "$APP_USER")" ]] || die "checkout de otro usuario"
[[ "$(runuser -u "$APP_USER" -- git -C "$APP_DIR" symbolic-ref --short HEAD)" == main ]] || die "instala desde main"
[[ -z "$(runuser -u "$APP_USER" -- git -C "$APP_DIR" status --porcelain --untracked-files=no)" ]] || die "checkout con cambios locales"

# --- Sistema operativo ---------------------------------------------------
# shellcheck source=/dev/null
source /etc/os-release
case "${ID:-}" in
  debian|ubuntu) ;;
  *) die "distribución no soportada: ${ID:-desconocida} (se requiere Debian o Ubuntu)" ;;
esac
[[ -n "${VERSION_CODENAME:-}" ]] || die "no se pudo leer VERSION_CODENAME de /etc/os-release"

# --- Paquetes base -------------------------------------------------------
faltan=()
for cmd in curl git gpg openssl python3 rsync; do
  command -v "$cmd" >/dev/null 2>&1 || faltan+=("$cmd")
done
if ((${#faltan[@]})); then
  log "instalando paquetes base: ${faltan[*]}"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl git gpg openssl python3 rsync
fi
for cmd in setpriv getent dpkg; do
  command -v "$cmd" >/dev/null 2>&1 || die "falta el comando requerido: $cmd"
done

# --- Docker --------------------------------------------------------------
if ! docker compose version >/dev/null 2>&1; then
  [[ "$SIN_DOCKER" == false ]] || die "Docker con Compose no está disponible y se pasó --sin-docker"
  log "instalando Docker Engine y el plugin de Compose"
  export DEBIAN_FRONTEND=noninteractive
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  arq="$(dpkg --print-architecture)"
  printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/%s %s stable\n' \
    "$arq" "$ID" "$VERSION_CODENAME" > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
fi
systemctl enable --now docker
if [[ "$ACCESS_MODE" != direct ]]; then "$ROOT/infra/deploy/access-tools.sh" "$ACCESS_MODE"; fi
compose_ver="$(docker compose version --short 2>/dev/null || true)"
compose_ver="${compose_ver#v}"
IFS=. read -r comp_major comp_minor comp_patch <<<"$compose_ver"
comp_patch="${comp_patch%%[^0-9]*}"
comp_patch="${comp_patch:-0}"
if [[ ! "$comp_major" =~ ^[0-9]+$ || ! "$comp_minor" =~ ^[0-9]+$ ]] || \
   (( comp_major < 2 || (comp_major == 2 && (comp_minor < 24 || (comp_minor == 24 && comp_patch < 4))) )); then
  die "Docker Compose >= 2.24.4 es obligatorio (actual: ${compose_ver:-desconocido})"
fi

# --- Guarda de adopción --------------------------------------------------
mapfile -t contenedores < <(docker ps -aq --filter label=com.docker.compose.project=optimus-thy)
for id in "${contenedores[@]}"; do
  wd="$(docker inspect --format '{{ index .Config.Labels "com.docker.compose.project.working_dir" }}' "$id" 2>/dev/null || true)"
  case "$wd" in
    "$APP_DIR"|"$APP_DIR"/releases/*) ;;
    *) die "hay una instalación de optimus-thy en otro directorio ($wd); no se toca. Usa su checkout o el runbook de adopción" ;;
  esac
done
if [[ ! -f "$APP_DIR/.env" ]] && docker volume inspect optimus-thy_pgdata >/dev/null 2>&1; then
  die "existe el volumen optimus-thy_pgdata sin .env; usa el runbook de recuperación, no generes secretos nuevos"
fi

# --- Checkout ------------------------------------------------------------
[[ -d "$APP_DIR/.git" ]] || die "el checkout no es un repo git: $APP_DIR"
for requerido in deploy.sh docker-compose.yml compose.server.example.yaml infra/deploy/env.produccion.plantilla; do
  [[ -f "$APP_DIR/$requerido" ]] || die "falta $requerido en el checkout"
done
if (( ${#contenedores[@]} > 0 )) && [[ ! -f "$APP_DIR/deployments/current.json" ]]; then
  die "stack existente sin metadata de release; no se adopta automáticamente. Usa deploy.sh adopt y el runbook"
fi
# No cambiar recursivamente permisos de datos ni worktrees existentes.
[[ "$(stat -c %u "$APP_DIR")" == "$(id -u "$APP_USER")" ]] || die "el checkout debe pertenecer a $APP_USER"

if getent group docker >/dev/null 2>&1; then
  usermod -aG docker "$APP_USER"
fi

# --- .env ----------------------------------------------------------------
if [[ ! -f "$APP_DIR/.env" ]]; then
  log "generando .env con secretos nuevos"
  pg_pass="$(openssl rand -hex 24)"
  pii_key="$(openssl rand -hex 32)"
  s3_key="$(openssl rand -hex 24)"
  s3_secret="$(openssl rand -hex 24)"
  kms_key="optimus:$(openssl rand -base64 32 | tr -d '\n')"
  env_tmp="$(mktemp "$APP_DIR/.env.XXXXXX")"
  python3 - "$PLANTILLA" "$env_tmp" \
    '@@POSTGRES_PASSWORD@@' "$pg_pass" \
    '@@PII_ENCRYPTION_KEY@@' "$pii_key" \
    '@@S3_ACCESS_KEY@@' "$s3_key" \
    '@@S3_SECRET_KEY@@' "$s3_secret" \
    '@@MINIO_KMS_SECRET_KEY@@' "$kms_key" \
    '@@PUBLIC_URL@@' "$PUBLIC_URL" \
    '@@ACCESS_MODE@@' "$ACCESS_MODE" \
    '@@IP@@' "$IP" \
    '@@HTTPS_PORT@@' "$HTTPS_PORT" <<'PY'
import re
import sys
origen, destino = sys.argv[1:3]
reemplazos = dict(zip(sys.argv[3::2], sys.argv[4::2]))
with open(origen, encoding='utf-8') as stream:
    texto = stream.read()
for marcador, valor in reemplazos.items():
    texto = texto.replace(marcador, valor)
if re.search(r'@@[A-Z_]+@@', texto):
    raise SystemExit('quedaron marcadores sin sustituir en la plantilla')
with open(destino, 'w', encoding='utf-8') as stream:
    stream.write(texto)
PY
  install -m 600 -o "$APP_USER" -g "$APP_USER" "$env_tmp" "$APP_DIR/.env"
  rm -f "$env_tmp"
else
  log "conservando .env existente"
fi
chmod 600 "$APP_DIR/.env"
chown "$APP_USER:$APP_USER" "$APP_DIR/.env"

# --- Overlay -------------------------------------------------------------
if [[ ! -f "$APP_DIR/compose.server.yaml" ]]; then
  log "overlay gestionado por release; no se congela una copia local"
else
  log "conservando compose.server.yaml existente"
  if ! grep -Eq '^  worker:' "$APP_DIR/compose.server.yaml"; then
    warn "compose.server.yaml no define worker; actualízalo desde compose.server.example.yaml antes de desplegar"
  fi
fi

# --- Certificado ---------------------------------------------------------
if [[ ! -f "$APP_DIR/infra/nginx/certs/dev.crt" || ! -f "$APP_DIR/infra/nginx/certs/dev.key" ]]; then
  log "generando certificado para $host"
  "$CERT_SCRIPT" --host "$host" --ip "$IP"
else
  log "conservando certificado existente"
fi

# --- Respaldos -----------------------------------------------------------
install -d -m 0700 -o "$APP_USER" -g "$APP_USER" /etc/optimus-thy
if [[ ! -s /etc/optimus-thy/backup.key ]]; then
  umask 077
  openssl rand -base64 48 > /etc/optimus-thy/backup.key
  chown "$APP_USER:$APP_USER" /etc/optimus-thy/backup.key
  chmod 600 /etc/optimus-thy/backup.key
  log "clave de respaldo creada en /etc/optimus-thy/backup.key"
else
  log "conservando clave de respaldo existente"
fi
install -d -m 0700 -o "$APP_USER" -g "$APP_USER" /var/backups/optimus-thy

# --- Pesos de IA ---------------------------------------------------------
install -d -m 0755 -o "$APP_USER" -g "$APP_USER" "$APP_DIR/var/modelos"
if ! find "$APP_DIR/var/modelos" -type f -print -quit 2>/dev/null | grep -q .; then
  warn "no hay pesos en var/modelos: el servicio ia arrancará en degradado (make modelos)"
fi

# --- Primer release ------------------------------------------------------
run_as() {
  local uid gid
  uid="$(id -u "$APP_USER")"
  gid="$(id -g "$APP_USER")"
  setpriv --reuid "$uid" --regid "$gid" --init-groups -- env HOME="$APP_HOME" "$@"
}
log "validando prerequisitos con deploy.sh check"
run_as "$APP_DIR/deploy.sh" check
if [[ ! -f "$APP_DIR/deployments/current.json" ]]; then
  log "ejecutando el primer despliegue"
  run_as "$APP_DIR/deploy.sh" deploy --yes
else
  log "ya existe un release; actualiza con ./actualizar.sh --si"
fi

# --- Unidades systemd ----------------------------------------------------
instalar_unidad() {
  local origen="$1" destino
  destino="/etc/systemd/system/$(basename "$1")"
  [[ -f "$origen" ]] || die "falta la unidad $origen"
  sed -e "s|@APP_DIR@|$APP_DIR|g" -e "s|@APP_USER@|$APP_USER|g" -e "s|@APP_HOME@|$APP_HOME|g" "$origen" > "$destino"
  chmod 0644 "$destino"
}
instalar_unidad "$SYSTEMD_SRC/optimus-thy-respaldo.service"
instalar_unidad "$SYSTEMD_SRC/optimus-thy-respaldo.timer"
instalar_unidad "$SYSTEMD_SRC/optimus-thy-actualizar.service"
instalar_unidad "$SYSTEMD_SRC/optimus-thy-actualizar.timer"
systemctl daemon-reload
systemctl enable --now optimus-thy-respaldo.timer
if [[ "$AUTO_UPDATE" == true ]]; then
  systemctl enable --now optimus-thy-actualizar.timer
else
  systemctl disable --now optimus-thy-actualizar.timer
fi

release_actual=""
[[ -f "$APP_DIR/deployments/current.json" ]] && \
  release_actual="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("release",""))' "$APP_DIR/deployments/current.json" 2>/dev/null || true)"

cat <<EOF

[instalar] Instalación completada.
  URL:            $PUBLIC_URL
  APP_DIR:        $APP_DIR
  release:        ${release_actual:-sin release}
  estado:         ./deploy.sh status
  mantenimiento:  ./optimus.sh
  actualización:  ./optimus.sh actualizar
  logs:           journalctl -u optimus-thy-actualizar -n 50
  secretos:       $APP_DIR/.env (600) y /etc/optimus-thy/backup.key (600)

Autoactualización habilitada: $AUTO_UPDATE. Periodicidad: 30 minutos; migraciones con respaldo previo.
EOF
