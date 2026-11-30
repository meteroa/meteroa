# AGENTS.md — meteroa
<!-- 由 PMForge 合成于 2026-11-19T23:18:48+08:00 · 规范包 v0.1.0 · 请勿手改本文件头部注释与规则 ID -->

## 0. 项目画像

- 英文简称：`meteroa`（镜像/包命名前缀，规范 §1.3）
- 构造型：移动端 APP；目录布局：mobile=mobile/
- 技术栈：Node.js + Vue 3 + Express + SQLite + Docker Compose
- 部署方式：Docker Compose（构建/生产双编排 + Nginx 网关）

## 1. 硬性规则（Must，违反即返工）

（暂无，可从规则库勾选注入）

## 2. 工作流约定（每次任务必须遵守）

1. 动手前先阅读与本任务相关的规范分包（见 §3），禁止凭记忆省略规范要求。
2. 完成面向用户的变更后：向根目录 `CHANGELOG.md` 按 Keep a Changelog 格式追加一条；将本次关键指令与决策依据追加到 `materials/prompts-log.md`。
3. `.pm/` 目录为管理软件元数据：除 `.pm/runs/` 外一律禁止写入。
4. 临时调试脚本统一放 `materials/scratch/`，排障结束即删（规范 §9.2）。
5. 严禁在源码或根目录散落 `tmp_*` 等无序临时脚本；仓库保持净化（规范 §9.3）。

## 3. 规范分包（按需阅读）

- 工程规范：@docs/standards/01-general.md


## 4. 项目规则（Rules，来自规则库）

（暂无注入规则）
