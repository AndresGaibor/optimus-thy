#!/usr/bin/env bash
# Instala el conector elegido; jamás reemplaza una configuración existente.
set -Eeuo pipefail
mode="${1:-}"
[[ "$mode" == tailnet || "$mode" == cloudflare ]] || { echo 'Uso: sudo access-tools.sh tailnet|cloudflare' >&2; exit 2; }
[[ "$EUID" == 0 ]] || { echo 'Requiere sudo' >&2; exit 1; }
if [[ "$mode" == tailnet ]] && command -v tailscale >/dev/null; then
  systemctl enable --now tailscaled
  exit
fi
if [[ "$mode" == cloudflare ]] && command -v cloudflared >/dev/null; then exit; fi
# shellcheck disable=SC1091
source /etc/os-release
[[ "$ID" == ubuntu || "$ID" == debian ]] || { echo 'Distribución no compatible' >&2; exit 1; }
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y ca-certificates curl
install -d -m 0755 /usr/share/keyrings
if [[ "$mode" == tailnet ]]; then
  curl -fsSL "https://pkgs.tailscale.com/stable/$ID/$VERSION_CODENAME.noarmor.gpg" -o /usr/share/keyrings/tailscale-archive-keyring.gpg
  curl -fsSL "https://pkgs.tailscale.com/stable/$ID/$VERSION_CODENAME.tailscale-keyring.list" -o /etc/apt/sources.list.d/tailscale.list
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y tailscale
  systemctl enable --now tailscaled
else
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
  printf '%s\n' 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' >/etc/apt/sources.list.d/cloudflared.list
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y cloudflared
fi
