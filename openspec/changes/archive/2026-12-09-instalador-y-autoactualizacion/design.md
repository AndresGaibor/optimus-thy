# Design

## Contexto

`deploy.sh` ya implementa releases por SHA, respaldo previo, migraciones explícitas, salud y
rollback (ADR-018). El host nuevo (`labturingserver`) usa Docker Compose, `/opt/apps/optimus-thy`,
HTTPS en `18443` y exposición por Tailscale. La instalación y la actualización son manuales.

## Decisiones

### Un instalador, no un segundo flujo de despliegue

`instalar.sh` solo prepara el host y llama a `deploy.sh check` y `deploy.sh deploy --yes`. No
reimplementa releases, respaldos ni migraciones. Opera siempre sobre el checkout que lo contiene;
no clona ni acepta otra ruta, para no separar el código ejecutado del código instalado.

### Secretos generados una vez

El `.env` se crea desde `infra/deploy/env.produccion.plantilla` con secretos aleatorios
(`openssl rand`). Si `.env` existe, no se toca. La clave de respaldo queda en
`/etc/optimus-thy/backup.key`, propiedad del usuario de despliegue y modo 600, para que tanto el
deploy como el servicio de respaldo puedan leerla.

### Actualización automática solo sin migraciones

Un timer systemd cada 5 minutos ejecuta `actualizar.sh` como el usuario dueño del checkout. El
script compara `deployments/current.json` con `origin/main` y aplica tres filtros antes de
desplegar:

1. El release actual debe ser ancestro de `origin/main`; si no, `bloqueado`.
2. El diff no debe tocar solo documentación, `openspec/`, `.github/` o `tests/`; si es así,
   `omitido-docs`.
3. El diff no debe añadir archivos en `backend/alembic/versions/`; si añade, `pendiente-migraciones`
   y espera `--si`.

El despliegue reutiliza `deploy.sh deploy --yes --ref <sha>`, con su respaldo, migración y
healthchecks. Ante fallo no se hace rollback automático: el release anterior sigue sirviendo,
`deploy.sh` no acepta un release sin salud y el siguiente ciclo reintenta con backoff. Un rollback
automático podría ocultar la causa y dejar la base en un estado no previsto.

### Estado y backoff

`deployments/actualizacion.json` guarda el resultado (modo 600). Un error de red o de despliegue
fija el primer reintento a 15 minutos y duplica hasta 6 horas; las migraciones pendientes empiezan
en 30 minutos. `--check` informa sin desplegar; `--si` omite el backoff y aprueba las migraciones
de esa pasada.

### Worker y OCR en el release

`worker` reutiliza la imagen de `backend` y `ocr` tiene imagen propia. El overlay de producción
fija ambas etiquetas y `deploy.sh` construye `backend frontend ia ocr` y arranca los cuatro más
`edge` y `worker`. La validación del overlay acepta el puerto loopback de `storage`
(`127.0.0.1:9100`), necesario para los enlaces firmados, y sigue exigiendo que `edge` sea el único
puerto público.

## Alternativas consideradas

- **Reutilizar `scripts/desplegar.sh` de tiroides2**: rechazada; despliega sobre el checkout y el
  `dist` del host antiguo, no usa releases ni respaldo previo y no sirve para el overlay nuevo.
- **Actualizar también con migraciones**: rechazada por defecto; una migración no se revierte con
  el código y el operador debe aprobar el cambio.
- **Un contenedor sidecar de actualización**: rechazada; añade un servicio con acceso al socket de
  Docker y duplica el sistema de units ya usado por el respaldo.

## Riesgos y límites

- El repositorio es privado: el clonado y `git fetch` requieren credenciales del usuario de
  despliegue. El instalador no las gestiona.
- Tailscale no se instala; si no está, se exige `--ip`.
- El certificado es autofirmado; puede sustituirse por uno real en `infra/nginx/certs/`.
- Los pesos de IA no se descargan; sin ellos `ia` arranca en degradado.
