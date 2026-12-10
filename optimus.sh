#!/usr/bin/env bash
# Interfaz de operación: no modifica datos sin utilizar el motor de releases.
set -Eeuo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
note() { printf '%s\n' "$*"; }
usage() {
  cat <<'EOF'
OPTIMUS-THY | Instalación y mantenimiento

  ./optimus.sh                  menú interactivo
  ./optimus.sh instalar         asistente de instalación
  ./optimus.sh instalar --simular  asistente sin cambios
  ./optimus.sh estado           release, salud y timers
  ./optimus.sh comprobar        consulta main sin desplegar
  ./optimus.sh actualizar       actualizar desde main, con migraciones
  ./optimus.sh reconstruir      reconstruir incluso si main ya está desplegado
  ./optimus.sh respaldo         respaldo cifrado verificado
  ./optimus.sh logs             últimos registros de actualización
  ./optimus.sh pausar           pausar autoactualización
  ./optimus.sh reanudar         reanudar autoactualización
  ./optimus.sh admin            aprovisionar primer administrador
  ./optimus.sh recuperar        instrucciones de recuperación (solo lectura)

Ejecuta como dueño del checkout; sudo se solicita para acciones de sistema.
EOF
}
ask() {
  local label="$1" default="$2" value
  printf '%s [%s]: ' "$label" "$default" >&2
  IFS= read -r value || die "entrada interrumpida"
  printf '%s' "${value:-$default}"
}
approve() {
  local answer
  printf '%s [s/N]: ' "$1" >&2
  IFS= read -r answer || return 1
  [[ "${answer,,}" == s || "${answer,,}" == si ]]
}
install_wizard() {
  local simulate=false ip guess port url auto user
  case "${1:-}" in '') ;; --simular) simulate=true ;; *) die "opción no válida" ;; esac
  [[ "$simulate" == true || -t 0 ]] || die "usa terminal interactiva o instalar.sh con parámetros"
  [[ ! -e .env ]] || die "ya existe .env; no se sobrescribe. Usa estado o recuperación."
  [[ "$(git symbolic-ref --short HEAD)" == main || "$simulate" == true ]] || die "instala desde main"
  [[ -z "$(git status --porcelain --untracked-files=no)" || "$simulate" == true ]] || die "checkout con cambios locales"
  user="$(id -un)"
  guess="$(tailscale ip -4 2>/dev/null | head -1 || true)"
  note "OPTIMUS-THY | Asistente de instalación"
  note "1/4 · Red privada o proxy HTTPS. PostgreSQL y MinIO quedan privados."
  ip="$(ask 'IP IPv4 del servidor (Tailscale o loopback para proxy local)' "${guess:-127.0.0.1}")"
  port="$(ask 'Puerto HTTPS interno' 18443)"
  url="$(ask 'URL pública HTTPS (sin ruta)' "https://$ip:$port")"
  note "2/4 · Base de datos PostgreSQL y archivos MinIO administrados por Docker."
  note "Se crean secretos nuevos únicamente si no existe una instalación."
  note "3/4 · Actualizaciones pull desde main. Las migraciones se respaldan antes de aplicarse."
  auto="$(ask 'Habilitar actualizaciones cada 30 minutos (s/n)' s)"
  local -a args=(--usuario "$user" --ip "$ip" --https-port "$port" --url "$url")
  case "${auto,,}" in s|si) ;; n|no) args+=(--sin-autoactualizar);; *) die "responde s o n";; esac
  # Reusar la validación del instalador sin ejecutar operaciones.
  note "4/4 · Resumen de configuración"
  "$ROOT/instalar.sh" "${args[@]}" --simular
  [[ "$simulate" == false ]] || return 0
  approve '¿Instalar ahora?' || { note 'Instalación cancelada; no se realizaron cambios.'; return 0; }
  sudo "$ROOT/instalar.sh" "${args[@]}"
  note "Instalación finalizada. Usa ./optimus.sh admin para el primer administrador."
}
recovery_info() {
  if [[ -f deployments/recovery-required ]]; then
    note "ATENCIÓN: hay una recuperación pendiente. No fuerces ni elimines el marcador."
    note "Consulta ./deploy.sh status y logs; datos del intento en deployments/recovery-required."
  else
    note "No hay marcador de recuperación pendiente."
  fi
  note "Manual: docs/operacion/recuperacion.md"
  note "No se ejecuta restauración ni downgrade automático."
}
action() {
  local cmd="${1:-}"; shift || true
  case "$cmd" in
    instalar) install_wizard "$@" ;;
    estado) "$ROOT/deploy.sh" status; systemctl list-timers 'optimus-thy-*' --no-pager ;;
    comprobar) "$ROOT/actualizar.sh" --check --auto-migrate --json ;;
    actualizar) "$ROOT/infra/deploy/poll.sh" --si --force --json ;;
    reconstruir)
      approve '¿Reconstruir y desplegar main? Puede haber interrupción de servicio' || return 0
      "$ROOT/infra/deploy/poll.sh" --check --auto-migrate --json
      "$ROOT/deploy.sh" deploy --yes --ref main
      ;;
    respaldo) "$ROOT/deploy.sh" backup --yes ;;
    logs) sudo journalctl -u optimus-thy-actualizar.service -n 100 --no-pager ;;
    pausar) sudo systemctl disable --now optimus-thy-actualizar.timer ;;
    reanudar) [[ ! -e deployments/recovery-required ]] || die "recuperación pendiente"; sudo systemctl enable --now optimus-thy-actualizar.timer ;;
    admin)
      [[ -f deployments/current.json && ! -f deployments/recovery-required ]] || die "se requiere release sano"
      local email institution
      email="$(ask 'Correo del administrador' '')"
      [[ "$email" == *@*.* ]] || die "correo no válido"
      institution="$(ask 'Institución (código o nombre)' ESPOCH)"
      docker exec -it optimus-thy-backend-1 python -m scripts.create_user --correo "$email" --rol admin --institucion "$institution" --create-only
      ;;
    recuperar) recovery_info ;;
    help|-h|--help) usage ;;
    *) die "comando desconocido: $cmd (usa --help)" ;;
  esac
}
[[ "$EUID" != 0 ]] || die "ejecuta ./optimus.sh como dueño del checkout, sin sudo"
if (($#)); then action "$@"; exit; fi
[[ -t 0 ]] || { usage; exit 0; }
while true; do
  printf '\nOPTIMUS-THY | Centro de operación\n'
  printf '  1  Instalar\n  2  Estado\n  3  Comprobar actualizaciones\n  4  Actualizar ahora\n  5  Respaldo\n  6  Logs\n  7  Pausar actualizaciones\n  8  Reanudar actualizaciones\n  9  Primer administrador\n 10  Recuperación\n 11  Reconstruir release\n  0  Salir\n'
  choice="$(ask 'Opción' 0)"
  case "$choice" in
    0) exit 0 ;;
    1) cmd=instalar ;; 2) cmd=estado ;; 3) cmd=comprobar ;; 4) cmd=actualizar ;;
    5) cmd=respaldo ;; 6) cmd=logs ;; 7) cmd=pausar ;; 8) cmd=reanudar ;;
    9) cmd="admin" ;; 10) cmd=recuperar ;; 11) cmd=reconstruir ;; *) note 'Opción no válida'; continue ;;
  esac
  # Ejecutar en proceso separado: un error devuelve al menú sin ocultar su estado.
  if "$ROOT/optimus.sh" "$cmd"; then note 'Operación terminada.'; else note 'Operación no completada; revisa el mensaje anterior.'; fi
done
