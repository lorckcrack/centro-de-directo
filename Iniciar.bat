@echo off
rem Centro de Directo - doble clic para abrirlo
title Centro de Directo - no cierres esta ventana
cd /d "%~dp0"

rem Usa el Node.js portable de la carpeta de al lado si existe; si no, el instalado en Windows
if exist "%~dp0..\Node\node.exe" set "PATH=%~dp0..\Node;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta Node.js. Descargalo gratis de https://nodejs.org  ^(version LTS^) y vuelve a abrir este archivo.
  echo.
  pause
  exit /b
)

if not exist node_modules (
  echo Instalando lo necesario ^(solo la primera vez^)...
  call npm install --omit=dev
)

rem abre el panel en el navegador 3 segundos después de arrancar
start "" /min cmd /c "timeout /t 3 >nul & start http://localhost:4747"
node server.js
pause
