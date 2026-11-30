# RAPIDOC — Sistema de Gestión de Citas Médicas

Aplicación web local y multiplataforma (Windows y Linux) construida con **Java 17**, **Spring Boot 3.5.8** (JDBC puro + Spring Security stateful), **React 19 + Vite 6** y base de datos embebida **H2** (`./data/rapidoc`).

## Requisitos mínimos

- **Opción A (Contenedores):** Docker (con Compose) o Podman (`podman-compose`).
- **Opción B (Local sin instalar Maven):** Java 17 y Node.js 20+ (incluye `mvnw` / `mvnw.cmd`).

## Arranque rápido

### 1. Clonar el repositorio y preparar `.env` (opcional)

```bash
git clone <URL_DEL_REPOSITORIO>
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

> Incluso sin copiar `.env`, la aplicación arranca directamente con H2 local en `./data/rapidoc` y las credenciales demo por defecto.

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

Al iniciar el servidor se crean/sincronizan automáticamente las cuentas de demostración:

| Rol | Usuario | Contraseña |
| --- | --- | --- |
| Administrador | `admin.demo` | `Admin12345!` |
| Médico | `medico.demo` | `Medico12345!` |

Los pacientes pueden registrarse directamente desde la pestaña **Crear cuenta de paciente** en la pantalla de acceso.

## Ejecutar las 6 suites de pruebas automatizadas

Con el servidor corriendo en `http://127.0.0.1:8080`:

**Linux / macOS:**
```bash
export RAPIDOC_MEDICO_USUARIO=medico.demo
export RAPIDOC_MEDICO_CLAVE='Medico12345!'
export RAPIDOC_ADMIN_USUARIO=admin.demo
export RAPIDOC_ADMIN_CLAVE='Admin12345!'
node pruebas/hu04.mjs
node pruebas/permisos.mjs
node pruebas/citas.mjs
node pruebas/pagos.mjs
node pruebas/historia_clinica.mjs
node pruebas/reportes.mjs
node pruebas/gestion_integral.mjs
```

**Windows (PowerShell):**
```powershell
$env:RAPIDOC_MEDICO_USUARIO = 'medico.demo'
$env:RAPIDOC_MEDICO_CLAVE   = 'Medico12345!'
$env:RAPIDOC_ADMIN_USUARIO  = 'admin.demo'
$env:RAPIDOC_ADMIN_CLAVE    = 'Admin12345!'
node pruebas/hu04.mjs
node pruebas/permisos.mjs
node pruebas/citas.mjs
node pruebas/pagos.mjs
node pruebas/historia_clinica.mjs
node pruebas/reportes.mjs
node pruebas/gestion_integral.mjs
```

## Documentación técnica

Consulta [docs/CONTEXTO_PROYECTO.md](docs/CONTEXTO_PROYECTO.md) para ver la arquitectura, esquema H2, matriz de permisos, reglas de negocio y el changelog técnico.
