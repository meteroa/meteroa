---
name: familyhub-brand-spec
description: 觅途家（Meteroa）品牌色值、间距和设计规范提取自需求文档
metadata:
  type: project
---

# 觅途家 Brand Spec

> 中文品牌名：觅途家（Mì Tú Jiā）— "寻路归家"  
> 英文名：Meteroa（源自希腊语 Μετέωρα，意为"悬浮于空中"）

从 `mqi6q0rk-FamilyHub-需求文档.md` §7 设计规范提取。

## 色彩令牌

| Token | 色值 | 用途 |
|-------|------|------|
| `--accent` | `#1fbe6b` | 品牌主色、选中态、绿色收入 |
| `--accent-on` | `#ffffff` | 主色上的文字（按钮标签） |
| `--accent-hover` | `color-mix(in oklab, #1fbe6b, black 8%)` | 主色悬停 |
| `--accent-active` | `color-mix(in oklab, #1fbe6b, black 14%)` | 主色点击 |
| `--bg` | `#f6f7f8` | 页面背景 |
| `--surface` | `#ffffff` | 卡片背景 |
| `--fg` | `#000000` | 标题、主文字 |
| `--muted` | `#5f6368` | 次要文字、描述 |
| `--meta` | `#8f9499` | 辅助文字、占位符 |
| `--danger` | `#ea5b5b` | 错误、删除、支出 |
| `--warn` | `#f5b942` | 警告、提醒 |
| `--info` | `#4c8df6` | 信息提示、收入图表 |
| `--border` | `#e5e5e5` | 边框（隐含） |

图表系列色：`#1fbe6b`, `#4c8df6`, `#f5b942`, `#ea5b5b`, `#8b5cf6`, `#06b6d4`

## 间距 & 圆角

| 元素 | 间距 (换算 px) | 圆角 |
|------|--------------|------|
| 页面内边距 | 16px（原 32rpx） | — |
| 卡片内边距 | 14px（原 28rpx） | 12px（原 24rpx） |
| 卡片间距 | 12px（原 24rpx） | — |
| 主按钮高度 | 44px（原 88rpx） | 12px |
| 次按钮高度 | 36px（原 72rpx） | 12px |
| FAB 直径 | 50px（原 100rpx） | 50% |
| 子菜单图标 | 48px（原 96rpx） | 50% |

## 排版

- 显示/标题: `system-ui, -apple-system, 'PingFang SC', sans-serif`, weight 600
- 正文: `system-ui, -apple-system, 'PingFang SC', sans-serif`, weight 400
- 等宽: `ui-monospace, 'JetBrains Mono', monospace`
- 按钮全文案需配备图标

## 布局要点

- 自定义底部导航：首页 | 家庭 | **+** | 车辆 | 我的
- 中间 + 按钮：凸起，点击展开 3 个子按钮（加油/记账/事件）
- 所有页面需符合 iOS/Android 移动端设计规范
- 使用 iPhone 15 Pro 框架渲染

## 使用原则

- 主色绿色用于品牌元素、收入、选中态；支出用红色（danger）
- 页面背景浅灰，卡片白色
- 按钮全文案需配备图标（SF Symbols / 自定义图标）
