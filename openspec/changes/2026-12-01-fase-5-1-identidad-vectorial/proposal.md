# Proposal

## Why

La Fase 5.1 entrega la identidad vectorial definitiva y corrige dos comportamientos que podían
afirmar un resultado falso: la subida de modelos reconciliaba cualquier error, incluidos los
rechazos HTTP explícitos, y la vista previa del correo podía anunciar una versión anterior aunque
no existiera.

## What Changes

- Sustituir el símbolo provisional de `BrandMark` por la geometría exacta de `mark.svg`, en
  `viewBox="0 0 32 32"` y con `fill="currentColor"`.
- Sustituir `favicon.svg`, `favicon-32.png` y `apple-touch-icon.png`; fijar `theme-color` en
  `#245D82` y renovar las versiones de caché.
- Distinguir en la subida de modelos los rechazos HTTP explícitos de los cierres con respuesta
  perdida. Solo se reconcilia un cierre incierto y solo si aparece una versión que no existía
  antes de la operación.
- Informar el estado incierto sin anunciar éxito cuando no haya evidencia suficiente.
- Indicar en la vista previa si se conserva la última versión disponible o si no existe ninguna;
  limpiar errores al reintentar e invalidar peticiones al desactivar o desmontar.

## Capabilities

### New Capabilities

- `identidad-vectorial`: símbolo, favicons y metadatos de marca con geometría suministrada.

### Modified Capabilities

- `modelos-ia`: reconciliación limitada a cierres inciertos con evidencia de un registro nuevo.
- `correo-saliente`: estado explícito de la vista previa y invalidación de peticiones obsoletas.

## Impact

Solo frontend: `BrandMark`, `public/`, `index.html`, `api/modelos.ts`, la administración de
modelos, la vista previa de la plantilla y sus pruebas. No cambia el contrato de API, el backend,
la base de datos, las dependencias ni el despliegue.
