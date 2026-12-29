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

    <!-- 离线模式 / 本地待同步状态条（仅离线或存在待同步数据时出现） -->
    <view
      v-if="showOfflineBar"
      :class="['fh-offline-bar', offlineStore.syncing ? 'is-syncing' : (offlineStore.failedCount > 0 ? 'is-error' : 'is-warn')]"
      @click="openOfflineQueue"
    >
      <view class="fh-offline-left">
        <view class="fh-offline-dot"></view>
        <text class="fh-offline-text">{{ offlineBarText }}</text>
      </view>
      <text class="fh-offline-link">{{ offlineStore.pendingCount > 0 ? '管理 / 同步 ›' : '查看 ›' }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useOfflineStore } from "../stores/offline";

const props = defineProps({
  title: { type: String, default: "" },
  showBack: { type: Boolean, default: undefined },
  fallbackUrl: { type: String, default: "/pages/tabbar/home/index" },
  showAdd: { type: Boolean, default: false },
  addLabel: { type: String, default: "添加" },
});

defineEmits(["add"]);

const offlineStore = useOfflineStore();

const isQueuePage = computed(() => {
  try {
    const pages = getCurrentPages();
    const cur = pages.length > 0 ? pages[pages.length - 1].route || "" : "";
    return cur.includes("pages/offline-queue");
  } catch {
    return false;
  }
});

const showOfflineBar = computed(() => {
  if (isQueuePage.value) return false;
  return offlineStore.pendingCount > 0 || offlineStore.isOffline;
});

const offlineBarText = computed(() => {
  if (offlineStore.syncing) {
    return `正在同步离线记录（剩余 ${offlineStore.pendingCount} 条）...`;
  }
  if (offlineStore.failedCount > 0) {
    return `${offlineStore.pendingCount} 条待同步（含 ${offlineStore.failedCount} 条失败）`;
  }
  if (offlineStore.pendingCount > 0) {
    return offlineStore.isOffline
      ? `当前离线 · ${offlineStore.pendingCount} 条已暂存本地`
      : `${offlineStore.pendingCount} 条本地记录待同步`;
  }
  return "当前离线 · 展示上次同步缓存";
});

function openOfflineQueue() {
  uni.navigateTo({ url: "/pages/offline-queue/index" });
}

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

const TABBAR_PATHS = new Set([
  "/pages/tabbar/home/index",
  "/pages/family/index",
  "/pages/tabbar/vehicle/index",
  "/pages/tabbar/my/index",
]);

function handleBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else if (typeof window !== "undefined" && window.history && window.history.length > 1) {
    window.history.back();
  } else {
    const target = props.fallbackUrl || "/pages/tabbar/home/index";
    if (TABBAR_PATHS.has(target)) {
      uni.switchTab({ url: target });
    } else {
      uni.reLaunch({ url: target });
    }
  }
}
</script>

<style scoped>
.fh-header {
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1rpx solid rgba(20, 33, 28, 0.08);
  box-shadow: 0 2rpx 10rpx rgba(16, 30, 24, 0.03);
  box-sizing: border-box;
  z-index: var(--z-index-sticky, 200);
}
/* 状态栏占位：把标题/按钮压到系统状态栏下方 */
.fh-status-bar {
  height: var(--status-bar-height);
  width: 100%;
  background: transparent;
}
.fh-header-bar {
  position: relative;
  height: 92rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.fh-header-left,
.fh-header-right {
  position: absolute;
  top: 0;
  height: 92rpx;
  display: flex;
  align-items: center;
}
.fh-header-left { left: 24rpx; }
.fh-header-right { right: 24rpx; }

/* 精致高对比度胶囊返回按钮（OpenDesign 轻阴影 + 回弹） */
.fh-icon-btn {
  width: 68rpx;
  height: 68rpx;
  background: #f8faf9;
  border: 1.5rpx solid rgba(20, 33, 28, 0.10);
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2rpx 8rpx rgba(16, 30, 24, 0.05), inset 0 2rpx 0 rgba(255, 255, 255, 0.9);
  cursor: pointer;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), background-color 0.16s ease, border-color 0.16s ease;
}
.fh-icon-btn:active {
  background: #eefaf4;
  border-color: rgba(5, 150, 105, 0.24);
  transform: scale(0.92);
}
.fh-brand {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  height: 92rpx;
  max-width: calc(100% - 240rpx);
  overflow: hidden;
}
.fh-logo {
  width: 48rpx;
  height: 48rpx;
  flex-shrink: 0;
  border-radius: 14rpx;
  box-shadow: 0 4rpx 12rpx rgba(5, 150, 105, 0.18);
}
.fh-brand-name {
  font-size: 34rpx;
  font-weight: 700;
  color: #14211c;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.2;
}
.fh-brand-accent { color: #059669; }
.fh-add-btn {
  height: 60rpx;
  background: linear-gradient(135deg, #0ea76b 0%, #059669 65%, #047857 100%);
  color: #ffffff;
  border: none;
  padding: 0 24rpx;
  border-radius: 18rpx;
  font-size: 24rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  line-height: 1;
  box-shadow: 0 6rpx 16rpx -4rpx rgba(5, 150, 105, 0.38), inset 0 2rpx 0 rgba(255, 255, 255, 0.28);
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1), filter 0.16s ease;
}
.fh-add-btn::after { border: none; }
.fh-add-btn:active {
  transform: scale(0.94);
  filter: brightness(0.94);
}
.fh-offline-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 28rpx;
  font-size: 22rpx;
  font-weight: 600;
  border-top: 1rpx solid rgba(20, 33, 28, 0.05);
}
.fh-offline-bar.is-warn {
  background: rgba(217, 119, 6, 0.10);
  color: #b45309;
}
.fh-offline-bar.is-syncing {
  background: rgba(5, 150, 105, 0.10);
  color: #047857;
}
.fh-offline-bar.is-error {
  background: rgba(229, 72, 77, 0.10);
  color: #c62d33;
}
.fh-offline-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-width: 0;
}
.fh-offline-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
  animation: mtPulseSoft 2s ease-in-out infinite;
}
.fh-offline-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fh-offline-link {
  flex-shrink: 0;
  margin-left: 16rpx;
  opacity: 0.9;
}
</style>
