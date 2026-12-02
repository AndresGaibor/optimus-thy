# Spec Delta

## ADDED Requirements

### Requirement: Ayuda para la contraseña de aplicación de Gmail

La pestaña del servidor SMTP SHALL mostrar, cuando el proveedor sea Gmail, un aviso bajo el campo Contraseña con los pasos y enlaces para obtener una contraseña de aplicación. El aviso SHALL NOT mostrarse cuando el proveedor sea distinto de Gmail.

#### Scenario: Proveedor Gmail

- **WHEN** el administrador elige el proveedor Gmail o abre la página con el preset de Gmail
- **THEN** ve el aviso con los pasos y los dos enlaces
- **AND** los enlaces apuntan a `https://myaccount.google.com/security` y `https://myaccount.google.com/apppasswords`

#### Scenario: Otro proveedor

- **WHEN** el administrador elige «Otro servidor»
- **THEN** el aviso de Gmail no aparece
- **AND** el formulario conserva el resto de campos y acciones

### Requirement: Enlaces de ayuda de Gmail

Los enlaces del aviso SHALL abrirse en una pestaña nueva con `rel="noreferrer"` y SHALL anunciar esa condición a lectores de pantalla. El aviso SHALL advertir que Google Workspace puede requerir que el administrador del dominio habilite las contraseñas de aplicación.

#### Scenario: Apertura de los enlaces

- **WHEN** el administrador activa uno de los enlaces del aviso
- **THEN** el destino se abre en una pestaña nueva
- **AND** la pestaña actual conserva el borrador del formulario
- **AND** el lector de pantalla anuncia que el enlace se abre en una pestaña nueva
