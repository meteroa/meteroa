@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo ======================================================
echo       FamilyHub / Meteroa 本地服务一键启动 (Windows)
echo ======================================================

cd /d "%~dp0"

:: 1. 检查 Node.js 环境
where node >nul 2>&1
if errorlevel 1 goto :err_no_node

:: 2. 判断包管理器 (优先验证 pnpm 是否真实可用，避免命中 Node 自带的 Corepack 空垫片)
set PKG_MGR=npm
where pnpm >nul 2>&1
if not errorlevel 1 (
    call pnpm -v >nul 2>&1
    if not errorlevel 1 set PKG_MGR=pnpm
)

:: 3. 检查后端 server 依赖
if exist "server\node_modules" goto :check_web
echo [提示] 检测到 server 缺少依赖，正在执行 %PKG_MGR% install...
cd /d "%~dp0server"
call %PKG_MGR% install
cd /d "%~dp0"

:check_web
:: 4. 检查前端 web 依赖
if exist "web\node_modules" goto :launch
echo [提示] 检测到 web 缺少依赖，正在执行 %PKG_MGR% install...
cd /d "%~dp0web"
call %PKG_MGR% install
cd /d "%~dp0"

:launch
if not exist "server\database" mkdir "server\database"
if not exist "server\uploads" mkdir "server\uploads"
echo [提示] 检查并同步 SQLite 数据库表结构...
cd /d "%~dp0server"
call npx prisma db push --skip-generate
cd /d "%~dp0"

echo [1/2] 正在启动后端服务 [server: 端口 8001]...
start "FamilyHub - 后端服务 (Server:8001)" /D "%~dp0server" cmd /k "%PKG_MGR% run dev"

echo [2/2] 正在启动管理员后台 [web: 端口 5173]...
start "FamilyHub - 管理员后台 (Web:5173)" /D "%~dp0web" cmd /k "%PKG_MGR% run dev"

echo.
echo ======================================================
echo  服务已在两个独立的命令行窗口中启动！
echo ------------------------------------------------------
echo  后端服务 (Server)   : http://localhost:8001
echo  管理员后台 (Web)    : http://localhost:5173
echo  API 健康检查        : http://localhost:8001/api/health
echo ======================================================
echo 提示:
echo  - 查看运行日志：请直接查看弹出的两个独立命令行窗口
echo  - 停止对应服务：直接关闭对应窗口或在窗口内按 Ctrl+C
echo ======================================================
goto :end

:err_no_node
echo [错误] 未检测到 Node.js，请先安装 Node.js 18 或更高版本。
goto :end

:end
pause
