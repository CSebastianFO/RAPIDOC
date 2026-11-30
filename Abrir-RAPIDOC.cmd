@echo off
setlocal
cd /d "%~dp0"
java -version >nul 2>&1
if errorlevel 1 (
  echo Instala Java 17 o posterior y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not defined RAPIDOC_MEDICO_USUARIO set "RAPIDOC_MEDICO_USUARIO=medico.demo"
if not defined RAPIDOC_MEDICO_CLAVE set "RAPIDOC_MEDICO_CLAVE=Rapidoc-Demo-2026!"
powershell.exe -NoProfile -Command "try { if ((Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:8080/' -TimeoutSec 2).Content -match 'RAPIDOC') { Start-Process 'http://localhost:8080/'; exit 0 } } catch {} ; exit 1"
if not errorlevel 1 exit /b 0
start "" /min powershell.exe -NoProfile -Command "for ($i=0; $i -lt 35; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:8080/' -TimeoutSec 1).Content -match 'RAPIDOC') { Start-Process 'http://localhost:8080/'; exit } } catch {} ; Start-Sleep -Milliseconds 450 }"
java -jar rapidoc-acceso.jar
if errorlevel 1 pause
