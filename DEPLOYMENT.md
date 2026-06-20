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
# http://localhost:8000
# 健康检查: http://localhost:8000/health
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
PORT=8000
```

### 1.4 Web SPA 开发

```bash
# 进入 Web 目录
cd web

# 安装依赖
npm install

# 启动开发服务器（自动代理 /api 到 localhost:8000）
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
cd nginx/certs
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
DATABASE_URL="file:./data/familyhub-test.db"
JWT_SECRET_KEY=test-environment-secret-key
JWT_ALGORITHM=HS256
JWT_EXPIRE_DAYS=1
PORT=8000
```

---

## 3. 生产环境部署

### 3.1 准备工作

1. **SSL 证书**
   - 从 Let's Encrypt 或其他证书颁发机构获取证书
   - 将 `fullchain.pem` 和 `privkey.pem` 放入 `nginx/certs/` 目录

2. **环境变量配置**
   ```env
   PORT=8000
   DATABASE_URL="file:./data/familyhub.db"
   JWT_SECRET_KEY=your-production-secret-key-must-be-very-long-and-secure
   JWT_ALGORITHM=HS256
   JWT_EXPIRE_DAYS=7
   ```

### 3.2 启动服务

```bash
# 进入项目目录
cd familyhub

# 启动服务（后台运行）
docker-compose up -d

# 验证服务状态
docker-compose ps

# 查看服务日志
docker-compose logs -f backend
docker-compose logs -f nginx
```

### 3.3 服务访问

- API 地址: `https://your-domain/api/`
- Web 前端: `https://your-domain/`
- 健康检查: `https://your-domain/api/health`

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
pnpm dev          # 启动开发服务器 (port 8000)
pnpm build        # 构建生产版本
pnpm start        # 运行生产版本

# Web SPA 开发
cd web
npm run dev       # 开发服务器 (port 5173，代理 /api → localhost:8000)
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
│                    Express 后端服务 (:8000)                 │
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
