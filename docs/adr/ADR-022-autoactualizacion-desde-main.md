# ADR-022: Autoactualización desde `main` con migraciones aprobadas

- Estado: Aceptada
- Fecha: 2026-12-09

## Contexto

El servidor nuevo debe mantenerse al día sin que una persona entre por SSH en cada cambio. El
flujo actual exige ejecutar a mano `deploy.sh deploy`, y las migraciones Alembic no pueden
aplicarse sin respaldo ni revisión. Un despliegue automático sin límites podría aplicar una
migración irreversible o dejar el servicio caído sin intervención.

## Decisión

- Un timer de sistema revisa `origin/main` cada 5 minutos y ejecuta `actualizar.sh`.
- Solo despliega si el commit nuevo es descendiente del release activo en `main`.
- Los cambios que solo tocan `docs/**` o `*.md` no reconstruyen imágenes.
- Los archivos nuevos en `backend/alembic/versions/` bloquean el despliegue automático; el
  operador los aprueba con `./actualizar.sh --si`.
- `deploy.sh` conserva el respaldo previo, la migración explícita, la salud y el rollback
  manual. `actualizar.sh` no hace rollback automático: registra el error y reintenta con backoff.
- El estado y el backoff viven en `deployments/actualizacion.json`; los detalles en
  `logs/actualizar.log`, sin secretos.
- La instalación de un host se hace con `instalar.sh`, que instala Docker, genera secretos,
  certificado, overlay, primer release y ambas unidades systemd.

## Alternativas descartadas

- **Autoactualizar también migraciones**: una migración fallida sin revisión puede dejar la base
  en un estado no reversible. Se exige `--si`.
- **Desplegar desde GitHub Actions en cada push**: el runner necesitaría acceso al daemon Docker
  y a los secretos del host; además no resuelve la instalación inicial. Se mantiene el timer local.
- **Rollback automático ante fallo**: `deploy.sh` ya verifica salud antes de aceptar; un rollback
  automático puede ocultar la causa y dejar la base inconsistente. Se registra y se reintenta.

## Consecuencias

- Un merge a `main` sin migraciones llega al servidor en minutos, con salud verificada.
- Un merge con migraciones queda visible como `pendiente-migraciones` hasta aprobación humana.
- El host necesita `git`, Docker, acceso de red a `origin` y el grupo `docker` para el usuario.
- El estado del timer y los logs son la fuente de diagnóstico; no se deduce de GitHub.
