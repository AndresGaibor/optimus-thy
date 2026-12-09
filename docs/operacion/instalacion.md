# Instalación y actualización automática

Guía para dejar un servidor Debian/Ubuntu con el stack completo y actualizarlo desde
`origin/main` sin intervención humana. Para el host `labturingserver` los valores esperados son
`APP_DIR=/opt/apps/optimus-thy`, HTTPS en `18443`, usuario `ubuntu` y exposición por Tailscale.
El estado real del host sigue **pendiente de verificar en servidor**.

## Requisitos

- Debian 12/13 o Ubuntu 22.04/24.04, arm64 o amd64, con `sudo` y salida a Internet.
- Git y acceso de lectura al repositorio (deploy key o credencial configurada para el usuario).
- Al menos 10 GiB libres para imágenes, releases y respaldos; 2 GiB de RAM recomendados.
- IP de Tailscale o DNS con proxy TLS. El certificado generado es autofirmado.
- Pesos de IA en `var/modelos` si se quiere inferencia real; sin ellos `ia` arranca en degradado
  (copia los pesos y reinicia el servicio).

## Instalación en un comando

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
   Compose >= 2.24.
3. Comprueba que no haya otra instalación de `optimus-thy` en otro directorio ni un volumen
   `optimus-thy_pgdata` sin `.env`. En esos casos aborta sin tocar datos.
4. Genera `.env` desde `infra/deploy/env.produccion.plantilla` con contraseñas aleatorias,
   clave PII, credenciales S3, clave KMS y URL pública. Modo `600`.
5. Copia `compose.server.example.yaml` como `compose.server.yaml` si no existe.
6. Genera `infra/nginx/certs/dev.crt` y `dev.key` para el host; idempotente salvo `--forzar`.
7. Crea `/etc/optimus-thy/backup.key` y `/var/backups/optimus-thy` con permisos restrictivos.
8. Ejecuta `./deploy.sh check` y el primer `./deploy.sh deploy --yes`.
9. Instala y habilita los timers de respaldo diario y de actualización cada 5 minutos.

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

`optimus-thy-actualizar.timer` ejecuta `actualizar.sh` cada 5 minutos. En cada pasada:

1. Hace `git fetch origin` y lee `origin/main`. Nunca usa otra rama.
2. Si el release activo ya es ese commit, no hace nada.
3. Si solo cambian documentos (`docs/**` o `*.md`), no reconstruye imágenes.
4. Si hay archivos nuevos en `backend/alembic/versions/`, se detiene y registra
   `pendiente-migraciones`; no aplica migraciones sin aprobación.
5. Comprueba que `BACKUP_KEY_FILE` exista y sea legible.
6. Ejecuta `./deploy.sh deploy --yes --ref <sha>`, que respalda, migra, construye, arranca y
   comprueba salud. Si falla, el release anterior sigue sirviendo; no hay downgrade automático.
7. Guarda el resultado y el backoff en `deployments/actualizacion.json`; los detalles van a
   `logs/actualizar.log` (modo `600`).

### Aprobar migraciones

```bash
./actualizar.sh --check --json    # ver el commit pendiente
./actualizar.sh --si --json       # aplicar migraciones y desplegar
```

`--si` omite el backoff y autoriza las migraciones de esa pasada. No cambia la rama ni el commit
objetivo: siempre `origin/main`.

### Reintentos

- Error de red o de despliegue: primer reintento a los 15 minutos, duplicando hasta 6 horas.
- Migraciones pendientes: primer aviso a los 30 minutos, duplicando hasta 6 horas.
- `--check` no altera el backoff salvo que detecte migraciones pendientes.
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
- La actualización automática no sustituye la revisión humana de migraciones.
- No se ejecuta `docker compose down -v`, no se recrean volúmenes y no se reemplaza `.env`.
