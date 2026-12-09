# Tasks

## 1. Release completo con `worker` y `ocr`

- [x] 1.1 En `infra/deploy/release.sh`, construir `backend frontend ia ocr` y devolver las cuatro
  líneas `servicio=image_id`.
- [x] 1.2 En `deploy.sh`, aceptar `ocr` en el bucle de IDs, exigir cuatro etiquetas y cuatro IDs,
  registrar las cuatro imágenes y arrancar `backend frontend ia ocr edge worker`.
- [x] 1.3 En `infra/deploy/lib.sh`, validar prefijos de `ocr` y `worker`, y aceptar los dos
  puertos publicados (`edge` en `${TAILSCALE_IP}:${HTTPS_PORT}` y `storage` en
  `127.0.0.1:${S3_PUBLIC_PORT}`).
- [x] 1.4 En `infra/deploy/rollback.sh`, incluir `ocr`; `verify_compose_target` verifica que
  `worker` usa la imagen de `backend`.
- [x] 1.5 En `compose.server.example.yaml`, fijar `worker.image` a la imagen de `backend` y
  `ocr.image` a la etiqueta de `ocr`.
- [x] 1.6 Verificación: `docker compose -f docker-compose.yml -f compose.server.example.yaml
  config --format json` y `source infra/deploy/lib.sh && verify_compose_target` con un `.env` de
  prueba; `shellcheck` y `bash -n` de los módulos.

## 2. Certificado y plantilla de entorno

- [x] 2.1 Crear `infra/scripts/generar-certificado-servidor.sh` con `--host`, `--ip`, `--forzar`;
  SAN correcto, clave 600, certificado 644 e idempotencia.
- [x] 2.2 Crear `infra/deploy/env.produccion.plantilla` con los marcadores `@@PUBLIC_URL@@`,
  `@@IP@@` y `@@HTTPS_PORT@@` y las variables del plan.
- [x] 2.3 Verificación: `bash -n infra/scripts/generar-certificado-servidor.sh` y
  `shellcheck infra/scripts/generar-certificado-servidor.sh`; generar un certificado en un
  directorio temporal y comprobar `openssl x509 -noout -subject -ext subjectAltName`.

## 3. Instalador

- [x] 3.1 Crear `instalar.sh` con las opciones `--perfil labturingserver`, `--url`, `--ip`,
  `--https-port`, `--usuario`, `--sin-docker` y `--simular`, y las guardas de root y distro.
- [x] 3.2 Implementar la instalación idempotente de paquetes y Docker, la guarda de adopción, la
  generación de secretos y certificado, el primer `deploy.sh check`/`deploy` y la instalación de
  units.
- [x] 3.3 Verificación: `./instalar.sh --simular --perfil labturingserver --ip 100.64.0.1` sin
  efectos; `shellcheck` y `bash -n`.

## 4. Actualización automática

- [x] 4.1 Crear `actualizar.sh` con `--check`, `--si`, `--json`, bloqueo `flock`, detección de
  migraciones, filtro de documentación, backoff y estado en `deployments/actualizacion.json`.
- [x] 4.2 Ante fallo de despliegue, registrar `error` y mantener el release anterior; sin rollback
  automático. El siguiente ciclo reintenta con backoff.
- [x] 4.3 Crear `tests/deploy/probar-actualizacion.sh` con los casos `al-dia`, `desplegado`,
  `pendiente-migraciones`, `--si`, `omitido-docs`, `bloqueado` y `error`.
- [x] 4.4 Verificación: `bash tests/deploy/probar-actualizacion.sh`, `shellcheck` y `bash -n`.

## 5. Unidades systemd

- [x] 5.1 Crear `infra/systemd/labturingserver/optimus-thy-actualizar.service` y
  `optimus-thy-actualizar.timer` con `@APP_DIR@`, `@APP_USER@` y `@APP_HOME@`.
- [x] 5.2 Parametrizar `infra/systemd/labturingserver/optimus-thy-respaldo.service` con
  `@APP_DIR@`.
- [x] 5.3 Verificación: `systemd-analyze verify` sobre una copia resuelta de las unidades.

## 6. Makefile y documentación

- [x] 6.1 Añadir `instalar`, `actualizar`, `actualizar-check` y `prueba-deploy` al `Makefile` y a
  su `help`.
- [x] 6.2 Crear `docs/operacion/instalacion.md` y enlazarlo desde `README.md`,
  `docs/operacion/README.md` y `docs/operacion/labturingserver.md`.
- [x] 6.3 Añadir en el repo académico `docs/operacion/instalacion-servidor.md` como puntero al
  repo de producción.

## 7. CI y pruebas

- [x] 7.1 Ampliar la detección del área `deploy` y los comandos de `shellcheck`/`bash -n` en
  `.github/workflows/ci.yml`.
- [x] 7.2 Añadir la ejecución de `tests/deploy/probar-actualizacion.sh` y
  `tests/deploy/probar-overlay.sh` en CI.
- [x] 7.3 Verificación: `openspec validate` del change, `Bash` de las pruebas y revisión del diff.
