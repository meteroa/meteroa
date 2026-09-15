<template>
  <view class="fh-header">
    <view class="fh-header-left">
      <view v-if="showBackButton" class="fh-icon-btn" @click="handleBack" aria-label="返回上一页">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" class="fh-back-icon">
          <path d="M15 19l-7-7 7-7" stroke="#0f172a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </view>
    </view>

    <view class="fh-brand">
      <template v-if="title">
        <text class="fh-brand-name">{{ title }}</text>
      </template>
      <template v-else>
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="fh-logo">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#07c160"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#07c160" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#07c160" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#07c160" stroke-width="2.8"/>
          <circle cx="18" cy="26" r="1.2" fill="#07c160" opacity="0.25"/>
          <circle cx="84" cy="28" r="1" fill="#07c160" opacity="0.18"/>
          <circle cx="86" cy="55" r="0.8" fill="#07c160" opacity="0.12"/>
        </svg>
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
  height: 88rpx;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1rpx solid #e0e0e0;
  box-sizing: border-box;
  position: relative;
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
.fh-back-icon {
  width: 36rpx;
  height: 36rpx;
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
