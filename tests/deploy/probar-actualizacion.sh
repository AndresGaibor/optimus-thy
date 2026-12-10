#!/usr/bin/env bash
# Prueba de la lógica de actualizar.sh sin Docker ni red.
# Repositorio temporal, remoto bare y un deploy.sh falso que registra llamadas.
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
REPO="$TMP/repo"
REMOTE="$TMP/origin.git"
LLAMADAS="$REPO/llamadas.log"
FALLOS=0

fail() { printf 'FALLO: %s\n' "$*" >&2; FALLOS=$((FALLOS + 1)); }
ok() { printf 'OK: %s\n' "$*"; }

assert_resultado() {
  local salida="$1" esperado="$2" caso="$3"
  if python3 -c 'import json,sys; d=json.loads(sys.argv[1]); raise SystemExit(0 if d.get("result")==sys.argv[2] else 1)' \
    "$salida" "$esperado"; then
    ok "$caso: $esperado"
  else
    fail "$caso: se esperaba $esperado; salida=$salida"
  fi
}

assert_llamadas() {
  local esperado="$1" caso="$2" actual=0
  [[ -f "$LLAMADAS" ]] && actual="$(wc -l <"$LLAMADAS")"
  if [[ "$actual" -eq "$esperado" ]]; then
    ok "$caso: $actual llamadas a deploy"
  else
    fail "$caso: se esperaban $esperado llamadas; hubo $actual"
  fi
}

# --- Simulador del instalador -------------------------------------------
salida_instalar="$("$ROOT/instalar.sh" --simular --perfil labturingserver --usuario "$(id -un)" --ip 100.64.0.1 2>&1)"
if [[ "$salida_instalar" == *"PUBLIC_URL=https://100.64.0.1:18443"* && "$salida_instalar" == *"SIMULACIÓN"* ]]; then
  ok "instalador: simulación sin efectos"
else
  fail "instalador: salida inesperada: $salida_instalar"
fi

# El wizard debe mostrar la configuración sin crear secretos ni ejecutar Docker.
salida_wizard="$(printf '3\n100.64.0.1\n18443\n' | "$ROOT/optimus.sh" instalar --simular --sin-autoactualizar 2>&1)"
if [[ "$salida_wizard" == *"SIMULACIÓN"* && "$salida_wizard" == *"autoactualización=false"* ]]; then
  ok "wizard: simulación y autoactualización pausada"
else
  fail "wizard: salida inesperada"
fi
for mode in tailnet cloudflare; do
  if [[ "$mode" == tailnet ]]; then url=https://optimus.example.ts.net; else url=https://optimus.example.org; fi
  salida_acceso="$(printf '%s\n%s\n' "$mode" "$url" | "$ROOT/optimus.sh" instalar --simular 2>&1)"
  if [[ "$salida_acceso" == *"acceso=$mode"* && "$salida_acceso" == *"IP=127.0.0.1"* ]]; then
    ok "wizard: $mode con origen privado"
  else
    fail "wizard: modo $mode"
  fi
done
if "$ROOT/instalar.sh" --simular --usuario "$(id -un)" --ip 999.0.0.1 >/dev/null 2>&1; then
  fail "instalador aceptó IP inválida"
else
  ok "instalador rechaza IP inválida"
fi

# Consola adaptativa: probar estados y errores sin tocar Docker, sudo ni el host.
UI="$TMP/ui"
mkdir -p "$UI/infra/deploy"
cp "$ROOT/optimus.sh" "$UI/optimus.sh"
chmod +x "$UI/optimus.sh"
git init -q -b main "$UI"
out="$("$UI/optimus.sh" --menu)"
if [[ "$out" == *"instalación nueva"* && "$out" == *"Instalar OPTIMUS-THY"* && "$out" != *"Actualizar ahora"* ]]; then
  ok "menú inicial: solo instalación y diagnóstico"
else
  fail "menú inicial incorrecto"
fi
printf 'PUBLIC_URL=https://optimus.example.org\nPOSTGRES_PASSWORD=secreto-de-prueba-no-mostrar\n' > "$UI/.env"
out="$("$UI/optimus.sh" --menu)"
if [[ "$out" == *"Continuar instalación"* && "$out" != *"secreto-de-prueba-no-mostrar"* ]]; then
  ok "menú de instalación incompleta, sin secretos"
else
  fail "menú incompleto o fuga de secretos"
fi
mkdir -p "$UI/deployments"
printf '{"release":"0123456789abcdef0123456789abcdef01234567"}\n' > "$UI/deployments/current.json"
out="$("$UI/optimus.sh" --menu)"
if [[ "$out" == *"Actualizar ahora"* && "$out" == *"Más opciones"* && "$out" != *"Reconstruir"* ]]; then
  ok "menú normal con opciones avanzadas separadas"
else
  fail "menú normal incorrecto"
fi
cat > "$UI/infra/deploy/poll.sh" <<'SH'
#!/usr/bin/env bash
printf '{"result":"%s","detalle":"prueba controlada","commit_objetivo":"0123456789abcdef"}\n' "${MOCK_RESULT:-al-dia}"
SH
chmod +x "$UI/infra/deploy/poll.sh"
out="$("$UI/optimus.sh" actualizar)"
if [[ "$out" == *"Ya tienes la última versión."* ]]; then
  ok "actualización: resultado legible"
else
  fail "actualización: resultado incorrecto"
fi
if out="$(MOCK_RESULT=bloqueado "$UI/optimus.sh" actualizar 2>&1)"; then
  fail "actualización bloqueada se reportó como éxito"
elif [[ "$out" == *"Actualización bloqueada."* ]]; then
  ok "actualización bloqueada devuelve error y mensaje claro"
else
  fail "actualización bloqueada: mensaje incorrecto"
fi
touch "$UI/deployments/access-recovery-required"
out="$("$UI/optimus.sh" --menu)"
if [[ "$out" == *"requiere recuperación"* && "$out" != *"Actualizar ahora"* ]]; then
  ok "recuperación: oculta operaciones que modifican datos"
else
  fail "menú recuperación incorrecto"
fi
if "$UI/optimus.sh" actualizar >/dev/null 2>&1; then
  fail "se permitió actualizar durante recuperación"
else
  ok "recuperación: actualización bloqueada"
fi
out="$(printf '0\n' | "$ROOT/optimus.sh" instalar --simular 2>&1)"
if [[ "$out" == *"Cancelado."* && "$out" != *"SIMULACIÓN"* ]]; then
  ok "wizard: salida segura"
else
  fail "wizard: cancelación incorrecta"
fi
out="$(printf '2\nhttps://example.org/ruta\noptimus.example.org\n' | "$ROOT/optimus.sh" instalar --simular 2>&1)"
if [[ "$out" == *"Dominio no válido"* && "$out" == *"PUBLIC_URL=https://optimus.example.org"* ]]; then
  ok "wizard: corrige dominio inválido sin reiniciar"
else
  fail "wizard: validación de dominio"
fi

# --- Repositorio temporal -----------------------------------------------
mkdir -p "$REPO/deployments" "$REPO/logs"
cp "$ROOT/actualizar.sh" "$REPO/actualizar.sh"
chmod +x "$REPO/actualizar.sh"
cat > "$REPO/deploy.sh" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
if [[ "${1:-}" == status ]]; then [[ "${FALLO_SALUD:-0}" != 1 ]]; exit; fi
printf '%s\n' "$*" >> "$(dirname "$0")/llamadas.log"
[[ "${FALLO_DEPLOY:-0}" == "1" ]] && exit 1
ref=""
while (($#)); do
  case "$1" in
    --ref) ref="$2"; shift 2 ;;
    *) shift ;;
  esac
done
[[ -n "$ref" ]] || exit 2
python3 - "$ref" <<'PY' > deployments/current.json
import json, sys
print(json.dumps({'release': sys.argv[1]}))
PY
SH
chmod +x "$REPO/deploy.sh"
printf 'BACKUP_KEY_FILE=%s/backup.key\n' "$TMP" > "$REPO/.env"
printf 'clave-de-prueba\n' > "$TMP/backup.key"

git init -q -b main "$REPO"
git -C "$REPO" config user.email "prueba@example.com"
git -C "$REPO" config user.name "Prueba"
printf 'deployments/\nlogs/\nllamadas.log\n.env\n' > "$REPO/.gitignore"
printf 'inicio\n' > "$REPO/app.txt"
git -C "$REPO" add .gitignore app.txt
git -C "$REPO" commit -qm "inicio"
git init -q --bare "$REMOTE"
git -C "$REPO" remote add origin "$REMOTE"
git -C "$REPO" push -q -u origin main

estado_actual() {
  python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["release"])' "$REPO/deployments/current.json"
}
guardar_actual() {
  printf '{"release":"%s"}\n' "$(git -C "$REPO" rev-parse HEAD)" > "$REPO/deployments/current.json"
}
commit_nuevo() {
  local archivo="$1" texto="$2"
  mkdir -p "$REPO/$(dirname "$archivo")"
  printf '%s\n' "$texto" > "$REPO/$archivo"
  git -C "$REPO" add -- "$archivo"
  git -C "$REPO" commit -qm "$texto"
  git -C "$REPO" push -q origin main
}

guardar_actual
salida="$(cd "$REPO" && ./actualizar.sh --json --check)"
assert_resultado "$salida" "al-dia" "sin cambios"
if salida="$(cd "$REPO" && FALLO_SALUD=1 ./actualizar.sh --json --si)"; then
  fail "release no saludable reportó éxito"
else
  assert_resultado "$salida" "error" "release al día pero no saludable"
fi

assert_llamadas 0 "sin cambios"

commit_nuevo "docs/nota.md" "solo documentación"
salida="$(cd "$REPO" && ./actualizar.sh --json --si)"
assert_resultado "$salida" "omitido-docs" "solo documentación"
assert_llamadas 0 "solo documentación"

commit_nuevo "app.txt" "cambio normal"
salida="$(cd "$REPO" && ./actualizar.sh --json --check)"
assert_resultado "$salida" "pendiente" "check no despliega"
assert_llamadas 0 "check no despliega"
salida="$(cd "$REPO" && ./actualizar.sh --json --si)"
assert_resultado "$salida" "desplegado" "cambio normal"
assert_llamadas 1 "cambio normal"
if [[ "$(estado_actual)" == "$(git -C "$REPO" rev-parse origin/main)" ]]; then
  ok "release actualizado"
else
  fail "release no actualizado"
fi

commit_nuevo "backend/alembic/versions/0002_prueba.py" "migración"
salida="$(cd "$REPO" && ./actualizar.sh --json)"
assert_resultado "$salida" "pendiente-migraciones" "migración sin --si"
assert_llamadas 1 "migración sin --si"
salida="$(cd "$REPO" && ./actualizar.sh --json --si)"
assert_resultado "$salida" "desplegado" "migración con --si"
assert_llamadas 2 "migración con --si"

commit_nuevo "app.txt" "cambio con clave ausente"
mv "$TMP/backup.key" "$TMP/backup.key.guardada"
salida="$(cd "$REPO" && ./actualizar.sh --json --si)"
assert_resultado "$salida" "bloqueado" "clave de respaldo ausente"
assert_llamadas 2 "clave de respaldo ausente"
mv "$TMP/backup.key.guardada" "$TMP/backup.key"

commit_nuevo "app.txt" "cambio que falla al desplegar"
estado_antes="$(estado_actual)"
set +e
salida="$(cd "$REPO" && FALLO_DEPLOY=1 ./actualizar.sh --json --si)"
codigo=$?
set -e
assert_resultado "$salida" "error" "fallo de deploy"
assert_llamadas 3 "fallo de deploy"
if [[ "$codigo" -eq 1 ]]; then
  ok "fallo de deploy: exit 1"
else
  fail "fallo de deploy: exit $codigo"
fi
if [[ "$(estado_actual)" == "$estado_antes" ]]; then
  ok "fallo de deploy: release anterior intacto"
else
  fail "fallo de deploy: cambió el release"
fi

# La política del servicio permite migraciones sin saltar el backoff.
commit_nuevo "backend/alembic/versions/0003_prueba.py" "migración automática"
salida="$(cd "$REPO" && ./actualizar.sh --json --auto-migrate)"
assert_resultado "$salida" "desplegado" "migración automática"
assert_llamadas 4 "migración automática"

# Un fallo tras iniciar la migración bloquea incluso la ejecución forzada.
commit_nuevo "app.txt" "nuevo cambio"
touch "$REPO/deployments/recovery-required"
set +e
salida="$(cd "$REPO" && ./actualizar.sh --json --si --force)"
codigo=$?
set -e
assert_resultado "$salida" "error" "recuperación pendiente"
assert_llamadas 4 "recuperación pendiente"
[[ "$codigo" == 1 ]] || fail "recuperación pendiente debe salir con 1"
rm "$REPO/deployments/recovery-required"

# Backoff no duerme ni vuelve a ejecutar deploy; --force permite reintentar.
set +e
salida="$(cd "$REPO" && FALLO_DEPLOY=1 ./actualizar.sh --json --force)"
set -e
assert_resultado "$salida" "error" "fallo previo al cambio de DB"
salida="$(cd "$REPO" && ./actualizar.sh --json --auto-migrate)"
assert_resultado "$salida" "backoff" "backoff sin bloqueo del timer"
assert_llamadas 5 "backoff sin deploy"
salida="$(cd "$REPO" && ./actualizar.sh --json --force --auto-migrate)"
assert_resultado "$salida" "desplegado" "reintento forzado"
assert_llamadas 6 "reintento forzado"

# Historia reescrita: el release activo no desciende de origin/main.
huerfano="$(git -C "$REPO" commit-tree "$(git -C "$REPO" rev-parse 'HEAD^{tree}')" -m "huérfano")"
printf '{"release":"%s"}\n' "$huerfano" > "$REPO/deployments/current.json"
salida="$(cd "$REPO" && ./actualizar.sh --json --check)"
assert_resultado "$salida" "bloqueado" "historia reescrita"
assert_llamadas 6 "historia reescrita"

# Controlador de producción: solo fast-forward a main, sin borrar cambios locales.
mkdir -p "$REPO/infra/deploy"
cp "$ROOT/infra/deploy/poll.sh" "$REPO/infra/deploy/poll.sh"
cat > "$REPO/actualizar.sh" <<'SH'
#!/usr/bin/env bash
printf 'poll-ok %s\n' "$*"
SH
git -C "$REPO" add infra/deploy/poll.sh actualizar.sh
git -C "$REPO" commit -qm "controlador"
git -C "$REPO" push -q origin main
git clone -q -b main "$REMOTE" "$TMP/consumer"
commit_nuevo "app.txt" "cambio remoto para poll"
# Un backup/deploy manual no puede coincidir con el fast-forward del controlador.
consumer_before="$(git -C "$TMP/consumer" rev-parse HEAD)"
(
  cd "$TMP/consumer"
  exec 7>.deploy.lock
  flock -n 7
  if ./infra/deploy/poll.sh --auto-migrate --json; then exit 1; fi
)
if [[ "$(git -C "$TMP/consumer" rev-parse HEAD)" == "$consumer_before" ]]; then ok "poll no modifica checkout durante mantenimiento"; else fail "poll ignoró lock de despliegue"; fi

salida="$(cd "$TMP/consumer" && ./infra/deploy/poll.sh --auto-migrate --json)"
if [[ "$salida" == "poll-ok --auto-migrate --json" ]]; then ok "poll ejecuta el controlador actualizado"; else fail "poll: $salida"; fi
if [[ "$(git -C "$TMP/consumer" rev-parse HEAD)" == "$(git -C "$REPO" rev-parse HEAD)" ]]; then ok "poll fast-forward"; else fail "poll no actualizó HEAD"; fi
printf 'local\n' >> "$TMP/consumer/app.txt"
if (cd "$TMP/consumer" && ./infra/deploy/poll.sh --force); then fail "poll permitió cambios locales"; else ok "poll conserva cambios locales"; fi
grep -q '^local$' "$TMP/consumer/app.txt" || fail "poll borró cambio local"
git -C "$TMP/consumer" restore app.txt
git -C "$TMP/consumer" switch -qc otra
if (cd "$TMP/consumer" && ./infra/deploy/poll.sh --force); then fail "poll permitió otra rama"; else ok "poll rechaza otra rama"; fi

if ((FALLOS > 0)); then
  printf 'FALLARON %d comprobaciones\n' "$FALLOS" >&2
  exit 1
fi
printf 'OK\n'
