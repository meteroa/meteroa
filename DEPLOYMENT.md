# FamilyHub 部署文档

## 目录

1. [本地开发环境](#1-本地开发环境)
2. [测试环境](#2-测试环境)
3. [生产环境部署](#3-生产环境部署)
4. [数据库管理](#4-数据库管理)
5. [常用命令参考](#5-常用命令参考)

---

## 1. 本地开发环境

### 1.1 环境要求

- Node.js 18+
- pnpm (推荐) 或 npm
- SQLite (默认内置)

### 1.2 后端启动

```bash
# 进入后端目录
cd backend-node

# 安装依赖
pnpm install

# 生成 Prisma 客户端
pnpm prisma:generate

# 运行数据库迁移
pnpm prisma:migrate

# 启动开发服务器
pnpm dev

# 服务访问地址
# http://localhost:8001
# 健康检查: http://localhost:8001/health
```

### 1.3 环境变量

创建 `.env` 文件（参考 `.env.example`）：

```env
# Application
APP_NAME=FamilyHub API
APP_VERSION=0.1.0
DEBUG=false
API_PREFIX=/api

# Database
DATABASE_URL="file:./data/familyhub.db"

# JWT
JWT_SECRET_KEY=your-strong-secret-key-here
JWT_ALGORITHM=HS256
JWT_EXPIRE_DAYS=7

# Server
PORT=8001
```

### 1.4 Web SPA 开发

```bash
# 进入 Web 目录
cd web

# 安装依赖
npm install

# 启动开发服务器（自动代理 /api 到 localhost:8001）
npm run dev

# 访问地址
# http://localhost:5173

# 生产构建
npm run build
npm run preview
```

### 1.5 统一开发（Monorepo）

```bash
# 在项目根目录安装 concurrently
npm install

# 同时启动后端 + Web 前端
npm run dev

# 仅启动后端
npm run dev:backend

# 仅启动 Web 前端
npm run dev:web

# 仅启动移动端 H5
npm run dev:mobile

# 生产构建（后端 + Web）
npm run build
```

### 1.6 Uni-app 前端开发

```bash
# 进入前端目录
cd mobile

# 安装依赖
pnpm install

# H5 开发调试
pnpm dev:h5

# 微信小程序开发调试
pnpm dev:mp-weixin

# 构建 H5
pnpm build:h5

# 构建微信小程序
pnpm build:mp-weixin
```

---

## 2. 测试环境

### 2.1 使用 Docker Compose

```bash
# 进入项目目录
cd familyhub

# 创建环境变量文件
cp .env.example .env
# 编辑 .env，设置测试环境配置

# 生成自签名证书（仅测试环境）
cd web/certs
bash generate-certs.sh
cd ../..

# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 2.2 测试环境配置建议

```env
DATABASE_URL="file:./data/meteroa-test.db"
JWT_SECRET_KEY=test-environment-secret-key
JWT_ALGORITHM=HS256
JWT_EXPIRE_DAYS=1
PORT=8001
```

---

## 3. 生产环境部署

### 3.1 准备工作

1. **SSL 证书**
   - 从 Let's Encrypt 或其他证书颁发机构获取证书
   - 将 `fullchain.pem` 和 `privkey.pem` 放入 `web/certs/` 目录

2. **环境变量配置**
   ```env
   PORT=8001
   DATABASE_URL="file:./data/meteroa.db"
   JWT_SECRET_KEY=your-production-secret-key-must-be-very-long-and-secure
   JWT_ALGORITHM=HS256
   JWT_EXPIRE_DAYS=7
   ```

### 3.2 启动服务（支持两种方式）

#### 方式 A：使用一键部署脚本（推荐：飞牛云 fnOS / Linux 服务器）

```bash
# 赋予执行权限（首次）
chmod +x deploy.sh

# 一键就绪环境并启动容器
./deploy.sh up

# 常用运维指令
./deploy.sh logs      # 查看实时运行日志
./deploy.sh restart   # 重启服务（覆盖数据库文件后执行此项）
./deploy.sh status    # 查看容器运行状态
./deploy.sh down      # 停止服务
```

#### 方式 B：原生 Docker Compose 命令

```bash
# 纯镜像生产运行（自动挂载 DATA_DIR 目录，默认 /opt/meteroa/data，必须是绝对路径）
sudo docker compose -f docker-compose.prod.yml up -d

# 验证服务状态
sudo docker compose -f docker-compose.prod.yml ps

# 查看服务日志
sudo docker compose -f docker-compose.prod.yml logs -f
```

> ⚠ **`DATA_DIR` 必须是绝对路径**。用 `docker compose` 命令行部署时相对路径也能工作（CLI 会展开成绝对路径），但 **Portainer / OpenShip / 群晖 Container Manager 等面板是通过 Docker API 原样提交 compose 原文的**，守护进程收到相对路径后会改按**命名卷**解析，卷名不允许 `.` 与 `/`，于是直接报 `includes invalid characters for a local volume name ... If you intended to pass a host directory, use absolute path`。按平台设置：Linux / NAS 如 `DATA_DIR=/volume1/docker/meteroa/data`，Windows 如 `DATA_DIR=C:\Users\<用户名>\meteroa\data`。
>
> `DATA_DIR` 需指向 `database/` 与 `uploads/` 的**父目录**；若历史数据落在「部署目录/data/」下，务必保留末尾的 `/data`，否则容器会看到空目录并按新部署初始化。

### 3.3 数据库自动建表与文件覆盖迁移说明

1. **自动创建（全新安装）**：
   - 当 `<DATA_DIR>/database/`（默认 `/opt/meteroa/data/database/`）为空或没有 `meteroa.db` 时，后端容器启动时会自动执行 `npx prisma db push --skip-generate`，全自动创建所有数据表并初始化默认管理员（`admin` / `admin123456`）及分类字典，无需任何手动 SQL 操作。
2. **后期数据库文件覆盖（数据迁移与恢复）**：
   - 支持随时用备份或本地的 SQLite 数据库覆盖生产库；
   - 操作方法：直接将你的 `meteroa.db` 文件复制并替换到 `<DATA_DIR>/database/meteroa.db`；
   - 替换完成后，执行 `./deploy.sh restart`（或 `sudo docker compose -f docker-compose.prod.yml restart server`）；
   - 系统会自动校验表结构完整性并平滑加载既有数据，绝不冲刷、清空或损坏你的业务数据。

### 3.4 服务访问

- 管理后台 Web: `http://<服务器IP>:89`
- 后端 API (内部): 容器暴露 `8001`，由管理后台 Nginx 统一反代网关转发
- 健康检查: `http://<服务器IP>:89/api/health`

### 3.4 安全建议

1. **JWT 密钥**
   - 使用至少 32 位的随机字符串作为 `JWT_SECRET`
   - 定期轮换密钥

2. **HTTPS**
   - 始终使用 HTTPS
   - 配置适当的 SSL 协议和加密套件

3. **防火墙**
   - 只开放必要端口（80, 443）
   - 限制数据库访问权限

4. **备份**
   - 定期备份数据库文件
   - 备份频率建议：每日全量备份

---

## 4. 数据库管理

### 4.1 Prisma 命令

```bash
cd backend-node

# 查看数据库
pnpm prisma:studio

# 生成客户端
pnpm prisma:generate

# 创建迁移
pnpm prisma:migrate
```

### 4.2 数据库文件

```bash
# 查看数据库文件
ls -la backend-node/data/familyhub.db

# SQLite 命令行
sqlite3 backend-node/data/familyhub.db

# 备份数据库
cp backend-node/data/familyhub.db backup/familyhub-$(date +%Y%m%d).db
```

---

## 5. 常用命令参考

### 5.1 Docker 命令

```bash
# 启动服务
docker-compose up -d

# 停止服务
docker-compose down

# 重启服务
docker-compose restart

# 查看日志
docker-compose logs -f

# 查看容器状态
docker-compose ps

# 进入容器
docker-compose exec backend sh

# 重新构建镜像
docker-compose build
```

### 5.2 开发命令

```bash
# Monorepo 统一开发（后端 + Web 前端同时启动）
npm run dev

# 后端开发
cd backend-node
pnpm dev          # 启动开发服务器 (port 8001)
pnpm build        # 构建生产版本
pnpm start        # 运行生产版本

# Web SPA 开发
cd web
npm run dev       # 开发服务器 (port 5173，代理 /api → localhost:8001)
npm run build     # 生产构建
npm run preview   # 预览生产构建

# 移动端开发
cd mobile
pnpm dev:h5       # H5 开发
pnpm dev:mp-weixin # 微信小程序开发
pnpm build:h5     # H5 构建
```

---

## 附录：服务架构

```
┌─────────────────────────────────────────────────────────────┐
│                     客户端请求                              │
│              Web SPA / 移动端 H5 / 小程序                   │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Nginx (反向代理)                       │
│  - SSL 终止                                                 │
│  - 请求路由 (/api → 后端, / → Web SPA 静态文件)           │
│  - 静态文件服务                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Express 后端服务 (:8001)                 │
│  - 认证授权 (JWT)                                           │
│  - REST API (/api)                                          │
│  - 业务逻辑处理                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   SQLite 数据库 (Prisma)                    │
│  - 用户、家庭、记账、车辆、实体、资产                        │
└─────────────────────────────────────────────────────────────┘
```
