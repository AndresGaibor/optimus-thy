# fixtures-clinicos Delta

## ADDED Requirements

### Requirement: Invariantes de fixtures sintéticos válidos

Los fixtures sintéticos válidos SHALL respetar el contrato del backend: máximo tres nódulos,
índices enteros únicos entre 1 y 3, clases benigno o maligno, probabilidades finitas entre 0 y 1,
cajas numéricas positivas dentro de las dimensiones de la imagen, resultado global y puntuación
coherentes con la regla de `backend/app/jobs/manejadores.py`. Los escenarios de estrés o históricos
NO SHALL considerarse válidos sin marcarse explícitamente.

#### Scenario: Fixture válido con corrección

- **WHEN** una inferencia benigna tiene un nódulo benigno con probabilidad 0,94 y una caja dentro de la imagen
- **THEN** la validación acepta el fixture y su resultado global es benigno con confianza 0,94

#### Scenario: Fixture con clasificación inconsistente

- **WHEN** un nódulo usa una clase fuera de benigno/maligno o la puntuación global no coincide con sus nódulos
- **THEN** la validación falla e identifica el fixture

### Requirement: Fechas coherentes del fixture de informe individual

La fecha de generación del fixture `individual-normal` SHALL ser igual o posterior a la fecha de
registro de cualquier conclusión incluida en el informe.

#### Scenario: Generación después de la conclusión

- **WHEN** se genera `individual-normal` con una conclusión registrada
- **THEN** la fecha de generación es posterior o igual a `decision.creado_en`
