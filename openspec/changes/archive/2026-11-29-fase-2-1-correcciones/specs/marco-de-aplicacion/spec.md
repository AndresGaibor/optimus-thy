# Specification: marco de aplicación

## ADDED Requirements

### Requirement: evidencia integrada de administración

El catálogo SHALL incluir historias integradas de Tablero, Usuarios e Instituciones que rendericen `AppShell` con sesión administrativa y datos sintéticos del arnés MSW. La entrega SHALL conservar capturas de Tablero a 1440×900 y 1366×768, Tablero oscuro, Usuarios con menú abierto, Instituciones a 1366×768 e Instituciones a 390×844.

#### Scenario: ejecución del catálogo

- **GIVEN** el catálogo construido
- **WHEN** se ejecutan las historias integradas
- **THEN** las tres pantallas cargan con la barra lateral y los datos sintéticos
- **AND** no hay violaciones de accesibilidad ni desbordamiento global a 390 px
