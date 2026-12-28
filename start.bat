@echo off
setlocal enabledelayedexpansion

echo ======================================================
echo   FamilyHub / Meteroa Local Dev Launcher (Windows)
echo ======================================================

cd /d "%~dp0"

:: 1. Check Node.js
where node >nul 2>&1
if errorlevel 1 goto :err_no_node

:: 2. Detect package manager (verify pnpm works, avoid empty Corepack shim)
set PKG_MGR=npm
where pnpm >nul 2>&1
if not errorlevel 1 (
    call pnpm -v >nul 2>&1
    if not errorlevel 1 set PKG_MGR=pnpm
)
echo [INFO] Package manager: %PKG_MGR%

:: 3. Check server dependencies
if exist "server\node_modules" goto :check_web
echo [INFO] Installing server dependencies (%PKG_MGR% install)...
cd /d "%~dp0server"
call %PKG_MGR% install
if errorlevel 1 goto :err_install_server
cd /d "%~dp0"

:check_web
:: 4. Check web dependencies
if exist "web\node_modules" goto :check_ports
echo [INFO] Installing web dependencies (%PKG_MGR% install)...
cd /d "%~dp0web"
call %PKG_MGR% install
if errorlevel 1 goto :err_install_web
cd /d "%~dp0"

:check_ports
:: 5. Check whether target ports are already listening
netstat -ano | findstr /R /C:":8001 .*LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [WARN] Port 8001 is already in use. Backend startup may fail.
)
netstat -ano | findstr /R /C:":5173 .*LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [WARN] Port 5173 is already in use. Vite will pick another port.
)

:: 6. Ensure runtime dirs & sync SQLite schema
if not exist "server\database" mkdir "server\database"
if not exist "server\uploads" mkdir "server\uploads"
echo [INFO] Syncing SQLite schema (prisma db push)...
cd /d "%~dp0server"
call npx prisma db push --skip-generate
if errorlevel 1 goto :err_db_push
cd /d "%~dp0"

echo [1/2] Starting backend server (port 8001)...
start "FamilyHub - Server (8001)" /D "%~dp0server" cmd /k "%PKG_MGR% run dev"

echo [2/2] Starting admin web console (port 5173)...
start "FamilyHub - Admin Web (5173)" /D "%~dp0web" cmd /k "%PKG_MGR% run dev"

echo.
echo ======================================================
echo  Services launched in two separate console windows.
echo ------------------------------------------------------
echo  Backend API  : http://127.0.0.1:8001
echo  Admin Web    : http://127.0.0.1:5173
echo  Health Check : http://127.0.0.1:8001/health
echo ======================================================
echo Tips:
echo  - Check logs in the two opened terminal windows.
echo  - Close each window or press Ctrl+C inside it to stop.
echo ======================================================
goto :end

:err_no_node
echo [ERROR] Node.js was not found. Please install Node.js 18+ first.
goto :end

:err_install_server
echo [ERROR] Failed to install server dependencies.
goto :end

:err_install_web
echo [ERROR] Failed to install web dependencies.
goto :end

:err_db_push
echo [ERROR] Prisma db push failed. Please inspect server\prisma\schema.prisma and database permissions.
goto :end

:end
pause
