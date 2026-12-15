# Backend y persistencia

Python 3.12, FastAPI, SQLAlchemy, Alembic y PostgreSQL. Consultar [ADR de estructura](../adr/ADR-017-estructura-backend.md), [modelo de datos](../arquitectura/modelo-de-datos-v1.md), [auditoría](../arquitectura/auditoria.md) y [cifrado](../arquitectura/cifrado-en-reposo.md). Los cambios académicos y operativos se adaptan por PR; no copiar migraciones en bloque.

Usar fixtures existentes y bases de prueba privadas. No conectar a bases reales. Los hashes Argon2 de identidades sintéticas fijas pueden reutilizarse dentro de una fixture revisada; conservar autenticación real y datos independientes por caso. No cambiar hasher ni política de producción. Separar casos sin PostgreSQL solo si todas sus dependencias lo permiten; ejecutar las demás con runner aislado. Consultar [verificación](verificacion.md) y [seguridad](seguridad.md).
