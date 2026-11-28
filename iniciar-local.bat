@echo off
chcp 65001 >nul
setlocal

cd /d "%~dp0"

echo ========================================================================
echo   PuntoLocal VE - Arranque Local 100%% Offline (APP_MODE=local)
echo ========================================================================
echo.

if not exist ".env" (
  echo [ERROR] No se encontro el archivo ".env" en la raiz del proyecto.
  echo         Copia ".env.example" como ".env" y configura tus credenciales de MySQL local.
  echo.
  pause
  exit /b 1
)

if not exist "backend\dist\server.js" (
  echo [ERROR] No se encontro "backend\dist\server.js".
  echo         Ejecuta primero "npm run build" desde la raiz del proyecto.
  echo.
  pause
  exit /b 1
)

if not exist "frontend\dist\index.html" (
  echo [ERROR] No se encontro "frontend\dist\index.html".
  echo         Ejecuta primero "npm run build" desde la raiz del proyecto.
  echo.
  pause
  exit /b 1
)

set APP_MODE=local

echo [OK] Archivo .env y compilados verificados.
echo [OK] Asegurate de que tu servicio MySQL/MariaDB local este iniciado.
echo [OK] Abre en tu navegador: http://localhost:3000
echo      (Presiona Ctrl+C para detener el servidor)
echo.

node backend\dist\server.js
set EXIT_CODE=%ERRORLEVEL%

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] El servidor finalizo con codigo %EXIT_CODE%. Revisa tu configuracion en .env y MySQL.
  pause
)

exit /b %EXIT_CODE%
