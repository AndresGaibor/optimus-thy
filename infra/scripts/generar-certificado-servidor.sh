#!/usr/bin/env bash
# Genera el certificado autofirmado del borde para un host de servidor.
# Idempotente salvo --forzar. No depende de datos del repositorio.
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CERT_DIR="$SCRIPT_DIR/../nginx/certs"
CERT="$CERT_DIR/dev.crt"
KEY="$CERT_DIR/dev.key"

HOST=""
IP=""
FORZAR=false

usage() {
  cat <<'EOF'
Uso: generar-certificado-servidor.sh --host <dns-o-ip> [--ip <ip>] [--forzar]

Genera infra/nginx/certs/dev.crt y dev.key para el borde TLS.
  --host    nombre DNS o IP del sitio (obligatorio)
  --ip      IP adicional para el subjectAltName
  --forzar  regenera aunque el certificado ya exista
EOF
}

die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

while (($#)); do
  case "$1" in
    --host) (($# >= 2)) || die "--host requiere un valor"; HOST="$2"; shift 2 ;;
    --ip) (($# >= 2)) || die "--ip requiere un valor"; IP="$2"; shift 2 ;;
    --forzar) FORZAR=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "argumento desconocido: $1" ;;
  esac
done

[[ -n "$HOST" ]] || die "falta --host"
[[ "$HOST" =~ ^[A-Za-z0-9._:-]+$ ]] || die "host inválido: $HOST"
if [[ -n "$IP" && ! "$IP" =~ ^[0-9a-fA-F:.]+$ ]]; then
  die "IP inválida: $IP"
fi

mkdir -p "$CERT_DIR"

if [[ -f "$CERT" && -f "$KEY" && "$FORZAR" != true ]]; then
  echo "Certificado ya existe en $CERT_DIR; no se regenera (usa --forzar para reemplazarlo)."
  exit 0
fi

san=""
if [[ "$HOST" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ || "$HOST" == *:* ]]; then
  san="IP:$HOST"
else
  san="DNS:$HOST"
fi
if [[ -n "$IP" && "$san" != *"IP:$IP"* ]]; then
  san="$san,IP:$IP"
fi

umask 077
openssl req -x509 -nodes -newkey rsa:2048 \
  -keyout "$KEY" -out "$CERT" -days 825 \
  -subj "/CN=$HOST" \
  -addext "subjectAltName=$san" >/dev/null 2>&1
chmod 600 "$KEY"
chmod 644 "$CERT"

echo "Certificado generado: $CERT (SAN $san)"
