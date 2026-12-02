# Specification: correo saliente (delta)

## ADDED Requirements

### Requirement: guardia única de correo

La administración del correo SHALL compartir una sola exclusión entre guardar el servidor SMTP, guardar la plantilla, restaurar y enviar una prueba. La guardia SHALL mantener su identidad entre renders y SHALL impedir la operación tanto en el manejador como en el botón.

#### Scenario: operación de plantilla durante el guardado SMTP

- **GIVEN** una operación de plantilla en curso
- **WHEN** el administrador intenta guardar el servidor SMTP
- **THEN** no se envía la petición y el botón de guardar aparece deshabilitado

#### Scenario: validación fallida

- **GIVEN** un borrador SMTP inválido
- **WHEN** se intenta guardar
- **THEN** se muestran los errores y la guardia no queda reservada

### Requirement: vista previa invalidada por borrador inválido

La vista previa SHALL descartar cualquier respuesta de una petición anterior cuando el borrador deja de ser válido, aunque no se inicie una petición nueva.

#### Scenario: borrador inválido con petición en curso

- **GIVEN** una petición de vista previa en curso
- **WHEN** el borrador pasa a inválido antes de que responda
- **THEN** la respuesta antigua no sustituye la última vista válida
- **AND** el panel indica que la vista está desactualizada

### Requirement: aviso de cambios en el modo inactivo

Guardar la plantilla SHALL advertir antes de enviar cuando el modo de edición inactivo tiene cambios que el payload no incluirá, y SHALL permitir cancelar o confirmar el guardado.

#### Scenario: HTML pendiente en modo Diseño

- **GIVEN** cambios en el borrador HTML y el editor en modo Diseño
- **WHEN** el administrador pulsa «Guardar plantilla»
- **THEN** se muestra un diálogo que explica que esos cambios no se guardarán
- **AND** no se envía ninguna petición hasta confirmar
- **AND** al confirmar se guarda solo el modo activo
