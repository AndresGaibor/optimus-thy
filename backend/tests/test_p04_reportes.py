"""P04: informes PDF clínicos, consolidado, integridad y verificación."""

from __future__ import annotations

import io
import re
import uuid
from datetime import UTC, datetime
from types import SimpleNamespace

import fitz
from fastapi.testclient import TestClient
from PIL import Image

from app.models.auditoria import Auditoria
from app.models.imagenes import DecisionMedica
from app.models.usuarios import Usuario
from app.reportes.consolidado import construir_consolidado
from app.reportes.inferencia import construir_reporte
from tests import test_reportes as base

pytest_plugins = ("tests.test_reportes",)


def _imagen(ancho: int, alto: int) -> bytes:
    salida = io.BytesIO()
    Image.new("RGB", (ancho, alto), "white").save(salida, format="PNG")
    return salida.getvalue()


def _inferencia(
    *,
    resultado: str = "benigno",
    confianza: float | None = 0.9,
    nodulos: int = 1,
    modelo: str = "Swin",
):
    nodos = [
        SimpleNamespace(
            indice=indice,
            clase=resultado if resultado != "sin_nodulo" else "benigno",
            confianza=0.8,
            probabilidad_benigno=0.8,
            probabilidad_maligno=0.2,
            caja_x=float(indice),
            caja_y=2.0,
            caja_w=3.0,
            caja_h=4.0,
            region_analizada={"x": 1},
            pixeles_mascara=10,
        )
        for indice in range(1, nodulos + 1)
    ]
    return SimpleNamespace(
        id=uuid.uuid4(),
        imagen_id=uuid.uuid4(),
        creado_en=datetime(2026, 12, 15, 15, 30, tzinfo=UTC),
        resultado=resultado,
        confianza=confianza,
        tiempo_ms=1234,
        version_contrato="p04",
        huella_modelos="a" * 64,
        umbrales={"max_nodulos": 3},
        modelo_ia=SimpleNamespace(nombre=modelo, version="1.0"),
        nodulos=nodos,
    )


def test_pdf_individual_vertical_horizontal_corrupto_y_largo() -> None:
    for ancho, alto in ((100, 400), (400, 100), (100, 100)):
        pdf = construir_reporte(
            paciente_codigo="PAC-0001",
            caso_codigo="CASO-0001",
            inferencia=_inferencia(nodulos=2),
            usuario="descargador@example.test",
            imagen=_imagen(ancho, alto),
            generado_en=datetime(2026, 12, 15, 16, 0, tzinfo=UTC),
            aviso_tirads=True,
            identificador="REP-0123456789ab",
            decision=SimpleNamespace(
                decision="corrige",
                resultado_corregido="benigno",
                observaciones="Nota clínica <&> con µ y ñ. " * 80 + "\n" + "x" * 400,
                creado_en=datetime(2026, 12, 15, 15, 45, tzinfo=UTC),
                rol_efectivo="doctor",
            ),
            imagen_referencia="Ecografía 1 de 1 · registrada el 2026-12-15",
            analisis_referencia="Análisis 1 de 1 · 2026-12-15",
        )
        assert pdf.startswith(b"%PDF")
        with fitz.open(stream=pdf, filetype="pdf") as documento:
            textos = [pagina.get_text() for pagina in documento]
            assert textos
            assert all(texto.strip() for texto in textos)
            assert all("Caso CASO-0001" in texto for texto in textos)
            assert all("Página" in texto for texto in textos)
            assert len(textos) >= 2
            for pagina in documento:
                for palabra in pagina.get_text("words"):
                    assert -1 <= palabra[0] <= pagina.rect.width + 1
                    assert -1 <= palabra[1] <= pagina.rect.height + 1
                    assert -1 <= palabra[2] <= pagina.rect.width + 1
                    assert -1 <= palabra[3] <= pagina.rect.height + 1
            info_imagenes = [imagen for pagina in documento for imagen in pagina.get_image_info()]
            assert info_imagenes
            caja = info_imagenes[0]["bbox"]
            ancho_pdf = caja[2] - caja[0]
            alto_pdf = caja[3] - caja[1]
            assert abs((ancho_pdf / alto_pdf) - (ancho / alto)) < 0.05
            completo = "\n".join(textos)
            assert "La salida de IA no constituye un diagnóstico" in completo
            assert "P03-B19" in completo
            assert "Corrijo la clasificación" in completo
            assert "ia: benigno" in completo.lower()
            assert "microscopía" not in completo  # no glyphs inventados
            assert "µ" in completo or "ñ" in completo
            assert "descargador@example.test" not in completo

    corrupto = construir_reporte(
        paciente_codigo="PAC-0001",
        caso_codigo="CASO-0001",
        inferencia=_inferencia(resultado="sin_nodulo", confianza=None, nodulos=0),
        usuario="u@example.test",
        imagen=b"no es una imagen",
        generado_en=datetime(2026, 12, 15, 16, 0, tzinfo=UTC),
        identificador="REP-aaaaaaaaaaaa",
    )
    with fitz.open(stream=corrupto, filetype="pdf") as documento:
        texto = "\n".join(pagina.get_text() for pagina in documento)
        assert "Imagen no disponible en este informe" in texto
        assert "No aplica (sin nódulo detectado)" in texto
        assert "Esto no confirma ausencia de enfermedad" in texto


def test_p04_1_formateadores_separan_ia_clinica_y_tecnica() -> None:
    from app.reportes.inferencia import (
        ETIQUETAS_REGION,
        ETIQUETAS_UMBRAL,
        _caja_texto,
        _etiqueta_clinica,
        _etiqueta_ia,
        _formatear_mapa,
        _rol_texto,
    )

    assert _etiqueta_ia("benigno") == "IA: benigno"
    assert _etiqueta_clinica("benigno") == "Benigno"
    assert _etiqueta_clinica("maligno") == "Maligno"
    assert _etiqueta_clinica("sin_nodulo") == "Sin nódulo detectado"
    assert "IA:" not in _etiqueta_clinica("maligno")
    assert _rol_texto("doctor") == "Médico (doctor)"
    assert _rol_texto("admin") == "Administrador (admin)"
    assert _rol_texto("rol_futuro") == "rol_futuro"
    assert _rol_texto(None) == "Sin rol registrado"
    umbrales = _formatear_mapa({"max_nodulos": 3, "benigno": 0.5}, ETIQUETAS_UMBRAL)
    assert umbrales == "Máximo de nódulos: 3; Umbral benigno: 0,5"
    region = _formatear_mapa(
        {"xmin": 1, "ymin": 2, "xmax": 3.5, "ymax": 4},
        ETIQUETAS_REGION,
    )
    assert region == "x mínima: 1; y mínima: 2; x máxima: 3,5; y máxima: 4"
    assert "{" not in umbrales and "'" not in umbrales
    assert "{" not in region and "'" not in region
    nodulo = SimpleNamespace(caja_x=16.0, caja_y=20.0, caja_w=42.0, caja_h=36.0)
    assert _caja_texto(nodulo) == "x=16; y=20; ancho=42; alto=36"


def test_p04_1_pdf_individual_prioriza_resultado_y_conclusion_y_formatea_tecnica() -> None:
    inferencia = _inferencia(resultado="maligno", confianza=0.82, nodulos=1)
    inferencia.umbrales = {"max_nodulos": 3, "benigno": 0.5}
    inferencia.nodulos[0].region_analizada = {"xmin": 1, "ymin": 2, "xmax": 4, "ymax": 6}
    decision = SimpleNamespace(
        decision="corrige",
        resultado_corregido="benigno",
        observaciones="Conclusión clínica sintética breve.",
        creado_en=datetime(2026, 12, 15, 15, 45, tzinfo=UTC),
        rol_efectivo="doctor",
    )
    pdf = construir_reporte(
        paciente_codigo="PAC-0001",
        caso_codigo="CASO-0001",
        inferencia=inferencia,
        usuario="u@example.test",
        imagen=_imagen(100, 100),
        generado_en=datetime(2026, 12, 15, 16, 0, tzinfo=UTC),
        identificador="REP-0123456789ab",
        decision=decision,
        decision_incluida=True,
        imagen_referencia="Ecografía 1 de 1",
        analisis_referencia="Análisis 1 de 1",
    )
    with fitz.open(stream=pdf, filetype="pdf") as documento:
        textos = [pagina.get_text() for pagina in documento]
        primero = textos[0]
        assert "Paciente" in primero
        assert "Resultado de IA" in primero
        assert "Conclusión médica" in primero
        assert primero.index("Paciente") < primero.index("Resultado de IA")
        assert primero.index("Resultado de IA") < primero.rindex("Conclusión médica")
        completo = "\n".join(textos)
        assert "Médico (doctor)" in completo
        assert "IA: maligno" in completo
        assert "Benigno" in completo
        assert "IA: benigno" not in completo
        assert completo.rindex("Conclusión médica") < completo.index("Imagen original analizada")
        assert completo.index("Imagen original analizada") < completo.rindex("Nódulos detectados")
        assert completo.rindex("Nódulos detectados") < completo.index("Detalles técnicos")
        assert "Máximo de nódulos: 3; Umbral benigno: 0,5" in completo
        assert "x mínima: 1" in completo
        assert "Caja: x=1; y=2; ancho=3; alto=4" in completo
        assert "'max_nodulos'" not in completo
        assert "{'x':" not in completo
        assert "identificador de contenido" in completo
        assert "firma digital" in completo


def test_fecha_pdf_usa_zona_institucional_explicita() -> None:
    from app.reportes.inferencia import _fecha

    texto = _fecha(datetime(2026, 1, 1, 2, 0, tzinfo=UTC))
    assert "2025-12-31 21:00" in texto
    assert "America/Guayaquil, UTC-05:00" in texto


def test_pdf_individual_repite_cabecera_muchos_nodulos_y_no_afirma_sin_nodulos() -> None:
    pdf = construir_reporte(
        paciente_codigo="PAC-0001",
        caso_codigo="CASO-0001",
        inferencia=_inferencia(resultado="maligno", nodulos=35, modelo="Modelo " * 40),
        usuario="u@example.test",
        imagen=None,
        generado_en=datetime(2026, 12, 15, 16, 0, tzinfo=UTC),
        identificador="REP-0123456789ab",
    )
    with fitz.open(stream=pdf, filetype="pdf") as documento:
        textos = [pagina.get_text() for pagina in documento]
        assert len(textos) >= 2
        assert all(texto.strip() for texto in textos)
        assert all("Caso CASO-0001" in texto for texto in textos)
        completo = "\n".join(textos)
        assert "La IA no detectó nódulos" not in completo
        normalizado = re.sub(r"\s+", " ", completo).lower()
        assert "puntuación de detección" in normalizado
        assert (
            sum(
                "puntuación de detección" in re.sub(r"\s+", " ", texto).lower()
                for texto in textos[1:]
            )
            >= 1
        )


def test_pdf_consolidado_sin_pagebreak_forzado_y_conclusiones_autorizadas() -> None:
    inferencias = [_inferencia(nodulos=1) for _ in range(3)]
    for posicion, inferencia in enumerate(inferencias):
        inferencia.creado_en = datetime(2026, 12, 15, 15, posicion, tzinfo=UTC)
    decisiones = {
        inferencias[0].id: SimpleNamespace(
            decision="corrige",
            resultado_corregido="maligno",
            observaciones="Conclusión sintética autorizada.",
            creado_en=datetime(2026, 12, 15, 16, 0, tzinfo=UTC),
            rol_efectivo="doctor",
        )
    }
    pdf = construir_consolidado(
        paciente_codigo="PAC-0001",
        caso_codigo="CASO-0001",
        inferencias=inferencias,
        usuario="u@example.test",
        generado_en=datetime(2026, 12, 15, 16, 0, tzinfo=UTC),
        identificador="REP-abcdef123456",
        decisiones=decisiones,
        decisiones_no_incluidas=set(),
        imagenes_referencia={item.id: "Ecografía 1 de 1" for item in inferencias},
        analisis_referencias={
            item.id: f"Análisis {indice} de 3" for indice, item in enumerate(inferencias, 1)
        },
    )
    with fitz.open(stream=pdf, filetype="pdf") as documento:
        textos = [pagina.get_text() for pagina in documento]
        # Tres análisis compactos no deben ocupar cuatro páginas casi vacías.
        assert documento.page_count <= 3
        assert all(texto.strip() for texto in textos)
        assert all("CASO-0001" in texto and "REP-abcdef123456" in texto for texto in textos)
        completo = "\n".join(textos)
        assert "Resumen de los análisis del caso" in completo
        assert "Conclusión médica registrada" in completo
        assert "Revisión médica pendiente" in completo
        assert "Conclusión sintética autorizada." in completo
        assert "Médico (doctor)" in completo
        assert "IA: benigno" in completo
        assert "Maligno" in completo
        assert "IA: maligno" not in completo
        assert "America/Guayaquil" in completo
        assert "UTC-05:00" in completo
        assert "Imagen analizada" not in completo
        assert "no incorpora imágenes" in completo.lower()


def test_api_individual_no_store_huella_individual_y_verificacion(
    client: TestClient, mundo: dict, db_session, almacen
) -> None:
    base._entrar(client, mundo["medico"])
    caso_id = base._caso(client)
    inferencia = base._inferencia(db_session, caso_id)
    db_session.add(
        DecisionMedica(
            inferencia_id=inferencia.id,
            usuario_id=db_session.query(Usuario).filter(Usuario.email == mundo["medico"]).one().id,
            decision="corrige",
            resultado_corregido="maligno",
            observaciones="Observación clínica sintética autorizada.",
            rol_efectivo="doctor",
        )
    )
    db_session.commit()
    almacen.objetos["casos/prueba/imagenes/eco.png"] = _imagen(128, 128)

    respuesta = client.get(f"/casos/{caso_id}/inferencias/{inferencia.id}/reporte.pdf")
    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.headers["content-type"] == "application/pdf"
    assert respuesta.headers["cache-control"] == "no-store"
    assert respuesta.headers["pragma"] == "no-cache"
    huella = respuesta.headers["X-Reporte-Huella"]
    identificador = respuesta.headers["X-Reporte-Identificador"]
    assert len(huella) == 64
    assert identificador.startswith("REP-")
    assert identificador in respuesta.headers["content-disposition"]
    evento = (
        db_session.query(Auditoria)
        .filter(Auditoria.detalles.op("->>")("report_sha256") == huella)
        .one()
    )
    assert evento.detalles["report_kind"] == "individual"
    assert evento.detalles["template_version"] == "p04-1"
    assert evento.detalles["case_id"] == caso_id
    assert evento.detalles["resource_count"] == 1
    assert "observaciones" not in str(evento.detalles)
    with fitz.open(stream=respuesta.content, filetype="pdf") as documento:
        texto = "\n".join(pagina.get_text() for pagina in documento)
    assert "Conclusión médica registrada" in texto
    assert "Observación clínica sintética autorizada." in texto
    assert "benigno" in texto.lower()

    exacta = client.get(f"/reportes/{huella}")
    assert exacta.status_code == 200
    assert exacta.json()["integridad_archivo_verificada"] is True
    assert exacta.json()["tipo_verificacion"] == "huella_exacta"
    assert exacta.json()["caso_codigo"].startswith("CASO-")
    assert exacta.json()["huellas_archivo"] == [huella]

    por_contenido = client.get(f"/reportes/{identificador}")
    assert por_contenido.status_code == 200
    assert por_contenido.json()["integridad_archivo_verificada"] is False
    assert por_contenido.json()["tipo_verificacion"] == "identificador_contenido"
    assert por_contenido.json()["content_sha256"][:12] == identificador.removeprefix("REP-")

    alterada = ("0" if huella[0] != "0" else "1") + huella[1:]
    assert client.get(f"/reportes/{alterada}").status_code == 404
