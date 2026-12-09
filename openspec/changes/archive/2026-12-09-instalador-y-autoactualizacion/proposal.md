# Proposal

## Why

Instalar el sistema en un servidor nuevo exige seguir a mano el runbook de
`labturingserver`: crear un `.env` con secretos, generar el certificado, copiar el overlay de
producción, ejecutar el primer despliegue y enlazar unidades de respaldo. Cada paso omitido deja
el host a medias y el diagnóstico es lento. Tampoco existe una actualización periódica para ese
host: los merges en `main` no llegan solos, a diferencia de la instalación antigua de tiroides2.

Además, el flujo de releases actual no arranca `worker` ni `ocr`. Un host limpio quedaría sin
cola de trabajos ni OCR, y `verify_compose_target` rechaza el puerto loopback que `storage`
publica para los enlaces firmados. El primer `deploy.sh check` fallaría aunque todo lo demás
estuviera bien.

## What Changes

- Añadir `instalar.sh`: en un host Debian/Ubuntu, instala Docker y dependencias, genera secretos y
  certificado, crea el overlay, ejecuta el primer release e instala los timers de respaldo y
  actualización. Es idempotente y no reescribe una configuración existente.
- Añadir `actualizar.sh` y su timer: revisa `origin/main` cada 5 minutos y despliega solo commits
  sin migraciones Alembic. Con migraciones deja el cambio pendiente y exige `--si`.
- Completar el release con `worker` y `ocr`, y permitir el puerto loopback de `storage` en la
  validación del overlay.
- Documentar la instalación y la regla de migraciones; exponer `make instalar`, `make actualizar`,
  `make actualizar-check` y `make prueba-deploy`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `despliegue`: instalación de un comando, actualización automática segura desde `main` y estado
  consultable sin secretos.

## Impact

- `instalar.sh`, `actualizar.sh` (nuevos, raíz del repo).
- `infra/deploy/env.produccion.plantilla`, `infra/scripts/generar-certificado-servidor.sh`
  (nuevos).
- `deploy.sh`, `infra/deploy/lib.sh`, `infra/deploy/release.sh`,
  `infra/deploy/rollback.sh` y `compose.server.example.yaml`: `worker`, `ocr` y validación de
  puertos.
- `infra/systemd/labturingserver/`: unidad y timer de actualización; plantilla de respaldo con
  rutas sustituibles.
- `tests/deploy/probar-actualizacion.sh`, `tests/deploy/probar-overlay.sh`,
  `.github/workflows/ci.yml`: verificación de la lógica y del overlay.
- `Makefile`, `README.md`, `docs/operacion/instalacion.md`, `docs/operacion/README.md` y
  `docs/operacion/labturingserver.md`.
- Sin cambios de contrato de API, esquema ni migraciones.
