# Tasks

## 1. P05.1 Seguridad y coherencia

- [x] 1.1 Crear helper fail-closed de permisos de escritura de conclusión y propagarlo por
  Resultados del caso y Análisis de IA; eliminar valores por defecto que permitan escribir.
  Verificación: pruebas de componente con y sin `inferencia.ejecutar` y pruebas backend 403.
- [x] 1.2 Implementar validador de coherencia de inferencia y mostrar alertas explícitas con
  valores originales conservados, distinguiendo divergencias válidas global/nódulo.
  Verificación: pruebas unitarias de frontera 0/1, fuera de rango, incompletos, geometría y
  divergencia válida; pruebas de UI de `caso-puntajes`, `caso-parcial`, `caso-geometria`,
  `caso-fuera-marco`.
- [x] 1.3 Corregir truncamiento de selectores clínicos y garantizar IDs completos copiables.
  Verificación: medición DOM en 1366×768, 1440×900 y zoom 125 %.
- [x] 1.4 Verificar que TI-RADS v2 permanece bloqueado y sin cambios. Verificación: grep de
  guardas existentes y pruebas backend de fichas/TI-RADS.

## 2. P05.2 Arquitectura y composición

- [x] 2.1 Compartir la composición de revisión clínica y unificar selección de ecografía,
  análisis, nódulo y conclusión entre Resultados del caso y Análisis de IA; mantener rutas.
  Verificación: pruebas de rutas y navegación existentes.
- [x] 2.2 Compactar encabezados, eliminar duplicidad, agrupar informes como acciones secundarias
  y acotar detalles técnicos para no desplazar la acción principal.
  Verificación: pruebas de layout y métricas Playwright.
- [x] 2.3 Ajustar breakpoint y alturas para zoom 125 % sin scroll horizontal ni overflow oculto.
  Verificación: métricas de `scrollWidth/clientWidth`, visibilidad de resultado y conclusión.

## 3. P05.3 Visor ecográfico

- [x] 3.1 Mantener controles directos de Original/Superposición/Hallazgos, opacidad 0-100 % y
  conservación de zoom/pan al alternar vistas compatibles; restablecer encuadre al cambiar ecografía.
  Verificación: pruebas `resultados-visor`, `p022-visor`, `vista-ecografia`.
- [x] 3.2 Incorporar pantalla completa nativa con degradación y mejorar comparación/ampliación.
  Verificación: pruebas de componente y Playwright.
- [x] 3.3 Mejorar navegación de miniaturas con saltos 1/3/10/20/30, separar historial de análisis
  de la selección de ecografía y eliminar repetición del modelo en miniaturas.
  Verificación: pruebas con 1, 3, 10, 20 y 30 ecografías y Playwright.
- [x] 3.4 Revisar anotaciones recortadas de artefactos reales sin alterar imágenes, máscaras,
  coordenadas ni geometría clínica. Verificación: pruebas de geometría y comparación visual.

## 4. P05.4 Conclusión médica

- [x] 4.1 Sustituir el modal de redacción por panel integrado que mantiene la ecografía
  interactiva y preserva contexto y borrador.
  Verificación: prueba de interacción con visor mientras se redacta y captura Playwright.
- [x] 4.2 Conservar confirmación explícita, concurrencia, reintentos e idempotencia; diferenciar
  pendiente, registrada, no disponible y solo lectura; humanizar roles internos; verificar autor.
  Verificación: `conclusion-medica`, `p022-layout-conclusion`, `p04-descargas` y backend decisiones.

## 5. P05.5 UX Writing y sistema de diseño

- [x] 5.1 Revisar inventario de textos, eliminar repeticiones y unificar títulos/acciones.
  Verificación: inventario de textos modificados en el paquete y revisión visual.
- [x] 5.2 Unificar botones, iconografía, estados, focus, hover y disabled; conservar advertencias
  clínicas y de privacidad; revisar jerarquía de ficha, cronología y consentimientos.
  Verificación: `ui:check`, `tamanos`, capturas claro/oscuro y axe.

## 6. P05.6 Validación obligatoria y entrega

- [x] 6.1 Ejecutar pruebas frontend, backend, accesibilidad y regresiones relevantes; registrar
  comandos, duración, exit code y fallos.
- [x] 6.2 Generar con Vite + MSW + Playwright evidencias antes/después, capturas, HTML, fixtures,
  métricas de scroll, inventario de textos, matriz de aceptación y hallazgos pendientes en
  1366×768, 1440×900, 1920×1080, zoom 125 %, claro/oscuro, Chromium y WebKit.
- [x] 6.3 Regenerar todos los PDF desde el commit resultante y verificar texto/páginas.
- [x] 6.4 Registrar commit exacto, crear `OPTIMUS-THY-P05-DELIVERY-[COMMIT].zip`, transferir por
  SSH al MacBook en `~/Downloads/RPT/` y verificar SHA-256 en origen y destino.
