# Design: p04-conclusiones-medicas-informes-exportacion

## Contexto

Base `6fe9824` en `main`. Se preservan P02 y P03, el bloqueo clínico TI-RADS P03-B19 y los datos
sintéticos. La salida de IA no es diagnóstico y la conclusión médica no la modifica.

## Decisiones

### Conclusión médica

`DecisionIn` exige `resultado_corregido` distinto del original cuando `decision=corrige` y lo
prohíbe en otras categorías. El frontend (`compartidos`, `FormularioConclusion`, `ResumenConfirmacion`,
`DecisionRegistradaVista`, `useEnvioConclusion`, `validacion`) modela explícitamente
`resultadoCorregido`; los radios no tienen selección inicial y usan el átomo accesible `Radio`.
`DecisionOut` es el contrato generado; no existen casts que oculten campos. La confirmación muestra
paciente, caso, ecografía, análisis, original, corrección y nota; los UUID quedan solo en el detalle
técnico de identificación. Lectura y escritura dependen de permisos distintos (`inferencia.leer` y
`inferencia.ejecutar`), y el registro exige consentimiento vigente.

Los errores conservan el borrador: 422 señala el campo; 409 distingue `sin_consentimiento` de
`decision_existente`; 401/403/404 bloquean y no reenvían; una respuesta perdida consulta la decisión
antes de reintentar y muestra conflicto sin atribuir una conclusión ajena al usuario. Cambiar de
inferencia reinicia todo el estado mediante `useReinicioIdentidadConclusion`. La nota clínica nunca
se persiste en almacenamiento del navegador ni en auditoría.

La columna aditiva `decisiones_medicas.rol_efectivo` (migración `0034`) guarda el nombre del rol
activo al registrar. Los registros históricos nulos se muestran como «Sin rol registrado», sin
derivar el rol actual.

### Informes PDF

Se mantiene ReportLab con Helvetica y helpers comunes. `construir_reporte` incluye identificación
por códigos clínicos, referencias de ecografía y análisis, fechas con `America/Guayaquil (UTC-05:00)`,
aviso de IA, TI-RADS pendiente si corresponde, resumen separado de conclusión clínica, imagen
original validada con PIL (límite 40M px) ajustada por proporción y sin recorte, tablas escapadas
(`escape`), `repeatRows=1`, `splitLongWords` y `keepWithNext`; también se escapan los encabezados
dinámicos del consolidado antes de crear párrafos. Una imagen corrupta o faltante muestra
«Imagen no disponible en este informe» sin perder el resto. El nombre del PDF individual incluye el
identificador de contenido `REP-`, de modo que una revisión posterior no sobrescribe una descarga
anterior con distinto contenido. El consolidado omite imágenes por
especificación, no fuerza saltos por análisis, ordena por fecha/id y muestra resumen y secciones
compactas con conclusión autorizada por inferencia. No incluye firmas, sellos ni el correo del
descargador como autor clínico.

La API obtiene la conclusión solo si el rol activo tiene `inferencia.leer`; si falta, declara que
la conclusión no es verificable para ese usuario. El identificador `REP-<12>` deriva de un snapshot
canónico (`VERSION_PLANTILLA`, inferencia, recursos efectivamente incluidos, decisión autorizada,
referencias) y no del PDF final. La huella SHA-256 corresponde al archivo exacto y se audita junto
al identificador; el verificación por huella exacta acredita coincidencia, por identificador acredita
contenido sin probar integridad del archivo. Eventos históricos resuelven el caso desde el id de caso
o del recurso (`inferencia`/`caso`) sin confundir UUID de inferencia con caso. Cabeceras privadas
`no-store`/`no-cache` y `Content-Disposition` con nombre seguro.

### Descarga y exportación

`ResultadosDelCaso` expone descarga individual de la inferencia seleccionada y consolidada del caso,
reutilizando un hook `useDescargaInforme` con estado ligado a la solicitud original (selección,
tipo) para no mostrar errores en un contexto nuevo. Valida `response.ok`, `application/pdf`, tamaño no
vacío y nombre seguro; revoca el blob URL tras iniciar la descarga; maneja 401/403/404/409/500/red
con mensajes contextuales y reintento solo cuando procede. Indica revisión pendiente antes de
descargar sin bloquear el informe. La UI no afirma que el sistema operativo guardó el archivo.

La exportación del paciente permanece como acción secundaria con confirmación, alcance explícito
(datos de identificación y resumen de casos/análisis, sin ecografías ni documentos), formato JSON/CSV
y aviso de datos sensibles. CSV usa UTF-8 BOM, separador coma, conserva negativos numéricos y
neutraliza campos textuales que empiezan con `=`, `+`, `-`, `@`, tabulador o retorno; JSON conserva
los valores exactos, incluidas las columnas `resultado_corregido` y `revisada` en CSV y los campos
equivalentes en JSON. La política actual exige `paciente.leer`; un permiso separado de
identidad/exportación requiere aprobación y migración explícita futuras, por lo que se documenta
como riesgo de gobernanza sin ampliar accesos. La exportación añade estado de revisión y resultado
corregido cuando el contrato lo permite, sin notas clínicas ni PII adicional.

## Verificación

Pruebas focalizadas backend/frontend, regresiones P02/P03, lint, typecheck, build, `ui:check`,
`tamanos`, OpenSpec strict, PDFs sintéticos renderizados con todas las páginas y E2E Vite/MSW/Playwright
en tres viewports, claro/oscuro, teclado y axe. Revisión independiente sin escritura y transferencia
ZIP verificada por SHA-256; sin despliegue ni push a producción.
