# 觅途家（Meteroa）部署文档

## 目录

1. [本地开发环境](#1-本地开发环境)
2. [一键本地启动脚本](#2-一键本地启动脚本)
3. [生产环境 Docker 部署](#3-生产环境-docker-部署)
4. [数据库管理与热迁移](#4-数据库管理与热迁移)
5. [常用命令参考](#5-常用命令参考)

---

## 1. 本地开发环境

### 1.1 环境要求

- Node.js 18+（推荐 Node.js 20 / 22）
- pnpm（推荐）或 npm
- SQLite（由 Prisma 内置支持，无需单独安装数据库服务）

### 1.2 环境变量配置

在 `server/` 目录（或项目根目录）创建 `.env` 文件（可参考根目录 `.env.example`）：

```env
# Application
APP_NAME=Meteroa API
APP_VERSION=0.1.0
DEBUG=false
API_PREFIX=/api

# Database
DATABASE_URL="file:../database/meteroa.db"

# JWT（若留空，服务端首次启动将自动生成 64 位随机密钥并持久化到 server/database/.jwt-secret）
JWT_SECRET_KEY=your-strong-secret-key-here
JWT_ALGORITHM=HS256
JWT_EXPIRE_DAYS=7

# Server
PORT=8001

# Vault（密码保险箱 AES-256-GCM 加密密钥，生产环境务必更换）
VAULT_KEY=your-strong-vault-key-here

# AI Assistant（可选，亦可在 Web 管理后台「大模型配置」动态修改并即时生效）
# AI_BASE_URL=https://api.deepseek.com/v1
# AI_API_KEY=sk-xxxx
# AI_MODEL=deepseek-chat
```

### 1.3 后端服务启动（`server/`）

```bash
cd server

# 安装依赖
pnpm install

# 生成 Prisma 客户端与推送表结构
pnpm prisma:generate
npx prisma db push

# 启动开发服务器（端口 8001）
pnpm dev
```

- 健康检查：`http://localhost:8001/health`
- Swagger 接口文档：`http://localhost:8001/api-docs`
- 首次启动会自动初始化默认管理员账号（`admin` / `admin123456`，可通过 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 覆盖）与默认收支分类。

### 1.4 Web 管理后台开发（`web/`）

```bash
cd web

# 安装依赖
npm install

# 启动开发服务器（http://localhost:5173，自动代理 /api 到 localhost:8001）
npm run dev

# 生产构建
npm run build
npm run preview
```

### 1.5 移动端 Uni-app 开发（`mobile/`）

```bash
cd mobile

# 安装依赖
pnpm install

# H5 开发调试
pnpm dev:h5

# 微信小程序开发调试
pnpm dev:mp-weixin

# App 端调试（或通过 HBuilderX 运行到手机基座 / 云打包 APK）
pnpm dev:app-plus

# 生产构建
pnpm build:h5
pnpm build:mp-weixin
```

---

## 2. 一键本地启动脚本

项目根目录提供跨平台一键本地启动脚本，可自动检测可用包管理器（实测 `pnpm -v` 可用时优先使用，不可用自动回退 `npm`）、自动安装缺失依赖并在启动前执行 `npx prisma db push --skip-generate` 同步数据库表结构：

- **Windows**：双击或命令行运行根目录 `start.bat`（分别在两个独立窗口启动 `server:8001` 与 `web:5173`）
- **Linux / macOS**：执行 `bash start.sh`（后台拉起 `server` 与 `web`，日志输出至 `logs/`，按 `Ctrl+C` 一键停止清理）

---

## 3. 生产环境 Docker 部署

项目采用**前后端分离镜像 + Nginx 单入口反代网关 + 双轨 Compose 编排**架构：
- `docker-compose.build.yml`：用于本地从源码构建镜像 `meteroa/meteroa-server:latest` 与 `meteroa/meteroa-adminweb:latest`。
- `docker-compose.prod.yml`：纯镜像生产运行编排（`pull_policy: missing`，优先使用本地已构建或导入的缓存镜像）。
- 对外仅暴露管理后台 Nginx 端口 `0.0.0.0:89:80`，后端 `8001` 端口仅在内部网络 `meteroa-network` 暴露，业务 API 经由 Nginx `auth_request` 鉴权门禁转发。

### 3.1 准备工作

1. **配置生产 `.env` 文件**（置于 `docker-compose.*.yml` 同级目录）：
   - 强烈建议显式配置强随机 `VAULT_KEY`（密码保险箱 AES 加密密钥）。
   - `JWT_SECRET_KEY` 若留空，后端首次启动会自动生成强随机密钥并保存至 `./data/database/.jwt-secret`。
2. **可选 HTTPS 证书**：如需自定义 HTTPS 反向代理，可参考 `web/certs/README.md` 准备 `fullchain.pem` 与 `privkey.pem`。

### 3.2 启动服务（支持两种方式）

#### 方式 A：使用一键部署脚本（推荐：飞牛云 fnOS / 群晖 / Linux 服务器）

```bash
# 首次赋予执行权限
chmod +x deploy.sh

# 一键就绪数据目录、初始化空库并启动容器
./deploy.sh up

# 常用运维指令
./deploy.sh logs      # 查看实时运行日志
./deploy.sh restart   # 重启服务（覆盖数据库文件后执行此项）
./deploy.sh status    # 查看容器运行状态
./deploy.sh db:sync   # 手动同步 Prisma 表结构
./deploy.sh down      # 停止服务
```

#### 方式 B：原生 Docker Compose 命令

```bash
# 1. 如需从源码本地构建镜像
docker compose -f docker-compose.build.yml build

# 2. 启动生产容器（后台运行）
docker compose -f docker-compose.prod.yml up -d

# 3. 验证服务状态与日志
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f
```

> **关于 NAS / Docker 管理面板（Portainer / OpenShip / 群晖 Container Manager）的特别提示：**
> 1. **端口绑定**：Compose 文件中已显式使用 `"0.0.0.0:89:80"`，防止面板部署时默认收窄为 `127.0.0.1` 导致局域网无法访问。
> 2. **卷挂载路径**：仓库内 `docker-compose.*.yml` 默认使用相对路径 `./data/database:/app/database` 和 `./data/uploads:/app/uploads` 以便 CLI 随目录迁移。若通过 Portainer / 群晖面板通过 Docker API 原样提交 Compose 原文，请将 `./data/...` 改为宿主机**绝对路径**（如 `/volume1/docker/meteroa/data/database`），否则守护进程会按命名卷解析并报 `includes invalid characters for a local volume name`。

### 3.3 服务访问地址

- **Web 管理后台**：`http://<服务器IP>:89`
- **移动端 / H5 接口地址**：`http://<服务器IP>:89/api`（在移动端登录页「服务器地址」中填写）
- **健康检查**：`http://<服务器IP>:89/health`（或内部 `http://localhost:8001/health`）

### 3.4 安全建议

1. 首次登录 Web 管理后台（默认账号 `admin` / `admin123456`）后，请尽快修改或加强配置。
2. 生产环境务必设置强随机 `VAULT_KEY`，且备份数据时连同 `.jwt-secret` 与 `database/`、`uploads/` 一并妥善保管。
3. 建议前置 HTTPS 反向代理（如 Caddy / 宝塔 / NAS 反向代理）以加密传输。

---

## 4. 数据库管理与热迁移

### 4.1 空库自愈初始化

当挂载目录 `<data>/database/` 下不存在 `meteroa.db` 时，容器启动命令会自动执行：

```bash
npx prisma db push --skip-generate && node dist/index.js
```

自动建表并初始化默认管理员（`admin` / `admin123456`）及收支分类字典。同时阿里 Zvec 向量索引持久化目录位于 `<data>/database/zvec/`。

### 4.2 数据库文件覆盖与恢复

1. 直接将本地或备份的 `meteroa.db` 复制并覆盖到挂载目录（生产为 `./data/database/meteroa.db`，本地开发为 `server/database/meteroa.db`）。
2. 执行 `./deploy.sh restart`（或重启对应后端服务）。
3. 系统会在启动时校验表结构兼容性并平滑加载既有数据，不会冲刷或清空业务数据。

---

## 5. 常用命令参考

```bash
# 查看数据库可视化面板（本地开发）
cd server && pnpm prisma:studio

# 备份生产数据库与上传附件
cp -r data/database data/database-backup-$(date +%Y%m%d)
cp -r data/uploads data/uploads-backup-$(date +%Y%m%d)

# 进入后端容器排查
docker compose -f docker-compose.prod.yml exec server sh
```

---

## 附录：生产网络架构

```text
┌─────────────────────────────────────────────────────────────┐
│                   客户端请求                                 │
│         Web 管理后台 / 移动 App / 浏览器 H5 / 小程序          │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP :89
                            ▼
┌─────────────────────────────────────────────────────────────┐
│             Nginx 网关容器 (meteroa-adminweb :80)            │
│  - 静态托管 Web 管理后台 SPA                                  │
│  - 公开直通：/api/auth/login|register, /api/admin/login      │
│  - 静态图片直通：/api/uploads/                               │
│  - 鉴权门禁：/api/* 经 auth_request → /_auth_validate        │
└───────────────────────────┬─────────────────────────────────┘
                            │ 内部网络 meteroa-network :8001
                            ▼
┌─────────────────────────────────────────────────────────────┐
│             Express 后端容器 (meteroa-server :8001)          │
│  - REST API (/api/*) + Swagger (/api-docs)                  │
│  - AI 多模态识图与自然语言助理 + Zvec 嵌入式向量检索          │
│  - 数据持久化：/app/database (SQLite + Zvec)、/app/uploads   │
└─────────────────────────────────────────────────────────────┘
```
