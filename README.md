# RAPIDOC — Sistema de Gestión de Citas Médicas

Aplicación web multiplataforma (Windows y Linux) construida con **Java 17**, **Spring Boot 3.5.8** (JDBC puro + Spring Security stateful), **React 19 + Vite 6** y soporte dual para **H2** (por defecto) o **PostgreSQL / Supabase**.

## Requisitos mínimos

- **Opción A (Contenedores):** Docker (con Compose) o Podman (`podman-compose`).
- **Opción B (Local sin instalar Maven):** Java 17 y Node.js 20+ (incluye `mvnw` / `mvnw.cmd`).

## Arranque rápido

### 1. Clonar el repositorio y preparar `.env`

```bash
git clone [https://github.com/CSebastianFO/RAPIDOC.git](https://github.com/CSebastianFO/RAPIDOC.git)
cd RAPIDOC
```

**En Linux / macOS:**
```bash
cp .env.example .env
```

**En Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

> Por defecto `.env` usa H2 local (`./data/rapidoc`). Si deseas conectar a **PostgreSQL / Supabase**, descomenta `RAPIDOC_DB_URL`, `RAPIDOC_DB_USER` y `RAPIDOC_DB_PASSWORD` en `.env`.

### 2. Levantar la aplicación

#### Opción A — Con contenedores

**Docker:**
```bash
docker compose up --build -d
```

**Podman:**
```bash
podman-compose up --build -d
```

#### Opción B — En local con Maven Wrapper

1. Compilar el frontend:
   ```bash
   npm --prefix frontend ci && npm --prefix frontend run build
   ```
2. Iniciar el servidor Spring Boot:
   - **Linux / macOS:**
     ```bash
     ./mvnw spring-boot:run
     ```
   - **Windows (PowerShell):**
     ```powershell
     .\mvnw.cmd spring-boot:run
     ```

Abre en tu navegador: **http://127.0.0.1:8080**

## Credenciales de demostración

Al iniciar por primera vez con las variables de `.env.example`, se crean automáticamente:

| Rol | Usuario | Contraseña |
| --- | --- | --- |
| Administrador | `admin.demo` | `Rapidoc-Admin-2026!` |
| Médico | `medico.demo` | `Rapidoc-Demo-2026!` |

Los pacientes pueden registrarse directamente desde la pestaña **Crear cuenta de paciente** en la pantalla de acceso.

## Ejecutar pruebas automatizadas

Con el servidor corriendo en `http://127.0.0.1:8080` y las variables de `.env` cargadas en tu terminal:

**Linux / macOS:**
```bash
set -a && source .env && set +a
node pruebas/hu04.mjs
node pruebas/permisos.mjs
node pruebas/citas.mjs
```

**Windows (PowerShell):**
```powershell
$env:RAPIDOC_MEDICO_USUARIO = 'medico.demo'
$env:RAPIDOC_MEDICO_CLAVE   = 'Rapidoc-Demo-2026!'
$env:RAPIDOC_ADMIN_USUARIO  = 'admin.demo'
$env:RAPIDOC_ADMIN_CLAVE    = 'Rapidoc-Admin-2026!'
node pruebas/hu04.mjs
node pruebas/permisos.mjs
node pruebas/citas.mjs
```

## Documentación técnica

Consulta [docs/CONTEXTO_PROYECTO.md](docs/CONTEXTO_PROYECTO.md) para ver la arquitectura, esquema de base de datos, matriz de permisos, reglas de negocio y el changelog técnico.
