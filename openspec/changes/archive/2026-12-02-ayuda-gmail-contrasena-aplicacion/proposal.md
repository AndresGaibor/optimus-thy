# Proposal

## Why

La pantalla `/administrador/correo` usa Gmail como preset, pero no explica que Gmail rechaza la contraseña normal de la cuenta ni dónde obtener la contraseña de aplicación de 16 caracteres. El administrador tiene que salir de la aplicación y buscar el procedimiento; si pega su contraseña habitual, la prueba de envío falla sin una causa accionable.

## What Changes

- Añadir dentro de **Servidor SMTP → Autenticación**, bajo el campo Contraseña y solo con proveedor Gmail, un aviso con los pasos para obtener la contraseña de aplicación.
- Enlazar directamente a la verificación en dos pasos y a la creación de contraseñas de aplicación de Google, en pestaña nueva.
- Advertir que Google Workspace puede requerir que el administrador del dominio habilite las contraseñas de aplicación.
- No cambiar el contrato de la API, el esquema ni el comportamiento de guardado.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `correo-saliente`: la pestaña del servidor explica cómo obtener la contraseña de aplicación de Gmail.

## Impact

Solo `frontend/src/pages/admin/CorreoServidorForm.tsx`, su prueba en `frontend/src/test/correo-admin.test.tsx` y, si hace falta, la historia de `CorreoPage`. No toca backend, contrato, esquema, dependencias ni otros módulos.
