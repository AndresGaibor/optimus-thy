# Design

## Context

`CorreoServidorForm.tsx` ya recibe `preset: 'gmail' | 'otro'` y usa `Callout` para el aviso externo. El campo Contraseña ya muestra un `hint` distinto para Gmail, pero un `hint` es texto plano y no admite enlaces. El design system no tiene un átomo de enlace; los enlaces de la aplicación usan las clases `inline-flex min-h-7 items-center text-sm font-medium text-primary underline-offset-4 hover:underline`.

## Goals / Non-Goals

**Goals:**

- Explicar en la propia pantalla de dónde sale la contraseña de aplicación de Gmail.
- Dar enlaces directos y abrirlos sin perder el borrador del formulario.
- Mantener el aviso visible solo cuando aplica (Gmail).

**Non-Goals:**

- No validar la contraseña contra Gmail antes de guardar.
- No crear un componente de enlace nuevo ni tocar el contrato de la API.
- No cubrir otros proveedores con instrucciones específicas.

## Decisions

- Usar `Callout` con `tone="info"` dentro de la sección «Autenticación», después de la rejilla de Usuario y Contraseña. Es el componente existente para mensajes contextuales y ya está importado en el archivo.
- Renderizar el aviso solo si `preset === 'gmail'`. El preset ya distingue Gmail de «Otro servidor» y no requiere estado nuevo.
- Escribir los enlaces con `<a>` y las clases de enlace que ya usa la app; no se introduce un átomo nuevo para dos enlaces.
- `target="_blank"` y `rel="noreferrer"` para no perder el formulario; un `span` con `sr-only` añade «se abre en una pestaña nueva» al nombre accesible.
- Probar con Testing Library: los dos `href` y `target` con Gmail y su ausencia al cambiar a «Otro servidor».

## Risks / Trade-offs

- Si Google cambia las URLs de ayuda, los enlaces quedan obsoletos; son URLs públicas estables y el texto sigue siendo útil sin ellas.
- El aviso ocupa espacio en una pantalla administrativa densa; se limita a Gmail y a tres líneas.
