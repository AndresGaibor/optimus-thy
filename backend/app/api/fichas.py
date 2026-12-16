"""Edición versionada, historial y cierre de la ficha clínica."""

from __future__ import annotations

import re
import unicodedata
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import registrar
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.models.fichas import Caso, FichaClinica, FichaVersion
from app.models.usuarios import Usuario

router = APIRouter(tags=["fichas"])

#: Valores admitidos de TI-RADS y de Bethesda (HU-041).
TIRADS_ADMITIDOS: tuple[str, ...] = ("TR1", "TR2", "TR3", "TR4", "TR5")
BETHESDA_ADMITIDOS: tuple[str, ...] = ("I", "II", "III", "IV", "V", "VI")

#: Variables demográficas (RF-CLI-01).
SEXOS_ADMITIDOS: tuple[str, ...] = ("femenino", "masculino", "intersexual", "no_especificado")

#: Características ecográficas ACR TI-RADS.
COMPOSICIONES_ADMITIDAS: tuple[str, ...] = ("quistico", "esponjiforme", "mixto", "solido")
ECOGENICIDADES_ADMITIDAS: tuple[str, ...] = (
    "anecoico",
    "hiperecoico",
    "isoecoico",
    "hipoecoico",
    "muy_hipoecoico",
)
FORMAS_ADMITIDAS: tuple[str, ...] = ("mas_ancha_que_alta", "mas_alta_que_ancha")
MARGENES_ADMITIDOS: tuple[str, ...] = (
    "lisos",
    "mal_definidos",
    "lobulados",
    "irregulares",
    "extension_extratiroidea",
)
FOCOS_ADMITIDOS: tuple[str, ...] = (
    "ninguno",
    "puntiformes",
    "macrocalcificaciones",
    "calcificaciones_perifericas",
)

#: Características de las que depende el puntaje TI-RADS derivado.
CAMPOS_TIRADS: tuple[str, ...] = (
    "composicion_nodulo",
    "ecogenicidad",
    "forma_nodulo",
    "margenes_nodulo",
    "focos_ecogenicos",
)

#: Resultado diagnóstico de referencia y estado de malignidad del nódulo.
HISTOPATOLOGICOS_ADMITIDOS: tuple[str, ...] = ("benigno", "maligno", "no_concluyente")
ESTADOS_MALIGNIDAD: tuple[str, ...] = ("benigno", "maligno")

#: Puntos ACR TI-RADS por característica; los focos no se suman entre sí.
PUNTOS_COMPOSICION: dict[str, int] = {
    "quistico": 0,
    "esponjiforme": 0,
    "mixto": 1,
    "solido": 2,
}
PUNTOS_ECOGENICIDAD: dict[str, int] = {
    "anecoico": 0,
    "hiperecoico": 1,
    "isoecoico": 1,
    "hipoecoico": 2,
    "muy_hipoecoico": 3,
}
PUNTOS_FORMA: dict[str, int] = {"mas_ancha_que_alta": 0, "mas_alta_que_ancha": 3}
PUNTOS_MARGENES: dict[str, int] = {
    "lisos": 0,
    "mal_definidos": 0,
    "lobulados": 2,
    "irregulares": 2,
    "extension_extratiroidea": 3,
}
PUNTOS_FOCOS: dict[str, int] = {
    "ninguno": 0,
    "macrocalcificaciones": 2,
    "calcificaciones_perifericas": 2,
    "puntiformes": 3,
}

#: Campos que puede registrar o corregir un usuario en la ficha.
CAMPOS_EDITABLES = (
    "tsh",
    "tsh_unidad",
    "tsh_fecha",
    "t3",
    "t3_unidad",
    "t3_fecha",
    "t4",
    "t4_unidad",
    "t4_fecha",
    "tamano_nodulo_mm",
    "lateralidad",
    "sexo",
    "antecedente_familiar_cancer_tiroideo",
    "composicion_nodulo",
    "ecogenicidad",
    "forma_nodulo",
    "margenes_nodulo",
    "focos_ecogenicos",
    "tirads",
    "bethesda",
    "resultado_histopatologico",
    "estado_malignidad",
    "cie10",
    "tipo_diagnostico",
    "tipo_consulta",
)

#: Campos del snapshot de versión: los editables más los derivados.
CAMPOS_DE_FICHA = (*CAMPOS_EDITABLES, "edad_anios", "tirads_puntaje")


class FichaCambio(BaseModel):
    """Campos que puede registrar o corregir un usuario en la ficha."""

    model_config = ConfigDict(extra="forbid")

    tsh: Decimal | None = None
    tsh_unidad: str | None = None
    tsh_fecha: date | None = None
    t3: Decimal | None = None
    t3_unidad: str | None = None
    t3_fecha: date | None = None
    t4: Decimal | None = None
    t4_unidad: str | None = None
    t4_fecha: date | None = None
    tamano_nodulo_mm: Decimal | None = None
    lateralidad: str | None = None
    tirads: str | None = None
    bethesda: str | None = None
    cie10: str | None = None
    tipo_diagnostico: str | None = None
    tipo_consulta: str | None = None
    sexo: str | None = None
    antecedente_familiar_cancer_tiroideo: bool | None = None
    composicion_nodulo: str | None = None
    ecogenicidad: str | None = None
    forma_nodulo: str | None = None
    margenes_nodulo: str | None = None
    focos_ecogenicos: list[str] | None = None
    resultado_histopatologico: str | None = None
    estado_malignidad: str | None = None
    version_esperada: int | None = None


class FichaOut(BaseModel):
    """Valores guardados de la ficha, con la edad y el puntaje derivados."""

    caso_id: uuid.UUID
    tsh: Decimal | None
    tsh_unidad: str | None
    tsh_fecha: date | None
    t3: Decimal | None
    t3_unidad: str | None
    t3_fecha: date | None
    t4: Decimal | None
    t4_unidad: str | None
    t4_fecha: date | None
    tamano_nodulo_mm: Decimal | None
    lateralidad: str | None
    edad_anios: int | None
    sexo: str | None
    antecedente_familiar_cancer_tiroideo: bool | None
    composicion_nodulo: str | None
    ecogenicidad: str | None
    forma_nodulo: str | None
    margenes_nodulo: str | None
    focos_ecogenicos: list[str] | None
    tirads_puntaje: int | None
    tirads: str | None
    bethesda: str | None
    resultado_histopatologico: str | None
    estado_malignidad: str | None
    cie10: str | None
    tipo_diagnostico: str | None
    tipo_consulta: str | None


class FichaEstadoOut(BaseModel):
    caso_id: uuid.UUID
    registrada: bool
    version_actual: int = 0
    cerrada_en: datetime | None
    cerrada_por_id: uuid.UUID | None
    cerrada_por_nombre: str | None
    ficha: FichaOut | None


class VersionFichaOut(BaseModel):
    version: int
    creado_en: datetime
    autor_id: uuid.UUID | None
    autor_nombre: str | None
    campos_cambiados: list[str]
    antes: dict[str, str | None] | None
    despues: dict[str, str | None]


class HistorialFichaOut(BaseModel):
    items: list[VersionFichaOut]


def _error(request: Request, codigo: int, clave: str, mensaje: str) -> JSONResponse:
    return JSONResponse(
        status_code=codigo,
        content={
            "error": {"code": clave, "message": mensaje},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _buscar_caso(
    db: Session,
    caso_id: uuid.UUID,
    institucion_id: uuid.UUID,
    *,
    bloquear: bool = False,
) -> Caso | None:
    consulta = db.query(Caso).filter(
        Caso.id == caso_id,
        Caso.institucion_id == institucion_id,
    )
    if bloquear:
        consulta = consulta.with_for_update()
    return consulta.first()


def _texto(valor: object) -> str | None:
    if valor is None:
        return None
    if isinstance(valor, bool):
        return "Sí" if valor else "No"
    if isinstance(valor, list):
        return ", ".join(str(item) for item in valor) if valor else None
    if isinstance(valor, date):
        return valor.isoformat()
    return str(valor)


def _normalizar(texto: str) -> str:
    sin_acentos = "".join(
        letra for letra in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(letra)
    )
    return re.sub(r"[\s-]+", "_", sin_acentos.strip().lower())


def _opcion_admitida(
    valor: object,
    *,
    campo: str,
    admitidos: tuple[str, ...],
    alias: dict[str, str] | None = None,
) -> tuple[str | None, str | None]:
    if valor is None or str(valor).strip() == "":
        return None, None
    indice = {_normalizar(item): item for item in admitidos}
    normalizado = _normalizar(str(valor))
    if alias and normalizado in alias:
        normalizado = alias[normalizado]
    if normalizado not in indice:
        return None, (f"{campo}: «{valor}» no es válido; solo se admite {', '.join(admitidos)}.")
    return indice[normalizado], None


def _focos_admitidos(valor: object) -> tuple[list[str] | None, str | None]:
    if valor is None:
        return None, None
    if not isinstance(valor, list):
        return None, "focos ecogénicos: se espera una lista de hallazgos."
    hallazgos: list[str] = []
    for item in valor:
        normalizado = _normalizar(str(item))
        if normalizado not in FOCOS_ADMITIDOS:
            return None, (
                f"focos ecogénicos: «{item}» no es válido; solo se admite "
                f"{', '.join(FOCOS_ADMITIDOS)}."
            )
        if normalizado not in hallazgos:
            hallazgos.append(normalizado)
    if not hallazgos:
        return None, None
    if "ninguno" in hallazgos and len(hallazgos) > 1:
        return None, "focos ecogénicos: «ninguno» no puede combinarse con otros hallazgos."
    return hallazgos, None


def _puntaje_tirads(ficha: FichaClinica) -> int | None:
    if (
        ficha.composicion_nodulo is None
        or ficha.ecogenicidad is None
        or ficha.forma_nodulo is None
        or ficha.margenes_nodulo is None
        or not ficha.focos_ecogenicos
    ):
        return None
    return (
        PUNTOS_COMPOSICION[ficha.composicion_nodulo]
        + PUNTOS_ECOGENICIDAD[ficha.ecogenicidad]
        + PUNTOS_FORMA[ficha.forma_nodulo]
        + PUNTOS_MARGENES[ficha.margenes_nodulo]
        + max(PUNTOS_FOCOS[foco] for foco in ficha.focos_ecogenicos)
    )


def _edad_al_incluir(caso: Caso) -> int | None:
    identidad = caso.paciente.identidad if caso.paciente is not None else None
    if identidad is None or not identidad.fecha_nacimiento_cifrada:
        return None
    try:
        nacimiento = date.fromisoformat(str(identidad.fecha_nacimiento_cifrada)[:10])
    except ValueError:
        return None
    inclucion = caso.creado_en.date() if caso.creado_en else date.today()
    edad = inclucion.year - nacimiento.year
    if (inclucion.month, inclucion.day) < (nacimiento.month, nacimiento.day):
        edad -= 1
    if edad < 0 or edad > 120:
        return None
    return edad


def _validar_malignidad(ficha: FichaClinica) -> str | None:
    soporte_benigno = ficha.bethesda == "II" or ficha.resultado_histopatologico == "benigno"
    soporte_maligno = ficha.bethesda in ("V", "VI") or ficha.resultado_histopatologico == "maligno"
    if soporte_benigno and soporte_maligno:
        return "estado de malignidad: las referencias diagnósticas se contradicen."
    if ficha.estado_malignidad == "benigno" and not soporte_benigno:
        return (
            "estado de malignidad: se requiere Bethesda II o histopatología benigna para benigno; "
            "Bethesda V o VI o histopatología maligna para maligno."
        )
    if ficha.estado_malignidad == "maligno" and not soporte_maligno:
        return (
            "estado de malignidad: se requiere Bethesda V o VI o histopatología maligna "
            "para maligno."
        )
    return None


def _instantanea(ficha: FichaClinica) -> dict[str, str | None]:
    return {campo: _texto(getattr(ficha, campo)) for campo in CAMPOS_DE_FICHA}


def _ficha_out(ficha: FichaClinica, caso: Caso) -> FichaOut:
    edad = ficha.edad_anios if ficha.edad_anios is not None else _edad_al_incluir(caso)
    return FichaOut(
        caso_id=ficha.caso_id,
        tsh=ficha.tsh,
        tsh_unidad=ficha.tsh_unidad,
        tsh_fecha=ficha.tsh_fecha,
        t3=ficha.t3,
        t3_unidad=ficha.t3_unidad,
        t3_fecha=ficha.t3_fecha,
        t4=ficha.t4,
        t4_unidad=ficha.t4_unidad,
        t4_fecha=ficha.t4_fecha,
        tamano_nodulo_mm=ficha.tamano_nodulo_mm,
        lateralidad=ficha.lateralidad,
        edad_anios=edad,
        sexo=ficha.sexo,
        antecedente_familiar_cancer_tiroideo=ficha.antecedente_familiar_cancer_tiroideo,
        composicion_nodulo=ficha.composicion_nodulo,
        ecogenicidad=ficha.ecogenicidad,
        forma_nodulo=ficha.forma_nodulo,
        margenes_nodulo=ficha.margenes_nodulo,
        focos_ecogenicos=list(ficha.focos_ecogenicos) if ficha.focos_ecogenicos else None,
        tirads_puntaje=ficha.tirads_puntaje,
        tirads=ficha.tirads,
        bethesda=ficha.bethesda,
        resultado_histopatologico=ficha.resultado_histopatologico,
        estado_malignidad=ficha.estado_malignidad,
        cie10=ficha.cie10,
        tipo_diagnostico=ficha.tipo_diagnostico,
        tipo_consulta=ficha.tipo_consulta,
    )


def _version_actual(db: Session, caso_id: uuid.UUID) -> int:
    version_clinica = (
        db.query(func.max(FichaVersion.version)).filter(FichaVersion.caso_id == caso_id).scalar()
        or 0
    )
    transiciones = (
        db.query(FichaClinica.transiciones_version).filter(FichaClinica.caso_id == caso_id).scalar()
        or 0
    )
    return version_clinica + transiciones


def _conflicto_version(
    request: Request,
    db: Session,
    caso_id: uuid.UUID,
    version_esperada: int | None,
) -> JSONResponse | None:
    if version_esperada is None:
        return None
    if version_esperada == _version_actual(db, caso_id):
        return None
    return _error(
        request,
        status.HTTP_409_CONFLICT,
        "version_conflict",
        "La ficha cambió en otra sesión. Recarga antes de continuar.",
    )


def _estado(
    db: Session,
    caso: Caso,
    ficha: FichaClinica | None,
) -> FichaEstadoOut:
    cerrada_por = db.get(Usuario, ficha.cerrada_por_id) if ficha and ficha.cerrada_por_id else None
    return FichaEstadoOut(
        caso_id=caso.id,
        registrada=ficha is not None,
        version_actual=_version_actual(db, caso.id),
        cerrada_en=ficha.cerrada_en if ficha else None,
        cerrada_por_id=ficha.cerrada_por_id if ficha else None,
        cerrada_por_nombre=cerrada_por.nombre if cerrada_por else None,
        ficha=_ficha_out(ficha, caso) if ficha is not None else None,
    )


def _registrar_lectura(
    db: Session,
    request: Request,
    actual: SesionActual,
    caso_id: uuid.UUID,
    cantidad: int,
) -> None:
    registrar(
        db,
        request,
        AuditAction.RECORD_READ,
        AuditModule.PATIENTS,
        usuario=actual.usuario,
        tipo_objeto=AuditObjectType.CASE,
        objeto_id=caso_id,
        detalles={"resource_count": cantidad},
    )


@router.get("/casos/{caso_id}/ficha", response_model=FichaEstadoOut)
def obtener_estado_ficha(
    caso_id: uuid.UUID,
    request: Request,
    actual: Annotated[SesionActual, Depends(requiere_permiso("ficha.leer"))],
    db: Annotated[Session, Depends(session_dep)],
) -> FichaEstadoOut | JSONResponse:
    caso = _buscar_caso(db, caso_id, actual.usuario.institucion_id)
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")
    ficha = db.query(FichaClinica).filter(FichaClinica.caso_id == caso_id).first()
    estado = _estado(db, caso, ficha)
    _registrar_lectura(db, request, actual, caso_id, int(ficha is not None))
    return estado


@router.get("/casos/{caso_id}/ficha/historial", response_model=HistorialFichaOut)
def obtener_historial_ficha(
    caso_id: uuid.UUID,
    request: Request,
    actual: Annotated[SesionActual, Depends(requiere_permiso("ficha.leer"))],
    db: Annotated[Session, Depends(session_dep)],
) -> HistorialFichaOut | JSONResponse:
    caso = _buscar_caso(db, caso_id, actual.usuario.institucion_id)
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")

    registros = (
        db.query(FichaVersion, Usuario.nombre)
        .outerjoin(Usuario, FichaVersion.autor_id == Usuario.id)
        .filter(FichaVersion.caso_id == caso_id)
        .order_by(FichaVersion.version.desc())
        .all()
    )
    versiones = {version.version: version for version, _ in registros}
    items: list[VersionFichaOut] = []
    for version, autor_nombre in registros:
        antes = version.snapshot_anterior
        if antes is None:
            anterior = versiones.get(version.version - 1)
            antes = anterior.snapshot if anterior else None
        despues = version.snapshot
        campos_cambiados = sorted(
            campo
            for campo in set(antes or {}) | set(despues)
            if (antes or {}).get(campo) != despues.get(campo)
        )
        items.append(
            VersionFichaOut(
                version=version.version,
                creado_en=version.creado_en,
                autor_id=version.autor_id,
                autor_nombre=autor_nombre,
                campos_cambiados=campos_cambiados,
                antes=antes,
                despues=despues,
            )
        )

    _registrar_lectura(db, request, actual, caso_id, len(items))
    return HistorialFichaOut(items=items)


@router.patch("/casos/{caso_id}/ficha", response_model=FichaEstadoOut)
def actualizar_ficha(
    caso_id: uuid.UUID,
    cambios: FichaCambio,
    request: Request,
    actual: Annotated[SesionActual, Depends(requiere_permiso("ficha.escribir"))],
    db: Annotated[Session, Depends(session_dep)],
) -> FichaEstadoOut | JSONResponse:
    valores = cambios.model_dump(exclude_unset=True)
    version_esperada = valores.pop("version_esperada", None)
    if not valores:
        return _error(
            request,
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "ficha_sin_cambios",
            "Indica al menos un campo para guardar.",
        )

    caso = _buscar_caso(db, caso_id, actual.usuario.institucion_id, bloquear=True)
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")
    ficha = db.query(FichaClinica).filter(FichaClinica.caso_id == caso_id).first()
    if version_esperada is not None:
        version_actual = _version_actual(db, caso_id)
        if version_esperada != version_actual:
            return _error(
                request,
                status.HTTP_409_CONFLICT,
                "version_conflict",
                "La ficha cambió en otra sesión. Recarga antes de guardar.",
            )
    if ficha is not None and ficha.cerrada_en is not None:
        return _error(
            request,
            status.HTTP_409_CONFLICT,
            "ficha_cerrada",
            "Reabre la ficha antes de editarla.",
        )

    nueva = ficha is None
    if ficha is None:
        ficha = FichaClinica(caso_id=caso.id)

    errores: list[str] = []
    aplicables = dict(valores)
    opciones: tuple[tuple[str, tuple[str, ...], str, dict[str, str] | None], ...] = (
        ("sexo", SEXOS_ADMITIDOS, "sexo", {"f": "femenino", "m": "masculino"}),
        ("composicion_nodulo", COMPOSICIONES_ADMITIDAS, "composición del nódulo", None),
        ("ecogenicidad", ECOGENICIDADES_ADMITIDAS, "ecogenicidad", None),
        ("forma_nodulo", FORMAS_ADMITIDAS, "forma del nódulo", None),
        ("margenes_nodulo", MARGENES_ADMITIDOS, "márgenes del nódulo", None),
        (
            "resultado_histopatologico",
            HISTOPATOLOGICOS_ADMITIDOS,
            "resultado histopatológico",
            None,
        ),
        ("estado_malignidad", ESTADOS_MALIGNIDAD, "estado de malignidad", None),
        ("tirads", TIRADS_ADMITIDOS, "TI-RADS", None),
        ("bethesda", BETHESDA_ADMITIDOS, "Bethesda", None),
    )
    for campo, admitidos, etiqueta, alias in opciones:
        if campo not in aplicables:
            continue
        opcion, error = _opcion_admitida(
            aplicables[campo], campo=etiqueta, admitidos=admitidos, alias=alias
        )
        if error is not None:
            errores.append(error)
        else:
            aplicables[campo] = opcion
    if "focos_ecogenicos" in aplicables:
        hallazgos, error = _focos_admitidos(aplicables["focos_ecogenicos"])
        if error is not None:
            errores.append(error)
        else:
            aplicables["focos_ecogenicos"] = hallazgos
    if errores:
        return _error(
            request,
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "validation_error",
            " ".join(errores),
        )

    antes = _instantanea(ficha)
    for campo, valor in aplicables.items():
        setattr(ficha, campo, valor)
    # La edad y el puntaje ACR son derivados: los calcula el servidor.
    # En fichas existentes solo se recalcula si cambió una característica TI-RADS;
    # editar otros campos no altera el puntaje guardado de registros históricos.
    ficha.edad_anios = _edad_al_incluir(caso)
    if nueva or any(campo in aplicables for campo in CAMPOS_TIRADS):
        ficha.tirads_puntaje = _puntaje_tirads(ficha)
    error_malignidad = _validar_malignidad(ficha)
    if error_malignidad is not None:
        return _error(
            request,
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "validation_error",
            error_malignidad,
        )
    despues = _instantanea(ficha)
    campos_cambiados = sorted(
        campo for campo in CAMPOS_DE_FICHA if antes.get(campo) != despues.get(campo)
    )
    if not campos_cambiados:
        return _estado(db, caso, None if nueva else ficha)

    if nueva:
        db.add(ficha)
    db.flush()
    ultimo_numero = (
        db.query(func.max(FichaVersion.version)).filter(FichaVersion.caso_id == caso_id).scalar()
    )
    version = FichaVersion(
        caso_id=caso_id,
        ficha_clinica_id=ficha.id,
        version=(ultimo_numero or 0) + 1,
        snapshot=despues,
        snapshot_anterior=antes,
        autor_id=actual.usuario.id,
    )
    db.add(version)
    db.flush()
    estado = _estado(db, caso, ficha)
    registrar(
        db,
        request,
        AuditAction.RECORD_UPDATE,
        AuditModule.PATIENTS,
        usuario=actual.usuario,
        tipo_objeto=AuditObjectType.CASE,
        objeto_id=caso_id,
        detalles={
            "changed_fields": "+".join(campos_cambiados),
            "ficha_version_id": str(version.id),
        },
    )
    return estado


@router.post("/casos/{caso_id}/ficha/cerrar", response_model=FichaEstadoOut)
def cerrar_ficha(
    caso_id: uuid.UUID,
    request: Request,
    actual: Annotated[SesionActual, Depends(requiere_permiso("ficha.escribir"))],
    db: Annotated[Session, Depends(session_dep)],
    version_esperada: Annotated[int | None, Query()] = None,
) -> FichaEstadoOut | JSONResponse:
    caso = _buscar_caso(db, caso_id, actual.usuario.institucion_id, bloquear=True)
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")
    ficha = db.query(FichaClinica).filter(FichaClinica.caso_id == caso_id).first()
    if ficha is None:
        return _error(
            request,
            status.HTTP_404_NOT_FOUND,
            "ficha_no_encontrada",
            "La ficha clínica todavía no está registrada.",
        )
    conflicto = _conflicto_version(request, db, caso_id, version_esperada)
    if conflicto is not None:
        return conflicto
    if ficha.cerrada_en is None:
        ficha.cerrada_en = datetime.now(UTC)
        ficha.cerrada_por_id = actual.usuario.id
        ficha.transiciones_version += 1
        db.flush()
        estado = _estado(db, caso, ficha)
        registrar(
            db,
            request,
            AuditAction.RECORD_CLOSE,
            AuditModule.PATIENTS,
            usuario=actual.usuario,
            tipo_objeto=AuditObjectType.CASE,
            objeto_id=caso_id,
            detalles={
                "changed_fields": "cerrada_en+cerrada_por_id",
                "from_status": "abierta",
                "to_status": "cerrada",
            },
        )
        return estado
    return _estado(db, caso, ficha)


@router.post("/casos/{caso_id}/ficha/reabrir", response_model=FichaEstadoOut)
def reabrir_ficha(
    caso_id: uuid.UUID,
    request: Request,
    actual: Annotated[SesionActual, Depends(requiere_permiso("ficha.escribir"))],
    db: Annotated[Session, Depends(session_dep)],
    version_esperada: Annotated[int | None, Query()] = None,
) -> FichaEstadoOut | JSONResponse:
    caso = _buscar_caso(db, caso_id, actual.usuario.institucion_id, bloquear=True)
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")
    ficha = db.query(FichaClinica).filter(FichaClinica.caso_id == caso_id).first()
    if ficha is None:
        return _error(
            request,
            status.HTTP_404_NOT_FOUND,
            "ficha_no_encontrada",
            "La ficha clínica todavía no está registrada.",
        )
    conflicto = _conflicto_version(request, db, caso_id, version_esperada)
    if conflicto is not None:
        return conflicto
    if ficha.cerrada_en is not None:
        ficha.cerrada_en = None
        ficha.cerrada_por_id = None
        ficha.transiciones_version += 1
        db.flush()
        estado = _estado(db, caso, ficha)
        registrar(
            db,
            request,
            AuditAction.RECORD_REOPEN,
            AuditModule.PATIENTS,
            usuario=actual.usuario,
            tipo_objeto=AuditObjectType.CASE,
            objeto_id=caso_id,
            detalles={
                "changed_fields": "cerrada_en+cerrada_por_id",
                "from_status": "cerrada",
                "to_status": "abierta",
            },
        )
        return estado
    return _estado(db, caso, ficha)
