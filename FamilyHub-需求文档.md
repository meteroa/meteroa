# FamilyHub 需求文档

> 版本：1.0  
> 更新日期：2026-06-16  
> 项目状态：开发中（核心功能已实现，移动端 UI 持续优化）

---

## 1. 项目概述

### 1.1 产品定位

FamilyHub 是一个面向家庭场景的全栈协作平台，将**记账、资产管理、车辆追踪、待办提醒、家庭日志、数据导出**整合在一个系统中，让家庭成员在一个应用内完成日常协作。

### 1.2 核心价值

- **一站式**：替代分散的记账 App、车辆 App、待办 App，统一家庭数据
- **多成员协作**：基于家庭为单位的权限模型，所有成员共享数据、协同操作
- **多端覆盖**：Web SPA（桌面/移动浏览器）+ 移动 App（H5 / 微信小程序）
- **实体归集**：万物皆实体，记账/待办/日志均可归属到具体的人、车、房、宠物等

### 1.3 目标用户

- 有共同记账需求的家庭（情侣/夫妻/三代同堂）
- 有车辆管理需求的私家车主
- 有资产追踪需求的家庭（房产/存款/投资/贵重物品）
- 有家庭协作需求的成员（共享待办、日志记录、事件追踪）

---

## 2. 技术架构

### 2.1 系统架构

```
┌─────────────────────────────────────────────┐
│                   客户端                      │
│  ┌──────────────┐  ┌───────────────────────┐ │
│  │  Web SPA     │  │  Mobile App           │ │
│  │  Vite 5      │  │  Uni-app (H5/小程序)   │ │
│  │  Vue 3.5     │  │  Vue 3 + TMUI 3.2.17  │ │
│  │  Pinia 2     │  │  uCharts              │ │
│  │  TailwindCSS │  │  Canvas API           │ │
│  │  ECharts 6   │  │                       │ │
│  └──────┬───────┘  └───────────┬───────────┘ │
│         │ axios               │ uni.request  │
└─────────┼─────────────────────┼──────────────┘
          │                     │
          └──────────┬──────────┘
                     │  HTTP / REST
                     ▼
          ┌──────────────────────┐
          │   Backend API        │
          │   Express + TS       │
          │   Port: 8000         │
          │   JWT Auth           │
          │   20 route modules   │
          └──────────┬───────────┘
                     │ Prisma ORM
                     ▼
          ┌──────────────────────┐
          │   SQLite (dev)       │
          │   15+ data models    │
          └──────────────────────┘
```

### 2.2 技术栈

| 层级 | 技术 | 版本约束 |
|------|------|----------|
| 后端框架 | Express + TypeScript | Node.js 22.8.0 |
| ORM | Prisma | - |
| 数据库 | SQLite（开发） | - |
| 认证 | JWT (HS256) | - |
| 密码加密 | PBKDF2-HMAC-SHA256 | 120,000 次迭代 |
| Web 前端 | Vite 5 + Vue 3.5 + Pinia 2 + Vue Router 4 | Vite 5.x（Node 22.8.0 限制） |
| Web 样式 | TailwindCSS v4 | - |
| Web 图表 | ECharts 6 | - |
| 移动端框架 | Uni-app (Vue 3) | - |
| 移动端 UI | TMUI 3.2.17 | - |
| 移动端图表 | uCharts (@qiun/ucharts) | - |

### 2.3 API 规范

- 前缀：`/api`
- 响应格式：`{ code: number, msg: string, data: T | null }`
- 成功码：`200`
- 认证：`Authorization: Bearer <token>`
- 错误码：`400`（参数错误）、`401`（未认证）、`403`（无权限）、`404`（不存在）、`500`（服务器错误）

---

## 3. 功能需求

### 3.1 用户与认证

#### FR-AUTH-001 用户注册

- **输入**：昵称、手机号、密码（≥6 位）
- **规则**：手机号唯一；密码 PBKDF2 加密存储
- **输出**：注册成功后跳转登录页

#### FR-AUTH-002 用户登录

- **输入**：手机号、密码
- **规则**：校验密码后签发 JWT token
- **输出**：`{ token, user }`；token 存储到本地；自动跳转首页

#### FR-AUTH-031 用户信息

- **读取**：`GET /api/user/info` 返回当前用户信息
- **更新**：`PUT /api/user/info` 更新昵称、手机号、头像

#### FR-AUTH-003 认证中间件

- 所有 `/api/*` 路由（除 auth 外）需验证 JWT
- 401 时客户端自动跳转登录页

---

### 3.2 家庭管理

#### FR-FAM-001 创建家庭

- **输入**：家庭名称
- **规则**：创建者自动成为成员，生成唯一邀请码
- **输出**：家庭信息（含邀请码）

#### FR-FAM-002 加入家庭

- **输入**：邀请码
- **规则**：邀请码正确则加入，成为普通成员
- **输出**：加入成功提示

#### FR-FAM-003 切换家庭

- **规则**：用户可属于多个家庭，通过切换选择当前活跃家庭
- **接口**：`POST /api/family/switch`

#### FR-FAM-004 刷新邀请码

- **规则**：家庭所有者可刷新邀请码，旧码失效
- **接口**：`POST /api/family/invite`

#### FR-FAM-005 成员列表

- **接口**：`GET /api/family/members`
- **输出**：成员列表（含昵称、角色）

---

### 3.3 记账系统

#### FR-ACC-001 分类管理

- **默认分类**：系统预设常用分类（餐饮/交通/购物/娱乐等）
- **自定义分类**：家庭可创建自定义分类
- **分类层级**：支持一级/二级分类（parentId）
- **分类类型**：支出(type=2)、收入(type=1)

#### FR-ACC-002 记录 CRUD

- **创建**：金额、分类、类型（收入/支出）、日期、备注、图片（≤3 张）、关联实体
- **读取**：按月分页查询，按日期分组显示
- **更新**：修改所有字段
- **删除**：软删除或硬删除

#### FR-ACC-003 月度统计

- **接口**：`GET /api/accounting/statistics/monthly?yearMonth=YYYY-MM`
- **输出**：收入/支出/结余总额、按分类汇总（含百分比）、每日趋势数据

#### FR-ACC-004 年度统计

- **接口**：`GET /api/accounting/statistics/yearly?year=YYYY`
- **输出**：12 个月的收入/支出/结余趋势

---

### 3.4 车辆管理

#### FR-VHC-001 车辆 CRUD

- **属性**：品牌、车系、车牌号、当前里程、燃油标号（默认 92#）、默认油价
- **规则**：车辆归属于当前家庭；首辆车自动选中

#### FR-VHC-002 加油记录

- **属性**：日期、里程、单价、升数、金额、实际单价、优惠金额、实际金额、是否跳枪、油灯亮、加油站、备注
- **自动计算**：油耗（L/100km）= 升数 / (本次里程 - 上次里程) × 100
- **同步记账**：加油记录可自动同步到家庭记账

#### FR-VHC-003 油耗统计

- **接口**：`GET /api/vehicles/:id/fuel/stats`
- **输出**：平均油耗、平均行程、累计油费、总计优惠、油耗趋势数据
- **异常标记**：>12L/100km 标记为异常（红色显示）

#### FR-VHC-004 车辆费用

- **类型**：保养(maintenance)、保险(insurance)、税费(tax)、停车(parking)、过路费(toll)、洗车(wash)、其他(other)
- **属性**：费用类型、日期、金额、里程、项目名称、描述、零件列表(JSON)、图片、关联记账记录

#### FR-VHC-005 车辆日志

- **类型**：里程更新、保养详情、违章、年检、自定义
- **属性**：日志类型、日期、标题、内容、里程、图片、JSON 扩展字段

#### FR-VHC-006 生命周期费用

- **接口**：`GET /api/vehicles/:id/lifecycle`
- **输出**：总油费、总保养/维修、总保险、其他杂项、累计总支出

#### FR-VHC-007 费用报表

- 费用细分：`GET /api/vehicles/:id/cost-breakdown`
- 费用趋势：`GET /api/vehicles/:id/cost-trend`
- 家庭占比：`GET /api/vehicles/:id/family-ratio`

---

### 3.5 资产管理

#### FR-AST-001 资产 CRUD

- **类型**：房产(property)、车辆(vehicle)、珠宝(jewelry)、电子产品(electronics)、家具(furniture)、存款(savings)、投资(investment)、其他(other)
- **属性**：名称、类型、估算价值、购入日期、存放位置、描述、图片、状态（活跃/归档）

#### FR-AST-002 资产统计

- **接口**：`GET /api/family/assets/stats`
- **接口**：`GET /api/family/assets/chart`
- **输出**：按类型汇总的价值、趋势数据

#### FR-AST-003 变更历史

- **触发**：资产的价值/类型/位置字段被修改时，自动创建变更记录
- **变更类型**：value_change, status_change, ownership_change, location_change, note
- **接口**：`GET /api/family/assets/:id/changes`

---

### 3.6 待办系统

#### FR-TODO-001 待办 CRUD

- **属性**：标题、描述、截止日期、优先级(normal/high/urgent)、负责人(assigneeId)、关联实体(entityId)
- **状态**：pending(0) → completed(1)

#### FR-TODO-002 日历视图

- **接口**：`GET /api/todos/calendar?yearMonth=YYYY-MM`
- **输出**：按日期分组的待办列表

#### FR-TODO-003 提醒功能

- **接口**：`POST /api/todos/:id/reminder` 设置提醒时间
- **接口**：`GET /api/todos/reminders` 获取待提醒列表

---

### 3.7 家庭日志

#### FR-LOG-001 日志 CRUD

- **类型**：里程碑(milestone)、事件(event)、回忆(memory)、常规(general)
- **属性**：标题、内容、日期、类型、图片、关联实体

---

### 3.8 家庭关系

#### FR-REL-001 人物管理

- **接口**：`GET /api/family/relations/persons`
- **输出**：家庭成员的人物信息列表

#### FR-REL-002 关系图

- **接口**：`GET /api/family/relations/graph`
- **输出**：人物 + 关系的有向图结构

#### FR-REL-003 关系 CRUD

- **属性**：来源人物、目标人物、关系类型（配偶/父子/母子/兄弟等）

---

### 3.9 实体系统

> "万物皆实体，万物皆归属"

#### FR-ENT-001 实体 CRUD

- **类型**：person, vehicle, house, pet, device, account, ...可扩展
- **属性**：名称、图标、类型、父实体(parentId，支持层级)、负责人(ownerId)、JSON 扩展(meta)
- **规则**：实体归属于家庭；支持层级关系（车辆归属于人）

#### FR-ENT-002 实体树

- **接口**：`GET /api/entities/tree?type=XXX`
- **输出**：层级树结构

#### FR-ENT-003 实体关联

- **接口**：`GET /api/entities/:id/summary`
- **输出**：汇总该实体下所有关联数据（记账/待办/加油等）
- **跨模块绑定**：记账记录、待办、日志均可设置 entityId 归属到实体

#### FR-ENT-004 实体间关系

- **模型**：EntityRelation（多对多有向图）
- **关系类型**：belongs_to, owns, manages, shared_with, cared_by...
- **规则**：同一对实体 + 关系类型唯一

---

### 3.10 事件时间线

#### FR-EVT-001 聚合时间线

- **接口**：`GET /api/events/timeline`
- **参数**：type(筛选类型)、page、size
- **规则**：通过 UNION ALL 聚合多来源事件（消费记录、待办完成、日志创建、资产变更）
- **输出**：统一的事件流（title, content, date, type, entityId）

---

### 3.11 通知系统

#### FR-NTF-001 通知列表

- **接口**：`GET /api/notifications`
- **类型**：system, todo, accounting, entity
- **属性**：标题、内容、类型、已读状态、关联实体

#### FR-NTF-002 标记已读

- 单条：`POST /api/notifications/:id/read`
- 全部：`POST /api/notifications/read-all`

---

### 3.12 预算管理

#### FR-BGT-001 预算 CRUD

- **属性**：分类(categoryId)、月份(yearMonth)、预算金额(amount)
- **规则**：同一家庭 + 分类 + 月份唯一

#### FR-BGT-002 预算分析

- **接口**：`GET /api/budgets/analysis?yearMonth=YYYY-MM`
- **输出**：各分类的预算额 vs 实际支出对比

---

### 3.13 数据导出

#### FR-EXP-001 JSON 导出

- **接口**：`GET /api/data/export?format=json&scope=all|accounting|vehicle&yearMonth=YYYY-MM`
- **scope**：all（全量）、accounting、vehicle 等

#### FR-EXP-002 CSV 导出

- **接口**：`GET /api/data/export/csv?scope=accounting|vehicle&yearMonth=YYYY-MM`

---

## 4. 客户端需求

### 4.1 Web SPA

#### 4.1.1 页面清单

| 路由 | 页面 | 功能 |
|------|------|------|
| `/login` | 登录页 | 手机号 + 密码登录 |
| `/register` | 注册页 | 昵称 + 手机号 + 密码注册 |
| `/` | 仪表盘 | 月度收支统计、资产概览、近期事件、快捷链接 |
| `/accounting` | 记账页 | 记录列表（按日期分组）、编辑弹窗、分页 |
| `/statistics` | 统计页 | 月度/年度视图、ECharts 饼图 + 柱状图 |
| `/family` | 家庭页 | 创建/加入家庭、邀请码刷新、家庭切换 |
| `/assets` | 资产页 | 资产列表、编辑弹窗、变更历史弹窗 |
| `/vehicles` | 车辆页 | 车辆列表 + 详情 Tab（信息/加油/费用）、创建表单 |
| `/todos` | 待办页 | 创建/状态切换/删除、筛选 Tab、优先级徽章 |
| `/timeline` | 时间线页 | 类型筛选 Tab、加载更多 |
| `/entities` | 实体页 | 类型筛选 Tab、实体卡片列表、详情面板（祖先/子级/关系/汇总）、创建/编辑/删除弹窗 |
| `/data` | 数据导出页 | JSON + CSV、范围选择器 |

#### 4.1.2 非功能需求

- 响应式布局（移动端侧边栏折叠、桌面端展开）
- 路由守卫：未认证自动跳转登录
- Toast 通知系统
- 路由过渡动画
- PWA 支持（manifest.json + Service Worker）
- 供应商代码分割（echarts/vue/utils）

### 4.2 移动 App

#### 4.2.1 页面清单

| 路径 | 页面 | 功能 |
|------|------|------|
| `pages/login/index` | 登录 | 手机号 + 密码 |
| `pages/register/index` | 注册 | 昵称 + 手机号 + 密码 |
| **底部导航页** | | |
| `pages/tabbar/home/index` | 首页 | 月度收支 Hero 卡（含迷你环形图）、最近记录、最近动态 |
| `pages/family/index` | 家庭 | 日志/关系/资产/待办 四 Tab |
| `+` 中间按钮 | 快捷入口 | 展开子菜单：加油 / 记账 / 事件 |
| `pages/tabbar/vehicle/index` | 车辆 | 车辆信息卡、油耗统计、生命周期费用、油耗趋势 |
| `pages/tabbar/my/index` | 我的 | 个人资料编辑、功能菜单、系统设置 |
| **子页面** | | |
| `pages/tabbar/accounting/index` | 记账 | 收入/支出 Tab、金额输入、分类选择、日期/备注/图片 |
| `pages/statistics/index` | 统计 | 月度切换、指标网格、uCharts 环形图（分类占比）、uCharts 柱状图（每日趋势） |
| `pages/vehicle/list` | 油耗列表 | 年份切换、Canvas 趋势图、异常标记 |
| `pages/vehicle/refuel` | 加油录入 | 完整加油表单 |
| `pages/vehicle/expense-add` | 费用录入 | 费用类型、金额、同步记账 |
| `pages/vehicle/log-add` | 日志录入 | 日志类型、标题、内容 |
| `pages/asset/index` | 资产管理 | 资产列表、添加弹窗 |
| `pages/todo/index` | 待办管理 | 待办列表、添加弹窗 |
| `pages/notification/index` | 系统消息 | 消息列表、全部已读 |
| `pages/entity/index` | 实体管理 | 实体列表、详情、创建/编辑 |
| `pages/accounting/detail` | 记录详情 | 修改/删除记录 |
| `pages/settings/index` | 系统设置 | 底部导航配置（排序 + 显示/隐藏） |

#### 4.2.2 底部导航栏

- **结构**：首页 | 家庭 | **+** | 车辆 | 我的
- **中间 + 按钮**：固定在中央的凸起按钮，点击展开 3 个子按钮
  - 🟢 加油 → `/pages/vehicle/refuel`
  - 🔵 记账 → `/pages/tabbar/accounting/index`
  - 🟡 事件 → `/pages/family/index`
- **自定义**：用户可在「系统设置」中调整 Tab 顺序和显示/隐藏（+ 按钮始终固定）
- **实现**：自定义 `tm-tabbar` 组件（替代原生 uni-app tabBar），支持 `outIndex` 凸起按钮和 `out` 插槽

#### 4.2.3 图表需求

- **统计页**：uCharts 环形图（分类占比）、uCharts 柱状图（每日趋势）
- **首页 Hero**：迷你 uCharts 环形图（收支概览）
- **车辆页**：油耗趋势柱状图（CSS 渐变柱状）
- **油耗列表**：Canvas 绘制的趋势折线图

#### 4.2.4 非功能需求

- 所有页面使用 `<script setup lang="ts">`
- 所有交互按钮需配备图标（tm-icon）
- 模态框输入框高度需足够（全局 CSS min-height 规则）
- 导航方式：Tab 页间使用 `uni.reLaunch()`，子页面使用 `uni.navigateTo()`
- 持久化：Tab 配置存储于 `uni.setStorageSync('familyhub_tabbar_config')`

---

## 5. 数据模型

### 5.1 核心实体关系

```
User ──┬── FamilyMember ── FamilyGroup
       │                      │
       │         ┌────────────┼────────────┐
       │         │            │            │
       │    AccountingCategory  Entity    Budget
       │         │            │   │
       │    AccountingRecord   │   ├── VehicleDetail (1:1)
       │         │            │   ├── FuelRecord
       │         │            │   ├── VehicleExpense
       │         │            │   ├── VehicleLog
       │         │            │   ├── FamilyTodo
       │         │            │   ├── FamilyLog
       │         │            │   ├── Notification
       │         │            │   └── EntityRelation (多对多)
       │         │            │
       │    RecordLink ────────┘ (多态关联)
       │
       ├── FamilyAsset ── AssetChange
       └── DataExport
```

### 5.2 模型清单

| 模型 | 表名 | 说明 |
|------|------|------|
| User | users | 用户 |
| FamilyGroup | family_groups | 家庭 |
| FamilyMember | family_members | 家庭-用户关联 |
| Entity | entities | 统一实体（人/车/房/宠物/设备/账户...） |
| VehicleDetail | vehicle_details | 车辆扩展信息（1:1 关联 Entity） |
| EntityRelation | entity_relations | 实体间关系（有向图） |
| AccountingCategory | accounting_categories | 记账分类（支持层级） |
| AccountingRecord | accounting_records | 记账记录 |
| FuelRecord | fuel_records | 加油记录 |
| VehicleExpense | vehicle_expenses | 车辆费用（非加油） |
| VehicleLog | vehicle_logs | 车辆日志 |
| FamilyTodo | family_todos | 待办事项 |
| FamilyLog | family_logs | 家庭日志 |
| FamilyAsset | family_assets | 家庭资产 |
| AssetChange | asset_changes | 资产变更历史 |
| Budget | budgets | 预算 |
| Notification | notifications | 通知 |
| DataExport | data_exports | 数据导出记录 |
| RecordLink | record_links | 记录间关联（多态多对多） |
| SchemaMigration | schema_migrations | 数据库迁移追踪 |

---

## 6. API 路由清单

| 模块 | 路由文件 | 端点前缀 | 说明 |
|------|----------|----------|------|
| 认证 | auth.routes.ts | `/api/auth` | 注册、登录 |
| 用户 | user.routes.ts | `/api/user` | 用户信息查询/更新 |
| 家庭 | family.routes.ts | `/api/family` | CRUD、加入、切换、邀请码刷新、成员列表 |
| 记账 | accounting.routes.ts | `/api/accounting` | 分类 CRUD、记录 CRUD、月度/年度统计 |
| 车辆 | vehicle.routes.ts | `/api/vehicles` | 车辆 CRUD、加油 CRUD + 统计 |
| 车辆费用 | vehicle-expense.routes.ts | `/api/vehicles/:id/expenses` | 费用 CRUD |
| 车辆日志 | vehicle-log.routes.ts | `/api/vehicles/:id/logs` | 日志 CRUD |
| 家庭资产 | family-asset.routes.ts | `/api/family/assets` | 资产 CRUD + 统计 + 图表 |
| 资产变更 | asset-change.routes.ts | `/api/family/assets/:id/changes` | 变更历史（自动追踪） |
| 待办 | todo.routes.ts | `/api/todos` | CRUD + 日历 + 提醒 |
| 预算 | budget.routes.ts | `/api/budgets` | CRUD + 分析 |
| 家庭日志 | family-log.routes.ts | `/api/family/logs` | CRUD + 类型筛选 |
| 家庭关系 | family-relation.routes.ts | `/api/family/relations` | 人物 + 关系图 + 关系 CRUD |
| 实体 | entity.routes.ts | `/api/entities` | CRUD + 树 + 汇总 |
| 实体关系 | relation.routes.ts | `/api/relations` | 实体间关系 CRUD |
| 通知 | notification.routes.ts | `/api/notifications` | 列表 + 已读 |
| 事件时间线 | event.routes.ts | `/api/events` | 聚合时间线 |
| 数据导出 | data.routes.ts | `/api/data` | JSON/CSV 导出 |
| 文件上传 | upload.routes.ts | `/api/upload` | 图片上传 |

---

## 7. 设计规范

### 7.1 色彩体系

| Token | 色值 | 用途 |
|-------|------|------|
| Primary | `#1fbe6b` | 主色调、选中态、品牌色 |
| Text Primary | `#000000` | 标题、主文字 |
| Text Secondary | `#5f6368` | 次要文字、描述 |
| Text Tertiary | `#8f9499` | 辅助文字、占位 |
| Background Page | `#f6f7f8` | 页面背景 |
| Background Card | `#ffffff` | 卡片背景 |
| Danger | `#ea5b5b` | 错误、删除、支出 |
| Warning | `#f5b942` | 警告、提醒 |
| Info | `#4c8df6` | 信息提示、收入图表 |

### 7.2 图表配色

```
图表系列色：#1fbe6b, #4c8df6, #f5b942, #ea5b5b, #8b5cf6, #06b6d4
```

### 7.3 间距与圆角

| 元素 | 间距 | 圆角 |
|------|------|------|
| 页面内边距 | 32rpx | - |
| 卡片内边距 | 28rpx | 24rpx |
| 卡片间距 | 24rpx | - |
| 按钮高度（主要） | 88rpx | 24rpx |
| 按钮高度（次要） | 72rpx | 24rpx |
| FAB 直径 | 100rpx | 50% |
| 子菜单图标 | 96rpx | 50% |

---

## 8. 非功能需求

### 8.1 安全

| 需求 | 说明 |
|------|------|
| 密码加密 | PBKDF2-HMAC-SHA256，120,000 次迭代 |
| JWT 认证 | HS256 签名，token 过期后需重新登录 |
| API 鉴权 | 所有业务接口需验证 JWT |
| 家庭隔离 | 数据查询必须限定在当前家庭范围内 |
| 401 自动登出 | 前端收到 401 响应自动清除 token 并跳转登录 |

### 8.2 性能

| 需求 | 指标 |
|------|------|
| API 响应时间 | ≤ 200ms（常规 CRUD） |
| Web 首屏加载 | ≤ 2s（代码分割 + 懒加载） |
| ECharts 懒加载 | 按需加载，不影响首屏 |
| 移动端图表 | uCharts 替代 ECharts，降低移动端包体积 |
| 图片上传 | ≤ 3 张/记录，服务端压缩 |

### 8.3 兼容性

| 平台 | 要求 |
|------|------|
| Web 浏览器 | Chrome 90+、Firefox 90+、Safari 15+、Edge 90+ |
| H5 移动端 | iOS Safari 15+、Android Chrome 90+ |
| 微信小程序 | 基础库 2.25.0+ |
| Node.js | 22.8.0+ |

### 8.4 可维护性

| 需求 | 说明 |
|------|------|
| TypeScript | 后端 + Web + 移动端均使用 TypeScript |
| 统一代码风格 | `<script setup lang="ts">` 贯穿所有 Vue 文件 |
| API 统一封装 | Web 端 `api/` 模块、移动端 `utils/api.js` |
| 错误处理 | 后端 `asyncHandler` + `AppError`，前端 try/catch + Toast |
| 测试 | 后端 Vitest 单元测试（32 测试用例），Web 构建 `npm run build` 验证 |

---

## 9. 部署

### 9.1 开发环境

```bash
# 根目录一键启动（后端 + Web 并行）
npm run dev

# 或分别启动
cd backend-node && pnpm dev    # → http://localhost:8000
cd web && npm run dev          # → http://localhost:5173 (代理 /api → :8000)
cd mobile && pnpm dev:h5       # → H5 开发服务器
```

### 9.2 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| PORT | 8000 | 后端服务端口 |
| DATABASE_URL | file:./dev.db | SQLite 数据库路径 |
| JWT_SECRET | (必填) | JWT 签名密钥 |
| JWT_EXPIRES_IN | 7d | Token 有效期 |

---

## 10. 里程碑与进度

| 里程碑 | 内容 | 状态 |
|--------|------|------|
| M1 | 后端核心 API（auth/family/accounting/vehicle） | ✅ 完成 |
| M2 | Web SPA 核心页面（login/dashboard/accounting/statistics） | ✅ 完成 |
| M3 | 移动端核心页面（login/home/accounting/vehicle） | ✅ 完成 |
| M4 | 资产管理 + 变更追踪 | ✅ 完成 |
| M5 | 待办 + 日历 + 提醒 | ✅ 完成 |
| M6 | 家庭日志 + 关系图 + 事件时间线 | ✅ 完成 |
| M7 | 实体系统 + 跨模块绑定 | ✅ 完成 |
| M8 | 数据导出 + 预算 | ✅ 完成 |
| M9 | 移动端 UI 升级 | ✅ 完成 |
| - | Swagger API 文档 | 📋 待做 |
| - | E2E 运行时测试 | 📋 待做 |

---

## 附录 A：移动端自定义底部导航配置

存储键：`familyhub_tabbar_config`

```json
[
  { "key": "home", "visible": true, "order": 0 },
  { "key": "family", "visible": true, "order": 1 },
  { "key": "vehicle", "visible": true, "order": 2 },
  { "key": "my", "visible": true, "order": 3 }
]
```

- `visible`：控制 Tab 显示/隐藏
- `order`：控制 Tab 顺序
- `plus` 按钮始终固定在中间位置，不可配置

---

## 附录 B：异常油耗标记规则

| 条件 | 标记 |
|------|------|
| 油耗 > 12 L/100km | 红色文字 + "异常" 标签 |
| 油耗 ≤ 12 L/100km | 正常绿色显示 |

---

## 附录 C：文件结构

```
familyhub/
├── backend-node/              # 后端服务
│   ├── src/
│   │   ├── index.ts           # 入口
│   │   ├── app.ts             # Express 配置
│   │   ├── config/            # 环境配置
│   │   ├── middleware/        # 认证 + 错误处理中间件
│   │   ├── routes/            # 20 个路由模块
│   │   ├── services/          # 业务逻辑层
│   │   └── utils/             # 密码/JWT/响应工具
│   └── prisma/
│       └── schema.prisma      # 15+ 数据模型
├── mobile/                    # 移动端
│   └── src/
│       ├── pages/             # 18 个页面
│       │   ├── tabbar/        # 4 个 Tab 页 + 记账页
│       │   ├── family/        # 家庭管理（4 子组件）
│       │   ├── vehicle/       # 车辆子页面（4 页）
│       │   └── ...            # 其他页面
│       ├── components/        # 共享组件（FHHeader/FHMetricGrid/FHTabbar/FHChart/FHHeader 等）
│       ├── utils/api.js       # 统一 API 客户端（40+ 方法）
│       └── config/            # 应用配置
└── web/                       # Web 端
    └── src/
        ├── api/               # Axios 客户端 + 类型化 API 模块
        ├── stores/             # Pinia（auth/family）
        ├── router/             # Vue Router + 认证守卫
        ├── layouts/            # MainLayout + 响应式侧边栏
        ├── views/              # 13 个视图
        ├── components/         # EntityPicker/EntitySwitcher 等
        └── composables/        # Toast 通知系统
```