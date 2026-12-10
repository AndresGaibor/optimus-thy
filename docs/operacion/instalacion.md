# Instalación y actualización automática

Guía para dejar un servidor Debian/Ubuntu con el stack completo y actualizarlo desde
`origin/main` sin intervención humana. Para el host `labturingserver` los valores esperados son
`APP_DIR=/opt/apps/optimus-thy`, HTTPS en `18443`, usuario `ubuntu` y exposición por Tailscale.
El estado real del host sigue **pendiente de verificar en servidor**.

## Requisitos

- Debian 12/13 o Ubuntu 22.04/24.04, arm64 o amd64, con `sudo` y salida a Internet.
- Git y acceso de lectura al repositorio (deploy key o credencial configurada para el usuario).
- Al menos 10 GiB libres para imágenes, releases y respaldos; 8 GiB de RAM recomendados como punto de partida (medir según modelos y concurrencia).
- IP de Tailscale o DNS con proxy TLS. El certificado generado es autofirmado.
- Pesos de IA en `var/modelos` si se quiere inferencia real; sin ellos `ia` arranca en degradado
  (copia los pesos y reinicia el servicio).

## Inicio rápido

En el checkout de `main`, como propietario del directorio:

```bash
./optimus
```

El menú detecta si el sistema es nuevo, está instalado o requiere recuperación. Elige el tipo de acceso y confirma. Las actualizaciones cada 30 minutos y las migraciones con respaldo se habilitan por defecto. Para ensayar sin modificar el servidor: `./optimus instalar --simular`.

| Acción | Comando |
| --- | --- |
| Menú | `./optimus` |
| Instalar | `./optimus instalar` |
| Estado | `./optimus estado` |
| Actualizar | `./optimus actualizar` |
| Respaldo | `./optimus respaldo` |
| Cambiar acceso | `./optimus acceso` |
| Ayuda | `./optimus ayuda` |

## Instalación no interactiva (avanzada)

```bash
git clone https://github.com/AndresGaibor/optimus-thy.git /opt/apps/optimus-thy
cd /opt/apps/optimus-thy
sudo ./instalar.sh --perfil labturingserver --ip <ip-tailscale>
```

Sin `--ip`, el instalador usa `tailscale ip -4`. Con `--url https://dominio:18443` deriva el host
del certificado; el puerto debe coincidir con `--https-port`.

El instalador es idempotente: conserva `.env`, `compose.server.yaml`, certificados, clave de
respaldo y volúmenes existentes. No imprime secretos.

### Qué hace

1. Instala paquetes base (`curl`, `git`, `gpg`, `openssl`, `python3`, `rsync`).
2. Instala Docker Engine y el plugin Compose desde el repositorio oficial si faltan; exige
   Compose >= 2.24.4.
3. Comprueba que no haya otra instalación de `optimus-thy` en otro directorio ni un volumen
   `optimus-thy_pgdata` sin `.env`. En esos casos aborta sin tocar datos.
4. Genera `.env` desde `infra/deploy/env.produccion.plantilla` con contraseñas aleatorias,
   clave PII, credenciales S3, clave KMS y URL pública. Modo `600`.
5. Usa el overlay versionado del release; conserva `compose.server.yaml` local si existe (configuración personalizada, requiere revisión manual).
6. Genera `infra/nginx/certs/dev.crt` y `dev.key` para el host; idempotente salvo `--forzar`.
7. Crea `/etc/optimus-thy/backup.key` y `/var/backups/optimus-thy` con permisos restrictivos.
8. Ejecuta `./deploy.sh check` y el primer `./deploy.sh deploy --yes`.
9. Instala y habilita los timers de respaldo diario y de actualización cada 30 minutos.

### Opciones

| Opción | Efecto |
|---|---|
| `--perfil labturingserver` | Usuario `ubuntu` y puerto `18443` por defecto. |
| `--url URL` | URL pública HTTPS; define host y puerto del borde. |
| `--ip IP` | IP de la tailnet; por defecto `tailscale ip -4`. |
| `--https-port PUERTO` | Puerto HTTPS (18443). |
| `--usuario USUARIO` | Dueño del checkout y de los servicios. |
| `--sin-docker` | No instala Docker; exige que ya esté disponible. |
| `--simular` | Valida entradas y muestra el plan sin escribir nada. |

### Después de instalar

```bash
./deploy.sh status
curl -kfsS https://<ip>:18443/healthz
systemctl list-timers 'optimus-thy-*'
./actualizar.sh --check --json
journalctl -u optimus-thy-actualizar -n 50
```

## Actualización automática

`optimus-thy-actualizar.timer` ejecuta `infra/deploy/poll.sh --auto-migrate --json` cada 30 minutos. En cada pasada:

1. Hace fetch de main y fast-forward del checkout limpio; ejecuta los scripts recién sincronizados. Nunca hace reset ni push.
2. Si el release activo ya es ese commit, no hace nada.
3. Si solo cambian documentos (`docs/**` o `*.md`), no reconstruye imágenes.
4. El timer autoriza las migraciones Alembic automáticamente con respaldo previo. El modo manual sin autorización informa de migraciones pendientes.
5. Comprueba que `BACKUP_KEY_FILE` exista y sea legible.
6. Ejecuta `./deploy.sh deploy --yes --ref <sha>`, que construye primero, respalda, migra, arranca y comprueba salud. Si falla antes de iniciar una migración y existe un release previo verificable, intenta restaurarlo. Si comenzó una migración o la recuperación falla, conserva recovery-required; nunca hace downgrade automático.
7. Guarda el resultado y el backoff en `deployments/actualizacion.json`; los detalles van a
   `logs/actualizar.log` (modo `600`).

### Aprobar migraciones

```bash
./actualizar.sh --check --json    # ver el commit pendiente
./infra/deploy/poll.sh --si --force --json  # actualizar ya, con migraciones
```

`--si` omite el backoff y autoriza las migraciones de esa pasada. No cambia la rama ni el commit
objetivo: siempre `origin/main`.

### Reintentos

- Error antes de iniciar migraciones: backoff de 15 minutos, duplicando hasta 6 horas, evaluado en cada pasada. No duerme dentro del servicio; un nuevo commit reinicia el backoff.
- Migraciones pendientes: primer aviso a los 30 minutos, duplicando hasta 6 horas.
- `--check` no escribe el estado de actualización.
- Tras un despliegue correcto el contador vuelve a cero.

### Logs y estado

```bash
./actualizar.sh --check --json
cat deployments/actualizacion.json
tail -n 100 logs/actualizar.log
journalctl -u optimus-thy-actualizar -n 100
```

El JSON contiene `result` (`al-dia`, `desplegado`, `omitido-docs`, `pendiente`,
`pendiente-migraciones`, `bloqueado`, `error`), `commit_actual`, `commit_objetivo`, `intentos` y
`proximo_intento`. No contiene secretos.

## Operación manual

```bash
./deploy.sh status                 # release, imágenes, revisión DB, salud, último respaldo
./deploy.sh deploy --yes --ref X   # desplegar un commit concreto
./deploy.sh rollback --yes         # volver al release anterior compatible
./deploy.sh backup --yes           # respaldo cifrado verificado
```

El detalle de releases, respaldos y recuperación está en
[ADR-018](../adr/ADR-018-despliegue-por-releases.md), [ADR-019](../adr/ADR-019-respaldos-cifrados.md)
y [recuperacion.md](recuperacion.md).

## Problemas frecuentes

| Síntoma | Causa probable | Acción |
|---|---|---|
| `docker compose` < 2.24 | Docker antiguo | Reinstalar con `instalar.sh` o actualizar el plugin. |
| `actualizar.sh` queda en `bloqueado` | `BACKUP_KEY_FILE` ausente o ilegible | Revisar `/etc/optimus-thy/backup.key` y `.env`. |
| `pendiente-migraciones` repetido | Migración nueva en `main` | Revisar y ejecutar `./actualizar.sh --si`. |
| `error` tras deploy | Falla build, migración o salud | Revisar `logs/actualizar.log` y `./deploy.sh status`. |
| `ia` en degradado | Sin pesos en `var/modelos` | Copiar pesos y reiniciar el servicio. |
| HTTPS no responde | Certificado o Tailscale | Revisar `infra/nginx/certs/` y `TAILSCALE_IP`. |

## Límites

- El certificado es autofirmado; un certificado real se coloca en `infra/nginx/certs/` sin
  cambiar el nombre de archivo.
- La fusión a main autoriza migraciones en el timer: revisar compatibilidad y E2E antes de fusionar. No hay garantía de cero downtime.
- No se ejecuta `docker compose down -v`, no se recrean volúmenes y no se reemplaza `.env`.

## Operación pull en producción (30 minutos)

En el servidor definitivo, usar un checkout exclusivo y limpio de main; no usar
el checkout de desarrollo de OCI. La unidad systemd consulta a los minutos 00 y
30, también tras arrancar. No se necesita webhook ni un runner de despliegue.

```bash
sudo systemctl start optimus-thy-actualizar.service
sudo systemctl list-timers 'optimus-thy-*'
sudo journalctl -u optimus-thy-actualizar.service -n 100 --no-pager
sudo systemctl disable --now optimus-thy-actualizar.timer
# Como usuario dueño del checkout:
./infra/deploy/poll.sh --si --force --json
./actualizar.sh --check --auto-migrate --json
```

No ejecutar dos actualizadores (incluido scripts/desplegar.sh) sobre el mismo
proyecto. Si la migración o comprobación posterior falla, el marcador
deployments/recovery-required contiene el SHA, release previo y respaldo. Pausar
el timer, inspeccionar logs y revisión DB; recuperar según recuperacion.md.
Solo tras verificar salud, revisión e integridad de datos, archivar el marcador
fuera de ese nombre y volver a habilitar el timer. No borrarlo para forzar.
El rollback solo permite igual revisión DB; nunca restaurar datos sin autorización.

El instalador rechaza stacks existentes sin metadatos: para migrar desde Compose
heredado ejecutar el plan de adopción, preservar secretos y volúmenes y reservar
una ventana de mantenimiento. Los respaldos en caliente no son una instantánea
atómica entre PostgreSQL y MinIO; para migraciones incompatibles planificar
ventana sin escrituras y una restauración ensayada. Mantener clave y .env fuera
del repo con copia custodiada; configurar copia externa cifrada y alertas.
Vigilar espacio de Docker y releases; no usar prune global en hosts compartidos.

### Primer administrador (solo instalación nueva)

Cuando la base esté migrada, desde el host con acceso Docker autorizado:

```bash
docker exec -it optimus-thy-backend-1 python -m scripts.create_user \
  --correo admin@institucion.example --rol admin --institucion ESPOCH --create-only
```

Usar correo e institución autorizados; la contraseña se solicita sin eco. No
repetir sobre un usuario existente ni usar cuentas de demostración. Configurar
correo saliente desde Administración y probar autenticación, 2FA e inferencia
con datos sintéticos. Para IA real, verificar dependencias de la arquitectura y
los pesos autorizados (ia/scripts/descargar_modelos.py --destino var/modelos),
configurar IA_INSTALAR_MODELOS=true antes del primer build y medir recursos.

## Asistente y centro de operación

Ejecutar como propietario del checkout, sin sudo:

```bash
./optimus.sh
./instalar.sh --wizard
./optimus.sh instalar --simular
```

El asistente solicita únicamente los datos del tipo de acceso elegido. Con
Tailscale detecta el DNS del nodo; con Cloudflare solicita el dominio; en modo
directo solicita IPv4 y puerto. Muestra un resumen antes de confirmar. Las
actualizaciones están activadas por defecto; `--sin-autoactualizar` las deja
pausadas. Si la instalación queda incompleta, el menú ofrece diagnóstico y
continuación segura. Las operaciones avanzadas quedan en un submenú y la
recuperación solo muestra instrucciones: no restaura datos automáticamente.

```bash
./optimus.sh comprobar
./optimus.sh actualizar
./optimus.sh estado
./optimus.sh respaldo
./optimus.sh logs
```

Cambios de esquema: Alembic upgrade head con respaldo cifrado, control de head
único y verificación posterior. Un cambio de la configuración de los servicios
persistentes (incluido cambio de imagen de PostgreSQL o MinIO) se bloquea antes
de migrar. El actualizador no recrea dichos contenedores al actualizar la app.
Una actualización mayor de PostgreSQL requiere procedimiento de migración de
motor, prueba de restauración y ventana de mantenimiento. Cambios manuales de
.env u overlay requieren revisar configuración y respaldos de forma explícita.

El sistema operativo no incluye OCR por ADR-020. No se eliminan contenedores
heredados ni volúmenes automáticamente. Si hay un overlay local anterior que
incluye OCR, revisar y adaptar antes de adoptar/actualizar.


## Acceso privado: Tailscale o Cloudflare Tunnel

El wizard ofrece tailnet, cloudflare y direct (legado). Instala Docker Engine,
Compose, paquetes base y el conector elegido si faltan. En los modos proxy
el origen HTTP queda en 127.0.0.1:18081; el conector termina HTTPS.
No abrir puertos OCI/Internet de PostgreSQL, MinIO, backend ni del origen local.
El borde valida el dominio canónico.

### Tailscale

1. Seleccionar tailnet. Si el equipo aún no pertenece a la red, ejecutar
   `sudo ./infra/deploy/access-tools.sh tailnet` y `sudo tailscale up`;
   completar la autorización del propietario.
2. Habilitar MagicDNS y HTTPS en la consola. Usar el nombre real .ts.net.
3. Revisar `tailscale serve status`. Solo si no hay una ruta raíz incompatible,
   ejecutar `sudo tailscale serve --bg --https=443 http://127.0.0.1:18081`.
   No usar Funnel. Restringir acceso mediante grants/ACL a personal autorizado.
4. Probar desde otro dispositivo autorizado.

### Cloudflare

1. Seleccionar cloudflare e indicar el dominio HTTPS sin puerto ni ruta.
2. Antes de publicar, crear Cloudflare Access con usuarios permitidos y MFA.
3. En el túnel existente agregar un hostname hacia HTTP 127.0.0.1:18081.
   Requiere cloudflared instalado en el mismo host (no otro servidor ni
   un contenedor aislado). Mantener el Host original.
4. Habilitar Protect with Access y desactivar caché de la aplicación e imágenes.
   Si el conector no está conectado, utilizar el comando oficial de instalación
   del servicio proporcionado por su panel de Cloudflare. No compartir tokens.
5. Probar con navegador autorizado y no autorizado. Revisar tratamiento de
   datos clínicos antes de exponer el sistema.

### Cambiar acceso

Ejecutar `./optimus.sh acceso`, elegir modo y URL. Se conserva una copia
privada de .env; cambian URL, CORS, enlaces de correo y endpoint firmado.
Solo backend y edge pueden recrearse. No se toca PostgreSQL ni MinIO.
Si falla la salud local se intenta restaurar configuración anterior; ante
fallo de recuperación queda un marcador que impide nuevos despliegues.
Configurar el nuevo conector y retirar la ruta antigua después de comprobar
el acceso. Las cookies no migran de dominio. La prueba local no verifica
DNS, identidad, permisos ni conectividad externa.

La ruta del bucket admite solo GET/HEAD con firma S3 temporal.
No publicar puerto 9100 ni consola MinIO; no cachear archivos.

Referencias oficiales:
https://tailscale.com/docs/solutions/host-private-server-docker
https://tailscale.com/docs/reference/tailscale-cli/serve
https://developers.cloudflare.com/tunnel/get-started/
https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/


## Tolerancia a fallos del actualizador

- El controlador reintenta la consulta a Git hasta tres veces con esperas
  breves. Nunca avanza a un ref obsoleto si no pudo consultar el remoto.
- El fast-forward comparte el lock de mantenimiento. Las imágenes registradas
  por SHA se reutilizan sin sobrescribirlas; reaplicar no pierde el rollback.
- Antes de activar, se comprueba espacio, configuración, imágenes previas y
  revisión Alembic. Si el esquema cambia, se detienen backend y worker antes
  del respaldo y se migran los datos sin escritores activos de la aplicación.
  Los respaldos se descifran y validan gzip/tar antes de aceptar el manifiesto;
  esto no sustituye un ensayo de restauración.
- Las fases quiesce, migration, activation y metadata se escriben en
  deployments/recovery-required mediante reemplazo atómico y fsync.
  Si falla la activación sin migración, se intenta recuperar la aplicación
  anterior verificando imágenes y revisión DB. El intento sigue reportando
  error, aunque el servicio anterior haya vuelto a estar saludable.
- Después de iniciar una migración, o ante corte abrupto de energía, se
  requiere diagnóstico. No se degrada el esquema ni se restaura datos a ciegas.
  Se protege el respaldo de la retención automática mientras exista el marcador.
- La comprobación de salud valida la imagen real de cada servicio y Alembic,
  incluso si no hay commits nuevos. Los logs se rotan cuando superan 10 MiB
  al iniciar otra actualización (hasta tres históricos).
- No hay garantía de cero interrupciones: una migración exige ventana
  de mantenimiento y un fallo puede requerir intervención. Los respaldos
  externos, el ensayo de recuperación y la capacidad del servidor siguen
  siendo requisitos de operación.
