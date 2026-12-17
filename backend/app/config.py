"""Configuración de la aplicación cargada desde variables de entorno."""

import ipaddress
import warnings
from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

DEV_PII_ENCRYPTION_KEY = "cambiar-en-local-no-usar-fuera-de-desarrollo"
"""Clave de ejemplo: solo se acepta en desarrollo y pruebas."""

ENTORNOS_DE_DESARROLLO = frozenset({"local", "development", "test"})


def _database_es_local(database_url: str) -> bool:
    """Reconoce direcciones locales sin resolver DNS ni exponer la URL."""
    try:
        url = make_url(database_url)
    except ArgumentError:
        return True
    if url.get_backend_name() == "sqlite" or not url.host:
        return True
    host = url.host.strip().lower().rstrip(".")
    if host in {"localhost", "localhost.localdomain"}:
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _database_parece_produccion(database_url: str) -> bool:
    """Detecta marcadores comunes de producción en host y nombre de base."""
    try:
        url = make_url(database_url)
    except ArgumentError:
        return False
    return any("prod" in parte.casefold() for parte in (url.host or "", url.database or ""))


class Settings(BaseSettings):
    """Configuración inmutable leída del entorno."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    database_url: str = Field(
        default="postgresql+psycopg://optimus:optimus@postgres:5432/optimus",
        alias="DATABASE_URL",
    )
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    environment: str = Field(default="local", alias="ENVIRONMENT")
    app_version: str = Field(default="0.1.0", alias="APP_VERSION")
    session_ttl_minutes: int = Field(default=480, alias="SESSION_TTL_MINUTES")
    session_inactividad_minutos: int = Field(
        default=30,
        alias="SESSION_INACTIVIDAD_MINUTOS",
        description="Minutos sin actividad tras los que la sesión caduca (HU-005).",
        ge=1,
        le=1440,
    )
    login_max_intentos: int = Field(
        default=5,
        alias="LOGIN_MAX_INTENTOS",
        description="Intentos fallidos seguidos que bloquean la cuenta (HU-004).",
        ge=1,
        le=50,
    )
    login_bloqueo_minutos: int = Field(
        default=15,
        alias="LOGIN_BLOQUEO_MINUTOS",
        description="Duración del bloqueo por intentos fallidos (HU-004).",
        ge=1,
        le=1440,
    )
    allowed_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173,http://testserver",
        alias="ALLOWED_ORIGINS",
        description="Orígenes permitidos para requests que cambian estado.",
    )
    session_cookie_name: str = Field(default="optimus_session", alias="SESSION_COOKIE_NAME")
    session_cookie_secure: bool = Field(default=False, alias="SESSION_COOKIE_SECURE")
    rate_limit_por_minuto: int = Field(
        default=120,
        alias="RATE_LIMIT_POR_MINUTO",
        description=(
            "Peticiones por minuto y por sesión o cliente (HT-082); 0 desactiva. "
            "Es por proceso: con varios workers el límite se multiplica."
        ),
        ge=0,
    )
    inferencia_por_minuto: int = Field(
        default=10,
        alias="INFERENCIA_POR_MINUTO",
        description=(
            "Inferencias por minuto y por usuario (HT-082); 0 desactiva. "
            "Es por proceso: con varios workers el límite se multiplica."
        ),
        ge=0,
    )
    busqueda_identidad_por_minuto: int = Field(
        default=30,
        alias="BUSQUEDA_IDENTIDAD_POR_MINUTO",
        description=(
            "Búsquedas clínicas de identidad por minuto, por usuario e institución; "
            "0 desactiva. Es por proceso y refuerza el cupo global."
        ),
        ge=0,
    )
    busqueda_identidad_limite_registros: int = Field(
        default=5000,
        alias="BUSQUEDA_IDENTIDAD_LIMITE_REGISTROS",
        description=(
            "Tope operativo de identidades autorizadas recorridas por búsqueda; "
            "al alcanzarlo la respuesta se marca incompleta."
        ),
        ge=1,
    )
    busqueda_identidad_concurrentes: int = Field(
        default=2,
        alias="BUSQUEDA_IDENTIDAD_CONCURRENTES",
        description=(
            "Búsquedas clínicas de identidad simultáneas por proceso; "
            "0 desactiva. Acota el consumo de CPU y descifrado."
        ),
        ge=0,
    )
    s3_endpoint: str = Field(default="http://storage:9000", alias="S3_ENDPOINT")
    s3_access_key: str = Field(default="cambiar-en-local", alias="S3_ACCESS_KEY")
    s3_secret_key: str = Field(default="cambiar-en-local", alias="S3_SECRET_KEY")
    s3_bucket: str = Field(default="optimus", alias="S3_BUCKET")
    s3_region: str = Field(default="us-east-1", alias="S3_REGION")
    s3_public_endpoint: str | None = Field(
        default=None,
        alias="S3_PUBLIC_ENDPOINT",
        description="Endpoint con el que el navegador alcanza el almacenamiento.",
    )
    s3_presigned_seconds: int = Field(
        default=3600,
        alias="S3_PRESIGNED_SECONDS",
        description="Vigencia de los enlaces firmados, en segundos (60 a 86400).",
        ge=60,
        le=86400,
    )
    pii_encryption_key: str = Field(
        default=DEV_PII_ENCRYPTION_KEY,
        alias="PII_ENCRYPTION_KEY",
        description="Clave de cifrado de datos personales; nunca se guarda en el repositorio.",
        repr=False,
    )
    retencion_trabajos_dias: int = Field(default=90, alias="RETENCION_TRABAJOS_DIAS", ge=1)
    retencion_alertas_dias: int = Field(default=365, alias="RETENCION_ALERTAS_DIAS", ge=1)
    retencion_errores_dias: int = Field(default=90, alias="RETENCION_ERRORES_DIAS", ge=1)
    purga_habilitada: bool = Field(default=False, alias="PURGA_HABILITADA")
    consentimiento_requerido: bool = Field(default=True, alias="CONSENTIMIENTO_REQUERIDO")
    modelos_dir: str = Field(default="/modelos", alias="MODELOS_DIR")
    ia_url: str = Field(default="http://ia:8002", alias="IA_URL")
    ia_timeout_segundos: float = Field(
        default=30.0,
        alias="IA_TIMEOUT_SEGUNDOS",
        description="Tope de espera del servicio de IA por inferencia (RNF-REN-02).",
        gt=0,
    )
    public_url: str = Field(
        default="https://tiroides2.andresgaibor.com",
        alias="APP_PUBLIC_URL",
        description="URL pública de la aplicación, para los enlaces de los correos.",
    )
    correo_timeout_segundos: float = Field(
        default=10.0,
        alias="CORREO_TIMEOUT_SEGUNDOS",
        description="Tope de espera al servidor SMTP; evita colgar la petición.",
        gt=0,
        le=60,
    )
    recuperacion_ttl_minutos: int = Field(
        default=30,
        alias="RECUPERACION_TTL_MINUTOS",
        description="Vigencia del enlace de recuperación de contraseña.",
        ge=5,
        le=1440,
    )
    recuperacion_max_solicitudes: int = Field(
        default=3,
        alias="RECUPERACION_MAX_SOLICITUDES",
        description="Solicitudes de recuperación por cuenta dentro de la ventana.",
        ge=1,
        le=20,
    )
    recuperacion_ventana_minutos: int = Field(
        default=15,
        alias="RECUPERACION_VENTANA_MINUTOS",
        description="Ventana en minutos del límite de solicitudes de recuperación.",
        ge=1,
        le=1440,
    )

    def model_post_init(self, __context: object) -> None:
        if "session_cookie_secure" not in self.model_fields_set:
            object.__setattr__(self, "session_cookie_secure", self.environment != "local")

    @model_validator(mode="after")
    def _exigir_clave_propia(self) -> "Settings":
        """Exige seguridad en producción y advierte sobre bases ajenas en desarrollo."""
        entorno = self.environment.lower()
        if (
            entorno not in ENTORNOS_DE_DESARROLLO
            and self.pii_encryption_key == DEV_PII_ENCRYPTION_KEY
        ):
            raise ValueError(
                "PII_ENCRYPTION_KEY debe configurarse fuera del repositorio en este entorno"
            )
        if entorno == "production":
            if not self.pii_encryption_key.strip():
                raise ValueError("PII_ENCRYPTION_KEY es obligatoria en producción")
            if not self.session_cookie_secure:
                raise ValueError("SESSION_COOKIE_SECURE debe ser true en producción")
            if _database_es_local(self.database_url):
                raise ValueError("DATABASE_URL no puede apuntar a una base local en producción")
        elif entorno in ENTORNOS_DE_DESARROLLO and _database_parece_produccion(self.database_url):
            warnings.warn(
                "La DATABASE_URL de desarrollo parece apuntar a una base de producción.",
                UserWarning,
                stacklevel=2,
            )
        return self

    @property
    def allowed_origins_set(self) -> frozenset[str]:
        """Devuelve un conjunto inmutable de orígenes permitidos normalizados."""
        return frozenset(
            origin.strip().rstrip("/")
            for origin in self.allowed_origins.split(",")
            if origin.strip()
        )

    @property
    def public_url_base(self) -> str:
        """URL pública sin barra final, para componer enlaces."""
        return self.public_url.strip().rstrip("/")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Devuelve la instancia singleton de configuración."""
    return Settings()
