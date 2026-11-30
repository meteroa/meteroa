# 觅途家 (Meteroa)

> 寻路归家 · 温暖每一程

**觅途家（Meteroa）** 是一站式现代化家庭综合管理与协同平台，涵盖家庭共享记账与预算、智惠采买（小票拍照识别与跨店比价）、灵感厨房（食材库与 AI 临期组菜）、人情礼薄、车辆全生命周期追踪、家庭资产管护与 AI 估值、健康档案、密码保险箱、文件证件库、积分奖励、家谱传记、待办与重要日期提醒，以及内置基于 `@zvec/zvec` 向量检索的 AI 智能生活管家。

---

## 文档导航

所有项目文档已集中归档至 [`docs/`](./docs/) 目录：

- 📖 [用户使用说明](./docs/用户使用说明.md) — 面向家庭成员（移动端）与管理员（Web 后台）的完整操作手册
- 📋 [需求文档](./docs/需求文档.md) — 产品定位、系统架构、36 个路由模块与 33 张数据模型全景规格
- 🚀 [部署文档](./docs/部署文档.md) — 本地开发、一键启动脚本（`start.bat` / `start.sh`）、Docker 双轨编排（`deploy.sh`）与热迁移指南
- 📐 [开发规范](./docs/开发规范.md) — 项目通用工程规范、容器化标准与安全质量基线
- 📝 [Prompts 日志](./docs/prompts-log.md) — 关键演进指令与架构决策记录
- 📜 [变更日志](./CHANGELOG.md) — 按 Keep a Changelog 维护的版本演进记录

---

## 工程结构

```text
meteroa/
├── server/                # Express + TypeScript + Prisma + SQLite + @zvec/zvec
│   ├── src/
│   │   ├── index.ts       # 启动入口（自动建表、初始化管理员与默认分类）
│   │   ├── app.ts         # Express 应用配置（Swagger /uploads 防缓存）
│   │   ├── config/        # 环境变量与 JWT/Vault 密钥管理
│   │   ├── middleware/    # JWT 鉴权、Pino 日志与错误处理
│   │   ├── routes/        # 36 个 REST API 路由模块
│   │   ├── services/      # AI 多模态、Zvec 向量检索、实体/文件引用/审计服务
│   │   └── utils/         # PBKDF2 密码哈希、JWT、统一响应封装
│   └── prisma/
│       └── schema.prisma  # 33 张核心业务数据模型
├── web/                   # Vite 5 + Vue 3.5 + Element Plus + TailwindCSS v4 + ECharts 6
│   ├── nginx.conf         # 生产单入口反代网关（auth_request 鉴权门禁）
│   └── src/
│       ├── api/           # Axios 客户端（防缓存拦截）与类型化接口
│       ├── stores/        # Pinia 状态管理
│       ├── router/        # 管理员后台路由守卫（27 个管理视图）
│       └── views/admin/   # 全模块管理台账、大模型配置、向量控制台、数据导入导出
├── mobile/                # Uni-app (Vue 3.4 + TMUI 3.2.17 + uCharts)
│   └── src/
│       ├── config/        # 16 大功能模块注册表与环境配置
│       ├── components/    # FHTabbar 扇形菜单、FHHeader、FHChart、FHMention 等
│       ├── pages/         # 40+ 业务页面（H5 / 微信小程序 / Android/iOS App）
│       └── utils/         # 统一 API 客户端与工具函数
├── docs/                  # 集中放置的全部项目文档
├── docker-compose.build.yml
├── docker-compose.prod.yml
├── deploy.sh              # Linux / NAS 生产 Docker 一键运维脚本
├── start.bat / start.sh   # Windows / Linux 本地一键启动脚本
└── CHANGELOG.md
```

---

## 技术栈

- **后端**：Node.js 18+ + Express 4 + TypeScript 5 + Prisma 5 + SQLite + `@zvec/zvec` 0.7.1 + Sharp + Multer + Pino
- **Web 管理后台**：Vite 5 + Vue 3.5 + Pinia 2 + Vue Router 4 + Element Plus + TailwindCSS v4 + ECharts 6
- **移动端**：Uni-app (Vue 3.4) + TMUI 3.2.17 + uCharts
- **安全与加密**：JWT (HS256)、PBKDF2-HMAC-SHA256 (120,000 次迭代)、AES-256-GCM（密码保险箱）

---

## 快速启动

### 方式一：本地一键启动（推荐开发调试）

- **Windows**：直接运行根目录 `start.bat`
- **Linux / macOS**：执行 `bash start.sh`

启动后访问：
- **Web 管理后台**：`http://localhost:5173`（默认管理员：`admin` / `admin123456`）
- **后端服务**：`http://localhost:8001`（健康检查 `GET /health`，接口文档 `GET /api-docs`）

### 方式二：Docker 生产部署

```bash
# 构建镜像（首次或源码变更后）
docker compose -f docker-compose.build.yml build

# 一键就绪数据目录并启动生产服务
chmod +x deploy.sh
./deploy.sh up
```

启动后统一通过 Nginx 网关 `http://<服务器IP>:89` 访问管理后台，移动端在登录页「服务器地址」填入 `http://<服务器IP>:89/api`。详细说明请参阅 [部署文档](./docs/部署文档.md)。
