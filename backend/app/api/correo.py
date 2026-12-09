"""Configuración del correo saliente y sus plantillas (ajustes del sistema)."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule
from app.audit.http import registrar
from app.auth.deps import SesionActual, requiere_permiso
from app.correo.servicio import (
    ASUNTO_RECUPERACION,
    CAMPOS_RECUPERACION,
    PLANTILLA_RECUPERACION,
    VARIABLES,
    CorreoNoConfigurado,
    EnvioError,
    campos_validos,
    contexto_ejemplo,
    contexto_prueba,
    enviar,
    html_desde_campos,
    plantilla,
    render,
    variables_no_permitidas,
)
from app.db import session_dep
from app.models.correo import CLAVE_RECUPERACION, SEGURIDADES, ConfiguracionCorreo, PlantillaCorreo
from app.security.encryption import get_cipher

router = APIRouter(tags=["correo"])

_CORREO = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

Configuracion = Annotated[SesionActual, Depends(requiere_permiso("ajustes.gestionar"))]

PRESET = ConfiguracionCorreo(
    id=1,
    host="smtp.gmail.com",
    puerto=587,
    seguridad="starttls",
    usuario="",
    remitente="",
    remitente_nombre="OPTIMUS-THY",
    activo=False,
)


class ConfiguracionOut(BaseModel):
    host: str
    puerto: int
    seguridad: Literal["starttls", "ssl"]
    usuario: str
    remitente: str
    remitente_nombre: str | None
    activo: bool
    tiene_password: bool
    ultima_prueba_en: datetime | None
    ultima_prueba_ok: bool | None


class ConfiguracionIn(BaseModel):
    host: str = Field(min_length=1, max_length=255)
    puerto: int = Field(ge=1, le=65535)
    seguridad: Literal["starttls", "ssl"]
    usuario: str = Field(min_length=1, max_length=255)
    remitente: str = Field(min_length=3, max_length=255)
    remitente_nombre: str | None = Field(default=None, max_length=120)
    activo: bool = True
    password: str | None = Field(default=None, max_length=128)


class PlantillaOut(BaseModel):
    clave: str
    asunto: str
    html: str
    modo: Literal["visual", "html"]
    campos: dict[str, str]
    variables: list[str]
    de_fabrica: bool


class PlantillaIn(BaseModel):
    asunto: str = Field(min_length=1, max_length=200)
    modo: Literal["visual", "html"] = "html"
    campos: dict[str, str] | None = None
    html: str | None = Field(default=None, max_length=20000)


class PrevisualizacionOut(BaseModel):
    asunto: str
    html: str


class PruebaOut(BaseModel):
    destinatario: str


def _error(code: str, message: str, status_code: int) -> JSONResponse:
    return JSONResponse(
        status_code=status_code, content={"error": {"code": code, "message": message}}
    )


def _salida(fila: ConfiguracionCorreo | None) -> ConfiguracionOut:
    origen = fila or PRESET
    return ConfiguracionOut(
        host=origen.host,
        puerto=origen.puerto,
        seguridad=origen.seguridad,  # type: ignore[arg-type]
        usuario=origen.usuario,
        remitente=origen.remitente,
        remitente_nombre=origen.remitente_nombre,
        activo=origen.activo,
        tiene_password=fila is not None and fila.password_cifrado is not None,
        ultima_prueba_en=origen.ultima_prueba_en,
        ultima_prueba_ok=origen.ultima_prueba_ok,
    )


def _componer(body: PlantillaIn) -> tuple[str, str, dict[str, str] | None] | JSONResponse:
    """Asunto, HTML efectivo y campos del formulario, ya validados."""
    campos: dict[str, str] | None = None
    if body.modo == "visual":
        campos = campos_validos(body.campos)
        if campos is None:
            return _error(
                "campos_incompletos",
                "El encabezado, el mensaje y el texto del botón son obligatorios.",
                422,
            )
        html = html_desde_campos(campos)
    else:
        if not body.html or not body.html.strip():
            return _error("html_requerido", "Escribe el contenido HTML de la plantilla.", 422)
        html = body.html
    desconocidas = variables_no_permitidas(body.asunto) | variables_no_permitidas(html)
    if desconocidas:
        return _error(
            "variable_desconocida",
            f"Variables no admitidas: {', '.join(sorted(desconocidas))}.",
            422,
        )
    return body.asunto.strip(), html, campos


def _salida_plantilla(fila: PlantillaCorreo, guardada: bool) -> PlantillaOut:
    return PlantillaOut(
        clave=fila.clave,
        asunto=fila.asunto,
        html=fila.html,
        modo=fila.modo or "visual",  # type: ignore[arg-type]
        campos=fila.campos or CAMPOS_RECUPERACION,
        variables=sorted(VARIABLES),
        de_fabrica=not guardada,
    )


@router.get("/configuracion-correo", response_model=ConfiguracionOut)
def leer_configuracion(
    _actual: Configuracion, db: Annotated[Session, Depends(session_dep)]
) -> ConfiguracionOut:
    """Devuelve el servidor configurado; nunca la contraseña."""
    return _salida(db.get(ConfiguracionCorreo, 1))


@router.put("/configuracion-correo", response_model=ConfiguracionOut)
def guardar_configuracion(
    request: Request,
    body: ConfiguracionIn,
    actual: Configuracion,
    db: Annotated[Session, Depends(session_dep)],
) -> ConfiguracionOut | JSONResponse:
    if body.seguridad not in SEGURIDADES:  # pragma: no cover - lo fija el tipo
        return _error("seguridad_invalida", "Forma de cifrado no admitida.", 422)
    if not _CORREO.match(body.remitente):
        return _error("remitente_invalido", "El remitente no es un correo válido.", 422)
    previa = db.get(ConfiguracionCorreo, 1)
    if body.activo and not body.password and (previa is None or previa.password_cifrado is None):
        return _error(
            "password_requerida",
            "Para activar el correo hace falta la contraseña del servidor.",
            422,
        )

    nombre_remitente = body.remitente_nombre.strip() if body.remitente_nombre else None
    activo_antes = bool(previa.activo) if previa is not None else None
    cambios: list[str] = []
    if previa is None or previa.host != body.host.strip():
        cambios.append("host")
    if previa is None or previa.puerto != body.puerto:
        cambios.append("puerto")
    if previa is None or previa.seguridad != body.seguridad:
        cambios.append("seguridad")
    if previa is None or previa.usuario != body.usuario.strip():
        cambios.append("usuario")
    if previa is None or previa.remitente != body.remitente.strip():
        cambios.append("remitente")
    if previa is None or previa.remitente_nombre != nombre_remitente:
        cambios.append("remitente_nombre")
    if previa is None or bool(previa.activo) != bool(body.activo):
        cambios.append("activo")
    if body.password:
        cambios.append("password")

    fila = previa or ConfiguracionCorreo(id=1)
    fila.host = body.host.strip()
    fila.puerto = body.puerto
    fila.seguridad = body.seguridad
    fila.usuario = body.usuario.strip()
    fila.remitente = body.remitente.strip()
    fila.remitente_nombre = nombre_remitente
    fila.activo = body.activo
    if body.password:
        fila.password_cifrado = get_cipher().encrypt(body.password)
    fila.actualizado_en = datetime.now(UTC)
    fila.actualizado_por = actual.usuario.id
    db.add(fila)
    db.commit()
    db.refresh(fila)
    detalles: dict[str, str | int] = {
        "setting_key": "smtp",
        "to_status": "activo" if fila.activo else "inactivo",
    }
    if activo_antes is not None and activo_antes != bool(fila.activo):
        detalles["from_status"] = "activo" if activo_antes else "inactivo"
    if cambios:
        detalles["changed_fields"] = "+".join(cambios)
    registrar(
        db,
        request,
        AuditAction.SETTINGS_CHANGE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        detalles=detalles,
    )
    return _salida(fila)


def _registrar_prueba(db: Session, ok: bool) -> None:
    """Guarda el resultado de la última prueba, si hay configuración guardada."""
    fila = db.get(ConfiguracionCorreo, 1)
    if fila is None:
        return
    fila.ultima_prueba_en = datetime.now(UTC)
    fila.ultima_prueba_ok = ok
    db.commit()


@router.post("/configuracion-correo/probar", response_model=PruebaOut)
def probar_configuracion(
    actual: Configuracion, db: Annotated[Session, Depends(session_dep)]
) -> PruebaOut | JSONResponse:
    """Envía a la cuenta del administrador la plantilla vigente, con su diseño."""
    destino = actual.usuario.email
    fila = plantilla(db, CLAVE_RECUPERACION)
    contexto = contexto_prueba(actual.usuario.nombre or destino.split("@")[0])
    try:
        enviar(
            db,
            destinatario=destino,
            asunto=render(fila.asunto, contexto) if fila else "Prueba de correo de OPTIMUS-THY",
            html=(
                render(fila.html, contexto)
                if fila
                else (
                    "<p>Si ves este mensaje, el servidor de correo está "
                    "configurado correctamente.</p>"
                )
            ),
        )
    except CorreoNoConfigurado as exc:
        return _error("correo_no_configurado", str(exc), status.HTTP_409_CONFLICT)
    except EnvioError as exc:
        _registrar_prueba(db, ok=False)
        return _error("envio_fallido", str(exc), status.HTTP_502_BAD_GATEWAY)
    _registrar_prueba(db, ok=True)
    return PruebaOut(destinatario=destino)


def _clave_valida(clave: str) -> bool:
    return clave == CLAVE_RECUPERACION


@router.get("/plantillas-correo/{clave}", response_model=PlantillaOut)
def leer_plantilla(
    clave: str, _actual: Configuracion, db: Annotated[Session, Depends(session_dep)]
) -> PlantillaOut | JSONResponse:
    if not _clave_valida(clave):
        return _error("plantilla_desconocida", "No existe esa plantilla.", 404)
    fila = plantilla(db, clave)
    if fila is None:  # pragma: no cover - la de fábrica siempre existe
        return _error("plantilla_desconocida", "No existe esa plantilla.", 404)
    return _salida_plantilla(fila, guardada=db.get(PlantillaCorreo, clave) is not None)


@router.post("/plantillas-correo/{clave}/preview", response_model=PrevisualizacionOut)
def previsualizar_plantilla(
    clave: str, body: PlantillaIn, _actual: Configuracion
) -> PrevisualizacionOut | JSONResponse:
    """Muestra el correo como llegará, con datos sintéticos; no guarda ni envía."""
    if not _clave_valida(clave):
        return _error("plantilla_desconocida", "No existe esa plantilla.", 404)
    compuesto = _componer(body)
    if isinstance(compuesto, JSONResponse):
        return compuesto
    asunto, html, _campos = compuesto
    contexto = contexto_ejemplo()
    return PrevisualizacionOut(asunto=render(asunto, contexto), html=render(html, contexto))


@router.put("/plantillas-correo/{clave}", response_model=PlantillaOut)
def guardar_plantilla(
    request: Request,
    clave: str,
    body: PlantillaIn,
    actual: Configuracion,
    db: Annotated[Session, Depends(session_dep)],
) -> PlantillaOut | JSONResponse:
    if not _clave_valida(clave):
        return _error("plantilla_desconocida", "No existe esa plantilla.", 404)
    compuesto = _componer(body)
    if isinstance(compuesto, JSONResponse):
        return compuesto
    asunto, html, campos = compuesto
    fila = db.get(PlantillaCorreo, clave) or PlantillaCorreo(clave=clave)
    fila.asunto = asunto
    fila.html = html
    fila.modo = body.modo
    fila.campos = campos
    fila.actualizado_en = datetime.now(UTC)
    fila.actualizado_por = actual.usuario.id
    db.add(fila)
    db.commit()
    db.refresh(fila)
    registrar(
        db,
        request,
        AuditAction.SETTINGS_CHANGE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        detalles={
            "setting_key": f"plantilla_{clave}",
            "changed_fields": "asunto+html+modo+campos",
        },
    )
    return _salida_plantilla(fila, guardada=True)


@router.post("/plantillas-correo/{clave}/restaurar", response_model=PlantillaOut)
def restaurar_plantilla(
    request: Request,
    clave: str,
    actual: Configuracion,
    db: Annotated[Session, Depends(session_dep)],
) -> PlantillaOut | JSONResponse:
    """Vuelve a la plantilla de fábrica borrando la guardada."""
    if not _clave_valida(clave):
        return _error("plantilla_desconocida", "No existe esa plantilla.", 404)
    fila = db.get(PlantillaCorreo, clave)
    if fila is not None:
        db.delete(fila)
        db.commit()
    registrar(
        db,
        request,
        AuditAction.SETTINGS_CHANGE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        detalles={
            "setting_key": f"plantilla_{clave}",
            "from_status": "guardada",
            "to_status": "fabrica",
        },
    )
    fabrica = PlantillaCorreo(
        clave=clave,
        asunto=ASUNTO_RECUPERACION,
        html=PLANTILLA_RECUPERACION,
        modo="visual",
        campos=dict(CAMPOS_RECUPERACION),
    )
    return _salida_plantilla(fabrica, guardada=False)
