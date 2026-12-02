# Tasks

## 1. Interfaz

- [x] 1.1 Añadir en `frontend/src/pages/admin/CorreoServidorForm.tsx`, dentro de la sección «Autenticación» y solo con `preset === 'gmail'`, un `Callout` con los pasos y dos enlaces a `https://myaccount.google.com/security` y `https://myaccount.google.com/apppasswords`, con `target="_blank"`, `rel="noreferrer"` y aviso `sr-only` de pestaña nueva. Verificar con `bun run typecheck` y `bun run lint`.

## 2. Pruebas

- [x] 2.1 Añadir en `frontend/src/test/correo-admin.test.tsx` una prueba que compruebe los dos enlaces, su `href` y `target` con Gmail, y su ausencia al elegir «Otro servidor». Verificar con `bunx vitest run --project=app src/test/correo-admin.test.tsx`.

## 3. Verificación

- [x] 3.1 Pasar los gates de UI: `bun run ui:check` y `bun run tamanos` (desde `frontend/`).
- [x] 3.2 Pasar `bun run typecheck`, `bun run lint` y `bunx prettier --check src/pages/admin/CorreoServidorForm.tsx src/test/correo-admin.test.tsx`.
- [x] 3.3 Ejecutar la historia afectada: `bunx vitest run --project=storybook src/pages/admin/CorreoPage.stories.tsx`.
- [x] 3.4 Archivar el change con `openspec archive ayuda-gmail-contrasena-aplicacion --yes`.
