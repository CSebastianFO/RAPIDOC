# RAPIDOC — Sistema de Gestión de Citas Médicas

Aplicación web local y multiplataforma (Windows y Linux) construida con **Java 17**, **Spring Boot 3.5.8** (JDBC puro + Spring Security stateful), **React 19 + Vite 6** y base de datos embebida **H2** (`./data/rapidoc`).

## 1. Preparación del entorno desde cero

### Opción A — Ejecución local (recomendada, sin instalar Maven gracias a `mvnw`)

#### En Linux (Fedora / Ubuntu / Debian)

**Fedora:**
```bash
sudo dnf install -y java-17-openjdk-devel nodejs
```

**Ubuntu / Debian:**
```bash
sudo apt update && sudo apt install -y openjdk-17-jdk nodejs npm
```

#### En Windows 10 / 11 (PowerShell)

```powershell
winget install EclipseAdoptium.Temurin.17.JDK
winget install OpenJS.NodeJS.LTS
```

> Si el puerto `8080` está ocupado en Windows, puedes identificar y liberar el proceso con:
> ```powershell
> Get-NetTCPConnection -LocalPort 8080 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
> ```

### Opción B — Con contenedores (Podman / Docker)

- **Linux:** instala `podman` y `podman-compose` (o Docker Engine con Compose).
- **Windows:** instala **Docker Desktop** (`winget install Docker.DockerDesktop`).

---

## 2. Clonación y ejecución

### 1. Clonar el repositorio y copiar `.env`

```bash
git clone https://github.com/CSebastianFO/RAPIDOC.git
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

### 2. Compilar y arrancar

#### En local con Maven Wrapper

1. Compilar el frontend:
   ```bash
   npm --prefix frontend ci && npm --prefix frontend run build
   ```
2. Arrancar Spring Boot:
   - **Linux / macOS:**
     ```bash
     ./mvnw spring-boot:run
     ```
   - **Windows (PowerShell):**
     ```powershell
     .\mvnw.cmd spring-boot:run
     ```

#### Con contenedores

- **Docker:**
  ```bash
  docker compose up --build -d
  ```
- **Podman:**
  ```bash
  podman-compose up --build -d
  ```

Abre en tu navegador: **http://127.0.0.1:8080**

---

## 3. Padrón completo de usuarios de demostración

Al iniciar el servidor se crean/sincronizan automáticamente las siguientes cuentas:

### Administrador
| Rol | Nombre completo | Usuario | Contraseña |
| --- | --- | --- | --- |
| `ADMINISTRADOR` | Administrador General | `admin` | `Admin12345!` |

### Médicos (por especialidad y turnos)

#### Medicina General
| Nombre completo | Usuario | Contraseña | CMP | Consultorio | Tarifa | Bloques horarios |
| --- | --- | --- | --- | --- | --- | --- |
| Valeria Mendoza Paredes | `vmendozap` | `Medico12345!` | `054321` | `101-A` | S/ 80.00 | `08:00 - 12:00 / 13:00 - 17:00` |
| Carlos Paredes Quispe | `cparedesq` | `Medico12345!` | `054322` | `102-A` | S/ 85.00 | `09:00 - 13:00 / 15:00 - 19:00` |
| Lucía Fernández Rojas | `lfernandezr` | `Medico12345!` | `054323` | `103-A` | S/ 80.00 | `07:30 - 11:30 / 14:00 - 18:00` |

#### Cardiología
| Nombre completo | Usuario | Contraseña | CMP | Consultorio | Tarifa | Bloques horarios |
| --- | --- | --- | --- | --- | --- | --- |
| Mateo Salazar Vega | `msalazarv` | `Medico12345!` | `054324` | `201-B` | S/ 120.00 | `08:00 - 12:00 / 13:00 - 17:00` |
| Sofía Herrera Campos | `sherrerac` | `Medico12345!` | `054325` | `202-B` | S/ 130.00 | `09:00 - 13:00 / 15:00 - 19:00` |
| Diego Navarro Luna | `dnavarrol` | `Medico12345!` | `054326` | `203-B` | S/ 125.00 | `07:30 - 11:30 / 14:00 - 18:00` |

#### Pediatría
| Nombre completo | Usuario | Contraseña | CMP | Consultorio | Tarifa | Bloques horarios |
| --- | --- | --- | --- | --- | --- | --- |
| Andrea Torres Silva | `atorress` | `Medico12345!` | `054327` | `301-C` | S/ 95.00 | `08:00 - 12:00 / 13:00 - 17:00` |
| Gabriel Morales Díaz | `gmoralesd` | `Medico12345!` | `054328` | `302-C` | S/ 90.00 | `09:00 - 13:00 / 15:00 - 19:00` |
| Camila Castro Núñez | `ccastron` | `Medico12345!` | `054329` | `303-C` | S/ 95.00 | `07:30 - 11:30 / 14:00 - 18:00` |

#### Dermatología
| Nombre completo | Usuario | Contraseña | CMP | Consultorio | Tarifa | Bloques horarios |
| --- | --- | --- | --- | --- | --- | --- |
| Javier Delgado Ríos | `jdelgador` | `Medico12345!` | `054330` | `401-D` | S/ 110.00 | `08:00 - 12:00 / 13:00 - 17:00` |
| Paula Romero Peña | `promerop` | `Medico12345!` | `054331` | `402-D` | S/ 115.00 | `09:00 - 13:00 / 15:00 - 19:00` |
| Ricardo Chávez León | `rchavezl` | `Medico12345!` | `054332` | `403-D` | S/ 110.00 | `07:30 - 11:30 / 14:00 - 18:00` |

### Pacientes
| Rol | Nombre completo | Usuario | Contraseña |
| --- | --- | --- | --- |
| `PACIENTE` | Carlo Sebastian Flores Ortiz | `cfloreso` | `Paciente12345!` |
| `PACIENTE` | María Fernanda López Cruz | `mlopezc` | `Paciente12345!` |
| `PACIENTE` | Luis Alberto Ramírez Soto | `lramirezs` | `Paciente12345!` |
| `PACIENTE` | Diego Alejandro Bravo Arellano | `dbravoa` | `Paciente12345!` |

---

## 4. Ejecución de pruebas automatizadas

### En Windows (todo en un comando con H2 en memoria)

```powershell
powershell -ExecutionPolicy Bypass -File .\pruebas\ejecutar_todo.ps1
```

### Ejecución manual suite por suite (Linux / Windows)

Con el servidor corriendo en `http://127.0.0.1:8080`:

**Linux / macOS:**
```bash
export RAPIDOC_MEDICO_USUARIO=vmendozap
export RAPIDOC_MEDICO_CLAVE='Medico12345!'
export RAPIDOC_ADMIN_USUARIO=admin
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
$env:RAPIDOC_MEDICO_USUARIO = 'vmendozap'
$env:RAPIDOC_MEDICO_CLAVE   = 'Medico12345!'
$env:RAPIDOC_ADMIN_USUARIO  = 'admin'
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
