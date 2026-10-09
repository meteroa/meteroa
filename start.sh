#!/usr/bin/env bash
set -e

# 确保脚本在项目根目录下执行
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

echo "======================================================"
echo "      FamilyHub / Meteroa 本地服务一键启动 (Linux)     "
echo "======================================================"

# 1. 检查 Node.js 环境
if ! command -v node >/dev/null 2>&1; then
    echo "[错误] 未检测到 Node.js，请先安装 Node.js (建议 18+)。"
    exit 1
fi

# 2. 判断包管理器 (优先验证 pnpm 是否真实可用，避免命中 Corepack 空垫片)
PKG_MGR="npm"
if command -v pnpm >/dev/null 2>&1 && pnpm -v >/dev/null 2>&1; then
    PKG_MGR="pnpm"
fi

# 3. 检查后端依赖
if [ ! -d "$ROOT_DIR/server/node_modules" ]; then
    echo "[提示] 检测到 server 缺少依赖，正在执行 $PKG_MGR install..."
    (cd "$ROOT_DIR/server" && $PKG_MGR install)
fi

# 4. 检查前端依赖
if [ ! -d "$ROOT_DIR/web/node_modules" ]; then
    echo "[提示] 检测到 web 缺少依赖，正在执行 $PKG_MGR install..."
    (cd "$ROOT_DIR/web" && $PKG_MGR install)
fi

# 创建运行与数据目录
mkdir -p "$ROOT_DIR/logs" "$ROOT_DIR/server/database" "$ROOT_DIR/server/uploads"

# 5. 检查并同步 SQLite 数据库表结构 (自动建表，支持随意覆盖数据库文件)
echo "[提示] 检查并同步数据库表结构..."
(cd "$ROOT_DIR/server" && npx prisma db push --skip-generate)

# 优雅退出函数：捕捉退出信号并同时终止子进程
cleanup() {
    echo ""
    echo "[提示] 正在停止所有服务..."
    if [ -n "$SERVER_PID" ]; then
        kill "$SERVER_PID" 2>/dev/null || true
    fi
    if [ -n "$WEB_PID" ]; then
        kill "$WEB_PID" 2>/dev/null || true
    fi
    rm -f "$ROOT_DIR/logs/server.pid" "$ROOT_DIR/logs/web.pid"
    echo "[完成] 服务已停止。"
    exit 0
}

trap cleanup SIGINT SIGTERM EXIT

# 5. 启动后端服务
echo "[1/2] 正在启动后端服务 (server: 端口 8001)..."
(cd "$ROOT_DIR/server" && $PKG_MGR run dev) > "$ROOT_DIR/logs/server.log" 2>&1 &
SERVER_PID=$!
echo "$SERVER_PID" > "$ROOT_DIR/logs/server.pid"
echo "      后端服务 PID: $SERVER_PID，日志输出至 logs/server.log"

# 6. 启动前端服务
echo "[2/2] 正在启动管理员后台 (web: 页面端口 5173)..."
(cd "$ROOT_DIR/web" && $PKG_MGR run dev) > "$ROOT_DIR/logs/web.log" 2>&1 &
WEB_PID=$!
echo "$WEB_PID" > "$ROOT_DIR/logs/web.pid"
echo "      管理员后台 PID: $WEB_PID，日志输出至 logs/web.log"

echo ""
echo "======================================================"
echo " 服务已在后台成功启动！"
echo "------------------------------------------------------"
echo " 后端服务 (Server)   : http://localhost:8001"
echo " 管理员后台 (Web)    : http://localhost:5173"
echo " API 健康检查        : http://localhost:8001/api/health"
echo " 运行日志目录        : $ROOT_DIR/logs/"
echo "======================================================"
echo "提示:"
echo " - 查看实时日志: tail -f logs/server.log logs/web.log"
echo " - 按 Ctrl+C 可一键停止后端与后台服务"
echo "======================================================"

# 等待后台子进程，保持前台监听 Ctrl+C
wait
