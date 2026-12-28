#!/usr/bin/env bash
set -e

# ========================================================
#  FamilyHub / Meteroa 生产环境 Docker 一键部署与运维脚本
#  适用平台: 飞牛云 (fnOS) / 群晖 (Synology) / Linux 服务器
# ========================================================

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

COMPOSE_FILE="docker-compose.prod.yml"
export DATA_DIR="${DATA_DIR:-$ROOT_DIR/data}"

# 1. 颜色与打印工具函数
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

info() { echo -e "${BLUE}[信息]${NC} $1"; }
success() { echo -e "${GREEN}[成功]${NC} $1"; }
warn() { echo -e "${YELLOW}[警告]${NC} $1"; }
error() { echo -e "${RED}[错误]${NC} $1"; exit 1; }

# 2. 检测 Docker 与 Compose 命令
DOCKER_CMD="docker"
if ! command -v docker >/dev/null 2>&1; then
    error "未检测到 Docker 环境，请先安装 Docker！"
fi

if docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD="docker-compose"
else
    error "未检测到 Docker Compose，请先安装 docker compose 插件或 docker-compose 独立命令！"
fi

# 3. 检查持久化挂载目录与数据库状态
prepare_storage() {
    info "正在检查数据持久化目录与权限..."
    mkdir -p "$DATA_DIR/database"
    mkdir -p "$DATA_DIR/uploads"
    mkdir -p "$ROOT_DIR/logs"

    DB_FILE="$DATA_DIR/database/meteroa.db"

    # 若数据库文件不存在，或文件大小为 0 字节，尝试执行就绪初始化
    if [ ! -f "$DB_FILE" ] || [ ! -s "$DB_FILE" ]; then
        if [ -f "$ROOT_DIR/server/database/meteroa.db" ] && [ -s "$ROOT_DIR/server/database/meteroa.db" ]; then
            info "检测到生产数据库不存在，正在从项目模板复制预置数据库..."
            cp "$ROOT_DIR/server/database/meteroa.db" "$DB_FILE"
            chmod 666 "$DB_FILE" 2>/dev/null || true
            success "已成功复制基础数据库文件至 $DB_FILE"
        else
            info "检测到全新空库环境，准备在容器拉起前自动执行建表初始化..."
            # 临时执行一次快速 db push 初始化表结构，防止初次启动缺少数据表
            if $COMPOSE_CMD -f "$COMPOSE_FILE" run --rm server node ./node_modules/prisma/build/index.js db push --skip-generate; then
                success "空数据库表结构自动初始化完成！"
            else
                error "空库初始化失败：请先执行 docker compose -f docker-compose.build.yml build 构建镜像（或拉取 meteroa/meteroa-server:latest）后重试"
            fi
        fi
    else
        success "已检测到现有数据库文件: $DB_FILE"
        info "提示: 后续若需用本地/备份数据库覆盖，直接替换此文件后执行 ./deploy.sh restart 即可！"
    fi
}

# 4. 启动服务
start_services() {
    prepare_storage
    info "正在启动生产容器服务..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" up -d

    echo ""
    echo "======================================================"
    echo -e " ${GREEN}FamilyHub / Meteroa 服务已在后台成功启动！${NC}"
    echo "------------------------------------------------------"
    echo " 管理后台 (Web)     : http://<飞牛云IP>:89"
    echo " 后端服务 (内部)     : 端口 8001 (通过 Nginx 89 端口反代)"
    echo " 数据持久化目录     : $DATA_DIR/"
    echo " 数据库文件路径     : $DATA_DIR/database/meteroa.db"
    echo " 附件上传目录       : $DATA_DIR/uploads/"
    echo "======================================================"
    echo "运维提示:"
    echo " - 查看实时日志: ./deploy.sh logs"
    echo " - 重启全部服务: ./deploy.sh restart"
    echo " - 覆盖现有数据库: 将你的 meteroa.db 复制到 data/database/ 覆盖后，执行 ./deploy.sh restart"
    echo " - 停止全部服务: ./deploy.sh down"
    echo "======================================================"
}

# 5. 停止服务
stop_services() {
    info "正在停止容器服务..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" down
    success "所有服务已安全停止。"
}

# 6. 重启服务（覆盖数据库后的最佳恢复动作）
restart_services() {
    info "正在重启容器服务..."
    prepare_storage
    $COMPOSE_CMD -f "$COMPOSE_FILE" restart
    success "服务已重启并重新加载数据卷！"
}

# 7. 查看日志
view_logs() {
    $COMPOSE_CMD -f "$COMPOSE_FILE" logs -f --tail=100
}

# 8. 查看状态
view_status() {
    $COMPOSE_CMD -f "$COMPOSE_FILE" ps
}

# 9. 手动同步数据库表结构
sync_database() {
    info "正在手动同步数据库表结构 (Prisma DB Push)..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" exec server npx prisma db push --skip-generate
    success "数据库结构同步完成！"
}

# 命令分发
ACTION="${1:-up}"

case "$ACTION" in
    up|start)
        start_services
        ;;
    down|stop)
        stop_services
        ;;
    restart)
        restart_services
        ;;
    logs)
        view_logs
        ;;
    status|ps)
        view_status
        ;;
    db:sync)
        sync_database
        ;;
    *)
        echo "使用方法: $0 [up|down|restart|logs|status|db:sync]"
        echo "  up       : 一键初始化并后台启动服务 (默认)"
        echo "  down     : 停止服务并释放网络容器"
        echo "  restart  : 重启服务 (覆盖数据库文件后执行此项)"
        echo "  logs     : 查看容器运行日志"
        echo "  status   : 查看容器运行状态与端口"
        echo "  db:sync  : 在运行中的容器中执行数据库表结构同步"
        exit 1
        ;;
esac
