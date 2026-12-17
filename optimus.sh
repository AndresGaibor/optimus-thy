#!/usr/bin/env bash
# Consola de operación. Los motores de instalación/despliegue conservan sus guardas.
set -Eeuo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
note() { printf '%s\n' "$*"; }
usage() {
  cat <<'EOF'
OPTIMUS-THY | Una sola consola

  ./optimus.sh                  abrir menú (o instalar si es nuevo)
  ./optimus.sh instalar         instalación guiada
  ./optimus.sh estado           salud, URL y versión
  ./optimus.sh actualizar       instalar actualizaciones disponibles
  ./optimus.sh respaldo         crear respaldo cifrado
  ./optimus.sh acceso           cambiar dominio o proveedor
  ./optimus.sh ayuda            todos los comandos

Avanzado: comprobar, diagnostico, admin, logs, automaticas, pausar,
          reanudar, reconstruir, recuperar, continuar.
Instalación sin cambios: ./optimus.sh instalar --simular
Para instalar sin preguntas: sudo ./instalar.sh --help
Ejecuta como propietario del checkout, sin sudo; la consola lo pide si hace falta.
EOF
}
ask() {
  local label="$1" default="$2" value
  if [[ -n "$default" ]]; then printf '%s [%s]: ' "$label" "$default" >&2
  else printf '%s: ' "$label" >&2; fi
  IFS= read -r value || die "entrada interrumpida"
  printf '%s' "${value:-$default}"
}
confirm() {
  local label="$1" default="${2:-n}" answer hint='s/N'
  [[ "$default" == s ]] && hint='S/n'
  while true; do
    answer="$(ask "$label ($hint)" "$default")" || return 1
    case "${answer,,}" in s|si|sí|y|yes) return 0 ;; n|no) return 1 ;; *) note 'Responde s o n.' >&2 ;; esac
  done
}
recovery_pending() {
  [[ -e deployments/recovery-required || -e deployments/access-recovery-required ]]
}
installation_state() {
  if recovery_pending; then echo recovery
  elif [[ -f deployments/current.json && -f .env ]]; then echo installed
  elif [[ -e .env || -e deployments/current.json ]]; then echo incomplete
  else echo fresh; fi
}
require_installed() {
  [[ "$(git symbolic-ref --short HEAD 2>/dev/null)" == main ]] || die "las operaciones de producción requieren main"
  case "$(installation_state)" in
    installed) ;;
    recovery) die "hay una recuperación pendiente. Abre ./optimus.sh recuperar." ;;
    incomplete) die "la configuración está incompleta. Abre ./optimus.sh continuar." ;;
    fresh) die "todavía no está instalado. Abre ./optimus.sh instalar." ;;
  esac
}
env_value() {
  # Leer solamente la clave solicitada, sin ejecutar ni mostrar secretos.
  [[ -f .env ]] || return 0
  awk -v k="$1" 'index($0,k "=")==1 {v=substr($0,length(k)+2)} END{print v}' .env
}
meta_value() {
  [[ -f deployments/current.json ]] || return 0
  python3 - "$1" <<'PY'
import json,sys
try:
    with open("deployments/current.json") as f:
        value=json.load(f).get(sys.argv[1])
    print(value if isinstance(value,str) else "")
except (OSError, ValueError, AttributeError):
    pass
PY
}
timer_label() {
  if systemctl is-active --quiet optimus-thy-actualizar.timer 2>/dev/null; then
    echo 'Activas · cada 30 minutos'
  elif systemctl is-enabled --quiet optimus-thy-actualizar.timer 2>/dev/null; then
    echo 'Habilitadas, pero detenidas'
  else echo 'Pausadas o no configuradas'; fi
}
summary() {
  local state url sha
  state="$(installation_state)"
  url="$(env_value PUBLIC_URL)"
  sha="$(meta_value release)"
  printf '\nOPTIMUS-THY\n──────────────────────────────────────\n'
  case "$state" in
    fresh) note 'Estado: instalación nueva' ;;
    incomplete) note 'Estado: configuración existente sin instalación completa' ;;
    recovery) note 'Estado: requiere recuperación; actualizaciones bloqueadas' ;;
    installed) note 'Estado: release registrado (usa Estado para comprobar salud)' ;;
  esac
  [[ -z "$url" ]] || printf 'Acceso: %s\n' "$url"
  [[ -z "$sha" ]] || printf 'Versión: %.12s\n' "$sha"
  if [[ "$state" == installed || "$state" == recovery ]]; then
    printf 'Actualizaciones: %s\n' "$(timer_label)"
  fi
  note '──────────────────────────────────────'
}
choose_mode() {
  local mode default="${1:-1}" choice
  while true; do
    printf '\n¿Cómo accederán al sistema?\n  1  Red privada con Tailscale (recomendado)\n  2  Dominio propio con Cloudflare Tunnel\n  3  IP local o privada (pruebas / HTTPS local)\n' >&2
    choice="$(ask 'Elige una opción' "$default")" || return 1
    case "${choice,,}" in 1|tailnet|tailscale) mode=tailnet ;; 2|cloudflare) mode=cloudflare ;; 3|direct|local) mode=direct ;; 0|q|salir) return 1 ;; *) note 'Elige 1, 2 o 3 (0 para cancelar).' >&2; continue ;; esac
    printf '%s' "$mode"; return
  done
}
domain_url() {
  local mode="$1" default="$2" value
  while true; do
    value="$(ask 'Dominio (sin ruta ni puerto)' "$default")" || return 1
    [[ "$value" != 0 && "$value" != q ]] || return 1
    value="${value#https://}"
    value="${value%/}"
    value="${value,,}"
    if [[ "$value" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ && ${#value} -le 253 ]]; then
      if [[ "$mode" != tailnet || "$value" == *.ts.net ]]; then printf 'https://%s' "$value"; return; fi
    fi
    note 'Dominio no válido. Ejemplo: optimus.example.org (0 cancela).' >&2
  done
}
tailnet_dns() {
  command -v tailscale >/dev/null 2>&1 || return 0
  tailscale status --json 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d.get("Self",{}).get("DNSName","").rstrip(".") if d.get("BackendState")=="Running" else "")' 2>/dev/null || true
}
prepare_tailnet() {
  local dns
  dns="$(tailnet_dns)"
  [[ -z "$dns" ]] || return 0
  note 'Este servidor aún no está conectado a Tailscale.'
  confirm '¿Instalar Tailscale y autorizar el servidor ahora?' || return 1
  sudo "$ROOT/infra/deploy/access-tools.sh" tailnet || die "no se pudo instalar Tailscale"
  sudo tailscale up || die "no se pudo conectar Tailscale"
  [[ -n "$(tailnet_dns)" ]] || die "Tailscale no está conectado; autoriza el nodo y vuelve a intentar."
}
access_instructions() {
  local mode="$1" url="$2" config dns
  case "$mode" in
    tailnet)
      dns="$(tailnet_dns)"
      if [[ "https://$dns" == "$url" ]]; then
        if config="$(sudo tailscale serve status --json 2>/dev/null)" && python3 -c 'import json,sys; sys.exit(0 if not json.load(sys.stdin) else 1)' <<<"$config"; then
          if confirm '¿Habilitar HTTPS privado ahora con Tailscale Serve?' s; then
            if sudo tailscale serve --bg --https=443 http://127.0.0.1:18081; then
              note 'Tailscale Serve configurado. Verifica las ACL y abre la URL desde un dispositivo autorizado.'
            else
              note 'La aplicación está instalada; falta configurar Serve. Activa MagicDNS/HTTPS en Tailscale.'
            fi
          fi
        else
          note 'Ya hay configuración de Serve o no se pudo comprobar. No se reemplazó.'
        fi
      fi
      note 'Revisa: tailscale serve status'
      note 'Si la ruta raíz está libre: sudo tailscale serve --bg --https=443 http://127.0.0.1:18081'
      note 'Usa solo Serve, no Funnel. Restringe las ACL a usuarios autorizados.'
      ;;
    cloudflare)
      note '1. En Cloudflare crea primero una aplicación Access con MFA y usuarios permitidos.'
      note "2. Añade al túnel existente el hostname ${url#https://}."
      note '3. Servicio HTTP: http://127.0.0.1:18081 (cloudflared en este host).'
      note '4. Activa Protect with Access y deshabilita caché. Conserva el Host original.'
      note 'No se modifican túneles activos ni se solicitan tokens.'
      ;;
    direct) note 'HTTPS local usa un certificado autofirmado; verifica su confianza antes de usarlo.' ;;
  esac
  note "URL: $url"
  note 'Comprueba el acceso desde un navegador autorizado; la salud local no valida el proveedor externo.'
}
install_wizard() {
  local simulate=false auto=true ip port url user mode dns
  while (($#)); do
    case "$1" in --simular) simulate=true ;; --sin-autoactualizar) auto=false ;; *) die "opción desconocida: $1" ;; esac
    shift
  done
  [[ "$simulate" == true || -t 0 ]] || die "usa un terminal o sudo ./instalar.sh con parámetros"
  [[ "$(installation_state)" == fresh ]] || die "ya hay una configuración. Usa el menú para continuar o mantenerla."
  if [[ "$simulate" == false ]]; then
    [[ "$(git symbolic-ref --short HEAD)" == main ]] || die "instala desde main"
    [[ -z "$(git status --porcelain --untracked-files=no)" ]] || die "checkout con cambios locales"
  fi
  user="$(id -un)"
  note 'OPTIMUS-THY | Instalación'
  note 'Docker, base de datos, respaldos y servicios se preparan automáticamente.'
  mode="$(choose_mode)" || { note 'Cancelado.'; return 0; }
  case "$mode" in
    tailnet)
      if [[ "$simulate" == false ]]; then prepare_tailnet || { note 'Cancelado.'; return 0; }; fi
      dns="$(tailnet_dns)"
      if [[ -n "$dns" && "$simulate" == false ]]; then
        url="https://$dns"; note "Detectado: $url"
      else
        url="$(domain_url "$mode" "$dns")" || { note 'Cancelado.'; return 0; }
      fi
      ip=127.0.0.1; port=18443 ;;
    cloudflare)
      url="$(domain_url "$mode" '')" || { note 'Cancelado.'; return 0; }
      ip=127.0.0.1; port=18443 ;;
    direct)
      ip="$(ask 'IPv4 local o privada' 127.0.0.1)"
      port="$(ask 'Puerto HTTPS' 18443)"
      url="https://$ip:$port" ;;
  esac
  local -a args=(--acceso "$mode" --usuario "$user" --ip "$ip" --https-port "$port" --url "$url")
  [[ "$auto" == true ]] || args+=(--sin-autoactualizar)
  local plan
  plan="$("$ROOT/instalar.sh" "${args[@]}" --simular)" || die "revisa los datos de acceso y vuelve a intentar"
  printf '\nResumen\n  Acceso: %s\n  URL: %s\n  Actualizaciones cada 30 min: %s\n  Migraciones: automáticas con respaldo previo\n' "$mode" "$url" "$([[ "$auto" == true ]] && echo Sí || echo No)"
  if [[ "$simulate" == true ]]; then note "$plan"; return 0; fi
  confirm '¿Instalar ahora?' || { note 'Instalación cancelada.'; return 0; }
  sudo "$ROOT/instalar.sh" "${args[@]}"
  printf '\nInstalación local completada.\n'
  if confirm '¿Crear el primer administrador ahora?' s; then
    if "$ROOT/optimus.sh" admin; then note 'Administrador creado.'; else note 'No se creó el administrador. Puedes hacerlo en el menú.'; fi
  fi
  access_instructions "$mode" "$url"
}

update_command() {
  local mode="$1" output rc=0
  require_installed
  if [[ "$mode" == comprobar || "$mode" == sincronizar ]]; then
    note 'Buscando actualizaciones...'
    if [[ "$mode" == sincronizar ]]; then
      output="$("$ROOT/infra/deploy/poll.sh" --check --auto-migrate --json)" || rc=$?
    else
      output="$("$ROOT/actualizar.sh" --check --auto-migrate --json)" || rc=$?
    fi
  else
    note 'Comprobando e instalando cambios. Registros: logs/actualizar.log'
    output="$("$ROOT/infra/deploy/poll.sh" --si --force --json)" || rc=$?
  fi
  if [[ -z "$output" ]]; then
    note 'No se completó la consulta. Comprueba si hay otra operación activa.'
    return 1
  fi
  python3 - "$output" "$rc" <<'PY'
import json,sys
try:
    d=json.loads(sys.argv[1])
    if not isinstance(d,dict): raise ValueError()
except ValueError:
    print("No se pudo interpretar el resultado; consulta los registros.")
    raise SystemExit(1)
state=d.get("result","")
labels={"al-dia":"Ya tienes la última versión.","omitido-docs":"No hay cambios de aplicación.",
        "pendiente":"Hay una actualización disponible.","desplegado":"Actualización instalada y saludable.",
        "bloqueado":"Actualización bloqueada.","backoff":"Reintento aplazado.",
        "pendiente-migraciones":"Hay migraciones pendientes.","error":"La operación no se completó."}
print(labels.get(state,"Resultado desconocido."))
if state not in ("al-dia","omitido-docs","desplegado","pendiente"):
    print(d.get("detalle",""))
if d.get("commit_objetivo"): print("Versión disponible:",d["commit_objetivo"][:12])
if state=="pendiente": print("Para instalarla: ./optimus.sh actualizar")
raise SystemExit(0 if sys.argv[2]=="0" and state in ("al-dia","omitido-docs","pendiente","desplegado") else 1)
PY
}
status_command() {
  local rc=0
  summary
  if [[ "$(installation_state)" == installed ]]; then
    "$ROOT/deploy.sh" status || rc=$?
  else
    note 'No hay una instalación completa para comprobar. Revisa el menú.'
    rc=1
  fi
  systemctl list-timers 'optimus-thy-*' --no-pager 2>/dev/null || true
  return "$rc"
}
admin_command() {
  require_installed
  local email institution
  email="$(ask 'Correo del administrador' '')"
  [[ "$email" == *@*.* ]] || die "correo no válido"
  institution="$(ask 'Institución (nombre o código)' ESPOCH)"
  local -a docker_cmd=(docker)
  if ! docker info >/dev/null 2>&1; then docker_cmd=(sudo docker); fi
  "${docker_cmd[@]}" exec -it optimus-thy-backend-1 python -m scripts.create_user --correo "$email" --rol admin --institucion "$institution" --create-only
}
access_wizard() {
  require_installed
  local choice mode url current dns
  current="$(env_value PUBLIC_URL)"
  printf 'Acceso actual: %s\n' "$current"
  printf '  1  Tailscale\n  2  Cloudflare Tunnel\n  3  Ver instrucciones del acceso actual\n'
  choice="$(ask 'Opción' 3)"
  case "$choice" in
    1|tailnet)
      mode=tailnet
      prepare_tailnet || return 1
      dns="$(tailnet_dns)"; url="https://$dns" ;;
    2|cloudflare) mode=cloudflare; url="$(domain_url "$mode" "${current#https://}")" || return 0 ;;
    3) mode="$(env_value ACCESS_MODE)"; access_instructions "${mode:-direct}" "$current"; return ;;
    0) return ;;
    *) die "opción no válida" ;;
  esac
  if [[ "$url" != "$current" || "$mode" != "$(env_value ACCESS_MODE)" ]]; then
    note "Nueva URL: $url"
    note 'Se conservan los datos. Los usuarios deberán volver a iniciar sesión.'
    confirm '¿Aplicar el cambio?' || return 0
    sudo "$ROOT/infra/deploy/access-tools.sh" "$mode"
    "$ROOT/infra/deploy/access.sh" "$mode" "$url"
    note 'Retira la ruta antigua después de verificar el nuevo acceso.'
  fi
  access_instructions "$mode" "$url"
}
recovery_info() {
  summary
  if recovery_pending; then
    note 'No elimines el marcador ni fuerces una actualización.'
    note 'Consulta los registros y el procedimiento de recuperación.'
  else
    note 'No hay recuperación marcada.'
  fi
  note 'Guía: docs/operacion/recuperacion.md'
  note 'Diagnóstico: ./optimus.sh diagnostico'
  note 'No se restaura ni se degrada automáticamente la base de datos.'
}
continue_install() {
  [[ "$(installation_state)" == incomplete && -f .env && ! -e deployments/current.json ]] || die "no hay una instalación inicial que continuar"
  local mode url ip port
  mode="$(env_value ACCESS_MODE)"; mode="${mode:-direct}"
  url="$(env_value PUBLIC_URL)"; ip="$(env_value TAILSCALE_IP)"; port="$(env_value HTTPS_PORT)"
  [[ "$(env_value DEPLOY_ENV)" == production && "$(env_value COMPOSE_PROJECT_NAME)" == optimus-thy && -n "$url" && -n "$ip" && -n "$port" ]] || die "configuración no reconocida; consulta el diagnóstico"
  note 'Se reutilizarán los secretos existentes. Si hay contenedores no gestionados, el instalador se detendrá.'
  confirm '¿Continuar con la configuración existente?' || return 0
  sudo "$ROOT/instalar.sh" --usuario "$(id -un)" --acceso "$mode" --url "$url" --ip "$ip" --https-port "$port" --sin-autoactualizar
  note 'Instalación completada con actualizaciones pausadas; puedes activarlas en el menú.'
  access_instructions "$mode" "$url"
}
diagnostics() {
  summary
  note "Checkout: $(git symbolic-ref --short HEAD 2>/dev/null || echo 'sin rama')"
  if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then note 'Hay cambios locales: actualizaciones bloqueadas.'; fi
  if command -v docker >/dev/null 2>&1; then
    docker compose version || true
    docker ps --filter label=com.docker.compose.project=optimus-thy --format '{{.Names}} · {{.Status}}' || true
  else note 'Docker no instalado.'; fi
  note 'Para adoptar un stack existente sin metadata: ./deploy.sh adopt (solo lectura).'
  note 'Guía: docs/operacion/instalacion.md'
}
action() {
  local cmd="${1:-}"; shift || true
  case "$cmd" in
    instalar) install_wizard "$@" ;;
    estado) status_command ;;
    diagnostico) diagnostics ;;
    continuar) continue_install ;;
    comprobar|actualizar) update_command "$cmd" ;;
    reconstruir)
      require_installed
      confirm '¿Reaplicar la versión de main? Puede haber una interrupción.' || return 0
      update_command sincronizar
      "$ROOT/deploy.sh" deploy --yes --ref main ;;
    respaldo) require_installed; "$ROOT/deploy.sh" backup --yes ;;
    logs)
      if [[ -r logs/actualizar.log ]]; then tail -100 logs/actualizar.log; fi
      sudo journalctl -u optimus-thy-actualizar.service -n 50 --no-pager ;;
    automaticas)
      require_installed
      note "Actualizaciones: $(timer_label)"
      if systemctl is-enabled --quiet optimus-thy-actualizar.timer 2>/dev/null; then
        if confirm '¿Pausar actualizaciones automáticas?'; then action pausar; fi
      else
        if confirm '¿Activar actualizaciones cada 30 minutos?' s; then action reanudar; fi
      fi ;;
    pausar) require_installed; sudo systemctl disable --now optimus-thy-actualizar.timer; note 'Actualizaciones pausadas.' ;;
    reanudar) require_installed; sudo systemctl enable --now optimus-thy-actualizar.timer; note 'Actualizaciones activas.' ;;
    admin) admin_command ;;
    acceso) access_wizard ;;
    recuperar) recovery_info ;;
    ayuda|help|-h|--help) usage ;;
    *) die "comando desconocido: $cmd. Usa ./optimus.sh ayuda." ;;
  esac
}
show_menu() {
  summary
  case "$(installation_state)" in
    fresh) printf '  1  Instalar OPTIMUS-THY\n  2  Diagnóstico\n' ;;
    incomplete) printf '  1  Continuar instalación\n  2  Diagnóstico\n  3  Recuperación\n' ;;
    recovery) printf '  1  Recuperación\n  2  Diagnóstico\n  3  Registros\n' ;;
    installed) printf '  1  Ver estado\n  2  Actualizar ahora\n  3  Crear respaldo\n  4  Configurar acceso\n  5  Más opciones\n' ;;
  esac
  note '  0  Salir'
}
advanced_menu() {
  while true; do
    printf '\nMás opciones\n  1  Buscar actualizaciones sin instalar\n  2  Activar o pausar actualizaciones\n  3  Crear administrador\n  4  Ver registros\n  5  Diagnóstico\n  6  Reaplicar versión\n  7  Recuperación\n  0  Volver\n'
    local choice cmd
    choice="$(ask 'Opción' 0)" || return
    case "$choice" in
      0) return ;;
      1) cmd=comprobar ;; 2) cmd=automaticas ;; 3) cmd="admin" ;;
      4) cmd=logs ;; 5) cmd=diagnostico ;; 6) cmd=reconstruir ;; 7) cmd=recuperar ;;
      *) note 'Opción no válida.'; continue ;;
    esac
    if ! "$ROOT/optimus.sh" "$cmd"; then note 'Operación no completada; revisa el mensaje anterior.'; fi
  done
}
[[ "$EUID" != 0 ]] || die "ejecuta ./optimus.sh sin sudo; el asistente lo solicita cuando hace falta"
if [[ "${1:-}" == --menu ]]; then show_menu; exit; fi
if (($#)); then action "$@"; exit; fi
[[ -t 0 ]] || { show_menu; usage; exit 0; }
while true; do
  show_menu
  choice="$(ask 'Opción' 0)" || exit 0
  [[ "$choice" != 0 ]] || exit 0
  case "$(installation_state):$choice" in
    fresh:1) cmd=instalar ;; fresh:2|incomplete:2|recovery:2) cmd=diagnostico ;;
    incomplete:1) cmd=continuar ;; incomplete:3|recovery:1) cmd=recuperar ;;
    recovery:3) cmd=logs ;;
    installed:1) cmd=estado ;; installed:2) cmd=actualizar ;; installed:3) cmd=respaldo ;; installed:4) cmd=acceso ;;
    installed:5) advanced_menu; continue ;;
    *) note 'Opción no válida.'; continue ;;
  esac
  if ! "$ROOT/optimus.sh" "$cmd"; then note 'Operación no completada; revisa el mensaje anterior.'; fi
done
