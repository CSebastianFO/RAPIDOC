$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$JarPath = Join-Path $RootDir "target\rapidoc-acceso-1.0.0.jar"
$BaseUrl = "http://127.0.0.1:8080"

if (-not (Test-Path $JarPath)) {
    Write-Host "No se encontro el JAR en $JarPath. Compilando primero..." -ForegroundColor Yellow
    Push-Location $RootDir
    & .\mvnw.cmd clean package -DskipTests
    if ($LASTEXITCODE -ne 0) {
        Pop-Location
        exit $LASTEXITCODE
    }
    Pop-Location
}

# Variables de entorno aisladas para pruebas en memoria
$env:RAPIDOC_BIND = "127.0.0.1"
$env:RAPIDOC_DB_URL = "jdbc:h2:mem:rapidoc_test;DB_CLOSE_DELAY=-1;MODE=Regular"
$env:RAPIDOC_DB_USER = "sa"
$env:RAPIDOC_DB_PASSWORD = ""
$env:RAPIDOC_ADMIN_USUARIO = "admin"
$env:RAPIDOC_ADMIN_CLAVE = "Admin12345!"
$env:RAPIDOC_MEDICO_USUARIO = "vmendozap"
$env:RAPIDOC_MEDICO_CLAVE = "Medico12345!"
$env:RAPIDOC_URL = $BaseUrl

$LogOut = Join-Path $env:TEMP "rapidoc_test_out.log"
$LogErr = Join-Path $env:TEMP "rapidoc_test_err.log"

Write-Host "Iniciando servidor RAPIDOC con H2 en memoria..." -ForegroundColor Cyan
$ServerProcess = Start-Process -FilePath "java" `
    -ArgumentList "-jar", "`"$JarPath`"" `
    -WorkingDirectory $RootDir `
    -RedirectStandardOutput $LogOut `
    -RedirectStandardError $LogErr `
    -PassThru `
    -NoNewWindow

$Fallos = 0

try {
    # Esperar hasta 30 segundos a que el puerto 8080 responda
    $Listo = $false
    for ($i = 0; $i -lt 30; $i++) {
        if ($ServerProcess.HasExited) {
            Write-Host "El servidor se detuvo inesperadamente. Revisa $LogErr" -ForegroundColor Red
            exit 1
        }
        try {
            $resp = Invoke-WebRequest -Uri "$BaseUrl/" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($resp.StatusCode -ge 200) {
                $Listo = $true
                break
            }
        } catch {
            Start-Sleep -Seconds 1
        }
    }

    if (-not $Listo) {
        Write-Host "Tiempo de espera agotado al iniciar RAPIDOC en $BaseUrl" -ForegroundColor Red
        exit 1
    }

    Start-Sleep -Seconds 3
    Write-Host "Servidor listo en $BaseUrl. Ejecutando suites de prueba...`n" -ForegroundColor Green

    # Orden recomendado de ejecucion + cualquier suite nueva detectada automaticamente
    $OrdenBase = @(
        "hu04.mjs",
        "permisos.mjs",
        "citas.mjs",
        "pagos.mjs",
        "historia_clinica.mjs",
        "reportes.mjs",
        "gestion_integral.mjs"
    )

    $ArchivosExistentes = Get-ChildItem -Path $PSScriptRoot -Filter "*.mjs" | Select-Object -ExpandProperty Name
    $Suites = @()
    foreach ($nombre in $OrdenBase) {
        if ($ArchivosExistentes -contains $nombre) {
            $Suites += $nombre
        }
    }
    foreach ($extra in $ArchivosExistentes) {
        if ($Suites -notcontains $extra) {
            $Suites += $extra
        }
    }

    foreach ($suite in $Suites) {
        $RutaSuite = Join-Path $PSScriptRoot $suite
        Write-Host ">>> Ejecutando $suite..." -ForegroundColor Cyan
        & node $RutaSuite
        if ($LASTEXITCODE -ne 0) {
            Write-Host "X Fallo en $suite (codigo $LASTEXITCODE)`n" -ForegroundColor Red
            $Fallos++
        } else {
            Write-Host "OK $suite completado`n" -ForegroundColor Green
        }
    }
}
finally {
    if ($null -ne $ServerProcess -and -not $ServerProcess.HasExited) {
        Write-Host "Deteniendo servidor de pruebas (PID $($ServerProcess.Id))..." -ForegroundColor Yellow
        Stop-Process -Id $ServerProcess.Id -Force
    }
}

if ($Fallos -gt 0) {
    Write-Host "Resumen: $Fallos suite(s) fallaron." -ForegroundColor Red
    exit 1
}

Write-Host "Resumen: Todas las suites pasaron correctamente." -ForegroundColor Green
exit 0