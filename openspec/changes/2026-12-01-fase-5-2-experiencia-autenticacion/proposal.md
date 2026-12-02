# Proposal

## Why

La experiencia de acceso todavía se percibía como un formulario genérico dentro de una tarjeta.
La Fase 5.2 la convierte en una composición editorial de dos paneles, mantiene todos los flujos
reales de sesión, segundo factor y recuperación, y mejora la visibilidad de la contraseña, el foco
entre etapas y la adaptación a móvil y tema oscuro.

## What Changes

- Rehacer `AuthLayout` con panel ilustrado editorial (53 %) y columna de acceso (47 %), sin
  gradiente, sin tarjeta y sin sombras.
- Incorporar `thyroid-auth-hero.webp` como recurso decorativo, con marca, ilustración y texto
  editorial; ocultar el panel por debajo de 1024 px.
- Rediseñar inicio de sesión, segundo factor y recuperación con títulos, descripciones y acciones
  del encargo, conservando rutas, roles, sesión y contratos.
- Añadir `AuthPasswordInput` con botón mostrar/ocultar accesible y sin almacenar la contraseña.
- Mantener el código OTP en un único input, la vigencia informada por el servidor y las acciones
  de recuperación existentes.
- Gestionar el foco al cambiar de etapa, anunciar errores y conservar la navegación por teclado.
- Mantener el tema oscuro de los formularios y el panel editorial claro con tinta propia.

## Capabilities

### New Capabilities

- `experiencia-autenticacion`: composición, controles y estados de acceso, segundo factor y
  recuperación de contraseña.

### Modified Capabilities

Ninguna: el contrato de sesión, OTP y recuperación no cambia.

## Impact

Solo frontend: `AuthLayout`, `LoginPage`, `PasswordRecoveryPage`, componentes locales de acceso,
tokens de medida y las pruebas e historias de autenticación. No modifica backend, contrato,
dependencias, rutas ni reglas de seguridad.
