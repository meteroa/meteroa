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

# 启动开发服务器
pnpm dev

# 服务访问地址
# http://localhost:3000
# 健康检查: http://localhost:3000/health
```

### 1.3 环境变量

创建 `.env` 文件（参考 `.env.example`）：

```env
PORT=3000
DATABASE_URL="file:./data/familyhub.db"
JWT_SECRET=your-strong-secret-key-here
JWT_EXPIRE_DAYS=7
```

### 1.4 Uni-app 前端开发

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
JWT_SECRET=test-environment-secret-key
JWT_EXPIRE_DAYS=1
```

---

## 3. 生产环境部署

### 3.1 准备工作

1. **SSL 证书**
   - 从 Let's Encrypt 或其他证书颁发机构获取证书
   - 将 `fullchain.pem` 和 `privkey.pem` 放入 `nginx/certs/` 目录

2. **环境变量配置**
   ```env
   PORT=3000
   DATABASE_URL="file:./data/familyhub.db"
   JWT_SECRET=your-production-secret-key-must-be-very-long-and-secure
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
- 健康检查: `https://your-domain/health`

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
# 后端开发
cd backend-node
pnpm dev          # 启动开发服务器
pnpm build        # 构建生产版本
pnpm start        # 运行生产版本

# 前端开发
cd mobile
pnpm dev:h5       # H5 开发
pnpm build:h5     # H5 构建
```

---

## 附录：服务架构

```
┌─────────────────────────────────────────────────────────────┐
│                     客户端请求                              │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Nginx (反向代理)                       │
│  - SSL 终止                                                 │
│  - 请求路由                                                 │
│  - 静态文件服务                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Express 后端服务                         │
│  - 认证授权 (JWT)                                           │
│  - REST API                                                 │
│  - 业务逻辑处理                                             │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   SQLite 数据库 (Prisma)                    │
│  - 用户数据                                                 │
│  - 家庭数据                                                 │
│  - 记账记录                                                 │
│  - 车辆数据                                                 │
└─────────────────────────────────────────────────────────────┘
```
