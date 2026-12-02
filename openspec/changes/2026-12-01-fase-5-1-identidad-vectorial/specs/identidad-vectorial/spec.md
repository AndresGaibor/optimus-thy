# identidad-vectorial Delta

## ADDED Requirements

### Requirement: Símbolo vectorial exacto

`BrandMark` SHALL dibujar la geometría exacta de `mark.svg` con `viewBox="0 0 32 32"` y SHALL usar
`currentColor` para conservar los tokens y la adaptación al tema, sin cambiar su API, variantes,
wordmark, subtítulo, accesibilidad ni dimensiones exteriores.

#### Scenario: Marca en el sidebar

- **WHEN** la aplicación autenticada muestra el sidebar
- **THEN** la marca usa el nuevo símbolo con el color de marca vigente
- **AND** el ancho del sidebar y la disposición del wordmark no cambian

#### Scenario: Marca en acceso

- **WHEN** una persona abre la pantalla de acceso
- **THEN** la marca usa el nuevo símbolo y conserva su nombre accesible

### Requirement: Favicons y metadatos de marca

La aplicación SHALL servir los favicons suministrados y SHALL declarar `theme-color` igual a
`#245D82`, conservando el título, la descripción y el resto de metadatos.

#### Scenario: Carga del sitio

- **WHEN** el navegador solicita el sitio
- **THEN** recibe `favicon.svg`, `favicon-32.png` y `apple-touch-icon.png` suministrados
- **AND** `theme-color` es `#245D82` y las URL de iconos llevan versión de caché renovada
