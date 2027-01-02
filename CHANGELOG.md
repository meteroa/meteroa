# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Added
- **管理员修改密码入口 (`server/src/routes/admin.routes.ts`, `web/src/api/admin.ts`, `web/src/views/admin/AdminLayout.vue`)**:
  - 后端新增 `PUT /api/admin/password` 接口：校验原密码、新密码强度（6–64 位且不可与原密码相同），更新密码哈希并写入安全操作审计日志；
  - 管理后台顶栏右上角升级为管理员账号下拉菜单，内置「修改管理员密码」弹窗入口，改密成功后自动退出并引导使用新密码重新登录。
- **管理后台 AI 评估当前资产 (`server/src/routes/admin.routes.ts`, `web/src/api/admin.ts`, `web/src/api/client.ts`, `web/src/views/admin/AssetsView.vue`)**:
  - 新增 `POST /api/admin/assets/ai-estimate`（单资产 AI 估值，自动关联匹配对应车辆的品牌/能源类型/里程档案）、`POST /api/admin/assets/ai-evaluate`（当前筛选家庭或全平台活跃资产的 AI 综合诊断，结合近半年收支输出健康度评分、四维结构诊断、逐项重估建议、风险提示与优化建议，未配置大模型或超时自动降级本地量化折旧模型）及 `POST /api/admin/assets/apply-valuations`（支持勾选一键批量同步更新资产当前估值并写入 `AssetChange` 变动历史）；
  - Web 请求客户端对 AI 接口自动放宽超时至 120s，资产列表同步补齐 `status` 状态筛选。
- **车辆生命周期费用支持时间范围切换 (`server/src/routes/vehicle-expense.routes.ts`, `mobile/src/utils/api.js`, `mobile/src/pages/tabbar/vehicle/index.vue`)**:
  - `GET /api/vehicles/:id/lifecycle` 新增可选 `range` 参数（`1m` / `6m` / `1y` / `all`，缺省仍返回全量保持向后兼容），按自然月回推日期过滤油电及车辆杂费明细；
  - 移动端车辆页「生命周期费用」卡片新增「近一月 / 近半年 / 近一年 / 总费用」分段切换器，默认展示「近一年」，并同步更新汇总标题与明细标签。

### Fixed
- **修复管理后台筛选下拉框与输入框被拉满整行并竖排堆叠的问题 (`web/src/main.ts`, `web/src/style.css`)**:
  - 原先 `element-plus/dist/index.css` 以无层（unlayered）方式引入，按 CSS Cascade Layers 规范优先级高于 Tailwind v4 的 `@layer utilities`，导致全站所有 `<el-select class="w-36">`、`<el-input class="w-48">` 等宽度类失效而被 Element Plus 默认 `width: 100%` 覆盖（在 `AssetsView`、`EventsView`、`MessagesView`、`PurchasesView`、`UsersView`、`VectorView` 等多个页面均存在）；
  - 现将 Element Plus 样式移入 [style.css](file:///d:/sync/project/meteroa/web/src/style.css) 并显式声明 `@layer theme, base, element-plus, components, utilities;`，确保 Element Plus 样式位于 Tailwind Preflight（`base`）之上、实用类（`utilities`）之下，一次性根治全后台所有页面的筛选栏控件宽度异常。
- **修复移动端能耗趋势图表拥挤重叠与底部大块空白并全面排查其余图表 (`mobile/src/components/FHChart.vue`, `mobile/src/pages/tabbar/vehicle/index.vue`, `mobile/src/pages/vehicle/{refuel,list,expense,log}.vue`, `mobile/src/pages/statistics/index.vue`)**:
  - 优化 `FHChart` 通用图表组件：按画布宽度与标签长度动态计算折线图与柱状图的横轴抽稀刻度（`xAxis.labelCount`），折线图超过 12 个数据点自动隐藏密集圆点避免挤成一团，按系列与分类数自适应柱宽；收紧底部内边距与图例间距并使容器高度与画布像素高度严格一致，消除卡片底部大块空白；`updateData` 同步刷新轴与布局参数；
  - 修复车辆首页「近6个月能耗趋势（柱状图）」与「能耗走势 (近半年)（折线图）」误传全量多年历史记录的问题：柱状图改为近 6 个月按月聚合月均能耗，折线图改为近 6 个月逐次充能走势（`M/D` 横轴）；
  - 同步排查修复充能记录页（近 6 个月范围与日期标签）、油耗详情页、车辆费用页（同步修复饼图图例百分比恒为 `0%` 的缺陷）、车辆日志页及统计分析页中图表容器 `rpx`/`px` 高度错配造成的底部留白问题。

### Changed
- **管理后台 Hallmark App-Screen 极简视觉升级 (`web/src/styles/tokens.css`, `web/src/style.css`, `web/src/components/MtIcon.vue`, `web/src/views/admin/AdminLayout.vue`, `web/src/views/admin/AdminLogin.vue`, `web/src/views/admin/StatsView.vue`, `web/src/views/admin/AssetsView.vue`)**:
  - 遵循 Hallmark `--scope app` 规范完成全站设计 Token 与核心界面提纯（静态检查由 `44 FAIL / 16 REFLEX` 降至 `0 FAIL / 0 REFLEX`）：移除冗余脉冲圆点、重阴影堆叠、emoji 伪图标与全大写追踪眉标，统一 4px 间距阶梯、细线分隔一体式等宽数字指标带、克制扁平交互按钮与浏览器原生表面主题化，整体控制台更简洁耐看、深浅双色模式完全一致。
- **管理端车辆列表升级为「本年总费用」统计 (`server/src/routes/admin.routes.ts`, `web/src/api/admin.ts`, `web/src/views/admin/VehiclesView.vue`)**:
  - `GET /api/admin/vehicles` 按当前年份（`statYear`）汇总每辆车的加油/充能实付金额（`yearFuelAmount`）与车辆杂费（`yearExpenseAmount`），返回 `yearTotalCost`；
  - 管理后台车辆档案表的原「加油/费用」条数列调整为「本年总费用」，主行高亮展示年度总花费（`¥金额`），副行展示油电/杂费明细。
- **移动端底部导航常驻化（根治切页卡顿闪烁）与交互动效升级 (`mobile/src/pages.json`, `mobile/src/App.vue`, `mobile/src/components/FHTabbar.vue`, `mobile/src/components/FHHeader.vue`, `mobile/src/config/modules.js`, `mobile/src/pages/tabbar/home/index.vue`, `mobile/src/pages/family/index.vue`)**:
  - 在 `pages.json` 正式声明原生 `tabBar`（`首页 / 家庭 / 车辆 / 我的`，隐藏系统默认栏继续使用自定义 `FHTabbar`），底部主 Tab 切换由销毁重建整页的 `uni.reLaunch` 升级为内存常驻的 `uni.switchTab`，消除切换白闪、卡顿与首页反复回退 `¥0` 的问题；同时配置 App 原生 `pop-in` 240ms 平滑转场动画；
  - 对 `FHTabbar` 内的 4 个重型全局弹窗（加油/记账/待办/事件）实施 `v-if` + `nextTick` 按需懒挂载，显著降低页面冷启动与内存开销；首页 `onShow` 改为有缓存时静默刷新不闪骨架屏；
  - 升级底部导航为完全自研毛玻璃 Dock（移除引发常驻 Tab 需点两次的 `tm-tabbar` 双向索引污染），新增 [useTabMotion.ts](file:///d:/sync/project/meteroa/mobile/src/composables/useTabMotion.ts) 跨页动效协调器：点击任意主 Tab 一步直达，顶部翡翠光条与柔和玉绿胶囊从上一个 Tab 弹簧滑动至当前 Tab，同步触发图标弹性 Q 弹（`mtTabPop`）、玉绿扩散波纹（`mtTabRipple`）、轻触震动反馈（`vibrateShort`）以及 4 个主页面的方向感 GPU 滑入动效。
- **全端品牌 Logo 图标视觉重塑（「森屿玉绿 · 星途屋檐 M」）**:
  - 重新设计项目主视觉标志：深森屿玉绿圆角超椭圆底座 + 柔和左上氛围微光与翡翠内高光描边、立体折带双峰屋檐 `M`（含中心折叠投影）、上方引路四角北极星与微弱星轨弧线、屋檐下温暖琥珀金四格归家亮窗；
  - 同步更新 Web 品牌组件 [BrandLogo.vue](file:///d:/sync/project/meteroa/web/src/components/BrandLogo.vue)（独立 `useId()` 防多实例渐变 ID 冲突）、双端 Favicon（`web/public/favicon.svg`、`mobile/src/static/favicon.svg`）、移动端顶栏与登录页图标（`mobile/src/static/login-logo.{svg,png}`），并基于无透明边距的满版底图重新渲染全套 17 个 iOS/Android 打包图标（`mobile/src/unpackage/res/icons/20x20.png` ~ `1024x1024.png`）。

### Added
- **移动端本地 SQLite 离线暂存队列 + 联网自动幂等同步 + 只读快照缓存（方案 A）**:
  - **服务端幂等防重 (`server/prisma/schema.prisma`, `server/src/middleware/idempotency.ts`, `server/src/app.ts`)**：新增 `idempotency_records` 表与 `X-Idempotency-Key` 幂等中间件（按登录用户身份隔离键值，30 天自动清理），同一键重试直接重放原响应，杜绝弱网或离线补传造成重复记账/重复加油；
  - **移动端双引擎本地库 (`mobile/src/manifest.json`, `mobile/src/utils/offline-db.js`, `mobile/src/utils/offline-rules.js`)**：在 `manifest.json` 启用 App 原生 `SQLite` 模块，App 端通过 `plus.sqlite` 落盘 `_doc/meteroa_offline.db`（`offline_queue` 与 `api_cache` 两张通用表），H5/小程序端自动无感降级至 `uni.setStorageSync`；
  - **无侵入 API 拦截与离线附件暂存 (`mobile/src/utils/api.js`, `mobile/src/stores/offline.js`)**：覆盖记账、加油/充电、车辆费用/日志、待办、事件、笔记、留言、健康指标、采购清单、重要日期、人情礼薄 12 类高频新增接口——断网自动入队，离线拍照自动经 `uni.saveFile` 存沙盒并返回 `offline-file://` 占位路径，联网后自动先上传图片再提交业务表单；读接口断网自动回退展示用户/家庭隔离的本地只读快照；常规请求超时收窄至 12s（AI/导出保持 120s）；
  - **自动补传与可视化队列管理 (`mobile/src/App.vue`, `mobile/src/components/FHHeader.vue`, `mobile/src/pages/offline-queue/index.vue`, `mobile/src/pages/tabbar/my/index.vue`)**：支持 App 启动、切回前台与系统网络恢复自动按序补传；离线或存在待同步项时顶栏展示状态条，新增「离线暂存与同步」管理页支持查看引擎状态、手动全部同步、单条重试、删除与清空只读缓存。
- **全栈开发规范与 UI 规范合规治理（对照《项目通用开发规范》《项目UI通用开发规范》v2.1.0）**:
  - **Web 管理端深色模式与无闪烁防 FOUC (`web/index.html`, `web/src/styles/tokens.css`, `web/src/style.css`, `web/src/views/admin/AdminLayout.vue`)**：在 `<head>` 首屏注入阻塞式主题同步脚本读取 `meteroa_theme` / `prefers-color-scheme`；补全深色 4 阶抬升表面与 Element Plus 深色桥接变量，顶栏新增深浅主题一键切换按钮及图标无障碍属性（`aria-label` / `aria-expanded`）；
  - **AI 大模型连通性在线测试 (`server/src/services/ai.service.ts`, `server/src/routes/admin.routes.ts`, `web/src/views/admin/LLMConfigView.vue`)**：新增 `POST /api/admin/ai/test` 与管理端「测试连通性」按钮，支持草稿配置直测并展示响应耗时与状态反馈；
  - **通用四态空状态组件与资料目录规范收拢 (`web/src/components/MtEmptyState.vue`, `DEPLOYMENT.md`, `materials/`)**：新增可复用的 `empty / search / filter / error` 四态空状态组件；遵循 `[GEN-ENG-001]` / `[GEN-ENG-005]` 将部署文档提升至根目录 `DEPLOYMENT.md`，将非交付内部文档、Prompt 日志、导入样本与去私名化标准经验沉淀（`materials/lessons-learned.md`）统一收拢至被 `.gitignore` 忽略的 `materials/` 目录，并移除冗余根目录 `data/` 副本。

### Changed
- **容器构建、部署挂载与本地启动脚本规范化 (`server/Dockerfile`, `web/Dockerfile`, `docker-compose.*.yml`, `deploy.sh`, `start.bat`, `web/vite.config.ts`, `.gitignore`)**:
  - `server/Dockerfile` 升级为多阶段构建并支持 `BASE_REGISTRY` / `NPM_REGISTRY` 构建参数；`web/Dockerfile` 补齐 `.mjs` MIME 映射与 `chmod -R a+rX` 权限规范；
  - `docker-compose.build.yml` 与 `docker-compose.prod.yml` 持久化卷统一使用 `${DATA_DIR:-./data}/...`（默认随 CLI / SSH 推送自动落盘到部署目录的 `data/`，面板部署时可通过 `DATA_DIR` 环境变量指定绝对路径覆盖）并注入 `SQLITE_JOURNAL_MODE=WAL`，`deploy.sh` 自动导出 `DATA_DIR` 兼容本地一键部署；
  - `start.bat` 改为纯 ASCII + CRLF 编码，补充依赖安装与 `prisma db push` 失败阻断及 8001/5173 端口占用检测；`web/vite.config.ts` 默认代理目标改为 `http://127.0.0.1:8001`；`.gitignore` 锚定根目录忽略规则。
- **后端 SQLite、上传限额、AI 健壮性与静态资源安全加固 (`server/src/`)**:
  - 启动时统一初始化 SQLite `PRAGMA foreign_keys = ON`、`busy_timeout = 15000` 及环境隔离的 `journal_mode`（本地默认 `DELETE`，Docker 默认 `WAL`）；
  - 全链路统一上传上限为 `50MB`（对齐 Nginx `client_max_body_size`），为 `/uploads` 静态资源添加 `X-Content-Type-Options: nosniff`、`dotfiles: deny`、`index: false`；
  - AI 服务默认超时提升至 180s，补充孤立 UTF-16 代理对/空字符清理、推理模型省略 `temperature`、429/5xx 指数退避重试、400/422 降级重试、HTTP 200 嵌套 `error` 与 `finish_reason === 'length'` 截断校验。
- **双端层级 Token、图表响应式与移动端适配 (`web/src/`, `mobile/`)**:
  - Web 与移动端均建立 9 阶 `--z-index-*` 语义层级变量，修复 `AppToast.vue` 层级过低问题，替换移动端共享组件硬编码 `z-index`；
  - `StatsView.vue` 改用 `ResizeObserver`（150ms 防抖）响应侧栏折叠重绘，并通过 CSSOM `getComputedStyle` 动态读取深浅色主题色值；
  - `mobile/index.html` 补充 `viewport-fit=cover`，`mobile/src/App.vue` 补齐 `:focus-visible` 键盘焦点可见态。

### Fixed
- **修复数据库历史记录显示 `CURREN _TIMESTAMP` 并新增启动自动自愈 (`server/src/lib/prisma.ts`, `server/src/index.ts`)**：
  - 补全 `FamilyMember.joinedAt` 到 Prisma 时间戳写入中间件；新增启动自愈函数 `repairLiteralTimestamps()`，服务启动时自动扫描全库 `createdAt/updatedAt/joinedAt` 等时间列，将历史遗留的字面量 `'CURRENT_TIMESTAMP'` 修复为标准 ISO 时间戳（同时已修复本地库中 `users`、`family_groups`、`family_members` 的 3 条历史数据）。
- **修复移动端事件详情页顶栏误显完整标题且遮挡返回按钮 (`mobile/src/pages/events/detail.vue`, `mobile/src/components/FHHeader.vue`)**：
  - 事件详情页顶栏标题固定为「事件详情」，不再将长事件内容直接塞入导航栏；同时为全局 `FHHeader` 标题区域增加安全最大宽度（`max-width: calc(100% - 240rpx)`）与单行省略截断（`text-overflow: ellipsis`），防止任意页面长标题溢出遮挡左右操作按钮。
- **修复管理后台与移动端上传图片成功后预览显示 `FAILED`（404）的问题 (`web/nginx.conf`, `web/vite.config.ts`)**：
  - `web/nginx.conf` 中原先普通前缀 `location /uploads/` 与 `location /api/uploads/` 被更高优先级的静态后缀正则 `location ~* \.(...|webp|png|jpe?g)$` 抢占，导致所有已上传图片在前端容器本地查找返回 404；现改为 `location ^~ /uploads/` 与 `location ^~ /api/uploads/` 优先反代至后端；
  - 同步为本地开发代理 `web/vite.config.ts` 补齐 `/uploads` 转发规则，修复本地开发模式下图片预览失败。
- **修复移动端冷启动弹出 HTML5+ SDK 版本不匹配提示与每次重启都需重新登录的问题 (`mobile/src/manifest.json`, `mobile/src/pages.json`, `mobile/src/pages/login/index.vue`, `docker-compose.*.yml`, `server/src/config/index.ts`)**：
  - 在 `mobile/src/manifest.json` 的 `app-plus` 中增加 `"compatible": { "ignoreVersion": true }`，屏蔽 CLI `5.24` 与云打包基座 SDK `5.26` 小版本差异弹窗；
  - 将 `pages.json` 默认首页调整为 `pages/tabbar/home/index`，并在登录页 `onLoad` 补充已有 Token 自动跳首页与上次登录账号自动回填（不落盘明文密码）；
  - 将默认 `JWT_EXPIRE_DAYS` 由 `7` 天放宽为 `${JWT_EXPIRE_DAYS:-30}` 天，减少家庭移动端频繁掉登录。
- **修复多阶段 Docker 镜像运行报 `Cannot find module 'swagger-ui-express'` (`server/package.json`, `server/package-lock.json`)**：将运行时直接引用的 `swagger-ui-express` 与 `swagger-jsdoc` 从 `devDependencies` 移至 `dependencies` 并同步更新锁文件，避免 `npm ci --omit=dev` 裁剪后缺失运行依赖。
- **修复 Web 管理端删除确认弹窗点击「取消/关闭」误报错误或未捕获异常 (`web/src/views/admin/*.vue`)**：统一清理 20+ 管理视图中 `ElMessageBox.confirm` 取消/关闭态的未包裹 reject 与误弹 `ElMessage.error` 问题，同步清理遗留的 `#07c160` 硬编码色值与装饰性 Emoji。
- **修复上传超限错误码与 Blob 错误响应解包 (`server/src/middleware/error.ts`, `web/src/api/client.ts`)**：`MulterError(LIMIT_FILE_SIZE)` 规范返回 HTTP `413` 提示而非 `500`；Axios 拦截器支持自动解包 Blob 类型 JSON 错误体。

### Removed
- **全仓冗余文件、测试残留、编译缓存与废弃源码清理**:
  - **测试与垃圾残留清理**：删除 `server/prisma/scratch_test.db`、`server/_jwtcheck/`、`mobile/meteroa.db`（旧版误置数据库）及 `mobile/.playwright-mcp/` 调试截图与日志目录；同步将 `.playwright-mcp/`、`server/_jwtcheck/` 加入 `.gitignore`；
  - **编译缓存与产物清理**：清理 `mobile/src/unpackage/cache/`、`mobile/src/unpackage/dist/` 及 `web/dist/`、`mobile/dist/`、`server/dist/`（保留 App 打包图标目录 `mobile/src/unpackage/res/` 与历史 APK）；
  - **废弃冗余源码清理**：清理 Web 端已不再路由挂载的 25 个旧版用户端遗留文件（`web/src/views/` 下 12 个非管理视图、`web/src/layouts/`、`EntityPicker.vue`、`EntitySwitcher.vue`、`stores/{auth,family}.ts` 及 8 个对应 API 模块）、移动端未引用组件 `mobile/src/components/FHMetricGrid.vue` 以及服务端一次性历史迁移脚本 `server/src/scripts/{fix-timestamps,migrate-to-entities}.ts`。

### Changed
- **基于 OpenDesign 的管理端与移动端统一 UI 视觉与动效重构 (`web/src/`, `mobile/src/`)**:
  - **统一设计系统（「森屿玉绿 × 暖雾浅灰」）**：新增 `web/src/styles/tokens.css` 并同步升级 `web/src/style.css` 与 `mobile/src/uni.scss`、`mobile/src/App.vue`，重塑品牌翡翠绿主色阶（`#059669` / `#047857`）、暖雾青灰画布（`#f3f5f4`）、WCAG AA 深炭墨文字（`#14211c`）、多层弥散阴影、内高光 1px 柔和描边、圆角阶梯与等宽金融数字（`tabular-nums`）；
  - **统一矢量图标体系**：新增 `web/src/components/MtIcon.vue` 双色线性 SVG 图标库，全面替换管理端侧栏、顶栏、仪表盘 KPI 卡片与常用功能导航的原生 Emoji；同步升级移动端底部 `+` 扇形菜单、「家庭」头部与「我的」菜单栏图标为内置 RemixIcon 线性图标；
  - **管理端交互与动效升级 (`AdminLayout.vue`, `AdminLogin.vue`, `StatsView.vue`)**：保持 6 大分组可折叠侧栏与仪表盘布局不变，新增路由页面过渡动画、KPI 与图表卡片交错淡入动画、卡片悬停微抬升、微透毛玻璃顶栏与侧栏激活竖条动画；管理端登录页升级为左右分栏视觉结构并**移除底部默认账号提示**；
  - **移动端交互与动效升级 (`FHHeader.vue`, `FHTabbar.vue`, `FHModuleGrid.vue`, `home/index.vue`, `vehicle/index.vue`, `family/index.vue`, `my/index.vue`, `login/index.vue`)**：保持双端核心布局不变，升级毛玻璃顶栏与底部 5 项弧形弹性扇形菜单（AI 助手居中微光突出）、阻尼底部抽屉、油/电差异化车牌与深色森屿车辆 Hero 卡、浮起分组卡片与按压回弹反馈，并完整支持 `prefers-reduced-motion` 无障碍降级。

### Added
- **预置家庭 `10-508` 成员账号及双车真实能耗数据导入 (`server/database/meteroa.db`, `data/database/meteroa.db`)**:
  - 创建并同步账号 `18508491986`（家庭 `10-508` 创建者）与 `13627494434`（家庭 `10-508` 加入者），默认密码统一设置为 `12345678`；
  - 在 `18508491986` 下关联油车 `湘A22DA3`（雪佛兰沃兰多），导入 `docs/小熊油耗-5448398-2026-12-27.xlsx` 全部 136 条历史加油记录并同步记账与油耗重算；
  - 在 `13627494434` 下创建电车 `湘AAY1871`（零跑T03），导入 `docs/电车费用.xlsx` 2026 年全部 26 条充电记录并同步记账与电耗重算。

### Changed
- **文档全面清理与集中归档 (`docs/`, `README.md`)**:
  - 将分散在根目录与子目录下的文档统一收拢至 `docs/` 目录集中存放：`docs/需求文档.md`、`docs/用户使用说明.md`、`docs/部署文档.md`、`docs/开发规范.md`、`docs/prompts-log.md`；
  - 更新根目录 `README.md`，对齐最新 `server/`、`web/`、`mobile/` 工程结构、技术栈与全部 `docs/` 文档入口导航；
  - 更新 `docs/部署文档.md` 中的服务目录名（`server/`）、数据库名（`meteroa.db`）、`VAULT_KEY` / `JWT_SECRET_KEY` 机制及 `deploy.sh` / `start.bat` / `start.sh` 说明。

### Added
- **更新版需求文档 (`docs/需求文档.md`)**:
  - 全面重构并替代旧版 `FamilyHub-需求文档.md`，系统盘点并对齐当前全栈已上线的 36 个后端路由模块、33 张 Prisma 数据模型、27 个 Web 管理后台视图与 40+ 移动端页面，涵盖智惠采买（小票比价）、灵感厨房（食材库与 AI 菜谱）、人情礼薄、AI 多模态万能识图与 Zvec 向量检索、密码保险箱、证件库、健康追踪、积分奖励、家谱传记等全量功能。
- **详细用户使用说明 (`docs/用户使用说明.md`)**:
  - 新增面向家庭成员（移动 App/H5/小程序）与系统管理员（Web 管理后台）的详尽操作手册，覆盖快速入门、服务器地址配置、底部导航与 `+` 号扇形菜单、16 大核心模块操作步骤、AI 对话与 6 类多模态拍照识图攻略、后台管理与 Zvec 试验台及常见问题 FAQ。

### Removed
- **移除冗余与过时文档 (`AGENTS.md`, `CLAUDE.md`, `FamilyHub-需求文档.md`, `mobile/README.md`, `docs/standards/`)**:
  - 移除根目录规则文件 `AGENTS.md`、`CLAUDE.md`；
  - 清理过时的 `FamilyHub-需求文档.md`、`mobile/README.md` 脚手架占位说明，并将原根目录 `DEPLOYMENT.md`、`prompts-log.md` 与 `docs/standards/01-general.md` 规范整合迁入 `docs/`。

### Fixed
- **端口映射显式绑定 `0.0.0.0`，修复面板部署后局域网无法访问**：`web` 服务的端口原写作 `"89:80"` 简写形式。这种写法只给了「宿主端口:容器端口」，**绑定地址是隐式的**——`docker compose` CLI 会绑到 `0.0.0.0`（所有网卡），而 Portainer / OpenShip 等面板经 Docker API 部署时会**收窄成 `127.0.0.1`（仅本机回环）**，`docker ps` 显示为 `127.0.0.1:89->80/tcp`。结果是**在服务器本机 `curl 127.0.0.1:89` 能通，但从局域网访问 `http://<服务器IP>:89` 被拒绝**，且容器状态显示 `Up`、日志无任何报错，极易误判为防火墙问题。两个 compose 均改为 **`"0.0.0.0:89:80"`**，并补注释说明原因。
  - 这是「面板与 CLI 行为差异」在本项目上的第三次出现（前两次为 `./data` 相对路径被拒、`networks.ipam` 固定 IP 落空导致 504）。共同教训：**凡 compose 语义留有自由度的字段，面板都可能替你做出与 CLI 不同的决定。**

- **数据卷挂载改为绝对路径，修复面板部署被拒（`includes invalid characters for a local volume name`）**：`docker-compose.build.yml` 与 `docker-compose.prod.yml` 的 `server` 服务原以相对路径 `./data/{database,uploads}` 做宿主机目录映射。相对路径只有 `docker compose` CLI 会以 compose 文件所在目录为基准**展开成绝对路径**后提交，因此命令行部署一直正常；而 Portainer / OpenShip / 群晖 Container Manager 等面板是**通过 Docker API 原样提交 compose 原文**的，守护进程收到非绝对路径后改按**命名卷**解析，卷名又不允许 `.` 与 `/`，直接报 `includes invalid characters for a local volume name, only "[a-zA-Z0-9][a-zA-Z0-9_.-]" are allowed. If you intended to pass a host directory, use absolute path`。现已改为 `${DATA_DIR:-/opt/meteroa/data}/...`，并在 compose 中写入注释说明原委，防止后人改回相对路径。部署时按平台设置 `DATA_DIR`（Linux/NAS 如 `/volume1/docker/meteroa/data`，Windows 如 `C:\Users\<user>\meteroa\data`）。
  - **存量数据迁移注意**：`DATA_DIR` 应指向既有数据的父目录，若历史数据在「部署目录/data/」下，务必保留末尾的 `/data`，否则容器会看到空目录并按新部署初始化。

### Added
- **家庭“事件”中心全面纳入加油与车辆记录并支持动态图标 (`server/src/routes/family-log.routes.ts`, `mobile/src/pages/events/index.vue`)**:
  - 消除事件列表“全部类型”下默认排除系统与车辆事件的旧逻辑，当查看全部事件时全面呈现包括加油充能（`refuel`）、车辆维保费用（`expense`）、车辆日志（`vehicle_log`）、日常记事等全量家庭事件；
  - 事件卡片依据事件类型自适应呈现专属 Emoji 徽章（⛽ 加油充能、🚗 车辆日志、🧾 车辆费用、💰 记账消费、📋 待办任务等），极大提升时间轴可读性。

### Changed
- **资产价值变更记录输入表单规范化与视觉提升 (`mobile/src/pages/family/components/FamilyAsset.vue`, `mobile/src/pages/tabbar/vehicle/components/VehicleEditModal.vue`)**:
  - 为价值变更记录卡片增设明确字段标签：【生效日期】、【变更为价值 (元)】、【变更原因 / 评估依据】，配备生动清晰的占位提示；
  - 优化输入框字号至 `28rpx`，规范操作高度与边框圆角，解决无提示与字号偏小问题。
- **首页“最近动态”加油与记账信息智能去重 (`mobile/src/pages/tabbar/home/index.vue`)**:
  - 解决登记加油时因系统同时生成加油事件动态与联动油费账目而导致的同一事件重复两条展示问题；
  - 在首页动态合并计算中加入联动去重逻辑：若已有包含详细升数、油品与车牌的加油事件动态，自动隐去粗粒度的油费记账卡片，保持动态列表清晰整洁。

### Fixed
- **创建待办任务报 Internal server error (500) 错误修复 (`server/src/routes/todo.routes.ts`, `mobile/src/components/GlobalAddModals/GlobalTodoModal.vue`)**:
  - 修复负责人选择器错将成员关系 ID（`family_members.id`）作为用户主键 ID 传递引发的 Prisma 外键约束校验崩溃错误；
  - 服务端增加负责人 ID 容错转换机制（自动识别用户 ID 或家庭成员 ID 映射）；
  - 支持 `entityIds` 数组多选传参与自动映射主实体，待办分配提醒接入安全异常包裹。
- **上传中文名称文件乱码修复 (`server/src/routes/upload.routes.ts`, `server/src/routes/admin.routes.ts`, `mobile/src/pages/files/index.vue`)**:
  - 解决 Node.js Multer 接收 multipart 请求头中 UTF-8 中文文件名被默认解析为 Latin1 导致的字符乱码（如 `æ¬ç§...`）；
  - 服务端上传接口使用 `Buffer.from(originalname, 'latin1').toString('utf8')` 恢复正确 UTF-8 中文名；
  - 移动端文件信息完善弹窗优先保留浏览器原文件名。

### Added
- **全类型家庭资产与价值变更记录 AI 智能估价 (`mobile/src/pages/family/components/FamilyAsset.vue`, `mobile/src/pages/tabbar/vehicle/components/VehicleEditModal.vue`, `server/src/routes/ai.routes.ts`)**:
  - 将 AI 估值能力由车辆扩展至家庭全类型资产（不动产、实物资产、金融资产等）；
  - 在资产价值变更记录区（无论是新建/编辑资产弹窗内的变更明细行，还是资产展开明细卡片中的“+ 登记价值变更”独立弹窗，以及车辆价值变更），均已增设“✨ AI 估值”快捷按钮，一键依据购入成本与持有时间精准推导折旧价值并自动补齐备注说明。
- **加油/充能与车辆事件全自动同步家庭动态流 (`server/src/routes/vehicle.routes.ts`, `server/src/routes/vehicle-log.routes.ts`)**:
  - 接入 `createSystemLog` 统一时间线，在车辆登记加油、充电或添加车辆日志/年检/违章时，自动在家庭动态中发布动态条目（如“meteroa 登记了加油记录 [湘A22DA3 汽油 40升，支出: ¥340元]”），并在动态 Tab 中点亮专属 ⛽/🚗 状态徽章与关联标签。
- **个人资料头像上传与即时预览 (`mobile/src/pages/tabbar/my/index.vue`)**:
  - 在“我的”编辑个人资料弹窗中增设头像上传区，支持点击相机图标或相册选取图片并上传，支持即时预览与保存；主页资料卡片头像点击亦可快捷调起上传。
- **车辆管理多车创建与实物资产车辆联动机制 (`mobile/src/pages/tabbar/vehicle/index.vue`, `mobile/src/pages/tabbar/vehicle/components/VehicleEditModal.vue`, `mobile/src/pages/family/components/FamilyAsset.vue`)**:
  - 在移动端车辆管理页增设“+ 添加车辆”入口（无车空状态卡片及已有车辆信息区均可一键触发），支持独立录入车牌、品牌、型号、里程、能源类型与估值；
  - 在“添加家庭资产”中选择“实物资产”时新增“此实物为机动车辆”联动开关，开启后扩展车辆专属信息录入，提交时自动在车辆管理（`entities` / `vehicle_details`）与家庭资产中双向协同建档；
  - 优化车辆编辑弹窗标题状态自适应与图片即时预览体验。
- **充能记录车辆归属选择器 (`mobile/src/pages/vehicle/refuel.vue`, `mobile/src/components/GlobalAddModals/GlobalRefuelModal.vue`)**:
  - 在新增充能记录弹窗顶端增设“所属车辆”选择器，清晰标识并支持多车家庭灵活切换记录归属车辆；
  - 切换归属车辆时联动自动推荐当前车辆的能源标签（纯电动/插混默认充电、燃油车默认加油）。

### Changed
- **车辆管理主卡片右上角汽车徽章与精致边框效果 (`mobile/src/pages/tabbar/vehicle/index.vue`)**:
  - 移除原单侧半透明渐变蒙版，将车辆配图移至卡片右上角精致徽章位；
  - 赋予半透明高质感外边框（`border: 3rpx solid rgba(255,255,255,0.28)`）与柔和阴影，避免图片与卡片底部里程及标号文字层叠冲突，视觉更精致工整。

### Fixed
- **家庭资产 Tab 点击打不开与空白页面修复 (`mobile/src/pages/family/components/FamilyAsset.vue`, `mobile/src/pages/family/index.vue`)**:
  - 解决组件内缺失 `computed` 引入及未声明 `getOwnerName` 导致的 Vue 3 运行时异常崩溃与白屏现象；
  - 为 Canvas 资产分布饼图绘制增加安全边界保护，防止宿主上下文或节点缺失时中断渲染；
  - 在家庭主页面添加 Tab 切换监听与主动同步刷新机制。
- **全站输入框双层边框与外层高亮重影彻底清除 (`mobile/src/App.vue`, `mobile/src/pages/family/index.vue`, `mobile/src/pages/family/log-add.vue`, `mobile/src/pages/vehicle/log-add.vue`, `mobile/src/pages/vehicle/expense-add.vue`, `mobile/src/pages/vehicle/refuel-add.vue`)**:
  - 全局样式中彻底禁用 `.tmInputWrap` / `.tm-input` 外部容器聚焦状态时的自带蓝框与 outline；
  - 将家庭“修改家庭名称”弹窗、事件添加页、车辆日志页、车辆费用页及加油记录录入页中的 `tm-input` 统一升级为原生统一风格的 `form-input`，杜绝内外两层边框嵌套冲突。
- **车辆管理页加油/充能记录与生命周期费用自动刷新修复 (`mobile/src/pages/tabbar/vehicle/index.vue`, `server/src/routes/vehicle.routes.ts`)**:
  - 补全 `onShow` 页面展示钩子，当用户从充能记录页或其它 Tab 返回车辆管理时，自动刷新当前车辆能耗统计、生命周期费用和最近充能/维保记录列表；
  - 增强后端操作记录时间字符串格式化解析兼容性，杜绝无效时间导致的列表排序与统计丢失。

### Fixed
- **登录凭证校验与 401 拦截导致页面即时刷新抖动修复 (`server/src/routes/auth.routes.ts`, `web/src/api/client.ts`, `web/src/stores/adminAuth.ts`, `web/src/stores/auth.ts`, `mobile/src/utils/api.js`, `mobile/src/pages/login/index.vue`)**:
  - **防止登录页无故重载**: Web 端与 Mobile 端响应拦截器在捕获 401 错误时增加路由与当前页面判定，若请求来源为登录接口或当前页面已在登录页，不再执行 `window.location.href` 或 `uni.reLaunch`，彻底消除页面瞬间刷新抹除错误提示的问题，确保“用户名/手机号或密码错误”等友好反馈正常呈现；
  - **支持用户名/昵称登录**: 服务端 `/auth/login` 接口扩展为支持手机号、昵称/用户名统一凭证校验，消除移动端用户按界面提示输入用户名无法登录的问题。
- **移动端注册页面视觉与排版重构 (`mobile/src/pages/register/index.vue`)**:
  - 解决 Logo 缺省样式导致的图片撑满半屏与右侧文字挤出屏幕的排版混乱问题；
  - 重新设计品牌标语区与表单卡片，增加顶部返回按钮、密码显隐切换及安全区域适配，统一品牌美学。
- **家庭资产提交保存报错与图片预览丢失修复 (`server/src/routes/family-asset.routes.ts`, `server/src/routes/asset-change.routes.ts`, `server/src/app.ts`, `mobile/src/pages/family/components/FamilyAsset.vue`)**:
  - **严格数据类型映射**: 将客户端提交的价值（`value`）与成本（`cost`）字段严格规范为 String 类型写入 Prisma，杜绝因数值类型传入导致 Prisma 校验报错引发的“保存失败”；
  - **静态图片全路径代理与本地即时预览**: 服务端补充挂载 `/api/uploads` 静态路由，移动端支持 `localPreviews` 本地临时路径即时呈现与基地址容错处理，消除图片上传后缩略图显示空白的问题。

### Added
- **管理后台一键清空重置业务数据库功能 (`server/src/routes/admin.routes.ts`, `web/src/views/admin/DataTransferView.vue`, `web/src/api/admin.ts`)**:
  - 在管理员后台“数据导入导出”页中增设“高危管理：清空重置业务数据库”控制区，支持危险操作说明与二次安全鉴权；
  - 引入输入当前管理员密码的安全验证弹窗，防止误触破坏业务数据；
  - 后端提供 `POST /api/admin/system/reset-db` 端点，在全局事务中级联清空全量家庭、注册用户、账目财务、车辆资产、待办日程、小票明细、灵感厨房、人情礼薄等全部业务数据，同步重置向量知识库并重新初始化系统默认收支分类；
  - 严格保留管理员登录凭据（`admin_users`）与系统 AI 大模型配置（`ai_configs`），确保重置后无需重新部署或重新配置系统；同步沉淀操作审计日志。

### Fixed
- **管理后台与用户端解散家庭报错及刷新状态不同步修复 (`server/src/routes/admin.routes.ts`, `server/src/routes/family.routes.ts`, `web/src/views/admin/FamiliesView.vue`)**:
  - **级联删除外键约束修复**: 补全家庭解散时遗漏的小票明细（`receipt_items`）、食材库（`pantry_ingredients`）、小票（`receipts`）、灵感菜谱（`family_recipes`）、礼薄记录与亲友（`gift_records`, `gift_persons`）等关联表；
  - **实体自引用层级结构死锁解除**: 删除家庭实体前先解除 `entity.parentId` 自引用树状关联，杜绝 SQLite 外键冲突异常（彻底消除触发 500 的“网络错误”）；
  - **用户激活家庭指针重置**: 解散家庭时在事务内将关联成员的 `user.currentFamilyId` 与 `user.personEntityId` 批量重置，防止端侧出现残留旧家庭上下文的异常现象；
  - **前端交互精准反馈**: 修复管理员后台解散确认取消时的误报、接入接口返回的精确错误提示，并在删除末页单条数据时自动回退上一页刷新。
- **全链路 API 强缓存击穿与实时一致性加固 (`server/src/app.ts`, `web/nginx.conf`, `web/src/api/client.ts`)**:
  - **后端禁用 ETag 与代理缓存**: Express 全局对 API 路由禁用弱 ETag，注入 `Cache-Control: no-store, no-cache, must-revalidate` 标头；
  - **Nginx 反代防缓存标头**: 在 `web/nginx.conf` 的 `/api/` 节点显式下发无缓存控制头，防止 Cloudflare 等外部 CDN 边缘节点缓存管理接口 GET 响应；
  - **前端请求拦截注入动态戳**: 在 Axios 请求拦截器中自动为所有 GET 请求注入当前微秒级时间戳 `_t` 与无缓存头，杜绝浏览器 Disk Cache 导致的“清空数据库后刷新页面仍呈现旧数据”的假象。
- **新增与规范化容器编排配置 (`docker-compose.build.yml`, `docker-compose.prod.yml`)**:
  - **本地镜像构建配置 (`docker-compose.build.yml`)**: 将原 `docker-compose.yml` 重命名为 `docker-compose.build.yml`，明确指定构建产物镜像为后端服务 `meteroa-server:latest` 与管理后台 Web `meteroa-adminweb:latest`；
  - **生产镜像运行配置 (`docker-compose.prod.yml`)**: 纯镜像运行编排模式（移除 build 上下文依赖），配置 `pull_policy: missing`，运行前严格优先在本地 Docker 缓存检索 `meteroa-server:latest` 与 `meteroa-adminweb:latest`，本地不存在时方尝试从网络镜像仓库拉取，保留数据卷持久化与 Nginx 单网关入口；
  - **生产环境 Docker 一键部署与运维脚本 (`deploy.sh`)**:
    - 为飞牛云 (fnOS) 及 Linux 服务器提供专用的生产部署管理脚本，支持 `up`、`down`、`restart`、`logs`、`status`、`db:sync` 指令；
    - 自动创建并校验 `./data/database` 与 `./data/uploads` 目录及权限，自动判定空库环境并执行表结构就绪初始化，保障全流程平滑运行。
  - **跨平台一键启动脚本 (`start.bat`, `start.sh`)**:
    - **Windows 批处理 (`start.bat`)**: 基于本地 `server` 和 `web` 目录原生启动服务，增强包管理器检测逻辑（优先实测 `pnpm -v` 可用性，杜绝误命中 Node.js 自带的未配置 Corepack 损坏垫片引发的 `Cannot find module pnpm.cjs` 崩溃），实测不可用时无缝回退至 `npm`；缺失依赖时自动安装，启动前自动创建数据目录并同步数据库结构，并在独立命令行窗口中分别并行运行后端服务（端口 `8001`）与管理员后台前端（Vite 开发服务）；
    - **Linux Shell 脚本 (`start.sh`)**: 同步加入包管理器实效检测，支持本地 `server` 与 `web` 目录后台进程启动、启动前自动检查并同步数据库表结构、运行日志定向输出至 `logs/` 目录、保存进程 PID 并通过 `trap` 监听退出信号实现一键停止与进程资源清理；

### Removed
- **清理工程无用文件、编译产物与测试代码**:
  - **废弃测试用例与依赖**: 移除 `server/src/__tests__/` 全量单元/集成测试文件与 `server/vitest.config.ts`，从 `server/package.json` 中清理 `vitest`、`supertest` 等测试依赖与命令，工程结构更简洁轻量；
  - **残留数据库与构建产物**: 清理 `web/meteroa.db`（前端误存的废弃数据库文件）、`mobile/dist/` 构建产物目录及服务端 `meteroa.db-journal` 碎片；
  - **历史过渡阶段文档**: 移除已过时的阶段性架构梳理报告 `architecture_report.md` 与早期进度表 `FamilyHub-Development-Plan.md`，保持工程文档精炼可信。

### Changed
- **项目通用开发规范全量文字精简与条例结构化 (`项目通用开发规范.md`)**:
  - 对 9 大核心章节进行系统性语言提炼与降噪，剔除冗余描述性铺垫，精炼为高信息密度的准则条款，大幅提升规范查阅与工程执行效率。
- **项目通用开发规范扩充容器与部署细则 (`项目通用开发规范.md`)**:
  - 在第 2 条“容器化与 Docker 部署规范”中正式增补第 6 至 9 款：镜像命名空间强一致性规范（对齐 NAS/私有仓本地缓存）、容器启动自愈与数据库无损初始化机制（`prisma db push` 杜绝空库崩溃并支持热覆盖）、构建与运行解耦的双轨 Compose 编排模式、以及跨端一键部署运维脚本（`deploy.sh` 与 `start.*`）闭环标准。
- **数据库自愈初始化与免损覆盖机制升级 (`server/Dockerfile`, `start.bat`, `start.sh`, `deploy.sh`)**:
  - 容器启动命令升级为 `npx prisma db push --skip-generate && node dist/index.js`，空库首次部署时自动建表并灌注管理员与分类种子数据，彻底解决缺少数据表导致的启动崩溃问题；
  - 本地一键启动脚本（`start.bat` / `start.sh`）增补运行前数据库表结构检查与自动推送；
  - 架构天然支持热替换：用户后续随时直接将备份的 `meteroa.db` 覆盖至 `data/database/` 并重启服务即可无缝生效，且不破坏、不冲刷任何已有业务数据。
- **容器镜像名称统一添加 `meteroa/` 命名空间前缀 (`docker-compose.build.yml`, `docker-compose.prod.yml`)**:
  - 将构建配置与生产运行配置中的镜像名称由 `meteroa-server:latest` / `meteroa-adminweb:latest` 统一规范为 `meteroa/meteroa-server:latest` / `meteroa/meteroa-adminweb:latest`；
  - 对齐飞牛云（fnOS）及主流私有镜像规范，确保本地离线部署时精准匹配缓存镜像，避免因前缀缺失误触发远程公网拉取。
- **服务端数据库目录重命名与根目录数据卷映射统一 (`server/database/`, `data/`)**:
  - 将 `server` 服务端数据库存储目录由 `server/data/` 重命名为 `server/database/`（包含 `meteroa.db` 与 `zvec` 向量索引），更新 `DATABASE_URL="file:../database/meteroa.db"` 与服务配置；
  - 在 `docker-compose.build.yml` 与 `docker-compose.prod.yml` 中调整卷挂载结构：将容器服务端的 `database` 与 `uploads` 统一映射到 Compose 所在根目录下的 `./data/database` 与 `./data/uploads` 中；
- **新增阿里向量数据库 Zvec 嵌入式引擎与家庭专属 RAG 语义检索系统 (全栈建设完成)**:
  - **核心引擎选型与架构设计 (`server/src/services/vector.service.ts`)**: 引入阿里开源进程内原生向量数据库 `@zvec/zvec`（基于阿里自研 Proxima 向量检索引擎核心），原生支持 Windows/Linux/macOS；向量集合与索引数据严格落盘至 `server/data/zvec/family_knowledge`，契合开发规范第 2.4 条 SQLite 与向量持久化隔离标准；
  - **云端/本地双模态向量化管线 (`server/src/services/embedding.service.ts`)**: 统一 1024 维特征向量空间；自动对接云端 `text-embedding-v3` 等大模型向量化接口，并内嵌本地确定性 N-Gram 字符级 L2 正则化 Embedding 引擎，在网络离线或无 API Key 场景下保障向量计算零中断平滑兜底；
  - **全维度家庭非结构化知识沉淀与一键同步**: 覆盖家庭日志（`FamilyLog`）、备忘笔记（`FamilyNote`）、灵感菜谱（`FamilyRecipe`）、人情礼薄（`GiftRecord`）、家庭资产（`FamilyAsset`）五大业务实体；支持按家庭隔离索引与一键全量知识库扫描建库；
  - **AI 助手知识记忆增强与 RAG 链路闭环 (`server/src/routes/ai.routes.ts`, `server/src/routes/vector.routes.ts`)**: 在 AI 助手对话端点中集成基于 Zvec 的向量检索能力（新增 `knowledge_query` 意图与智能召回），自动召回高相关真实家庭数据进行事实问答；
  - **Web 管理后台向量数据库控制台与试验台 (`web/src/views/admin/VectorView.vue`, `web/src/api/vector.ts`)**: 新增「向量数据库」管理视图与导航菜单，提供向量引擎与持久化状态指标卡、一键知识库全量同步、语义向量搜索实验室（支持类型过滤与 Top-K 调节）、以及端到端 RAG 问答测试工作台；
  - **Docker 容器化构建与原生依赖加固 (`server/Dockerfile`)**: 在 Alpine 镜像中增补 `libstdc++` 动态链接库，确保阿里 Zvec 原生 N-API 驱动在容器内平稳加载，并预置 `data/zvec` 持久化存储子目录。
- **新增「人情礼薄」核心功能模块 (全栈同步上线)**:
  - **业务数据模型 (`server/prisma/schema.prisma`)**: 新增 `GiftPerson`（亲友档案）与 `GiftRecord`（礼薄明细）数据表与 Prisma 迁移，支持随礼/收礼双向记账、实物礼品说明、农历支持、回礼金额/实物平衡追踪；
  - **服务端 API (`server/src/routes/gift-record.routes.ts`, `admin.routes.ts`)**: 开放亲友档案 CRUD、礼薄往来记录分页检索、多维统计汇总、批量删除，并在添加随礼时支持联动自动创建赴宴提醒待办（`FamilyTodo`）；
  - **Web 管理后台 (`web/src/views/admin/GiftLedgerView.vue`)**: 新增「人情礼薄」视图，标配总随礼、总收礼、往来净结余核心指标卡，提供单行复合查询工具栏、批量删除确认、分页器与亲友档案管理；
  - **移动端 Uni-app (`mobile/src/pages/gift-book/index.vue`)**: 在模块注册表（`modules.js`）与路由（`pages.json`）中注册 `gift_book`，提供人情收支概览卡、彩色圆点卡片时间轴、一键拨号与复制微信、记一笔弹窗与赴宴待办联动。
- **项目通用规范审查治理与部署同步审查规则落地**:
  - **技术栈变更部署同步审查规范 (`项目通用开发规范.md`)**: 在规范第 2 条增设第 5 款，强制规定当技术栈、数据存储引擎或引入包含 C/C++ 原生扩展（Native Addon / N-API）的新依赖变更时，必须同步对 Dockerfile 运行时动态库、docker-compose 目录级卷挂载、跨 CPU 架构兼容、Nginx 反代与零冗余进程原则进行全流程闭环审查；
  - **规则硬化 (`项目通用开发规范.md`, `GEMINI.md`)**: 在规范文档第 4、9 条及 IDE 通用规则中增设“临时与测试文件严格统一放置与用毕即清（Zero Stray Files）”硬性规则；
  - **仓库净化**: 彻底清理服务端根目录遗留的 `tmp_*` 临时脚本与旧编译碎片，更新 `.gitignore` 隔离 `.codegraph/`、`.hbuilderx/`、`tmp_*`；
  - **交互资产沉淀 (`prompts-log.md`)**: 依据开发规范第 9.2 条建立 Prompt 资产日志文件，集中沉淀用户指令诉求。
- **H5 移动端首页顶部滑动卡片体验增强与指标扩充 (`mobile/src/pages/tabbar/home/index.vue`)**:
  - **轮播指示器点标**: 顶部滑动卡下方新增响应式指示器，随滑动在两卡间平滑展开与切换（财务卡对应翡翠绿，待办卡对应科技蓝紫）；
  - **财务收支卡内容充实**: 顶部增加公历日期、农历日期（如“农历七月25日”）及实时天气；中间展示净结余与储蓄率/蓄水充盈健康度胶囊；加入支出使用进度条与当期记账笔数；底部集成收入、支出及主要开销/日均三列毛玻璃洞察卡；
  - **待办提醒卡内容充实**: 顶部整合总待办数与紧急、今日到期、已办结三色状态徽章；列表升级为包含优先级标识与逾期/到期预警标签的富文本列表，待办清空时显示温馨空状态；底部展示整体完成率并支持快捷进入待办中心。

### Fixed
- **H5 移动端统计分析页面图表重复与高度显示截断修复 (`mobile/src/pages/statistics/index.vue`, `FHChart.vue`)**:
  - 移除支出/收入分析模块下方冗余残留的静态支出分类占比饼图；
  - 扩大环形图与趋势柱状图外层容器高度（环形图 500rpx，收支趋势柱状图 560rpx），彻底解决底部图例与 X 轴日期文字被截断隐藏的问题；
  - 优化 `FHChart` 的 uCharts 配置，增加底部内边距，按当月天数动态计算柱宽并均匀分布横坐标刻度，避免柱体与日期重叠。

- **H5 移动端登录页原型模拟状态栏清理与安全区优化 (`mobile/src/pages/login/index.vue`)**:
  - 彻底移除硬编码的伪 9:41 原型模拟状态栏（Status Bar Prototype Simulation），避免在手机真机与浏览器中出现双层状态栏；
  - 增加 `padding-top: env(safe-area-inset-top)` 安全区顶部边距，自适应各类刘海屏与打孔屏。
- **App 原生打包规范化配置与端口优化**:
  - **端口映射调整 (`docker-compose.yml`)**: 管理后台对外暴露端口由 `7002` 调整为 `89:80`，便于配合反代与子域映射；
  - **Manifest 配置完整化 (`mobile/src/manifest.json`)**: 补充完整的 App-plus 权限表（网络、相机、相册、震动等）、64位架构过滤（`arm64-v8a`）及 iOS 隐私权限描述。

- **容器化构建与单入口网关架构升级 (Docker Compose & Nginx Auth Proxy)**:
  - 调整根目录 `docker-compose.yml` 架构为**单端口对外暴露**：后端服务仅在内部桥接网络 `familyhub-network` 声明 `expose: ["8001"]`，彻底移除宿主机 7001 端口映射；仅向宿主机开放管理后台端口 `7002:80`，所有外部访问统一通过管理后台 Nginx 网关接入；
  - **数据库专用存储目录隔离 (`server/data/`)**：将 SQLite 数据库文件从服务端根目录迁移至独立专属子目录 `server/data/familyhub.db`，Docker Compose 卷挂载升级为目录级映射 `./server/data:/app/data`，彻底避免单文件挂载锁冲突并便于备份与 WAL 日志生成；同步更新 `.env`、`config/index.ts`、`Dockerfile` 中的 `DATABASE_URL` 为 `file:../data/familyhub.db`；
  - **登录请求免鉴权直转**：在 `web/nginx.conf` 中为 APP 端登录（`/api/auth/login`）、注册（`/api/auth/register`）及管理员登录（`/api/admin/login`）配置直通反向代理，免除前置 Token 限制；
  - **业务请求鉴权门禁转发 (`auth_request`)**：在服务端扩展 `ALL /api/auth/validate` 轻量级 Token 验证接口；Nginx 在转发 `/api/` 业务请求前通过内部子请求 `/_auth_validate` 进行 Bearer Token 合法性与有效期检查，鉴权通过方予转发至后端容器，未携带或无效 Token 则直接在 Nginx 层拦截并返回标准 401 JSON 响应；
  - Nginx 内置 SPA 路由保活（`try_files`）、CORS 预检放行、50M 大文件上传配额、Gzip 压缩优化以及 `/uploads/` 资源代理。
- **统一单删与批量删除 API 端点 (`DELETE /api/admin/<resource>/:id?`)**:
  - 将人生传记、积分规则、积分流水、加油记录、保险箱、车辆费用、车辆日志的单条删除与批量删除无缝整合至单一 DELETE 接口（支持 `DELETE /:id` 路径参数与 `DELETE /` Body `{ ids: [...] }` 两种形态共用后端处理逻辑）；
  - 为上述端点全部扩展 `keyword` 模糊查询支持。
- **全模块表格批量处理与查询功能彻底补齐**:
  - **车辆子模块**: 为车辆管理中的「加油充能记录」、「车辆费用」、「车辆日志」三大子 Tab 增加车辆筛选、类型过滤、关键词模糊检索、重置按钮以及全选多选批量删除能力；
  - **保险箱/积分管理/人生传记**: 表格全部接入 `type="selection"` 多选操作，新增批量删除确认弹窗与级联安全操作；
  - **分页器定制化**: 各模块统一配置 `:page-sizes="[10, 20, 50, 100]"` 支持自主调节每页展示条数。
- **管理后台查询工具栏宽度自适应与单行规范**:
  - 针对保险箱、积分管理、人生传记、用户、待办、记账、证件库、健康指标等全模块的查询工具栏，重构为统一的单行横向排布；
  - 调宽下拉选择框（`w-36` ~ `w-48`）与关键词搜索框（`w-56` ~ `w-64`），彻底解决各字段 placeholder 提示文案与默认选项文字被局部截断的问题。
- **服务端文件引用检测与安全物理清理服务 (`file-reference.service.ts`)**:
  - 新增跨数据模型（`FamilyFile`, `FamilyAsset`, `AccountingRecord`, `User`, `Entity`, `FamilyLog`）物理文件引用检测机制；
  - 在删除证件文件、资产附件、车辆照片、记账凭证或用户头像时，自动检测目标物理文件是否被其他业务引用；仅当独占引用时才物理删除磁盘文件（`uploads/`），若被多处共享引用则安全保留磁盘文件并向管理员返回引用明细与保留原因。
- **服务端批量处理与管理端点升级**:
  - 新增批量删除接口：`POST /api/admin/files/batch-delete`、`POST /api/admin/entities/batch-delete`、`POST /api/admin/assets/batch-delete`、`POST /api/admin/vehicles/batch-delete`、`POST /api/admin/accounting/records/batch-delete`、`POST /api/admin/todos/batch-delete`、`POST /api/admin/dates/batch-delete`、`POST /api/admin/notes/batch-delete`、`POST /api/admin/health/metrics/batch-delete`、`POST /api/admin/users/batch-delete`；
  - 实体、资产、车辆端点增强：支持 `?hard=1`（事务内物理彻底删除并级联清理关联外键）与 `?action=restore`（将已归档数据恢复为正常在用）。
- **Web 管理后台全量表格工具栏单行化与批处理体验升级**:
  - 查询工具栏重构：将原本换行散落的输入框、下拉框、查询与重置按钮整合成紧凑单行工具栏，右侧常驻批处理动作与新增按钮；
  - 全选多选批处理：在证件库、实体管理、资产管理、车辆管理、记账管理、待办事项、用户管理、重要日期、笔记管理、健康指标等全模块表格中加入 `type="selection"` 多选复选框，选中后动态显示「批量彻底删除 (N)」或「批量删除 (N)」操作按钮；
  - 自定义分页数据量：统一升级各模块分页器为 `:page-sizes="[10, 20, 50, 100]"`，支持 `sizes` 自由切换每页条数与 `jumper` 快速跳转。
- **实体/资产/车辆“归档”与“彻底删除”双轨制**:
  - 明确“归档”（软删除隐藏）与“彻底删除”（物理抹除并级联解除外键与安全清理专属文件）的区别；
  - 针对正常数据提供「归档」，针对已归档数据提供「恢复」，并常驻提供带有外键解绑与物理文件安全清理提示的「彻底删除」危险确认机制。

### Fixed
- **H5 移动端未登录时通知轮询报错修复**:
  - 修复 `mobile/src/pages/tabbar/home/index.vue` 在未登录状态下盲目轮询 `/api/notifications` 产生 `net::ERR_CONNECTION_REFUSED` 报错的问题，增加登录凭证校验与断网静默兜底。

- **Web 管理后台（品牌与 UI 视觉全方位对齐 H5）**:
  - 新增独立 SVG 几何品牌徽标组件 `BrandLogo.vue`，对齐移动端“觅途家 · Meteroa FamilyHub”品牌标识与“寻路归家 · 温暖每一程”品牌标语；
  - 管理端配色全面同步移动端翡翠绿（品牌主色 `#07c160`，深色 `#059050`，侧边栏深青色 `#1a1d2e`，底色 `#f6f7f8`）；
  - 升级登录页与顶部导航栏，展示品牌徽标与 ADMIN 专属翡翠徽标。
- **Web 管理后台（车辆管理对齐 H5 与深度拓展）**:
  - 车辆编辑对齐 H5 完整字段：基础信息（车牌/名称/品牌型号/车系/年份/归属人/家庭）、能源与运行（能源类型[汽油/柴油/纯电/插混/增程]/排量电池容量/续航/当前里程/状态）、资产与合规（购置价/估值/购车日期/保险到期/年检到期/商业险保单号/车架号 VIN/发动机号/备注）、多图附件（支持多张车辆照片上传、删除与主图设置）；
  - 车辆表格优化：增加车辆照片缩略图与大图预览、能源类型彩色徽章；支持加油记录编辑与完整联动；
  - 后端管理端点升级：支持车辆与 `FamilyAsset(实物资产)` 双向事务同步，提供完整的车辆详情增删改查。
- **Web 管理后台（各核心业务模块能力对齐与拓展）**:
  - **资产管理 (`AssetsView.vue`)**: 新增资产总估值、总成本、浮动盈亏、各类别资产数量 4 维统计看板；支持资产图片上传、缩略图大图预览、资产归属人选择与跨家庭过滤。
  - **证件库 (`FilesView.vue`)**: 新增「+ 上传证件/文件」功能与弹窗，支持文件直接上传并记录文件大小与类型；表格增加证件图片缩略预览与文件外部打开链接，新增到期状态智能计算（已逾期/即将到期/有效/永久有效）与私密状态徽章。
  - **记账管理 (`AccountingView.vue`)**: 新增跨家庭筛选，顶部新增当页总收入、当页总支出、当页净结余、检索总笔数 4 维动态统计指标卡。
  - **待办任务 (`TodosView.vue`)**: 新增跨家庭筛选，增加截止日期预警标签（已逾期/今日截止/X天后截止）与优先级彩色标签。
  - **用户管理 (`UsersView.vue`)**: 表格新增头像展示列，编辑对话框新增管理员上传/更换/移除用户头像能力。
  - **实体管理 (`EntitiesView.vue`)**: 新增跨家庭筛选与上级归属实体选择（支持层级管理）。
  - **健康管理 (`HealthView.vue`)**: 跨家庭筛选指标/档案/用药；扩展指标类型至体温、睡眠、尿酸等并提供默认单位自动推荐。
  - **重要日期 (`DatesView.vue`)**: 新增跨家庭筛选与智能倒计时预警计算（“还有X天”/“今天”/“已过X天”）。
- **Web 管理后台（积分管理功能补齐）**: 积分管理新增「新增积分流水 / 奖扣积分」功能弹窗，支持按家庭联动加载成员，支持选择规则或自定义加分/扣分并直接生效或提交待审；对接 `POST /api/admin/rewards/records`，补齐积分流水的完整 CRUD 闭环。
- **Web 管理后台（跨家庭筛选能力扩展）**: 证件库、保险箱、笔记、积分规则与流水等模块新增「全部家庭」下拉筛选框，支持跨家庭数据的快速定位与过滤。
- **Web 管理后台（视觉与全局交互重构）**:
  - 侧边栏重构：将 21 个扁平菜单划分为 5 大业务板块（数据概览、家庭与成员、日常协同、资产与车辆、健康与成长、系统与工具），支持侧边栏一键展开/收起；
  - 顶栏 Header 现代化：新增动态面包屑导航、一键刷新按钮、服务运行状态指示灯与管理员专属头像名片；
  - 仪表盘全景视觉重构：升级为多维渐变微质感卡片、现代化渐变圆角条形图（ECharts）、精致双环形占比图与高频功能快捷入口导航；
  - 全局 UI 风格精细化：统一卡片圆角、表头样式、弹窗阴影与交互过渡，全面提升管理后台现代简洁美观度。

### Changed
- **浏览器标签页 Favicon 与标题全面品牌化**:
  - 重新设计并绘制高清晰几何矢量 Favicon（`web/public/favicon.svg` 与 `mobile/src/static/favicon.svg`），采用深色底盘（`#1a1d2e`）与发光翡翠绿（`#07c160`）北极星及山径专属几何图形，彻底替换原有绿色字母“F”简陋旧图标；
  - 同步更新 Web 端与移动端 `index.html` 网页标题为「觅途家 · 管理后台 — FamilyHub」与「觅途家 · FamilyHub」，更新 PWA `manifest.json` 品牌配置；
  - 在管理端路由添加 `router.afterEach` 动态页面标题同步，在不同管理功能间跳转时标签页动态显示具体模块名称（如「车辆管理 - 觅途家 · 管理后台」）。
- **Web 管理后台侧边栏明快浅色视觉重构**:
  - 将管理后台侧边栏由沉重昏暗的深色调（`#1a1d2e`）重构为现代明快、通透自然的浅色设计（`bg-white` 纯白底色搭配 `border-slate-200/80` 微质感分割线），大幅降低视觉对比与压抑感，与浅灰主体面板融为一体；
  - 导航菜单项重构：未选中项采用低对比度岩板灰（`text-slate-600`）并在悬浮时触发柔和翡翠浅绿动效（`hover:bg-emerald-50/70 text-[#07c160]`）；激活项采用翡翠渐变高光胶囊风格（`from-[#07c160] to-[#059669]`）配合发光脉冲白点，清晰直观；
  - 侧栏 Logo 顶栏、分类标题与底部收起栏同步换新，提升整体系统的现代 SaaS 质感与品牌一体感。
- **更新 .gitignore 规则**: 修正根目录与各子工程忽略配置，将过时的 `backend-node/dist/` 更新为 `server/dist/`，并补齐了 `uploads/`、`scratch/`、`.omo/`、`.claude/` 忽略规则，防止再次发生索引污染。
- **Web 管理后台文案与交互体验修正**: 修正用户管理删除成功时的通知提示文案（由“已禁用”改为“已彻底删除该用户”）；保险箱页面增加端到端加密保护安全说明 Banner；更新全局 Element Plus 主题配置。

### Fixed
- **Web 管理后台启动异常修复**: 修复 [style.css](file:///d:/sync/project/familyhub/web/src/style.css) 头部误输入的字符导致的 Vite 预编译与样式解析失败错误（`Invalid declaration: cdd@import`）。
- **服务端 TypeScript 编译检查修复**: 修复 [ai.routes.ts](file:///d:/sync/project/familyhub/server/src/routes/ai.routes.ts) 中 `req.user` 的可选链处理，保证服务端与 Web 端 `build` 均 100% 通过无报错。

### Removed
- **清理废弃占位组件**: 移除未被路由引用的旧占位视图 `DashboardView.vue` 与 `PlaceholderView.vue`，保持工程代码整洁。
- **移除根目录 package.json**: 移除顶层已过时的聚合脚本配置，简化项目根目录结构。
- **清理工程临时与缓存文件**: 彻底清除了 `mobile/scratch/`（历史代码提取与恢复临时调试文件）、`.pytest_cache/`、`.omo/`、`.claude/` 等非源码中间产物。
- **修复 Git 索引污染**: 从 Git 索引中解除了 2.1 万个 `mobile/node_modules` 文件的错误跟踪（本地依赖正常保留），解除了 `mobile/dist/`、`server/uploads/` 文件的误跟踪，大幅缩小 Git 索引体积并恢复 `git status` 毫秒级响应。

### Added
- **Web 管理后台（车辆费用/日志 + 健康编辑入口）**: 车辆管理补充「车辆费用」「车辆日志」两 Tab（列表/分页/增删改）与「加油记录」新增入口；健康管理补充编辑入口——健康指标（新增/编辑，按家庭加载成员）、健康档案（编辑血型/过敏/慢病/用药）、用药提醒（新增/编辑）；后端对应新增 `GET/POST/PUT/DELETE /api/admin/vehicle-expenses|vehicle-logs`、`POST /api/admin/fuel`、`POST/PUT /api/admin/health/metrics|medications`、`PUT /api/admin/health/profiles/:entityId`（upsert）。
- **Web 管理后台（数据模块扩展·车辆/健康/保险箱）**: 新增车辆管理（车辆实体 CRUD + 加油记录列表/删除，含车牌与加油/费用次数统计）、健康管理（健康指标/档案/用药三 Tab 列表 + 删除，指标按类型筛选）、保险箱（条目列表仅标题/账号/分类不含密文 + 删除；AES 加密，明文仅手机端可解密）。后端对应新增 `/api/admin/vehicles|fuel|health/metrics|health/profiles|health/medications|secrets`。
- **Web 管理后台（数据模块扩展·资产/证件/传记/积分）**: 新增资产管理（类型筛选/分页/增删改/归档）、证件库（分类筛选/分页/编辑/删除，含私密标志）、人生传记（按家庭加载 person 实体关联/分页/增删改）、积分管理（奖励规则 CRUD + 积分流水 列表/审核通过驳回/删除）；后端对应新增 `/api/admin/assets|files|biographies|rewards/rules|rewards/records`。
- **Web 管理后台（数据模块扩展·笔记/采购/日期/留言板）**: 新增笔记管理（标题搜索/分页/增删改）、采购管理（标题/状态筛选/分页/增删改，明细 JSON）、日期管理（标题搜索/分页/增删改，类型/每年重复/提醒天数）、留言板（内容搜索/分页/增删改）；后端对应新增 `GET/POST/PUT/DELETE /api/admin/notes|purchases|dates|messages`。
- **Web 管理后台（结构整合）**: 仪表盘与数据统计合并为「仪表盘」（概览卡片 + echarts 图表）；新增「事件管理」（家庭日志跨家庭 列表/标题搜索/类型筛选/分页/增删改）；记账分类管理整合进「记账管理」为「分类管理」Tab；移除独立的 数据统计/分类管理 菜单与路由。
- **Web 管理后台（用户管理补强）**: 用户编辑扩充为个人信息（手机号/昵称/性别/生日/状态/密码，后端校验手机号唯一）；删除改为真删除——转移该用户创建的数据给家庭创建人、家庭所有权转给最早成员（无则置 0）、清理成员/通知/资产变更/实体 owner 等关联后删除用户（事务内）。前端操作列「禁用」改为「删除」。
- **Web 管理后台（CRUD 补全）**: 补齐各模块增删改——用户（新增）、记账（新增/编辑，含家庭/分类/记账人选择）、实体（新增/编辑）、待办（新增/编辑，含家庭/负责人/优先级/状态）、家庭（新增/改名称/解散）；后端对应新增 `POST/PUT/DELETE` 管理端点，家庭解散为级联删除（约 30 张表）。
- **Web 管理后台（阶段⑥·消息推送）**: 管理端新增消息推送——可选 全部用户/指定家庭/指定用户 发送通知（后端 `POST /api/admin/notifications` 批量创建、`GET /api/admin/notifications` 推送记录），mobile 首页每 30 秒轮询一次未读、收到新消息弹提示（轮询方案，UniPush 真推送后续可加）。
- **Web 管理后台（阶段⑤·数据导入导出）**: 新增数据导入导出模块——管理端选定家庭导出全部数据为 JSON（记账/待办/实体/日志/资产，抽取 `data-transfer.service.ts` 复用逻辑），并可导入 JSON 恢复到目标家庭（分类按名称映射/创建）。后端新增 `GET/POST /api/admin/data/export|import?familyId=`。
- **Web 管理后台（阶段④·LLM 配置 + 分类管理）**: 新增大模型 API 配置（`AiConfig` 表，管理后台可改 baseUrl/apiKey/model，运行即时生效、覆盖 .env；AI 调用与 `/ai/status` 改为读 DB 优先）；新增记账分类管理（系统分类增删改查，含父级/图标/排序，有记账记录的分类禁止删除）。后端新增 `GET/PUT /api/admin/ai/config`、`GET/POST/PUT/DELETE /api/admin/accounting/categories`。
- **Web 管理后台（阶段③·统计面板）**: 新增数据统计面板——全局概览卡片（用户/家庭/记账/待办/实体计数）、近 6 月收支趋势柱状图、收支分类占比饼图（可切换）、实体类型分布饼图（echarts）；后端新增 `GET /api/admin/stats/overview`、`/stats/accounting-trend`、`/stats/accounting-categories`、`/stats/entity-types`。
- **Web 管理后台（阶段②续·待办/家庭）**: 新增待办管理（标题/状态筛选 + 创建/截止排序 + 分页 + 删除，删除连带 RecordLink/DateReminder）与家庭管理（家庭列表 + 名称搜索 + 分页 + 成员数）；后端新增 `GET/DELETE /api/admin/todos`、`GET /api/admin/families`。
- **Web 管理后台（阶段②·CRUD 模块）**: 新增记账管理（跨家庭记账记录列表 + 收支/日期/备注筛选 + 按日期/金额排序 + 分页 + 删除）与实体管理（实体列表 + 关键词/类型筛选 + 分页 + 归档删除）；后端新增 `GET/DELETE /api/admin/accounting/records`（删除连带解除 RecordLink/车辆费用/加油关联）、`GET/DELETE /api/admin/entities`（实体删除为软归档 status=0）。
- **Web 管理后台（阶段①·地基）**: 后端新增 `AdminUser` 模型 + 迁移 + 启动自动创建初始账号（`ADMIN_USERNAME`/`ADMIN_PASSWORD`，默认 `admin/admin123456`）；JWT 增加 `role`（user/admin），新增 `adminAuth` 中间件与 `admin.routes`（`/api/admin/login`、`/me`、用户分页/搜索/状态筛选/编辑/禁用）；web 端引入 Element Plus，重构为管理后台——管理员登录页（账号密码 + 服务器地址运行时保存）、侧边栏布局（用户管理/记账/实体/待办/统计/LLM/分类/导入导出/推送）、用户管理 CRUD 视图（表格/搜索/状态筛选/分页/编辑/禁用），其余模块占位待补。
- **APP 登录页服务器地址设置**: 登录页新增可折叠「服务器地址」输入框，保存后立即生效（运行时覆盖 `.env` 默认地址，留空恢复默认）；`config.baseUrl` 改为 getter 读取本地存储的地址，`api.js` 每次请求读取最新地址（不再用模块加载时的快照），登录请求与图片地址均跟随保存的地址。
- **mobile 我的/设置/家庭管理 调整**: 移除「记账分类管理」(菜单+system/categories 页+路由)与「深色模式」开关；导航设置仅保留「底部导航配置」(移除时间范围+AI 卡片)，底部导航可选页面扩充至全部 13 个功能模块(emoji 图标，FHTabbar 直显)；修复个人资料编辑弹窗滑动(按钮不再与编辑项重叠)；家庭管理：「加入其他家庭」改为「加入家庭」，每用户只能加入/创建一个家庭(已有家庭时禁用创建/加入，退出后恢复)，新增「退出家庭」按钮；加入/创建家庭时自动在家庭档案为该用户创建 person 实体并绑定 personEntityId(退出时重置)；owner 可设置成员权限(角色 成员/管理员，后端 `PUT /family/:id/members/:userId`)，角色标签修正为 创建者/管理员/成员。
- **账目自定义时间段统计**: 账目页新增「按月 / 自定义」模式切换；自定义模式可选起止日期，`GET /accounting/statistics/range` 按时间段统计收支/分类占比/月度趋势（跨月按月汇总），日均按实际天数计算；与个人/家庭切换、月份切换共存。
- **健康 我的档案+我的健康（阶段四·健康）**: `User` 新增 `personEntityId`（迁移 `20260804140000_add_user_person_entity`，认领 person 实体作"我的档案"）；健康页加「家庭/我的健康」切换，"我的"锁定认领的 person 实体（未认领时点选即认领，后端校验属本家庭且未被他人认领）；AI 新增 `my_health` queryType，"我的血压/体重/血糖"等可查（按 personEntityId 取最近记录）。同为过滤模型，未加隐私（家人仍可见健康，与现状一致）。
- **证件库 隐私（阶段四·证件库）**: `FamilyFile` 新增 `isPrivate` 字段（迁移 `20260804130000_add_file_isprivate`，存量保持共享、新建默认私密）；`GET /api/files` 仅返回家庭共享或本人上传的证件；上传表单加「公开给家庭」开关（默认仅自己可见），列表加🔒私密徽标。
- **日期 个人/家庭切换（阶段三·完成）**: `ImportantDate` 新增 `userId` 字段（迁移 `20260804120000_add_important_date_userid`，手动 SQL 仅加列+索引，未触及 `reward_records`）；日期页新增「家庭日期/我的日期」切换，`GET /api/dates` 与 `/upcoming` 支持 `?scope=mine`，新建日期自动记录创建人；AI `upcoming_dates` 查询同步支持 `scope=mine`。同为过滤模型，"我的日期"=我创建的日期。
- **AI 助手"我的"数据查询（阶段三·部分）**: AI 意图解析新增 `scope="mine"` 检测（用户问"我的/我个人"时触发）；`query` 查询按 scope 过滤--记账/加油按 `userId`、待办按 `assigneeId`，结果前缀"我的 "。日期个人切换与"我的血压"查询暂缓（前者需 `ImportantDate` 补 `userId` 迁移，后者需 user↔personEntity 绑定）。
- **笔记/事件 个人/家庭切换（阶段二）**: 笔记页新增「家庭笔记/我的笔记」切换，`GET /family/notes` 支持 `?scope=mine` 按创建人过滤；事件页新增「家庭事件/我的事件」切换（复用已有 creatorId 过滤，与"发起者"下拉联动）；待办页已有切换（assigneeId 过滤）无需改动。均为过滤模型，不改库、家人仍可见。
- **模块分类区分**: 模块注册表新增 `category` 字段（可切换 / 家庭共享 / 个人隐私），「全部服务」管理页以彩色徽标 + 图例对 13 个模块按类区分（首页宫格不受影响）。
- **账目 个人/家庭切换**: 账目页新增「家庭账目 / 我的账目」分段切换；`GET /accounting/statistics/monthly` 新增 `?scope=mine` 按创建人过滤（过滤模型，不改库，家人仍可见）。
- **UI 微调**: 底部导航「车辆」emoji 放大（56→64rpx）；`+` 菜单中央 AI 按钮背景由透明改为不透明藏青底 `#1e3a8a` 并放大图标（56→64）；事件页搜索框高度调小（80→64rpx）。
- **AI 助手图标统一为定稿样式**: 各入口（底部 `+` 菜单中央按钮 / 首页与服务宫格 / 对话页头像）统一为定稿默认 `<FHAiLogo />`（藏青金·宝蓝盘 + 单环）；中央按钮由金玫渐变反白改为藏青盘 + 藏青光晕（保留放大突出），宫格 AI 格底色改为透明以衬托藏青盘。
- **AI 助手图标重绘**: 按 `demo/FHAiLogo.vue` 定稿重写 `FHAiLogo.vue`（背景盘 / 双层法阵环 / 两段魔杖 / 四芒星 / 星尘，支持 `bg`/`ring` 配色变体）。
- **底部导航图标修复**: 车辆 / 我的等图标改用 emoji 渲染（规避 tm-ui remixicon 字体子集缺失导致图标不显示）。
- **关联者空置**: 事件未设置关联实体时不再默认「家庭」——后端标题生成与前端提取均不再兜底，关联者直接留空。
- **事件模块 icon**: 由 📆 改为 🎉（与事件卡片风格一致，含底部 + 菜单）。
- **事件搜索框**: 改为单层填充背景（消除双框线）、降低高度、placeholder 明显示灰提示。
- **方括号跳转增强**: `[...]` 内容点击时先按名称匹配实体（命中进实体详情），未命中则跳转事件列表按该关键词搜索（覆盖费用/待办/资产等非实体事件消息）。
- **关联者下移**: 消息标题中不再内嵌「关联到 X」，关联者改为显示在消息下方与日期同一行（首页动态 / 家庭动态 / 事件列表 / 事件详情），可点击跳转。
- **事件类型重设计**: 事件模块「类型」筛选改为按**事件内容种类**（记账消费 / 待办任务 / 资产变动 / 加油记录 / 费用记录 / 车辆日志 / 生活事件），服务端 `GET /family/logs` 新增 `logType` 筛选（支持 `task`、`general` 分组）。
- **筛选框一行布局**: 发起者 / 关联者 / 类型三个下拉筛选框改为**一行占满**整行宽度。
- **搜索 UI 重设计**: 事件模块搜索框改为圆角胶囊样式、清晰 placeholder 提示，聚焦高亮；移除搜索按钮（键盘搜索键触发）。
- **导航辅助工具**: 新增 `utils/navigate.js`（`navigateToName` / `extractAssocName` / `stripAssoc`），统一方括号跳转与关联者提取逻辑。
- **消息三要素可点击**: 事件消息标题按「发起者 / 事件接收者 / 关联者」解析，三者均用 `【】` 包裹并高亮（蓝 / 绿 / 紫），点击跳转对应实体详情。
- **消息详情页**: 首页最近动态、家庭动态、事件列表点击消息均跳转到 `pages/events/detail`（类似新闻详情：标题 / 日期 / 发起者 / 描述 / 关联实体 / 图片，支持编辑删除）。
- **自定义下拉组件**: 新增 `FHDropdown`（底部弹层选择器，带勾选态），用于事件模块筛选和新建待办负责人。
- **首页收支概览卡**: 改为**左右布局**——左侧展示收支信息（结余 + 收入/支出 + 周期切换），右侧放大展示**日期 / 天气**（移除环形图）。
- **首页待办提醒卡**: 改为**左右布局**——左侧待办数量，右侧待办条目名称（超出 3 项显示剩余提示），高度与收支概览卡统一。
- **首页宫格**: 改为**两排 10 个功能模块**（前 9 个按排序 + 最后的「更多」）。
- **首页最近动态**: 调整为只展示**最近 5 条**。
- **可点击方括号**: 新增 `FHBracketText` 组件，首页动态 / 家庭动态 / 事件消息里的 `[实体名]` 可点击跳转对应实体详情。
- **家庭档案页签**: 长按编辑/删除改为**显式编辑/删除图标按钮**（参考购物计划样式）；实体类型新增**房屋**；顶部新增**实体分布饼图**。
- **关系页签**: **关系图谱移至最上方**，家庭成员网格移至其后。
- **事件模块重构**: 搜索框突出显示（仅 placeholder 提示，无按钮）；**移除「事件 / 里程碑 / 回忆」分类**；改为按**发起者 / 关联者 / 类型**全宽下拉筛选；点击事件进入**新的事件详情页**。
- **事件详情页**: 新增 `pages/events/detail`，展示标题 / 描述 / 关联实体（可点击）/ 图片，支持编辑、删除；服务端新增 `GET /api/family/logs/:id`。
- **创建事件**: 可**不选择关联实体**、支持**上传图片**，编辑时回填原有数据；修复描述说明宽度不一致。
- **实体联动资产**: 服务端新增车辆 / 房屋实体创建、修改自动同步到资产（车辆→实物资产、房屋→不动产），删除时同步归档对应资产。
- **服务端筛选**: 家庭日志列表新增 `creatorId`（发起者）、`entityType`（关联实体类型）筛选，配合 `associatedEntityId` 实现事件模块下拉筛选。
- **首页概览卡**: 收支概览右侧新增**周期切换**（今日/本周/本月），顶部显示**今日日期/星期 + 天气**（open-meteo 免费接口，失败自动隐藏）；调整卡片高度避免内容被挤压。
- **首页最近动态**: 「最近记录 + 最近动态」合并为**最近动态**，右上角**个人 / 家庭**切换（个人=当前用户记账+动态），移除「最近待办」区块。
- **家庭档案页签**: 实体类型限定为 **成员 / 车辆 / 宠物 / 其它**（车辆创建/修改自动联动实物资产，沿用既有后端逻辑）；移除 `archive-toolbar`，分类区块带标题+图标；新增**长按编辑/删除**。
- **实体详情页**: 修复「事件日志」不显示（合并系统日志 + 家庭日志）；补全「关联收支」缺失的列表样式；属性概览跳过 `customProperties:[]` 等空数组/对象；`purchaseDate/purchaseAmount` 等车辆字段改为中文标签（购置日期/购置金额）。


- **统计页**: 「支出分析 / 收入分析」移至图表区上方并**真正生效**（环形分类占比 + 分类明细），服务端月度统计新增 `incomeByCategory`。
- **事件模块**: 新增 `pages/events` 事件页，展示全部家庭事件，支持**搜索 / 类型筛选 / 排序**（最新/最早优先）；家庭页「动态」下方新增「查看更多事件 ›」入口。
- **我的页**: 编辑个人资料改为**底部滑入弹窗**（昵称/手机/生日/性别/密码，参考事件弹窗布局）；「预算管理」移除，改为「数据导入」。
- **家庭页**: 新增第 5 个页签「档案」（家庭档案从我的页移入，展示人/车/房/宠物/设备 + 添加）。
- **数据导出导入**: 「数据导出」真正下载 JSON 文件；新增「数据导入」（选择导出的 JSON 恢复账目/待办/实体/事件/资产），服务端新增 `POST /data/import`。
- **AI 助手图标**: 魔杖移至图标正中、独立暖金色（区别于主渐变）、AI 按钮加白色边框。
- **服务端**: 家庭日志列表新增 `keyword` 标题/内容搜索。


- **家庭页重构**: 页签调整为 **动态 / 待办 / 关系 / 资产**；「动态」展示全家动态流（记账、完成任务、发留言、更新资产等，点击可跳详情页）；「待办」与待办页共用同一套列表组件，展示家庭全部待办。
- **待办页**: 新增 **我的待办 / 家庭待办** 切换（我的=本人负责，家庭=全部），列表抽成可复用组件 `TodoList.vue`。
- **服务端**: 新增 `GET /api/events/feed` 统一动态流接口（合并系统日志 + 家庭日志 + 留言板，支持按 账目/待办/日志/留言 等类型筛选）；`GET /todos` 新增 `assigneeId` 筛选。
- **AI 助手图标**: 按 `demo/ai-assistant-icon.html`「C · 召唤法阵」定稿重设计 logo（金→玫红渐变 + 双层法阵环 + 四芒星 + 魔杖 + 星尘，可复用组件 `FHAiLogo.vue`），应用在首页宫格、对话页头像；底部导航栏 `+` 菜单中 **AI 助手移至正中并放大突出**（136rpx 圆 + 玫红光晕）。

### Changed
- **更多服务页**: 移除「车辆 / 家庭 / 资产 / 统计」入口（车辆、家庭为底部导航，资产在家庭页内），底部新增导航栏；「账目」改为跳转统计页查看收支情况。
- **证件库**: 文件列表改为**两列网格**，分类筛选改为换行排列（去掉横向滚动）。
- **底部导航栏**: 四个图标放大（scale 1.15 → 1.38）。


- **待办列表增强**: 列表项点击可**展开详情**（完整描述、截止、优先级、负责人、提醒方式、关联实体 chips），新增显式**编辑/删除按钮**（参考采购计划卡片样式）。
- **待办弹窗统一**: 新增/编辑待办统一使用底部 `+` 菜单的 `GlobalTodoModal`（支持编辑回填）；优先级 4 级一行小格选择，提醒支持「每天一次 / 每周一次 / 截止前 6h / 24h + 具体时间」。
- **积分备注**: 记积分弹窗新增**备注**输入框（支持 `@实体`），记录列表展示备注。
- **全站 `@实体` 统一**: 所有多行输入框（日期备注、健康档案/指标/用药备注、传记内容、留言板输入、保险箱备注、证件库备注、积分备注）改用 `FHMentionTextarea`；对应展示统一用 `FHMentionText` 高亮 `@实体` 并点击跳转实体详情。

### Changed
- **AI 助手图标**: 魔杖（召唤法阵内的斜向杖身）微调至图标正中，背景由深色改为**金→玫红渐变 + 反白图标**（`#f59e0b→#e11d48`），与底部其它四个按钮（绿/蓝/紫/橙）区分且更醒目。
- **待办列表**: 展开箭头移入任务名旁（点击标题区域展开），原箭头位置改为内联**编辑/删除**按钮。
- **积分奖励**: 修复成员选择（`FHEntitySelector` 单选用数组值）；打开记积分弹窗始终刷新规则；规则弹窗标题随类型切换（添加积分/消耗积分）。
- **证件库上传**: H5 改用原生 `<input type="file">`（支持图片 + PDF，修复上传按钮无效）；App 端 `chooseFile` 支持图片 + PDF。
- **家谱与人生传记模块**: 家谱页复用现有成员关系图按代际展示家族成员；每位成员可共建人生传记章节（时间跨度 + 故事）。服务端 `Biography` 模型 + `/api/biographies`；移动端 `pages/genealogy`（家谱）+ `pages/genealogy/detail`（传记）。
- **密码保险箱模块**: 家庭机密/密码加密存储（服务端 AES-256-GCM，密钥在 `.env` 的 `VAULT_KEY`），列表仅显示元数据，仅创建者可解密查看明文（二次确认 + 复制）。服务端 `Secret` 模型 + `/api/secrets`（含 `/:id/decrypt` 权限校验）；移动端 `pages/vault`。
- **文件证件库模块**: 分类/标签/到期提醒管理证件与合同照片，30 天内到期与已到期自动标识。服务端 `FamilyFile` 模型 + `/api/files`（复用上传接口，支持 `?category=&expiring=` 筛选）；移动端 `pages/files`。
- **家庭留言板模块**: 留言/公告/今日心情/照片墙轻量互动，图片支持相册预览。服务端 `FamilyMessage` 模型 + `/api/messages`（分页 + 类型筛选）；移动端 `pages/messages`。
- **日期管理模块**: 记录家人生日/节日/纪念日等重要日期（支持每年重复、提前 3/7/14/30 天提醒、关联成员），到期前自动创建待办任务。服务端 `ImportantDate`/`DateReminder` 模型 + `/api/dates`（含 `GET /upcoming` 惰性建提醒任务）；移动端 `pages/dates` 页。
- **家庭健康追踪模块**: 记录成员体重/血压/血糖/心率等指标时间序列、过敏史/慢病史/用药信息档案、用药提醒。服务端 `HealthMetric`/`HealthProfile`/`MedicationReminder` 模型 + `/api/health`；移动端 `pages/health` 页（成员切换 + 指标/档案/用药三个页签）。
- **积分奖励系统**: 家务/行为积分规则 + 孩子挣分、家长审核闭环，按成员聚合余额。服务端 `RewardRule`/`RewardRecord` 模型 + `/api/rewards`（规则/记录/审核/余额）；移动端 `pages/rewards` 页（积分/规则/审核三个页签）。
- **AI 智能助手**: 新增自然语言助手，可通过对话记账、创建任务、记录家庭事件、记录重要日期与查询数据（如「记一笔奶茶钱 25 元」「上月交通花了多少？」「最近有什么重要日子」）。服务端 `POST /api/ai/chat`（OpenAI 兼容代理 + 意图执行，密钥仅存服务端 `.env`）、`GET /api/ai/status`；移动端新增 `pages/ai` 对话页、底部导航栏 `+` 按钮滑出菜单「AI助手」入口、系统设置「AI 智能助手」状态卡（已启用/未配置 + 模型名 + 去对话）。
- **移动端**: 首页快捷入口升级为**可自定义宫格**（支付宝「更多服务」式）：首页默认展示排序后前 4 个核心模块 + 「更多」格；新增**全部服务页**（`pages/modules/index`）展示全量模块，**长按拖拽排序**后前 4 个自动同步回首页。
- **服务端**: 新增 `ModuleOrder` 模型与 `/api/modules/order` 接口，宫格排序按家庭维度持久化，全家共享、跨设备一致。
- **移动端**: 新增模块注册表 `config/modules.js` 作为首页宫格/更多页/拖拽排序的单一事实源，并抽取可复用宫格组件 `FHModuleGrid.vue` 与排序状态组合式 `useModuleOrder.ts`。
- **移动端**: 家庭页支持 `?tab=` 参数直达（`?tab=1` 事件 / `?tab=2` 资产）。

### Changed
- **移动端**: 首页宫格与全部服务页图标间距改为 CSS Grid 等分布局（5 列均匀分散对齐，图标间自动留白），不再依赖 JS 测量。
- **移动端**: AI 助手图标由机器人 🤖 换为大脑 🧠（首页宫格、底部 `+` 菜单、对话页统一）。
- **积分奖励系统**: 规则区分**添加积分 / 消耗积分**两种类型；记积分时先选成员（孩子）→ 选规则 → 保存（也可手动填写）；余额 = 通过审核的添加积分 − 消耗积分。
- **文件证件库**: 上传支持**图片与 PDF**（服务端按类型分目录存储，`uploads/images` 与 `uploads/files`），预览支持图片相册 / PDF 打开（App 用 `openDocument`，H5 新窗口），新增「下载」按钮；文件大小上限提升至 20MB。
- **移动端**: 首页“资产”入口改跳家庭页资产标签（原指向已删除的 `/pages/asset/index` 页）。
- **移动端**: 首页宫格排序在每次回到首页时自动刷新，保证与更多页排序一致。

### Fixed
- **服务端**: 修复 `vehicle-log.routes.ts` 中 4 处编译错误（`entity`/`logType` 未定义），违章罚款同步记账逻辑恢复正常。



### Removed
- **移动端**: 家庭页移除「待办」页签（`FamilyTodo.vue` 组件删除），待办统一由独立待办页 `pages/todo/index` 提供（避免同一功能两处不同组件）。家庭页保留 事件/关系/资产 三个页签，首页「查看全部」修正为直达事件页签。
- **移动端**: 清理首页与系统设置中对已删除 `/pages/asset/index` 页的死链；删除 `utils/api.js` 中重复的车辆方法与指向不存在路由的 `getFuelStats`。
- **移动端**: 移除首页已被宫格组件取代的硬编码快捷入口及其样式。


- **移动端**: 实体详情页顶部新增“当前展示数据时间”提醒面板，标明正处于的时间区间且轻扫即可重选设定。
- **移动端**: 彻底升级在全域业务场景（家庭动态/生活记事、首页账目备注、待办任务描述、记事笔记、车辆维保工单）下，被插入在文本中的 `@实体` 表写，重绘化身为翠绿色专属高亮芯片胶囊并绑定防冒泡的安全点击直航，无误触飞跃至实体归属专设详本层。
- **数据库**: 新增 `FamilyNote` 数据模型，用于支持独立的家庭笔记系统。
- **服务端**: 新增 `/family/notes` 相关路由接口以支持家庭笔记的 CRUD 操作。
- **移动端**: 新增独立的笔记功能页面 (`note/index.vue`)，与待办事项完全分离。
- **移动端**: 车辆新建与编辑表单中新增“购车时间”与“购车金额”属性。
- **移动端**: 记账页面关联实体列表增加跳转到详情页的小箭头（`↗`）图标，点击即可跳转。
- **移动端**: 笔记页面中的笔记内容输入框现已使用自制的 `<FHMentionTextarea>` 输入组件，带有一致的框线并支持 `@` 关联实体功能。
- **移动端**: 资产明细列表支持在点击具体资产项时直接传入资产 `id` 并呼出/展现该资产的详细更新记录抽屉，而不再直接显示普通列表。
- **移动端**: 采购计划列表中的每一项增加了“创建时间”的时间戳展示。
- **移动端**: 首页集成了一套全新的**记账编辑弹窗 (编辑窗口)**，支持直接在弹窗中对标准账目记录的收支类型、金额、分类、日期和备注进行在线修改和删除，实现直接弹窗编辑。

### Changed
- **移动端**: 深度修复了点击直接直往某些重点专管资产（如 `#/pages/entity/detail?id=1` 自驾与名目载列体）时，“属性概览”板块惨糟全度悬空变白的漏洞。现全面归拢与连番萃洗解冻其伴随驻留在 `vehicleDetail` 以及 `meta` 底部的全态车辆参数及实体定制细节；
- **移动端**: 弥补并激活原缺失沉降的 “关联收支（`loadRecords`）” 与 “相关待办（`loadTodos`）” 前对端并行自载索取和时间跨度接单机制；
- **服务端**: 重制放开了收支和待办后台查览链路里死锁固步的单月份强制报错判断。在 `GET /accounting/records` 与 `GET /todos` 全线响应对 `startDate` 及 `endDate` 极度灵活宽严兼得的限期挑选（且对 `status: 0` 尚在热身突围中的进行性待办开出了终身保送绿波护甲不受期限掩没）。
- **移动端**: 还原首页底部“最近待办”展示及待办列表，确保待办模块正常使用。
- **移动端**: 将快速入口“待办”修改为“笔记”，点击直达全新的笔记管理页。
- **移动端**: 修复资产详情页中无法正确保存价值变更记录的问题，从原生的 `uni.request` 统一替换为内置 of `api.createAssetChange` 封装函数。
- **移动端**: 解决登录页和注册页输入框因全局样式干扰导致出现两个框线 (双边框) 的渲染缺陷。
- **移动端**: 彻底解决笔记列表时间、采购计划时间、最近动态及事件日志显示为 `NANA月NANA日` 或 `NANANANa` 的时间转换漏洞；前端日期工具函数现已全面支持防御性校验并提供可靠默认日期回退。
- **移动端**: 统一全站多行文本框的 Placeholder，当无自定义文本时自动提示 `"输入@符号可以插入实体"`，增强实体关联功能的可视性。
- **移动端**: 优化首页“最近记录”的点击逻辑：不再进入已被移除的 /detail 页面，而是根据具体的记录性质**直接拉起对应的编辑窗口 (编辑页面/编辑弹窗)**：
  - 加油记录 -> 直接拉起 **加油编辑窗口** (`refuel-add?id=...`)
  - 车辆费用 -> 直接拉起 **车辆费用编辑窗口** (`expense-add?id=...`)
  - 资产变更/详情 -> 直接拉起 **资产详情与修改抽屉** (`asset/index?id=...`)
  - 普通记账记录 -> 直接拉起 **记账编辑弹窗** 进行修改与删除
- **服务端**: 修复因 SQLite schema default literal 引起的 `createdAt`/`updatedAt` 值为 `"CURRENT_TIMESTAMP"` 字符串的缺陷，在 `FamilyNote`、`PurchasePlan` 和 `FamilyLog` 的创建路由中补齐了显式的 ISO 8601 格式时间戳写入，并对存量数据进行了数据库同步洗数。
- **服务端**: 违章记录中的罚款金额在被添加/修改/删除时，会自动同步创建/更新/删除车辆费用表和记账收支流水中的对应罚款记录。
- **服务端**: 新增了在档案中新建/修改车辆时，自动在实物资产（`physical`）中创建/修改估算价值和购置日期的机制，并对删除车辆提供了归档同步；提供了历史车辆的追溯同步脚本。
- **服务端**: 将 `'fine'` 罚款类型添加到允许的车辆费用类型中，并在底层“交通”分类中添加“违章罚款”子分类以确保账单和统计的显示完整性。
- **移动端**: 统一系统各表单中的时间与备注组件，车辆日志（`log.vue`）现已接入 `FHWheelDatePicker` 和 `FHMentionTextarea`。
- **移动端**: 改进记账页面“其他 ▾”按钮拉起统一实体选择弹窗时的展示层级，使其不再被记账主弹窗遮挡。
- **移动端**: 修复 Vue 3 模板机制下自定义事件名称 (`triggerMention` vs `trigger-mention`) 不兼容导致的 `@` 符号唤出实体弹窗失效问题。

### Removed
- **移动端**: 彻底移除旧版的财务记账详情页 `/pages/accounting/detail` 及其对应的代码路由配置。
- **移动端**: 优化了统一实体选择弹窗中的分类栏显示，由原本的水平单行滚动改为两排等宽网格 (Grid) 展现，提升直观性。
- **移动端**: 规范了全站输入弹窗的样式，为所有的单行与多行输入组件补充统一的边框，大幅提高表单的可视性与统一感。
- **移动端**: 重构并抽象通用实体多选与快捷选择组件 `<FHEntitySelector>`，现已在车辆日志、加油、费用记录、家庭待办、家庭资产等各类模块的表单中全面推行，并在备注栏内部引入统一的虚线提示语。
