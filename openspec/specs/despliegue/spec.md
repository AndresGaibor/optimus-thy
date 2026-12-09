# despliegue Specification

## Purpose
Informar qué commit está publicado y publicar el frontend desde el propio sistema.

## Requirements

### Requirement: Estado del despliegue por commit publicado

El despliegue automático SHALL considerar desplegado un commit solo cuando terminó su publicación y lo SHALL registrar en `.deploy/desplegado`.

#### Scenario: Merge hecho a mano en el directorio de despliegue

- **WHEN** `HEAD` del directorio ya es `origin/main` pero el último despliegue registrado es otro commit
- **THEN** el script despliega ese commit en lugar de responder «sin cambios»

#### Scenario: Despliegue terminado

- **WHEN** el sitio sirve el bundle de la imagen recién construida y las comprobaciones de salud pasan
- **THEN** el commit se registra como desplegado y las ejecuciones siguientes no reconstruyen nada

### Requirement: Publicación del frontend

El despliegue SHALL reconstruir y recrear el servicio `frontend` cuando cambie `frontend/`, `package.json` o `bun.lock`, y SHALL fallar si el bundle servido no coincide con el de la imagen.

#### Scenario: Cambio solo de interfaz

- **WHEN** el commit desplegado cambia archivos de `frontend/`
- **THEN** se reconstruye la imagen del frontend, se recrea el contenedor y el bundle público coincide con el del contenedor

#### Scenario: Bundle desactualizado

- **WHEN** transcurridos los reintentos el sitio sigue sirviendo un bundle distinto del construido
- **THEN** el despliegue termina en error y el commit no se registra como desplegado

### Requirement: Instalación de un comando

El instalador SHALL dejar el stack completo (`postgres`, `storage`, `backend`, `worker`,
`frontend`, `ocr`, `ia`, `edge`) arriba y saludable en un host Debian/Ubuntu limpio, y SHALL ser
idempotente sobre una instalación existente.

#### Scenario: Host limpio con perfil de servidor

- **WHEN** se ejecuta `instalar.sh --perfil labturingserver --ip <ip>` en un host Debian/Ubuntu
  con acceso root y el repo clonado
- **THEN** instala Docker y dependencias, genera `.env` con secretos, crea el certificado y el
  overlay, ejecuta el primer release y deja activos los timers de respaldo y actualización

#### Scenario: Segunda ejecución

- **WHEN** se repite el instalador sobre una instalación ya configurada
- **THEN** conserva `.env`, certificados y volúmenes, valida los prerequisitos y no vuelve a
  desplegar si ya existe un release

#### Scenario: Simulación sin efectos

- **WHEN** se ejecuta `instalar.sh --simular`
- **THEN** imprime la configuración resuelta y las acciones previstas sin escribir fuera del
  checkout ni tocar Docker o systemd

### Requirement: Actualización automática segura desde `main`

El temporizador de actualización SHALL desplegar commits nuevos de `origin/main` solo si no añaden
migraciones Alembic, y SHALL dejar pendientes los que sí las añaden.

#### Scenario: Sin cambios

- **WHEN** `origin/main` coincide con el release actual
- **THEN** no reconstruye ni despliega nada y registra el estado `al-dia`

#### Scenario: Cambio sin migraciones

- **WHEN** `origin/main` avanza sin archivos nuevos en `backend/alembic/versions/`
- **THEN** despliega el commit, comprueba la salud y registra el SHA como release actual

#### Scenario: Cambio con migraciones

- **WHEN** `origin/main` avanza con archivos nuevos en `backend/alembic/versions/`
- **THEN** no despliega, registra `pendiente-migraciones` e indica `./actualizar.sh --si` para
  aprobar el cambio

#### Scenario: Historia reescrita

- **WHEN** el release actual no es ancestro de `origin/main`
- **THEN** no despliega y registra `bloqueado` con la indicación de intervención manual

#### Scenario: Solo documentación

- **WHEN** el diff entre el release actual y `origin/main` solo toca `docs/`, `openspec/`,
  `.github/`, `tests/` o archivos `*.md`
- **THEN** no reconstruye imágenes y registra `omitido-docs`

### Requirement: Estado consultable sin secretos

La actualización SHALL registrar su resultado en `deployments/actualizacion.json` y SHALL
permitir consultarlo con `actualizar.sh --check` y `--json` sin exponer valores de `.env`.

#### Scenario: Consulta del estado

- **WHEN** se ejecuta `./actualizar.sh --check --json`
- **THEN** devuelve un único objeto con `result`, `detalle`, `commit_actual`, `commit_objetivo`,
  `intentos` y `proximo_intento`, sin valores de `.env`

#### Scenario: Reinicio del host

- **WHEN** el host reinicia
- **THEN** el timer de actualización sigue habilitado y la siguiente comprobación respeta el
  estado y el backoff registrados
