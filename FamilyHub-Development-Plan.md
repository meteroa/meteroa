# FamilyHub 家庭综合管理系统 - 开发计划

> **版本:** v2.0  
> **更新日期:** 2026-05-01  
> **当前状态:** 后端已迁移至 Node.js + Express + TypeScript，前端已接入真实 API  
> **目标平台:** Uni-app Android 客户端 + Express 单体后端

---

## 1. 技术栈说明

### 1.1 当前技术栈

- **后端框架:** Express + TypeScript
- **ORM:** Prisma
- **数据库:** SQLite (开发) / MySQL/PostgreSQL (生产)
- **认证:** JWT (HS256)
- **密码哈希:** PBKDF2-HMAC-SHA256 (120000 次迭代)
- **前端:** Uni-app (Vue3)

### 1.2 技术优势

- **类型安全:** TypeScript 提供编译时类型检查
- **统一技术栈:** 前后端均使用 JavaScript/TypeScript，便于维护
- **Prisma ORM:** 类型安全的数据库访问，自动生成客户端
- **生态丰富:** npm 生态包丰富，开发工具链成熟

---

## 2. 技术方案

| 层级 | 方案 | 说明 |
|------|------|------|
| 移动端 | Uni-app (Vue3) | Android 首发，后续可扩展 |
| 后端 | Express + TypeScript | 类型安全，生态成熟 |
| ORM | Prisma | 类型安全的数据库访问，自动迁移 |
| 鉴权 | JWT (HS256) | 移动端简单可靠 |
| 开发数据库 | SQLite | 零部署，方便本地快速验证 |
| 生产数据库 | MySQL/PostgreSQL | 满足长期部署，Prisma 无缝切换 |
| 部署 | Docker + Node.js | 容器化部署，易于运维 |

---

## 3. MVP 范围

### 3.1 第 1 阶段必须完成

- 用户注册
- 用户登录
- 当前用户信息查询
- 创建家庭
- 加入家庭
- 切换家庭
- 家庭成员查看
- 记账分类查询
- 自定义记账分类
- 新增记账
- 月度记录列表
- 月度统计

### 3.2 第 2 阶段扩展

- 记账修改、删除、年度统计
- 车辆管理与费用同步记账
- 资产管理
- 家庭待办
- 图片上传

### 3.3 车辆管理详细功能

#### 车辆档案

- 支持维护车辆基础信息：品牌、车系、年款、车型、车牌、购车日期
- 支持维护当前里程、默认燃油标号、默认油价参考
- 支持一人维护、多家庭成员共享查看
- 支持在多个车辆之间切换查看各自油耗数据

#### 加油记录

- 新增加油记录时，必填字段包括：加油日期、加油时间、当前里程
- 支持录入机显单价、加油量、机显金额，并自动联动计算
- 支持录入实付单价、优惠金额、实付金额
- 支持标记"是否跳枪""油量警告灯是否点亮"
- 支持录入加油站名称、燃油标号等可选信息
- 每条加油记录保存后，自动更新车辆当前里程
- 每条加油记录同步生成一笔家庭记账支出，归类到交通/加油费用

#### 油耗计算逻辑

- 以相邻两次有效加油记录之间的里程差和加油量计算单次油耗
- 支持计算"升/百公里"作为主要展示指标
- 对未形成完整区间的记录，仅保存数据，不参与单次油耗计算
- 当记录被标记为异常或关键字段缺失时，不纳入平均油耗统计
- 为后续支持电车/混动车预留扩展空间，当前版本先实现燃油车逻辑

#### 油耗列表页

- 按年份筛选油耗记录
- 顶部展示年度汇总：年度油费、年度平均油耗、年度累计里程
- 列表展示每次记录日期、对应油耗值、当时总里程
- 油耗异常值用强调色显示，便于识别
- 点击列表项进入记录详情页，查看本次加油的完整字段

#### 油耗首页与统计页

- 首页展示最新油耗值
- 展示油耗评级，按自定义分档规则输出 A/B/C/D 等级
- 展示关键统计指标：平均油耗、平均行程、平均油费、累计行程、累计油费、总计优惠
- 支持按"全部/年度/指定车辆"维度筛选统计口径

#### 趋势分析

- 提供油耗变化趋势图，按时间展示每次油耗点位
- 支持叠加城市参考高位/低位油耗区间，作为对比线
- 支持识别异常波动区间，为后续维护提醒做基础

### 3.4 第 3 阶段客户端接入

- Uni-app 项目初始化
- 登录注册页面
- 首页与记账页
- 统计页
- 家庭切换与成员页

---

## 4. 里程碑

| 里程碑 | 内容 | 状态 |
|------|------|------|
| M1 | 后端项目初始化与数据库模型 | 已完成 |
| M2 | 登录、家庭、记账主链路 API | 已完成 |
| M3 | 记账完善与车辆油耗模块 | 已完成 |
| M4 | Uni-app 客户端接入 | 已完成（核心页面已接入真实 API） |
| M5 | 后端迁移至 Node.js + Express + TypeScript | 已完成 |
| M6 | 集成测试与部署 | 待开始 |

---

## 5. 界面设计规范

### 5.1 设计来源与适配原则

界面设计参考 [UI.md](/C:/Users/ltluo/OneDrive/工作/project/familyhub/UI.md) 中的设计系统，整体方向借鉴其"黑白界面骨架 + 内容层承担视觉重点"的思路，但结合 FamilyHub 的家庭工具属性做移动端适配：

- 整体界面保持克制、清爽、工具化，不做营销页风格
- 页面框架以黑白和浅灰为主，彩色仅用于图表、状态、重点数据和车辆油耗内容
- 交互形态使用圆角胶囊按钮、圆形主操作按钮、简洁卡片和分组列表
- 强调数据可读性，优先服务记账、油耗、统计、切换家庭等高频操作

### 5.2 视觉主题

- 主色基底：`#000000`、`#ffffff`
- 页面背景：白色为主，局部使用极浅灰分区
- 弱化层：`rgba(0, 0, 0, 0.08)` 用于次级按钮、筛选底板、轻量浮层
- 内容强调色：
  - 绿色：主操作、正向状态、油耗较优值、确认按钮
  - 红色：异常油耗、高支出、风险提醒
  - 蓝色：车辆数据标记、趋势辅助线、信息提示

### 5.3 字体与排版

- 主字体风格参考 `UI.md` 的轻量现代无衬线体系
- 移动端优先使用系统可用字体，风格目标为清晰、轻盈、紧凑
- 标题层级：
  - 页面标题：32px-36px，字重中等偏上
  - 模块标题：22px-26px，字重中等
  - 数据主值：36px-56px，强调数字冲击力
  - 正文与表单：14px-16px
  - 辅助标签：11px-13px

### 5.4 组件规范

#### 按钮

- 主按钮：高对比胶囊按钮，圆角 24px-50px，用于"保存""新增""确认"
- 次按钮：白底描边或浅灰底，用于切换、筛选、辅助操作
- 图标按钮：圆形，用于返回、更多操作、快捷入口
- 底部中心主操作按钮：绿色圆形加号按钮，用于"记一笔""加油"等高频新增行为

#### 卡片

- 卡片圆角控制在 8px 左右
- 首页、油耗页、统计页均使用大卡片承载核心数据
- 卡片内遵循"主值大、说明小、分组清晰"的布局规则

### 5.5 页面布局原则

- 以移动端单列布局为主
- 顶部展示核心摘要，中部展示卡片或列表，下方保留主操作入口
- 高频页面优先单手操作区设计，主按钮尽量落在底部易触达区域
- 图表不追求复杂装饰，优先展示趋势、对比和异常点

---

## 6. 当前仓库已落地内容

### 6.1 代码结构

```text
backend-node/
  src/
    index.ts                    # 入口点
    app.ts                      # Express 应用配置
    config/
      index.ts                  # 环境配置
    middleware/
      auth.ts                   # JWT 认证中间件
      error.ts                  # 错误处理
    utils/
      password.ts               # PBKDF2 密码哈希
      jwt.ts                    # 自定义 JWT 实现
      response.ts               # API 响应格式化
      phone.ts                  # 手机号脱敏
    routes/
      index.ts                  # 路由聚合
      auth.routes.ts            # 认证路由
      user.routes.ts            # 用户路由
      family.routes.ts          # 家庭路由
      accounting.routes.ts      # 记账路由
      vehicle.routes.ts         # 车辆路由
    scripts/
      seed.ts                   # 默认分类种子数据
  prisma/
    schema.prisma               # Prisma 数据模型
  package.json
  tsconfig.json
  Dockerfile
  .env

mobile/
  App.vue
  main.js
  pages.json
  manifest.json
  uni.scss
  components/
    FHHeader.vue
    FHMetricGrid.vue
  pages/
    login/index.vue
    register/index.vue
    family/index.vue
    statistics/index.vue
    vehicle/list.vue
    vehicle/refuel.vue
    tabbar/home/index.vue
    tabbar/accounting/index.vue
    tabbar/vehicle/index.vue
    tabbar/my/index.vue
  utils/
    api.js
```

### 6.2 已实现接口

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/user/info

POST /api/family
GET  /api/family
GET  /api/family/list
POST /api/family/switch
POST /api/family/invite
POST /api/family/join
GET  /api/family/members

GET  /api/accounting/categories
POST /api/accounting/categories
POST /api/accounting/records
PUT  /api/accounting/records/:id
DELETE /api/accounting/records/:id
GET  /api/accounting/records
GET  /api/accounting/statistics/monthly
GET  /api/accounting/statistics/yearly

POST /api/vehicles
GET  /api/vehicles
GET  /api/vehicles/:id
PUT  /api/vehicles/:id
POST /api/vehicles/:id/fuel
GET  /api/vehicles/:id/fuel
GET  /api/vehicles/:id/fuel/stats
```

### 6.3 数据模型 (Prisma Schema)

| 模型 | 表名 | 说明 |
|------|------|------|
| User | users | 用户账户 |
| FamilyGroup | family_groups | 家庭组 |
| FamilyMember | family_members | 成员关系 |
| AccountingCategory | accounting_categories | 记账分类 |
| AccountingRecord | accounting_records | 记账记录 |
| Vehicle | vehicles | 车辆 |
| FuelRecord | fuel_records | 加油记录 |

### 6.4 本地开发特点

- 默认数据库为 `familyhub.db` (SQLite)
- Prisma 自动管理数据库迁移
- 首次启动自动注入默认记账分类
- 支持无缝切换到 MySQL/PostgreSQL

---

## 7. 开发命令

### 后端 (backend-node)

```bash
# 安装依赖
npm install

# 生成 Prisma 客户端
npx prisma generate

# 运行数据库迁移
npx prisma migrate dev

# 开发模式启动
npm run dev

# 构建
npm run build

# 生产模式启动
npm start

# 数据库可视化
npx prisma studio
```

### 前端 (mobile)

```bash
# 安装依赖
npm install

# H5 开发
npm run dev:h5

# Android 开发
npm run dev:app-android

# 构建 Android
npm run build:app-android
```

---

## 8. 下一步执行顺序

### 8.1 后端优化

1. ✅ 迁移至 Node.js + Express + TypeScript
2. 增加单元测试与集成测试
3. 增加 API 文档 (Swagger/OpenAPI)
4. 增加日志系统与错误追踪
5. 生产环境配置 (MySQL/PostgreSQL)

### 8.2 前端优化

1. 完善车辆油耗页面交互
2. 增加离线缓存支持
3. 优化图表展示
4. 增加图片上传功能

### 8.3 第 2 阶段扩展功能

1. 资产管理模块
2. 家庭待办模块
3. 图片上传与存储
4. 消息通知

---

## 9. 本轮执行说明

本轮开发已完成：

- **后端技术栈迁移:**
  - Python FastAPI → Node.js + Express + TypeScript
  - sqlite3 直接操作 → Prisma ORM
  - 保持所有 API 完全兼容
  - 保持密码哈希和 JWT 认证一致

- **项目结构优化:**
  - 清晰的分层架构 (routes/middleware/utils/config)
  - TypeScript 类型安全
  - Prisma 自动迁移和类型生成

- **开发体验提升:**
  - tsx 热重载开发模式
  - Prisma Studio 数据库可视化
  - 完整的 npm scripts

下一轮建议：

- 完善端到端集成测试
- 增加 API 文档
- 部署文档与生产环境配置
- 第 2 阶段扩展功能（资产管理、家庭待办、图片上传）
