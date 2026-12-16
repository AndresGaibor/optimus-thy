"""Informe PDF consolidado de los análisis de un caso clínico (P04).

- No incorpora imágenes: solo resume cada análisis del caso.
- No usa saltos de página forzados por análisis; las secciones fluyen y las tablas
  repiten su cabecera cuando se parten.
- Incluye la conclusión médica de cada inferencia cuando está autorizada.
"""

from __future__ import annotations

from datetime import datetime
from io import BytesIO
from typing import Any

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.reportes.inferencia import (
    ACENTO,
    ACLARACION_PUNTUACION,
    ACLARACION_SIN_NODULOS,
    AVISO,
    AVISO_TIRADS_PENDIENTE,
    FONDO_SUAVE,
    _bloque_conclusion,
    _crear_canvas,
    _decorador,
    _estilos,
    _etiqueta_ia,
    _fecha,
    _filas_nodulos,
    _modelo_texto,
    _parrafo,
    _porcentaje,
    _tabla,
    _texto,
)


def _decision_de(decisiones: dict[Any, Any] | None, inferencia_id: Any) -> Any | None:
    if not decisiones:
        return None
    if inferencia_id in decisiones:
        return decisiones[inferencia_id]
    return decisiones.get(str(inferencia_id))


def _estado_revision(
    inferencia_id: Any,
    decisiones: dict[Any, Any] | None,
    no_incluidas: set[Any],
) -> str:
    if inferencia_id in no_incluidas or str(inferencia_id) in no_incluidas:
        return "Conclusión no verificable para este usuario"
    if _decision_de(decisiones, inferencia_id) is not None:
        return "Conclusión médica registrada"
    return "Revisión médica pendiente"


def construir_consolidado(
    *,
    paciente_codigo: str,
    caso_codigo: str,
    inferencias: list[Any],
    usuario: str,
    generado_en: datetime,
    identificador: str,
    aviso_tirads: bool = False,
    decisiones: dict[Any, Any] | None = None,
    decisiones_no_incluidas: set[Any] | None = None,
    imagenes_referencia: dict[Any, str] | None = None,
    analisis_referencias: dict[Any, str] | None = None,
) -> bytes:
    """Construye un PDF consolidado sin acceder a imágenes o almacenamiento."""
    del usuario  # No se imprime el correo del descargador ni se confunde con el autor clínico.
    estilos = _estilos()
    salida = BytesIO()
    documento = SimpleDocTemplate(
        salida,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=20 * mm,
        bottomMargin=22 * mm,
        title=f"Informe de análisis del caso {caso_codigo}",
        author="OPTIMUS-THY",
        subject="Informe consolidado de análisis de IA del caso",
    )
    no_incluidas: set[Any] = decisiones_no_incluidas or set()
    imagenes_ref = imagenes_referencia or {}
    analisis_ref = analisis_referencias or {}
    ordenadas = list(inferencias)
    total = len(ordenadas)

    filas_resumen: list[list[str]] = [
        [
            "Fecha y hora del análisis",
            "Ecografía",
            "Análisis",
            "Clasificación de IA",
            "Revisión médica",
            "Nódulos",
        ]
    ]
    for indice, inferencia in enumerate(ordenadas, start=1):
        imagen_ref = imagenes_ref.get(inferencia.id) or imagenes_ref.get(str(inferencia.id))
        if not imagen_ref:
            imagen_ref = "Ecografía del caso"
        analisis_ref_item = analisis_ref.get(inferencia.id) or analisis_ref.get(str(inferencia.id))
        if not analisis_ref_item:
            analisis_ref_item = f"Análisis {indice} de {total}"
        filas_resumen.append(
            [
                _fecha(inferencia.creado_en),
                imagen_ref,
                analisis_ref_item,
                _etiqueta_ia(inferencia.resultado),
                _estado_revision(inferencia.id, decisiones, no_incluidas),
                str(len(inferencia.nodulos or [])),
            ]
        )

    story: list[Any] = [
        Paragraph("OPTIMUS-THY", estilos["titulo"]),
        Paragraph(
            "ESPOCH · SOLCA — Sistema de apoyo al diagnóstico de cáncer de tiroides",
            estilos["subtitulo"],
        ),
        Paragraph("Informe de análisis del caso", estilos["seccion"]),
        _tabla(
            [
                ["Paciente", _texto(paciente_codigo)],
                ["Caso", _texto(caso_codigo)],
                ["Generado", _fecha(generado_en)],
                ["Identificador de contenido", identificador],
                ["Análisis incluidos", str(total)],
            ],
            anchos=[52 * mm, 122 * mm],
            encabezado=False,
            estilos=estilos,
        ),
        Spacer(1, 3 * mm),
        Table(
            [[Paragraph(f"<b>Aviso:</b> {AVISO}", estilos["aviso"])]],
            colWidths=[A4[0] - 36 * mm],
            style=TableStyle(
                [
                    ("BOX", (0, 0), (-1, -1), 0.5, ACENTO),
                    ("BACKGROUND", (0, 0), (-1, -1), FONDO_SUAVE),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            ),
        ),
    ]
    if aviso_tirads:
        story.extend([Spacer(1, 2 * mm), _parrafo(AVISO_TIRADS_PENDIENTE, estilos["nota"])])

    story.extend(
        [
            Paragraph("Resumen de los análisis del caso", estilos["seccion"]),
            _tabla(
                filas_resumen,
                anchos=[28 * mm, 25 * mm, 22 * mm, 28 * mm, 43 * mm, 28 * mm],
                estilos=estilos,
            ),
            Spacer(1, 1.5 * mm),
            _parrafo(
                "El consolidado no incorpora imágenes ni comparaciones como recomendación clínica. "
                "La clasificación de IA se presenta separada de la conclusión médica.",
                estilos["nota"],
            ),
        ]
    )

    for indice, inferencia in enumerate(ordenadas, start=1):
        imagen_ref = imagenes_ref.get(inferencia.id) or imagenes_ref.get(str(inferencia.id))
        if not imagen_ref:
            imagen_ref = "Ecografía del caso"
        analisis_ref_item = analisis_ref.get(inferencia.id) or analisis_ref.get(str(inferencia.id))
        if not analisis_ref_item:
            analisis_ref_item = f"Análisis {indice} de {total}"
        nodulos = list(getattr(inferencia, "nodulos", []) or [])
        puntuacion = (
            "No aplica (sin nódulo detectado)"
            if inferencia.resultado == "sin_nodulo"
            else _porcentaje(inferencia.confianza)
        )
        story.extend(
            [
                Spacer(1, 4 * mm),
                KeepTogether(
                    [
                        _parrafo(
                            f"{analisis_ref_item} · {imagen_ref} · "
                            f"{_estado_revision(inferencia.id, decisiones, no_incluidas)}",
                            estilos["seccion"],
                        ),
                        _tabla(
                            [
                                ["Fecha y hora del análisis", _fecha(inferencia.creado_en)],
                                ["Ecografía", imagen_ref],
                                ["Análisis", analisis_ref_item],
                                ["Modelo y versión", _modelo_texto(inferencia)],
                                ["Clasificación de IA", _etiqueta_ia(inferencia.resultado)],
                                ["Puntuación de la clase global", puntuacion],
                                ["Nódulos detectados", str(len(nodulos))],
                            ],
                            anchos=[56 * mm, 118 * mm],
                            encabezado=False,
                            estilos=estilos,
                        ),
                        _parrafo(ACLARACION_PUNTUACION, estilos["nota"]),
                    ]
                ),
            ]
        )
        if not nodulos:
            story.append(_parrafo(ACLARACION_SIN_NODULOS, estilos["nota"]))
        else:
            filas_nodulos, _ = _filas_nodulos(inferencia)
            story.extend(
                [
                    Paragraph("Nódulos detectados", estilos["subseccion"]),
                    _tabla(
                        [
                            [
                                "N.º",
                                "Clase de IA",
                                "Puntuación de detección",
                                "Probabilidad de la clase benigno",
                                "Probabilidad de la clase maligno",
                                "Caja (x, y, ancho, alto)",
                            ],
                            *filas_nodulos,
                        ],
                        anchos=[10 * mm, 26 * mm, 32 * mm, 32 * mm, 32 * mm, 42 * mm],
                        estilos=estilos,
                    ),
                ]
            )
        story.extend(
            _bloque_conclusion(
                inferencia=inferencia,
                decision=_decision_de(decisiones, inferencia.id),
                decision_incluida=not (
                    inferencia.id in no_incluidas or str(inferencia.id) in no_incluidas
                ),
                estilos=estilos,
            )
        )

    story.extend(
        [
            Spacer(1, 3 * mm),
            _parrafo(
                "Documento generado a partir de los datos registrados en OPTIMUS-THY. "
                "No contiene imágenes. El identificador de contenido (REP) identifica el "
                "informe; la huella SHA-256 del archivo se entrega en la verificación de "
                "descarga y no constituye una firma digital.",
                estilos["nota"],
            ),
        ]
    )

    def pie(canvas: Any, documento_actual: Any) -> None:
        _decorador(caso_codigo, identificador, "Informe de análisis del caso")(
            canvas, documento_actual
        )

    documento.build(
        story,
        onFirstPage=pie,
        onLaterPages=pie,
        canvasmaker=_crear_canvas,
    )
    return salida.getvalue()
