# FamilyHub 家庭综合管理系统 - 开发计划

> **版本:** v3.1  
> **更新日期:** 2026-05-11  
> **当前状态:** 三模块体系落地 — 家庭总账 + 车辆专项 + 跨模块协同  
> **架构理念:** 万物皆实体，万物皆归属  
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
- **Web SPA:** Vite + Vue 3 + TailwindCSS 桌面管理端，与移动端共享后端 API

---

## 2. 架构设计

### 2.1 核心理念：实体-关系驱动架构

系统从"模块驱动"转向"实体-关系驱动"，所有可管理对象（人、车、房、宠物、账户等）统一抽象为**实体（Entity）**，通过 `parent_id` 建立层级关系，所有业务记录通过 `entity_id` 关联到具体实体。

### 2.2 实体类图

```mermaid
classDiagram
    class Entity {
        +int id
        +string type
        +string name
        +string icon
        +int parentId
        +int ownerId
        +string meta (JSON)
        +getDescendants()
        +getAncestors()
    }

    class VehicleDetail {
        +int entityId
        +string brand
        +string plate
        +int currentMileage
        +string fuelType
    }

    class AccountingRecord {
        +decimal amount
        +int entityId
        +string recordDate
    }

    class FamilyTodo {
        +string title
        +int entityId
        +int status
    }

    class FuelRecord {
        +int entityId
        +int mileage
        +string consumption
    }

    class Notification {
        +string title
        +int entityId
    }

    Entity "1" *-- "0..*" AccountingRecord : generates
    Entity "1" *-- "0..*" FamilyTodo : assigned_to
    Entity "1" *-- "0..*" FuelRecord : records
    Entity "1" *-- "0..*" Notification : triggers
    Entity "1" -- "0..1" Entity : parent_of
    Entity "1" -- "0..1" VehicleDetail : extends
    Entity "0..*" -- "0..*" Entity : related_via_EntityRelation

    class EntityRelation {
        +int sourceEntityId
        +int targetEntityId
        +string relationType
        +string label
    }

    class RecordLink {
        +string sourceType
        +int sourceId
        +string targetType
        +int targetId
        +string linkType
    }

    Entity "1" -- "0..*" EntityRelation : source
    Entity "1" -- "0..*" EntityRelation : target
    AccountingRecord "0..*" -- "0..*" RecordLink : linked
    FamilyTodo "0..*" -- "0..*" RecordLink : linked
    Notification "0..*" -- "0..*" RecordLink : linked
```

### 2.3 实体类型定义

| type | 说明 | icon | 扩展表 |
|------|------|------|--------|
| `person` | 家庭成员 | person | — |
| `vehicle` | 车辆 | car | VehicleDetail |
| `house` | 房产 | home | — (meta 扩展) |
| `pet` | 宠物 | pet | — (meta 扩展) |
| `account` | 资产/账户 | wallet | — (meta 扩展) |
| `device` | 智能设备 | device | — (meta 扩展) |

### 2.4 技术方案

| 层级 | 方案 | 说明 |
|------|------|------|
| 移动端 | Uni-app (Vue3) | Android 首发，后续可扩展 |
| 后端 | Express + TypeScript | 类型安全，生态成熟 |
| ORM | Prisma | 类型安全的数据库访问，自动迁移 |
| 实体引擎 | EntityService | 递归查询、树形构建、汇总聚合 |
| 鉴权 | JWT (HS256) | 移动端简单可靠 |
| 开发数据库 | SQLite | 零部署，方便本地快速验证 |
| 生产数据库 | MySQL/PostgreSQL | 满足长期部署，Prisma 无缝切换 |
| Web 管理端 | Vue 3 + TailwindCSS v4 + ECharts 6 | 桌面端响应式 SPA，Vite 5 构建 |
| 部署 | Docker + Node.js | 容器化部署，易于运维 |

---

## 3. MVP 范围

### 3.1 第 1 阶段：基础能力（已完成）

- 用户注册 / 登录 / 信息查询
- 创建家庭 / 加入家庭 / 切换家庭 / 成员查看
- 记账分类查询 / 自定义分类
- 新增记账 / 月度记录 / 月度统计

### 3.2 第 2 阶段：业务扩展（已完成）

- 记账修改、删除、年度统计
- 车辆管理与费用同步记账
- 资产管理
- 家庭待办
- 图片上传

### 3.3 第 3 阶段：架构重构 — 实体与关系系统（已完成）

- ✅ 引入统一实体表 `entities`
- ✅ 引入车辆扩展表 `vehicle_details`
- ✅ 废弃独立 `vehicles` 和 `assets` 表
- ✅ 为 `accounting_records`、`family_todos`、`notifications`、`fuel_records` 增加 `entity_id`
- ✅ 实现 `EntityService` 递归查询引擎
- ✅ 实体 CRUD API（`/api/entities`）
- ✅ 实体树形结构查询（`/api/entities/tree`）
- ✅ 实体维度费用/任务汇总（`/api/entities/:id/summary`）
- ✅ 记账/待办/通知支持按实体筛选
- ✅ 数据迁移脚本（`migrate-to-entities.ts`）
- ✅ **实体间关系** — `entity_relations` 表 + `/api/relations/entities` CRUD
- ✅ **记录间关联** — `record_links` 表 + `/api/relations/records` CRUD
- ✅ 实体详情返回双向关系数据
- ✅ EntityService 支持关系查询（getRelatedEntityIds / getRecordLinks）

### 3.3.1 第 3.5 阶段：三模块体系 — 家庭总账 + 车辆专项 + 跨模块协同（当前 ✅）

#### 家庭总账模块增强

- ✅ **多级类目**：`AccountingCategory` 支持 `parentId` 自引用，限 2 级
- ✅ 分类树形查询 API（`/api/accounting/categories/tree`）
- ✅ 创建分类支持指定 `parentId`
- ✅ 默认交通子分类种子数据（油费/保养维修/保险/税费/停车费/过路费/洗车/其他杂项）
- ✅ **预算管理**：`Budget` 模型 + CRUD API（`/api/budgets`）
- ✅ 预算 vs 实际支出对比分析（`/api/budgets/analysis`）
- ✅ 一级类目预算自动聚合子分类支出

#### 车辆专项管理模块

- ✅ **车辆档案增强**：VIN码、购置金额、保险到期日、年检到期日
- ✅ **车辆费用全类型**：`VehicleExpense` 表支持 maintenance/insurance/tax/parking/toll/wash/other
- ✅ 车辆费用 CRUD API（`/api/vehicles/:id/expenses`）
- ✅ **车辆日志**：`VehicleLog` 表支持里程更新/保养详情/违章/年检/自定义
- ✅ 车辆日志 CRUD API（`/api/vehicles/:id/logs`）
- ✅ **生命周期费用总览** API（`/api/vehicles/:id/lifecycle`）
- ✅ **费用比例饼图** API（`/api/vehicles/:id/cost-breakdown`）
- ✅ **月度费用趋势** API（`/api/vehicles/:id/cost-trend`）
- ✅ **占家庭总支出比例** API（`/api/vehicles/:id/family-ratio`）

#### 跨模块协同

- ✅ **自动同步**：车辆费用创建时自动生成记账记录（按费用类型匹配子分类）
- ✅ **双向更新**：修改车辆费用 → 同步更新记账金额/日期/备注
- ✅ **同步删除**：删除记账 → 级联删除关联的 VehicleExpense；删除 VehicleExpense → 级联删除记账
- ✅ **数据一致性**：所有同步操作在事务内完成，保证原子性
- ✅ 加油记录同步使用子分类（交通→油费）

### 3.3.2 第 3.6 阶段：家庭服务扩展 — 宫格改造 + AI 助手 + 7 大功能模块（当前 ✅）

- ✅ **首页宫格改造**：首页快捷入口改为可自定义宫格（支付宝「更多服务」式），默认前 4 个核心模块 + 「更多」格；`ModuleOrder` 模型按家庭维度持久化排序，全家共享
- ✅ **全部服务页**：`pages/modules` 展示全量模块，**长按拖拽排序**，前 4 个自动同步回首页
- ✅ **AI 智能助手**：OpenAI 兼容接口代理（`AI_BASE_URL`/`AI_API_KEY`/`AI_MODEL` 存服务端 `.env`），`POST /api/ai/chat` 意图执行（记账/建任务/记录事件/记录日期/查询），移动端对话页 + 底部 `+` 菜单入口 + 系统设置状态卡
- ✅ **日期管理**：`ImportantDate`/`DateReminder`，生日/节日/纪念日到期前自动创建待办
- ✅ **家庭健康追踪**：`HealthMetric`/`HealthProfile`/`MedicationReminder`，体重/血压/血糖/心率 + 过敏史 + 用药提醒
- ✅ **人生传记与家谱**：家谱复用 `entity_relations` 关系图按代际渲染；`Biography` 按成员共建生平章节
- ✅ **密码保险箱**：`Secret` + AES-256-GCM 加密（`VAULT_KEY`），仅创建者可解密查看
- ✅ **文件证件库**：`FamilyFile` 分类/标签/到期提醒，复用上传接口
- ✅ **家庭留言板**：`FamilyMessage` 留言/公告/心情/照片墙
- ✅ **积分奖励系统**：`RewardRule`/`RewardRecord`，孩子挣分 + 家长审核 + 余额聚合

### 3.4 车辆管理详细功能

#### 车辆档案

- 支持维护车辆基础信息：品牌、车系、年款、车型、车牌、购车日期
- 支持维护当前里程、默认燃油标号、默认油价参考
- 支持一人维护、多家庭成员共享查看
- 支持在多个车辆之间切换查看各自油耗数据
- **新增：** 车辆作为实体归属于成员（person 实体的子实体）

#### 加油记录

- 新增加油记录时，必填字段包括：加油日期、加油时间、当前里程
- 支持录入机显单价、加油量、机显金额，并自动联动计算
- 支持录入实付单价、优惠金额、实付金额
- 支持标记"是否跳枪""油量警告灯是否点亮"
- 支持录入加油站名称、燃油标号等可选信息
- 每条加油记录保存后，自动更新车辆当前里程
- **改进：** 每条加油记录同步生成记账支出，并自动关联到车辆实体（`entityId`）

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
- **油耗异常值标记**：油耗超过 12L/100km 时红色标记"异常"
- 点击列表项进入记录详情页，查看本次加油的完整字段

#### 油耗首页与统计页

- 首页展示最新油耗值
- ~~展示油耗评级~~（已移除，评级功能简化）
- 展示关键统计指标：平均油耗、平均行程、平均油费、累计行程、累计油费、总计优惠
- 支持按"全部/年度/指定车辆"维度筛选统计口径

#### 趋势分析

- 提供油耗变化趋势图，按时间展示每次油耗点位（移动端 Canvas 折线 + Web 端 SVG 折线）
- **异常值标记**：油耗超过 12L/100km 时红色高亮
- ~~城市参考高位/低位油耗区间~~（已简化，仅显示时间点位）

### 3.5 第 4 阶段：UI 适配与高级功能（✅ 已完成）

- ✅ 前端实体选择器 / 归属切换器组件（EntityPicker + EntitySwitcher）
- ✅ "按成员/按资产"筛选功能（EntitySwitcher 全局筛选 + EntityPicker 表单归属）
- ✅ 仪表盘数据按实体维度重组（EntitySummary 费用 + 待办汇总）
- ✅ 离线缓存支持（PWA: manifest.json + service worker 网络优先策略）
- ✅ 图表优化（Web ECharts + 移动端 Canvas/SVG 折线）

### 3.6 第 4.5 阶段：Web SPA 管理端（✅ 已完成）

- **技术栈：** Vite 5 + Vue 3.5 + Pinia + Vue Router 4 + TailwindCSS v4 + ECharts 6
- **认证体系：** Login/Register 页面，JWT 拦截器，401 自动跳转，centralized auth store
- **响应式布局：** 桌面侧边栏 + 移动抽屉式导航，家庭切换下拉
- **12 视图完整实现：**
  - Dashboard（月度概览 + 快捷入口 + 近期动态）
  - Accounting（按日期分组 + 编辑弹窗 + 分页）
  - Statistics（ECharts 饼图 + 柱状图，月/年切换，lazy-load）
  - Family（创建/加入/切换家庭 + 邀请码刷新）
  - Assets（CRUD + 变更历史弹窗）
  - Vehicles（列表 + 详情页签：信息/加油/费用）
  - Todos（创建/切换状态/删除 + 筛选 + 优先级）
  - Timeline（类型筛选 + 加载更多）
  - Data（JSON/CSV 导出，按范围选择）
  - NotFound 404
- **基础设施：**
  - 统一 Toast 通知组件（success/error/info + 自动消失）
  - 路由过渡动画（fade）
  - SEO meta 标签 + 首屏加载 spinner
  - API 代理（dev → localhost:8000/api）
  - Vendor chunk 分包（echarts/vue/utils）

---

## 4. 里程碑

| 里程碑 | 内容 | 状态 |
|------|------|------|
| M1 | 后端项目初始化与数据库模型 | ✅ 已完成 |
| M2 | 登录、家庭、记账主链路 API | ✅ 已完成 |
| M3 | 记账完善与车辆油耗模块 | ✅ 已完成 |
| M4 | Uni-app 客户端接入 | ✅ 已完成 |
| M5 | 后端迁移至 Node.js + Express + TypeScript | ✅ 已完成 |
| M6 | **实体系统架构重构** | ✅ 已完成 |
| M6.5 | **三模块体系（总账/车辆/协同）** | ✅ 已完成 |
| M6.8 | **Web SPA 管理端** | ✅ 已完成 |
| M7 | 数据迁移与兼容性验证 | ✅ 已完成（脚本就绪，新项目无需迁移） |
| M8 | 前端实体系统 UI 适配 | ✅ 已完成 |
| M9 | 集成测试与部署 | 待开始 |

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
familyhub/
├── package.json              # Monorepo 根脚本 (dev/build/prisma)
├── server/
│   ├── src/
│   │   ├── index.ts          # 入口点
│   │   ├── app.ts            # Express 应用配置
│   │   ├── config/           # 环境配置
│   │   ├── middleware/       # 认证 & 错误处理
│   │   ├── routes/           # API 路由模块 (26 routes)
│   │   ├── services/         # 业务逻辑
│   │   └── utils/            # 密码、JWT、响应工具
│   ├── prisma/
│   │   └── schema.prisma     # 数据库模型
│   └── package.json
├── mobile/
│   ├── src/
│   │   ├── pages/            # 20+ 页面
│   │   ├── components/       # 可复用组件
│   │   ├── utils/api.js      # 统一 API 客户端
│   │   └── config/           # 应用配置
│   └── package.json
└── web/
    ├── src/
    │   ├── api/               # Axios 客户端 + 类型化 API 模块
    │   ├── stores/            # Pinia (auth, family)
    │   ├── router/            # Vue Router + 认证守卫
    │   ├── layouts/           # 响应式侧边栏 + 家庭切换
    │   ├── views/             # 12 视图
    │   ├── composables/       # Toast 通知
    │   └── components/        # AppToast 全局组件
    ├── public/favicon.svg     # 绿色 "F" 图标
    └── package.json
```

### 6.2 已实现接口

```text
# 认证
POST /api/auth/register
POST /api/auth/login
GET  /api/user/info

# 家庭
POST /api/family
GET  /api/family
GET  /api/family/list
POST /api/family/switch
POST /api/family/invite
POST /api/family/join
GET  /api/family/members

# 实体系统
GET  /api/entities              # 获取实体列表（支持 ?type= 筛选）
GET  /api/entities/tree         # 获取实体树形结构
GET  /api/entities/:id          # 获取实体详情（含祖先链 + 实体关系）
POST /api/entities              # 创建实体
PUT  /api/entities/:id          # 更新实体
DELETE /api/entities/:id        # 删除实体（归档）
GET  /api/entities/:id/summary  # 获取实体费用/任务汇总

# 关系系统 ★ NEW
GET  /api/relations/entities         # 查询实体间关系（?entityId= / ?sourceEntityId= / ?relationType=）
POST /api/relations/entities         # 创建实体间关系（车属于人、宠物归属等）
PUT  /api/relations/entities/:id     # 更新关系标签/元数据
DELETE /api/relations/entities/:id   # 删除实体间关系
GET  /api/relations/records          # 查询记录间关联（?recordType=&recordId= 双向查）
POST /api/relations/records          # 创建记录间关联（费用↔待办、费用↔加油等）
PUT  /api/relations/records/:id      # 更新关联类型/标签
DELETE /api/relations/records/:id    # 删除记录间关联

# 记账（多级类目 + entityId 筛选 + 跨模块级联删除）
GET  /api/accounting/categories
GET  /api/accounting/categories/tree    # ★ NEW 树形结构返回
POST /api/accounting/categories         # 支持 parentId
POST /api/accounting/records            # 支持 entityId 归属
PUT  /api/accounting/records/:id        # 支持修改 entityId
DELETE /api/accounting/records/:id      # ★ 级联删除关联 VehicleExpense
GET  /api/accounting/records            # 支持 ?entityId=&includeChildren= 筛选
GET  /api/accounting/statistics/monthly # 支持 ?entityId= 筛选
GET  /api/accounting/statistics/yearly  # 支持 ?entityId= 筛选

# 车辆（基于 Entity + VehicleDetail，含 VIN/购置金额/到期日）
POST /api/vehicles
GET  /api/vehicles
GET  /api/vehicles/:id
PUT  /api/vehicles/:id
POST /api/vehicles/:id/fuel             # 加油 → 同步到 交通→油费 子分类
GET  /api/vehicles/:id/fuel
GET  /api/vehicles/:id/fuel/stats

# 车辆费用 ★ NEW（保养/保险/税费/停车/过路/洗车/杂项 + 记账自动同步）
POST   /api/vehicles/:id/expenses       # 创建费用 → 自动生成记账
GET    /api/vehicles/:id/expenses       # ?expenseType= &year= 筛选
GET    /api/vehicles/:id/expenses/:eid  # 费用详情（含记账关联）
PUT    /api/vehicles/:id/expenses/:eid  # 更新 → 同步更新记账
DELETE /api/vehicles/:id/expenses/:eid  # 删除 → 同步删除记账

# 车辆日志 ★ NEW（里程/保养详情/违章/年检/自定义）
POST   /api/vehicles/:id/logs
GET    /api/vehicles/:id/logs           # ?logType= &year= 筛选
PUT    /api/vehicles/:id/logs/:lid
DELETE /api/vehicles/:id/logs/:lid

# 车辆报表 ★ NEW
GET  /api/vehicles/:id/lifecycle        # 生命周期费用总览（油+保养+保险+杂项）
GET  /api/vehicles/:id/cost-breakdown   # 费用比例饼图
GET  /api/vehicles/:id/cost-trend       # ?year= 月度费用趋势
GET  /api/vehicles/:id/family-ratio     # ?year= 占家庭总支出比例

# 预算 ★ NEW
POST   /api/budgets                     # 设定月度预算（Upsert）
GET    /api/budgets                     # ?yearMonth= 预算列表（含实际支出对比）
PUT    /api/budgets/:id                 # 修改预算金额
DELETE /api/budgets/:id
GET    /api/budgets/analysis            # ?yearMonth= 预算vs实际分析

# 待办（支持 entityId 筛选）
GET  /api/todos              # 支持 ?entityId=&includeChildren= 筛选
POST /api/todos              # 支持 entityId 归属
PUT  /api/todos/:id          # 支持修改 entityId
DELETE /api/todos/:id

# 通知
GET  /api/notifications
POST /api/notifications/:id/read
POST /api/notifications/read-all

# 上传
POST /api/upload
```

### 6.3 数据模型 (Prisma Schema)

| 模型 | 表名 | 说明 |
|------|------|------|
| **Entity** | **entities** | **统一实体（核心）** |
| **VehicleDetail** | **vehicle_details** | **车辆扩展（含VIN/购置金额/到期日）** |
| **VehicleExpense** | **vehicle_expenses** | **车辆费用（保养/保险/杂项）** ★ |
| **VehicleLog** | **vehicle_logs** | **车辆日志（里程/违章/年检/自定义）** ★ |
| **Budget** | **budgets** | **月度预算（按类目）** ★ |
| **EntityRelation** | **entity_relations** | **实体间关系（多对多有向图）** |
| **RecordLink** | **record_links** | **记录间关联（多态多对多）** |
| User | users | 用户账户 |
| FamilyGroup | family_groups | 家庭组 |
| FamilyMember | family_members | 成员关系 |
| AccountingCategory | accounting_categories | 记账分类（含 parentId 多级） |
| AccountingRecord | accounting_records | 记账记录（含 entityId） |
| FuelRecord | fuel_records | 加油记录（通过 entityId 关联） |
| FamilyTodo | family_todos | 待办任务（含 entityId） |
| Notification | notifications | 通知（含 entityId） |
| SchemaMigration | schema_migrations | 迁移版本 |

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

# 数据迁移：将旧数据转移到实体系统
npx tsx src/scripts/migrate-to-entities.ts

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

### Web 管理端 (web)

```bash
# 安装依赖
npm install

# 开发模式（自动代理 /api → localhost:8000）
npm run dev

# 生产构建
npm run build

# 预览构建结果
npm run preview
```

### Monorepo 统一命令

```bash
# 在项目根目录
npm run dev           # 同时启动后端 + Web 前端
npm run dev:backend   # 仅后端
npm run dev:web       # 仅 Web
npm run dev:mobile    # 仅移动端 H5
npm run build         # 后端 + Web 生产构建
```

---

## 8. 实体系统架构改进路线图

### 8.1 W1：数据迁移（M7 — 待执行）

1. 运行 `npx prisma migrate dev` 创建新表结构
2. 运行 `npx tsx src/scripts/migrate-to-entities.ts` 迁移存量数据
3. 验证数据完整性：实体数量、关联正确性
4. 保留旧表作为备份，待验证通过后可清除

### 8.2 W2：前端实体组件（M8）

1. 实体选择器组件（EntityPicker）
   - 支持树形展开选择
   - 支持按类型筛选
   - 可嵌入记账、待办等表单
2. 归属切换器组件（EntitySwitcher）
   - 全局筛选：全家 / 仅看车辆 / 仅看某人
   - 基于实体树而非简单标签
3. 实体管理页面
   - 实体列表（支持类型 Tab 切换）
   - 实体详情（含关联记录、子实体）
   - 创建/编辑实体

### 8.3 W3：数据汇总与仪表盘

1. 首页改造：按实体维度展示费用概览
2. 统计页增加"按实体"筛选维度
3. 支持问答式查询："今年在车上花了多少钱？"

### 8.4 W4：高级特性

1. 增加单元测试与集成测试
2. 增加 API 文档 (Swagger/OpenAPI)
3. 增加日志系统与错误追踪
4. 生产环境配置 (MySQL/PostgreSQL)

---

## 9. 本轮执行说明

本轮开发已完成：

- **实体-关系架构重构：**
  - 引入统一 `Entity` 模型，支持 person/vehicle/house/pet/account/device 等类型
  - 通过 `parentId` 建立层级关系（车→人、宠物→人）
  - 通过 `ownerId` 建立管理者关系
  - 通过 `meta` JSON 字段实现类型专属属性的灵活扩展
  - 引入 `VehicleDetail` 扩展表保留车辆专属字段

- **三级关系系统：**
  - **实体↔实体**（`EntityRelation`）：支持任意命名关系（belongs_to/owns/manages/shared_with/cared_by 等），有向图结构，可双向查询
  - **实体↔记录**（`entityId`）：费用、待办、通知、加油记录均可归属到任意实体
  - **记录↔记录**（`RecordLink`）：跨类型多态关联，支持费用↔待办、费用↔加油、通知↔待办等任意组合

- **EntityService 递归查询引擎：**
  - `getDescendantIds()` — 向下钻取，获取所有子孙实体 ID
  - `getAncestors()` — 向上追溯，获取完整祖先链
  - `getEntityTree()` — 构建家庭实体树
  - `getEntityExpenseSummary()` — 按实体维度汇总费用（支持递归）
  - `getEntityTodoSummary()` — 按实体维度汇总任务
  - `getRelatedEntityIds()` — 通过关系图查询关联实体
  - `getRecordLinks()` — 查询某记录的所有跨类型关联

- **业务路由实体化：**
  - 记账支持 `entityId` 创建、更新、筛选
  - 待办支持 `entityId` 创建、更新、筛选
  - 通知支持 `entityId` 关联
  - 车辆路由改为 Entity + VehicleDetail 双表操作
  - 加油费用自动归属到车辆实体

- **关系路由（`/api/relations`）：**
  - 实体间关系 CRUD（创建/查询/更新/删除）
  - 记录间关联 CRUD（多态验证 + 强类型外键）
  - 防重复检测、自引用检测
  - 双向查询支持

- **数据迁移方案：**
  - 幂等迁移脚本 `migrate-to-entities.ts`
  - 自动将家庭成员创建为 person 实体
  - 自动将旧车辆迁移为 vehicle 实体 + VehicleDetail
  - 自动将旧资产迁移为 account 实体
  - 自动更新加油记录的实体关联

核心优势：

1. **无限扩展性：** 增加新类型只需在 entities 表加一条记录
2. **多维统计：** 支持"在车上花了多少" 和 "谁花的最多" 双维度切换
3. **任务闭环：** 任务关联到具体实体，成为资产生命周期维护记录
4. **循环引用防护：** 实体更新时自动检测并拒绝循环依赖
5. **归档机制：** 删除实体采用 status 软删除，数据永不丢失
6. **灵活关联：** 任意实体间可建立命名关系，任意记录间可建立跨类型关联
7. **信息网络：** 费用、待办、通知不再孤立，构成可追溯的信息网络
