<template>
  <view class="fh-header">
    <view class="fh-header-left">
      <view v-if="showBackButton" class="fh-icon-btn" @click="handleBack">
        <tm-icon name="arrow-left-s-line" size="25" color="#4b5563"></tm-icon>
      </view>
    </view>

    <view class="fh-brand">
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
  showBack: { type: Boolean, default: undefined },
  fallbackUrl: { type: String, default: "/pages/tabbar/home/index" },
  showAdd: { type: Boolean, default: false },
  addLabel: { type: String, default: "添加" },
});

defineEmits(["add"]);

const showBackButton = computed(() => {
  if (props.showBack !== undefined) return props.showBack;
  return getCurrentPages().length > 1;
});

function handleBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: props.fallbackUrl });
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
.fh-header-left { left: 16rpx; }
.fh-header-right { right: 16rpx; }
.fh-icon-btn {
  width: 80rpx;
  height: 80rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12rpx;
}
.fh-icon-btn:active {
  background: rgba(0, 0, 0, 0.05);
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
  font-size: 36rpx;
  font-weight: 600;
  color: #1a1a1a;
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
