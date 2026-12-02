# correo-saliente Delta

## ADDED Requirements

### Requirement: Estado explícito de la vista previa

La vista previa de la plantilla SHALL indicar si muestra la última versión válida o si no existe
ninguna cuando falla una actualización. SHALL limpiar errores obsoletos al comenzar un nuevo
intento y SHALL invalidar las peticiones en curso al desactivarse o desmontarse.

#### Scenario: Fallo con vista anterior

- **WHEN** falla una actualización y existe una vista válida anterior
- **THEN** se conserva esa vista y se indica que es la última versión disponible

#### Scenario: Fallo sin vista anterior

- **WHEN** falla la generación y no existe una vista válida anterior
- **THEN** se indica únicamente que no se pudo generar la vista previa

#### Scenario: Desactivar el editor

- **WHEN** la plantilla deja de estar activa mientras hay una petición de vista previa
- **THEN** la respuesta en curso se descarta y no modifica el estado
