# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Added
- **移动端**: 记账页面关联实体列表增加跳转到详情页的小箭头（`↗`）图标，点击即可跳转。

### Changed
- **移动端**: 统一系统各表单中的时间与备注组件，车辆日志（`log.vue`）现已接入 `FHWheelDatePicker` 和 `FHMentionTextarea`。
- **移动端**: 改进记账页面“其他 ▾”按钮拉起统一实体选择弹窗时的展示层级，使其不再被记账主弹窗遮挡。
- **移动端**: 修复 Vue 3 模板机制下自定义事件名称 (`triggerMention` vs `trigger-mention`) 不兼容导致的 `@` 符号唤出实体弹窗失效问题。
- **移动端**: 优化了统一实体选择弹窗中的分类栏显示，由原本的水平单行滚动改为两排等宽网格 (Grid) 展现，提升直观性。
- **移动端**: 规范了全站输入弹窗的样式，为所有的单行与多行输入组件补充统一的边框，大幅提高表单的可视性与统一感。
- **移动端**: 重构并抽象通用实体多选与快捷选择组件 `<FHEntitySelector>`，现已在车辆日志、加油、费用记录、家庭待办、家庭资产等各类模块的表单中全面推行，并在备注栏内部引入统一的虚线提示语。
