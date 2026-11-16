<template>
  <!-- 全部页面均为 navigationStyle:custom（沉浸式），内容从屏幕顶端开始，
       必须先为系统状态栏留出高度，否则标题/添加按钮会被状态栏遮挡无法点击。
       --status-bar-height：App 端为真实状态栏高度，H5 端为 0（不影响 H5 布局）。 -->
  <view class="fh-header">
    <view class="fh-status-bar"></view>
    <view class="fh-header-bar">
      <view class="fh-header-left">
        <view v-if="showBackButton" class="fh-icon-btn" @click="handleBack" aria-label="返回上一页">
          <!-- RemixIcon 线性返回箭头（字体 base64 内嵌，App 端可靠渲染），替代原 PNG -->
          <tm-icon name="arrow-left-s-line" size="40" color="#475569"></tm-icon>
        </view>
      </view>

      <view class="fh-brand">
        <template v-if="title">
          <text class="fh-brand-name">{{ title }}</text>
        </template>
        <template v-else>
          <image class="fh-logo" src="/static/login-logo.png" mode="aspectFit" />
          <text class="fh-brand-name"><text class="fh-brand-accent">觅</text>途家</text>
        </template>
      </view>

      <view class="fh-header-right">
        <button v-if="showAdd" class="fh-add-btn" @click="$emit('add')">
          <tm-icon name="add-line" size="15" color="#ffffff"></tm-icon>
          <text>{{ addLabel }}</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps({
  title: { type: String, default: "" },
  showBack: { type: Boolean, default: undefined },
  fallbackUrl: { type: String, default: "/pages/tabbar/home/index" },
  showAdd: { type: Boolean, default: false },
  addLabel: { type: String, default: "添加" },
});

defineEmits(["add"]);

const showBackButton = computed(() => {
  if (props.showBack !== undefined) return props.showBack;
  // 1. Uni-app 页面栈深度 > 1
  const pages = getCurrentPages();
  if (pages.length > 1) return true;
  // 2. 浏览器存在历史记录（H5 环境）
  if (typeof window !== "undefined" && window.history && window.history.length > 1) {
    return true;
  }
  return false;
});

function handleBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else if (typeof window !== "undefined" && window.history && window.history.length > 1) {
    window.history.back();
  } else {
    uni.reLaunch({ url: props.fallbackUrl || "/pages/tabbar/home/index" });
  }
}
</script>

<style scoped>
.fh-header {
  flex-shrink: 0;
  background: #ffffff;
  border-bottom: 1rpx solid #e0e0e0;
  box-sizing: border-box;
}
/* 状态栏占位：把标题/按钮压到系统状态栏下方 */
.fh-status-bar {
  height: var(--status-bar-height);
  width: 100%;
  background: #ffffff;
}
.fh-header-bar {
  position: relative;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.fh-header-left,
.fh-header-right {
  position: absolute;
  top: 0;
  height: 88rpx;
  display: flex;
  align-items: center;
}
.fh-header-left { left: 20rpx; }
.fh-header-right { right: 20rpx; }

/* 放大、醒目、高对比度胶囊圆形返回按钮 */
.fh-icon-btn {
  width: 72rpx;
  height: 72rpx;
  background: #f1f5f9;
  border: 2rpx solid #cbd5e1;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.08);
  cursor: pointer;
  transition: all 0.15s ease;
}
.fh-icon-btn:active {
  background: #e2e8f0;
  transform: scale(0.92);
}
.fh-brand {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10rpx;
  height: 88rpx;
}
.fh-logo {
  width: 48rpx;
  height: 48rpx;
  flex-shrink: 0;
}
.fh-brand-name {
  font-size: 34rpx;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: 0;
  white-space: nowrap;
  line-height: 1;
}
.fh-brand-accent { color: #07c160; }
.fh-add-btn {
  height: 56rpx;
  background: #07c160;
  color: #ffffff;
  border: none;
  padding: 0 24rpx;
  border-radius: 12rpx;
  font-size: 24rpx;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  line-height: 1;
  transition: background 0.15s ease;
}
.fh-add-btn::after { border: none; }
.fh-add-btn:active { background: #059050; }
</style>
