# Instrucciones de Proyecto — RAPIDOC

Antes de realizar cualquier análisis o modificación en este repositorio:
1. Lee `docs/CONTEXTO_PROYECTO.md` para alinear tus cambios con el stack (Java 17, Spring Boot 3.5.8, JDBC puro sin JPA/Hibernate, React 19 + Vite 6), las reglas de compatibilidad dual H2/PostgreSQL y las reglas de negocio (`SC-001`, `SC-003`, permisos por módulo).
2. Cada vez que modifiques un concepto, tabla SQL, endpoint REST, módulo o regla de negocio, actualiza `docs/CONTEXTO_PROYECTO.md` y registra el cambio en su tabla de Changelog técnico.
