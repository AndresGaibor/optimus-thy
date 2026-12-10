# Unidades systemd de respaldo y actualización — labturingserver

Unidades **de sistema** (`/etc/systemd/system/`), no de usuario. `instalar.sh` sustituye
`@APP_DIR@`, `@APP_USER@` y `@APP_HOME@`, las instala y habilita los timers. **No se copian
tal cual**: los tokens deben quedar resueltos.

## Archivos

- `optimus-thy-respaldo.service`: `Type=oneshot`, ejecuta `@APP_DIR@/deploy.sh backup --yes` con el mismo lock de deploy tras `docker.service` (`After=`/`Requires=`).
- `optimus-thy-respaldo.timer`: diario 03:00, `RandomizedDelaySec=10min`, `Persistent=true`.
- `optimus-thy-actualizar.service`: ejecuta `@APP_DIR@/infra/deploy/poll.sh --auto-migrate --json` como `@APP_USER@`.
- `optimus-thy-actualizar.timer`: revisa `origin/main` cada 30 minutos.

## Instalación

La vía normal es `sudo ./instalar.sh`; instala y habilita ambos timers. Para reinstalar solo las
unidades:

```bash
sudo sed -e "s|@APP_DIR@|/opt/apps/optimus-thy|g" \
         -e "s|@APP_USER@|ubuntu|g" \
         -e "s|@APP_HOME@|/home/ubuntu|g" \
         infra/systemd/labturingserver/optimus-thy-respaldo.service \
         > /etc/systemd/system/optimus-thy-respaldo.service
# repetir para respaldo.timer, actualizar.service y actualizar.timer
sudo systemctl daemon-reload
sudo systemctl enable --now optimus-thy-respaldo.timer optimus-thy-actualizar.timer
systemctl list-timers 'optimus-thy-*'
```

## Clave y secretos

- Clave de cifrado **fuera del repositorio**: `/etc/optimus-thy/backup.key`, modo `600` o `400`, legible por el servicio. Custodia separada del respaldo (ver `docs/operacion/custodia-respaldos.md`).
- Credenciales externas (`BACKUP_S3_*` para copia externa) **solo** en `/etc/optimus-thy/respaldo.env`, **nunca** en el unit:
  ```bash
  sudo install -d -m 0700 /etc/optimus-thy
  sudo install -m 0600 /dev/null /etc/optimus-thy/respaldo.env   # editar con valores reales
  ```
  `respaldo.env` debe quedar con modo `600`. El unit lo carga con `EnvironmentFile=-/etc/optimus-thy/respaldo.env` (opcional si no hay S3).
- Directorio de respaldos: `/var/backups/optimus-thy` (permisos restrictivos).

## Dependencias

- `docker.service` activo; el usuario de actualización debe pertenecer al grupo `docker` (`instalar.sh` lo añade).
- `gpg` instalado.
- Stack `optimus-thy` y las rutas de `@APP_DIR@` existentes en el host.

## Notas

- Las unidades `infra/systemd/*.service` de la **raíz** corresponden a tiroides2; no instalarlas tal cual en labturingserver.
- El timer autoriza Alembic con respaldo previo. Ante un fallo tras iniciar migración, se bloquea por recovery-required hasta recuperación verificada.
