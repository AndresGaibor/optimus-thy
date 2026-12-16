# reporte-consolidado Delta

## ADDED Requirements

### Requirement: Clasificaciones de IA y correcciones formatadas por separado

Los informes PDF SHALL usar un formateador con prefijo «IA» solo para clasificaciones generadas
por el modelo y otro sin prefijo para clasificaciones registradas o corregidas por el profesional.
El valor almacenado NO SHALL modificarse.

#### Scenario: Corrección médica en informe individual y consolidado

- **WHEN** una conclusión corrige un resultado benigno de IA a maligno
- **THEN** el PDF muestra la clasificación original con prefijo «IA» y la corrección como «Maligno»
- **AND** no muestra «IA: maligno»

### Requirement: Prioridad clínica y paginación legible del informe individual

El informe individual SHALL presentar en la primera página identificación, resultado de IA,
estado de revisión y conclusión médica antes de la imagen, los nódulos y los detalles técnicos. La
imagen SHALL conservar su proporción sin recortes ni alteraciones. Los encabezados NO SHALL quedar
aislados de su contenido y NO SHALL generarse páginas vacías innecesarias.

#### Scenario: Informe individual con conclusión

- **WHEN** se genera el informe de una inferencia con conclusión autorizada
- **THEN** el resultado de IA y la conclusión preceden a la imagen y a los detalles técnicos
- **AND** la imagen mantiene la proporción original

### Requirement: Etiquetas técnicas y roles legibles

Los umbrales, cajas, regiones y roles SHALL presentarse con etiquetas legibles, sin
representaciones de diccionarios Python. Los roles conocidos SHALL traducirse para presentación
conservando el código original para auditoría.

#### Scenario: Umbrales y rol del autor

- **WHEN** la inferencia incluye umbrales y la conclusión un rol `doctor`
- **THEN** el PDF muestra «Máximo de nódulos», «Umbral benigno» y «Médico (doctor)»
- **AND** no imprime llaves ni comillas de un mapa Python
