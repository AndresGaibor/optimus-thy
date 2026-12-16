"""Informe PDF individual de una inferencia clínica (HU-080, P04).

- Se arma en memoria; no persiste copias.
- Identifica por códigos clínicos, sin nombres ni documento del paciente.
- Los textos dinámicos se escapan y se envuelven; las tablas repiten cabecera.
- La zona horaria institucional se declara explícitamente en todas las fechas.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import UTC, datetime
from io import BytesIO
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import (
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.tiempo import ZONA_HORARIA_INSTITUCIONAL, ZONA_INSTITUCIONAL

TINTA = colors.HexColor("#18232F")
ACENTO = colors.HexColor("#205B7D")
GRIS = colors.HexColor("#526377")
BORDE = colors.HexColor("#D9E1E6")
FONDO_SUAVE = colors.HexColor("#F3F6F8")
ANCHO_UTIL = A4[0] - 36 * mm

VERSION_PLANTILLA = "p04-1"
AVISO = "La salida de IA no constituye un diagnóstico ni una estimación del riesgo clínico."
AVISO_TIRADS_PENDIENTE = (
    "El puntaje TI-RADS de la ficha clínica se calcula con la regla vigente pendiente de "
    "validación clínica (P03-B19); no se recalcula en este informe."
)
ACLARACION_SIN_NODULOS = (
    "La IA no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad."
)
ACLARACION_PUNTUACION = (
    "La puntuación corresponde a la clase informada por el modelo; no es riesgo clínico ni "
    "confianza del detector."
)
# Alias de compatibilidad para consumidores existentes del módulo.
LEYENDA_NORMAL = ACLARACION_SIN_NODULOS

ETIQUETAS_IA = {
    "maligno": "IA: maligno",
    "benigno": "IA: benigno",
    "sin_nodulo": "IA: sin nódulos detectados",
}
ETIQUETAS_CLINICAS = {
    "maligno": "Maligno",
    "benigno": "Benigno",
    "sin_nodulo": "Sin nódulo detectado",
}
ETIQUETAS_DECISION = {
    "acepta": "Estoy de acuerdo con la clasificación",
    "corrige": "Corrijo la clasificación",
    "descarta": "Descarto este resultado",
}
ETIQUETAS_ROL = {
    "admin": "Administrador",
    "administrador": "Administrador",
    "doctor": "Médico",
    "medico": "Médico",
    "medica": "Médica",
    "researcher": "Investigador",
    "investigador": "Investigador",
}
ETIQUETAS_UMBRAL = {
    "max_nodulos": "Máximo de nódulos",
    "benigno": "Umbral benigno",
    "maligno": "Umbral maligno",
    "confianza": "Umbral de confianza",
    "confianza_detector": "Umbral del detector",
}
ETIQUETAS_REGION = {
    "xmin": "x mínima",
    "ymin": "y mínima",
    "xmax": "x máxima",
    "ymax": "y máxima",
    "x": "x",
    "y": "y",
    "w": "ancho",
    "h": "alto",
    "ancho": "ancho",
    "alto": "alto",
    "ancho_imagen": "ancho de imagen",
    "alto_imagen": "alto de imagen",
    "confianza": "confianza",
}


def _etiqueta_ia(valor: str | None) -> str:
    """Etiqueta de una clasificación generada por IA; nunca se usa para una corrección."""
    if valor is None or valor == "":
        return "Sin clasificar"
    return ETIQUETAS_IA.get(valor, str(valor))


def _etiqueta_clinica(valor: str | None) -> str:
    """Etiqueta de una clasificación registrada por el profesional, sin prefijo IA."""
    if valor is None or valor == "":
        return "No disponible"
    return ETIQUETAS_CLINICAS.get(valor, str(valor))


def _decision_texto(valor: str | None) -> str:
    if valor is None or valor == "":
        return "No disponible"
    return ETIQUETAS_DECISION.get(valor, str(valor))


def _estilos() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    comun: dict[str, Any] = {"wordWrap": "CJK", "splitLongWords": 1}
    return {
        "titulo": ParagraphStyle(
            "titulo",
            parent=base["Title"],
            fontName="Helvetica-Bold",
            fontSize=17,
            leading=21,
            textColor=TINTA,
            spaceAfter=1 * mm,
            alignment=0,
        ),
        "subtitulo": ParagraphStyle(
            "subtitulo",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=GRIS,
            spaceAfter=1 * mm,
            **comun,
        ),
        "seccion": ParagraphStyle(
            "seccion",
            parent=base["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            leading=15,
            textColor=ACENTO,
            spaceBefore=4 * mm,
            spaceAfter=2 * mm,
            keepWithNext=1,
        ),
        "subseccion": ParagraphStyle(
            "subseccion",
            parent=base["Heading3"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=TINTA,
            spaceBefore=3 * mm,
            spaceAfter=1.5 * mm,
            keepWithNext=1,
        ),
        "normal": ParagraphStyle(
            "normal",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=13,
            textColor=TINTA,
            **comun,
        ),
        "nota": ParagraphStyle(
            "nota",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=TINTA,
            **comun,
        ),
        "aviso": ParagraphStyle(
            "aviso",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=12,
            textColor=TINTA,
            **comun,
        ),
        "celda": ParagraphStyle(
            "celda",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=TINTA,
            **comun,
        ),
        "celda_encabezado": ParagraphStyle(
            "celda_encabezado",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10.5,
            textColor=TINTA,
            **comun,
        ),
    }


def _parrafo(valor: Any, estilo: ParagraphStyle, vacio: str = "No disponible") -> Paragraph:
    texto = vacio if valor is None or valor == "" else str(valor)
    escapado = escape(texto).replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br/>")
    return Paragraph(escapado, estilo)


def _tabla(
    filas: list[list[Any]],
    anchos: list[float] | None = None,
    *,
    encabezado: bool = True,
    estilos: dict[str, ParagraphStyle] | None = None,
) -> Table:
    """Tabla con celdas Paragraph escapadas, columnas explícitas y cabecera repetible."""
    estilos = estilos or _estilos()
    if not filas:
        filas = [["Sin datos"]]
    columnas = max(len(fila) for fila in filas)
    normalizadas: list[list[Any]] = []
    for indice_fila, fila in enumerate(filas):
        es_encabezado = encabezado and indice_fila == 0
        estilo = estilos["celda_encabezado"] if es_encabezado else estilos["celda"]
        completa = list(fila) + [""] * (columnas - len(fila))
        normalizadas.append(
            [
                celda if isinstance(celda, Paragraph) else _parrafo(celda, estilo)
                for celda in completa
            ]
        )
    if anchos is None or len(anchos) != columnas:
        anchos = [ANCHO_UTIL / columnas] * columnas
    escala = min(1.0, ANCHO_UTIL / sum(anchos))
    anchos = [ancho * escala for ancho in anchos]
    tabla = Table(
        normalizadas,
        colWidths=anchos,
        hAlign="LEFT",
        repeatRows=1 if encabezado else 0,
        splitByRow=1,
    )
    estilo_tabla: list[Any] = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("LINEBELOW", (0, 0), (-1, -2), 0.25, BORDE),
        ("BOX", (0, 0), (-1, -1), 0.4, BORDE),
    ]
    if encabezado:
        estilo_tabla.append(("BACKGROUND", (0, 0), (-1, 0), FONDO_SUAVE))
    tabla.setStyle(TableStyle(estilo_tabla))
    return tabla


def _fecha(valor: datetime) -> str:
    """Fecha explícita en la zona institucional, independiente del TZ del proceso."""
    if valor.tzinfo is None:
        valor = valor.replace(tzinfo=UTC)
    local = valor.astimezone(ZONA_INSTITUCIONAL)
    desfase = local.utcoffset()
    minutos = int(desfase.total_seconds() // 60) if desfase is not None else 0
    signo = "+" if minutos >= 0 else "-"
    horas, resto = divmod(abs(minutos), 60)
    return (
        f"{local.strftime('%Y-%m-%d %H:%M')} "
        f"({ZONA_HORARIA_INSTITUCIONAL}, UTC{signo}{horas:02d}:{resto:02d})"
    )


def _texto(valor: Any, vacio: str = "No disponible") -> str:
    if valor is None or valor == "":
        return vacio
    return str(valor)


def _numero(valor: Any) -> str:
    if isinstance(valor, bool) or not isinstance(valor, (int, float)):
        return _texto(valor)
    redondeado = round(float(valor), 2)
    texto = f"{redondeado:.2f}".rstrip("0").rstrip(".")
    return texto.replace(".", ",")


def _formatear_mapa(
    valor: Any,
    etiquetas: Mapping[str, str] | None = None,
) -> str:
    """Convierte mapas técnicos en texto legible, sin representaciones de Python."""
    if valor is None or valor == "":
        return "No disponible"
    if isinstance(valor, Mapping):
        if not valor:
            return "No disponible"
        partes: list[str] = []
        for clave, item in valor.items():
            nombre = str(clave)
            etiqueta = (etiquetas or {}).get(nombre, nombre.replace("_", " "))
            if isinstance(item, Mapping):
                contenido = _formatear_mapa(item, etiquetas)
            elif isinstance(item, (list, tuple)):
                contenido = "; ".join(
                    _formatear_mapa(elemento, etiquetas)
                    if isinstance(elemento, Mapping)
                    else _numero(elemento)
                    if isinstance(elemento, (int, float)) and not isinstance(elemento, bool)
                    else _texto(elemento)
                    for elemento in item
                )
            elif isinstance(item, (int, float)) and not isinstance(item, bool):
                contenido = _numero(item)
            else:
                contenido = _texto(item)
            partes.append(f"{etiqueta}: {contenido}")
        return "; ".join(partes)
    if isinstance(valor, (list, tuple)):
        return (
            "; ".join(
                _formatear_mapa(elemento, etiquetas)
                if isinstance(elemento, Mapping)
                else _numero(elemento)
                if isinstance(elemento, (int, float)) and not isinstance(elemento, bool)
                else _texto(elemento)
                for elemento in valor
            )
            or "No disponible"
        )
    return _texto(valor)


def _rol_texto(valor: Any) -> str:
    """Traduce roles conocidos para presentación y conserva el código original."""
    if valor is None or valor == "":
        return "Sin rol registrado"
    codigo = str(valor).strip()
    etiqueta = ETIQUETAS_ROL.get(codigo.lower())
    return f"{etiqueta} ({codigo})" if etiqueta else codigo


def _porcentaje(valor: float | None) -> str:
    if valor is None:
        return "No disponible"
    return f"{valor * 100:.1f}".replace(".", ",") + " %"


def _modelo(inferencia: Any) -> tuple[str, str]:
    modelo = getattr(inferencia, "modelo_ia", None)
    if modelo is None:
        return "No disponible", "No disponible"
    return _texto(getattr(modelo, "nombre", None)), _texto(getattr(modelo, "version", None))


def _modelo_texto(inferencia: Any) -> str:
    nombre, version = _modelo(inferencia)
    return f"{nombre} {version}".strip() if nombre != "No disponible" else "No disponible"


def imagen_utilizable(contenido: bytes | None) -> tuple[int, int] | None:
    """Valida bytes y dimensiones de la imagen antes de construir el PDF."""
    if not contenido:
        return None
    try:
        from PIL import Image as PilImage

        with PilImage.open(BytesIO(contenido)) as original:
            ancho, alto = original.size
            if ancho <= 0 or alto <= 0 or ancho * alto > 40_000_000:
                return None
            original.load()
        return int(ancho), int(alto)
    except Exception:
        return None


def _imagen(contenido: bytes | None, estilos: dict[str, ParagraphStyle] | None = None) -> list[Any]:
    """Imagen original ajustada al área disponible, conservando proporción y sin recortes."""
    estilos = estilos or _estilos()
    dimensiones = imagen_utilizable(contenido)
    if dimensiones is None or not contenido:
        return [
            KeepTogether(
                [
                    Paragraph("Imagen analizada", estilos["seccion"]),
                    _parrafo("Imagen no disponible en este informe.", estilos["nota"]),
                ]
            )
        ]
    ancho, alto = dimensiones
    max_ancho, max_alto = 150 * mm, 140 * mm
    escala = min(max_ancho / ancho, max_alto / alto)
    ancho_pt, alto_pt = ancho * escala, alto * escala
    imagen = Image(BytesIO(contenido), width=ancho_pt, height=alto_pt)
    imagen.hAlign = "LEFT"
    bloque = [
        Paragraph(
            "Imagen original analizada (sin recortes, anotaciones ni alteraciones)",
            estilos["seccion"],
        ),
        imagen,
    ]
    try:
        return [KeepTogether(bloque)]
    except Exception:
        return bloque


def _caja_texto(nodulo: Any) -> str:
    valores = [
        getattr(nodulo, "caja_x", None),
        getattr(nodulo, "caja_y", None),
        getattr(nodulo, "caja_w", None),
        getattr(nodulo, "caja_h", None),
    ]
    if any(
        valor is None or isinstance(valor, bool) or not isinstance(valor, (int, float))
        for valor in valores
    ):
        return "No disponible"
    x, y, ancho, alto = valores
    return f"x={_numero(x)}; y={_numero(y)}; ancho={_numero(ancho)}; alto={_numero(alto)}"


def _filas_nodulos(inferencia: Any) -> tuple[list[list[str]], list[list[str]]]:
    filas: list[list[str]] = []
    tecnicas: list[list[str]] = []
    for nodulo in sorted(getattr(inferencia, "nodulos", []) or [], key=lambda n: n.indice):
        filas.append(
            [
                str(nodulo.indice),
                _etiqueta_ia(getattr(nodulo, "clase", None)),
                _porcentaje(getattr(nodulo, "confianza", None)),
                _porcentaje(getattr(nodulo, "probabilidad_benigno", None)),
                _porcentaje(getattr(nodulo, "probabilidad_maligno", None)),
                _caja_texto(nodulo),
            ]
        )
        region = _formatear_mapa(
            getattr(nodulo, "region_analizada", None),
            ETIQUETAS_REGION,
        )
        tecnicas.append(
            [
                f"Nódulo {nodulo.indice}",
                (
                    f"Caja: {_caja_texto(nodulo)}; píxeles de máscara: "
                    f"{_texto(getattr(nodulo, 'pixeles_mascara', None))}; "
                    f"región analizada: {region}"
                ),
            ]
        )
    return filas, tecnicas


def _bloque_conclusion(
    *,
    inferencia: Any,
    decision: Any | None,
    decision_incluida: bool,
    estilos: dict[str, ParagraphStyle],
) -> list[Any]:
    if not decision_incluida:
        return [
            KeepTogether(
                [
                    Paragraph("Conclusión médica", estilos["seccion"]),
                    _parrafo(
                        "Conclusión no incluida: el usuario no dispone de permiso de lectura "
                        "clínica para incluirla en este informe.",
                        estilos["nota"],
                    ),
                ]
            )
        ]
    if decision is None:
        return [
            KeepTogether(
                [
                    Paragraph("Conclusión médica", estilos["seccion"]),
                    _parrafo("Revisión médica pendiente.", estilos["nota"]),
                ]
            )
        ]
    rol = getattr(decision, "rol_efectivo", None)
    corregido = getattr(decision, "resultado_corregido", None)
    filas = [
        ["Decisión sobre el resultado de IA", _decision_texto(getattr(decision, "decision", None))],
        ["Resultado original de IA", _etiqueta_ia(getattr(inferencia, "resultado", None))],
        [
            "Clasificación corregida por el profesional",
            _etiqueta_clinica(corregido) if corregido is not None else "No aplica",
        ],
        ["Fecha de registro", _fecha(decision.creado_en)],
        ["Rol del autor", _rol_texto(rol)],
    ]
    return [
        KeepTogether(
            [
                Paragraph("Conclusión médica", estilos["seccion"]),
                _tabla(
                    filas,
                    anchos=[64 * mm, 110 * mm],
                    encabezado=False,
                    estilos=estilos,
                ),
            ]
        ),
        Paragraph("Observaciones clínicas", estilos["subseccion"]),
        _parrafo(
            getattr(decision, "observaciones", None) or "Sin observaciones registradas.",
            estilos["nota"],
        ),
    ]


def _crear_canvas(*args: Any, **kwargs: Any) -> Canvas:
    kwargs["pageCompression"] = 0
    return Canvas(*args, **kwargs)


def _decorador(
    caso_codigo: str,
    referencia: str,
    titulo_cabecera: str,
) -> Any:
    def decorar(canvas: Any, _documento: Any) -> None:
        canvas.saveState()
        pagina = canvas.getPageNumber()
        if pagina > 1:
            canvas.setFont("Helvetica-Bold", 8)
            canvas.setFillColor(GRIS)
            canvas.drawString(18 * mm, A4[1] - 12 * mm, f"OPTIMUS-THY · {titulo_cabecera}")
            canvas.drawRightString(A4[0] - 18 * mm, A4[1] - 12 * mm, f"Caso {caso_codigo}")
        canvas.setStrokeColor(BORDE)
        canvas.setLineWidth(0.4)
        canvas.line(18 * mm, 15 * mm, A4[0] - 18 * mm, 15 * mm)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(GRIS)
        canvas.drawString(18 * mm, 11 * mm, f"Caso {caso_codigo} · {referencia}")
        canvas.drawRightString(A4[0] - 18 * mm, 11 * mm, f"Página {pagina}")
        canvas.restoreState()

    return decorar


def construir_reporte(
    *,
    paciente_codigo: str,
    caso_codigo: str,
    inferencia: Any,
    usuario: str,
    imagen: bytes | None,
    generado_en: datetime,
    aviso_tirads: bool = False,
    identificador: str | None = None,
    decision: Any | None = None,
    decision_incluida: bool = True,
    imagen_referencia: str | None = None,
    analisis_referencia: str | None = None,
) -> bytes:
    """Arma el PDF individual; devuelve bytes listos para descargar."""
    del usuario  # El descargador no se presenta como autor clínico ni se imprime su correo.
    estilos = _estilos()
    salida = BytesIO()
    referencia = identificador or f"Informe individual · {caso_codigo}"
    documento = SimpleDocTemplate(
        salida,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=20 * mm,
        bottomMargin=22 * mm,
        title=f"Informe de análisis de IA · {caso_codigo}",
        author="OPTIMUS-THY",
        subject="Informe clínico de apoyo de análisis de IA",
    )

    fecha_analisis = _fecha(inferencia.creado_en)
    img_ref = _texto(
        imagen_referencia,
        "Ecografía del caso (referencia no disponible)",
    )
    ana_ref = _texto(
        analisis_referencia,
        f"{fecha_analisis} · {_modelo_texto(inferencia)}",
    )
    if not decision_incluida:
        estado_revision = "Conclusión no verificable para este usuario"
    elif decision is not None:
        estado_revision = "Conclusión médica registrada"
    else:
        estado_revision = "Revisión médica pendiente"

    partes: list[Any] = [
        Paragraph("OPTIMUS-THY", estilos["titulo"]),
        Paragraph(
            "ESPOCH · SOLCA — Sistema de apoyo al diagnóstico de cáncer de tiroides",
            estilos["subtitulo"],
        ),
        Paragraph("Informe de análisis de IA", estilos["seccion"]),
        _tabla(
            [
                ["Paciente", _texto(paciente_codigo)],
                ["Caso", _texto(caso_codigo)],
                ["Ecografía", img_ref],
                ["Análisis", ana_ref],
                ["Fecha del análisis", fecha_analisis],
                ["Generado", _fecha(generado_en)],
                ["Modelo y versión", _modelo_texto(inferencia)],
                ["Estado de revisión médica", estado_revision],
                ["Identificador de contenido", referencia],
            ],
            anchos=[52 * mm, 122 * mm],
            encabezado=False,
            estilos=estilos,
        ),
        Spacer(1, 3 * mm),
        Table(
            [[Paragraph(f"<b>Aviso:</b> {escape(AVISO)}", estilos["aviso"])]],
            colWidths=[ANCHO_UTIL],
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
        partes.extend(
            [
                Spacer(1, 2 * mm),
                _parrafo(AVISO_TIRADS_PENDIENTE, estilos["nota"]),
            ]
        )

    nodulos = list(getattr(inferencia, "nodulos", []) or [])
    puntuacion_global = (
        "No aplica (sin nódulo detectado)"
        if getattr(inferencia, "resultado", None) == "sin_nodulo"
        else _porcentaje(getattr(inferencia, "confianza", None))
    )
    partes.append(
        KeepTogether(
            [
                Paragraph("Resultado de IA", estilos["seccion"]),
                _tabla(
                    [
                        [
                            "Clasificación de IA",
                            _etiqueta_ia(getattr(inferencia, "resultado", None)),
                        ],
                        ["Puntuación de la clase global", puntuacion_global],
                        ["Nódulos detectados", str(len(nodulos))],
                        ["Aclaración de la puntuación", ACLARACION_PUNTUACION],
                    ],
                    anchos=[56 * mm, 118 * mm],
                    encabezado=False,
                    estilos=estilos,
                ),
            ]
        )
    )
    if not nodulos:
        partes.append(Spacer(1, 2 * mm))
        partes.append(_parrafo(ACLARACION_SIN_NODULOS, estilos["nota"]))

    partes.extend(
        _bloque_conclusion(
            inferencia=inferencia,
            decision=decision,
            decision_incluida=decision_incluida,
            estilos=estilos,
        )
    )
    partes.extend(_imagen(imagen, estilos))

    parte_tecnica_nodulos: list[list[str]] = []
    if nodulos:
        filas_nodulos, parte_tecnica_nodulos = _filas_nodulos(inferencia)
        partes.extend(
            [
                Paragraph("Nódulos detectados", estilos["seccion"]),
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

    filas_tecnicas: list[list[str]] = [
        ["Versión del contrato", _texto(getattr(inferencia, "version_contrato", None))],
        ["Huella de modelos", _texto(getattr(inferencia, "huella_modelos", None))],
        ["ID de inferencia", _texto(getattr(inferencia, "id", None))],
        ["ID de imagen", _texto(getattr(inferencia, "imagen_id", None))],
        [
            "Tiempo de cómputo",
            (
                f"{inferencia.tiempo_ms} ms"
                if getattr(inferencia, "tiempo_ms", None) is not None
                else "No disponible"
            ),
        ],
        [
            "Umbrales",
            _formatear_mapa(getattr(inferencia, "umbrales", None), ETIQUETAS_UMBRAL),
        ],
        *parte_tecnica_nodulos,
    ]
    partes.extend(
        [
            Paragraph("Detalles técnicos", estilos["seccion"]),
            _tabla(
                filas_tecnicas,
                anchos=[48 * mm, 126 * mm],
                encabezado=False,
                estilos=estilos,
            ),
            Spacer(1, 2 * mm),
            _parrafo(
                "El identificador de contenido (REP) identifica este informe; la huella "
                "SHA-256 del archivo se entrega en la verificación de descarga y no constituye "
                "una firma digital.",
                estilos["nota"],
            ),
        ]
    )

    documento.build(
        partes,
        onFirstPage=_decorador(caso_codigo, referencia, "Informe de análisis de IA"),
        onLaterPages=_decorador(caso_codigo, referencia, "Informe de análisis de IA"),
        canvasmaker=_crear_canvas,
    )
    return salida.getvalue()
