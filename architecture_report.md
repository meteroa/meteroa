# FamilyHub 架构与模块详细报告

本报告梳理了 FamilyHub 项目中主要的前端组件、页面分布以及后端接口模块，并说明了它们之间的联系与作用。

## 一、前端页面模块 (Pages)

所有页面均位于 `mobile/src/pages/` 目录下，并在 `pages.json` 中配置了路由。

### 1. 核心导航 (Tabbar)
- **`pages/tabbar/home/index.vue`**
  - **作用**：应用主页，展示总览数据（待办卡片、最近动态记录），并提供全局快速添加记录的入口。
- **`pages/tabbar/accounting/index.vue`**
  - **作用**：记账主页，管理和展示所有收支流水。
- **`pages/tabbar/vehicle/index.vue`**
  - **作用**：车辆管理主页（目前作为占位或集成页，车辆具体功能见 `vehicle` 模块）。
- **`pages/tabbar/my/index.vue`**
  - **作用**：个人中心，提供家庭切换、设置、退出登录等系统级操作。

### 2. 实体与资源管理
- **`pages/entity/index.vue`**
  - **作用**：实体管理列表页（包含人员、房产、车辆、物品、宠物等）。通过侧边栏分类切换。
- **`pages/entity/detail.vue`**
  - **作用**：实体详情页，展示实体的详细属性、关联关系、相关的收支/待办等统计信息。

### 3. 家庭管理 (Family)
- **`pages/family/index.vue`**
  - **作用**：家庭档案主页，使用顶部 Tabs（概览、成员、资产、待办、日志）组织不同的家庭维度的信息。内部引用了 `components/` 下的子组件：
    - `FamilyAsset.vue`：家庭资产（金融、实物、不动产等）的管理。**此处的“资产”目前关联实体和相关财务数据。**
    - `FamilyEvent.vue`：家庭大事件。
    - `FamilyLog.vue`：家庭日志和动态。
    - `FamilyRelation.vue`：家庭成员与关系图谱。
    - `FamilyTodo.vue`：家庭专属待办事项。
- **`pages/family/manage.vue`**
  - **作用**：家庭设置和管理页（如修改家庭名称、邀请成员等）。

### 4. 业务功能模块
- **`pages/note/index.vue`**
  - **作用**：家庭笔记/备忘录的管理页面。
- **`pages/todo/index.vue`**
  - **作用**：独立的待办事项管理模块（个人与家庭）。
- **`pages/purchase/index.vue`**
  - **作用**：采购计划管理，支持展开采购清单和编辑采购状态。
- **`pages/vehicle/` 目录**
  - **作用**：车辆专项管理。
    - `refuel.vue` / `refuel-add.vue`：加油记录及添加页面。
    - `expense.vue` / `expense-add.vue`：车辆费用（保养、罚款等）管理页面。
    - `log.vue` / `log-add.vue`：车辆日志（如违章记录等）。

### 5. 系统与认证
- **`pages/auth/login.vue`** & **`register.vue`**
  - **作用**：用户登录与注册。
- **`pages/system/categories.vue`**
  - **作用**：自定义收支/事件分类管理。

---

## 二、前端公共组件 (Components)

所有公用业务组件位于 `mobile/src/components/` 目录下，基础 UI 组件使用 `tm-ui`。

### 1. 弹窗与交互类
- **`FHInputModal.vue`**
  - **作用**：全局统一的底部弹出表单组件（Bottom Sheet）。
- **`FHDeleteModal.vue`**
  - **作用**：自定义删除确认模态框。

### 2. 关联选择与表单类
- **`FHEntitySelector.vue`**
  - **作用**：统一的“关联实体”选择器，提供快捷标签和多选弹窗界面。
- **`FHMentionTextarea.vue`**
  - **作用**：支持输入 `@` 符号唤起关联实体选择面板的多行文本输入框。
- **`FHMentionText.vue`**
  - **作用**：只读渲染 `@实体` 标签的文本展示组件。
- **`FHWheelDatePicker.vue`** & **`FHDateTimePicker.vue`**
  - **作用**：日期/时间选择滚轮组件。
- **`FHPickerGrid.vue`**
  - **作用**：网格化单选组件（通常带 Emoji）。

### 3. 全局快捷添加聚合模块
- **`GlobalAddModals/`**
  - **作用**：在主页（Home）等处点击“+”号唤起的各种快捷记录表单，通过 `index.vue` 暴露统一调用接口。
  - 包含子组件：`GlobalAccountingModal.vue`, `GlobalEventModal.vue`, `GlobalRefuelModal.vue`, `GlobalTodoModal.vue`。

---

## 三、后端接口路由 (API Routes)

后端路由统一在 `server/src/routes/` 目录配置，由控制器进行实际处理，并通过 Prisma 操作 SQLite 数据库。

| 路由文件 | 核心作用与前端关联 |
| --- | --- |
| `auth.routes.ts` & `user.routes.ts` | **认证与用户**：处理登录、注册、获取用户信息等。（对应前端 `auth` 和 `my` 模块） |
| `family.routes.ts` | **家庭管理**：创建家庭、切换当前家庭、获取家庭统计。（对应前端 `family/manage` 和 `my`） |
| `entity.routes.ts` | **实体中心**：增删改查家庭中的实体资源（成员、房产、车辆等）。（对应前端 `pages/entity` 及所有带有“关联实体”的功能） |
| `relation.routes.ts` | **实体关系**：定义实体之间的连接拓扑（如“谁是车的主人”）。（对应前端 `EntityView` / `FamilyRelation`） |
| `accounting.routes.ts` | **财务/记账**：收支流水记录。它不仅独立存在，还会**与其他模块联动**（如记录违章罚款或加油记录时，同步产生一条 accounting 记录）。（对应前端 `tabbar/accounting` 和全局记账） |
| `family-asset.routes.ts` | **家庭资产**：管理家庭的宏观资产价值（不动产估值、存款等）。（对应前端 `FamilyAsset.vue` 组件） |
| `note.routes.ts` | **笔记管理**：家庭协作笔记管理。（对应前端 `pages/note` 模块） |
| `todo.routes.ts` | **待办事项**：待办及任务流管理。（对应前端 `pages/todo` 及首页待办列表） |
| `purchase-plan.routes.ts`| **采购计划**：带清单列表的购物计划功能。（对应前端 `pages/purchase`） |
| `vehicle.routes.ts` | **车辆核心**：查询车辆档案列表。（对应前端实体管理中“车辆”类型的数据源） |
| `vehicle-expense.routes.ts` | **车辆费用**：记录车辆的保养、罚款、保险等开销，**通过内部逻辑生成对应的 accounting 流水**。（对应前端 `vehicle/expense`） |
| `vehicle-log.routes.ts` | **车辆日志**：记录洗车、违章等行为，**其中“违章”可直接填写罚款金额并联动生成 `vehicle-expense` 和 `accounting`**。（对应前端 `vehicle/log`） |
| `upload.routes.ts` | **文件上传**：处理图片/附件上传。 |
| `budget.routes.ts` | **预算设置**：设置家庭/月度预算。 |

## 四、核心系统联系与联动设计

整个系统采用了 **“实体为中心，关联一切” (Entity-Centric)** 的设计哲学：
1. **多态联动 (Polymorphism & Links)**：
   - 绝大多数业务数据（如日志、待办、账单）都可以通过 `entityIds` 与核心实体（人、车、房）相关联。前端通过 `@` 提及和 `FHEntitySelector` 完成选择，后端由关系表记录。
2. **财务中心化归集**：
   - 独立模块产生的费用（例如在车辆日志中填写的违章罚款，或加油费用），会在后端控制器层面**自动联动生成一条在 `accounting` 模块中的总账记录**。
   - 前端通过判断返回记录中的 `vehicleExpenseId`、`fuelRecordId` 即可反向知道这笔总账是由谁产生的，并在主页点击时**正确弹起对应专项模块的编辑窗口**（如点击加油账单弹出 `GlobalRefuelModal`）。
3. **扩展式 UI 架构**：
   - 前端重度依赖 `FHInputModal` (BottomSheet) 进行内容编辑，避免了大量的页面跳转，形成“列表 + 底部抽屉弹窗”的操作闭环（如刚刚重构的家庭资产、采购计划）。
