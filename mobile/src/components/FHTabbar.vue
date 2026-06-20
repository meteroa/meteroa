<template>
  <view class="fh-tabbar-wrapper">
    <!-- Overlay to close expanded menu -->
    <view v-if="expanded" class="fh-tabbar-overlay" @click="expanded = false"></view>

    <!-- Horizontal Plus Menu (4 items) -->
    <view class="fh-fab-menu" :class="{ active: expanded }">
      <!-- 加油 / 充电 -->
      <view class="fh-fab-item" @click="handleSubClick('refuel')">
        <view class="fh-fab-circle bg-green">⛽</view>
        <text class="fh-fab-label">加油充电</text>
      </view>
      <!-- 记账 -->
      <view class="fh-fab-item" @click="handleSubClick('accounting')">
        <view class="fh-fab-circle bg-blue">💰</view>
        <text class="fh-fab-label">记账</text>
      </view>
      <!-- 任务 -->
      <view class="fh-fab-item" @click="handleSubClick('todo')">
        <view class="fh-fab-circle bg-purple">📋</view>
        <text class="fh-fab-label">任务</text>
      </view>
      <!-- 事件 -->
      <view class="fh-fab-item" @click="handleSubClick('log')">
        <view class="fh-fab-circle bg-orange">📅</view>
        <text class="fh-fab-label">事件</text>
      </view>
    </view>

    <!-- Custom tabbar — only render when tabs are loaded -->
    <tm-tabbar
      v-if="visibleTabs.length > 0"
      v-model:activeIndex="currentIndex"
      :list="tabList"
      :out-index="plusIndex"
      out-bg-color="#1fbe6b"
      out-icon-color="white"
      selected-color="#1fbe6b"
      :show-top-border="true"
      border-color="#f0f0f0"
      @change="handleTabChange"
    >
      <template #out="{ active }">
        <view class="fh-plus-btn" :class="{ 'is-active': expanded }" @click="expanded = !expanded">
          <tm-icon :name="expanded ? 'close-line' : 'add-line'" size="60" color="white"></tm-icon>
        </view>
      </template>
    </tm-tabbar>

    <!-- Placeholder to occupy space in normal document flow -->
    <view v-if="visibleTabs.length > 0" class="fh-tabbar-placeholder"></view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";

const props = defineProps<{
  current: number;
}>();

const emit = defineEmits<{
  (e: "change", index: number): void;
}>();

const STORAGE_KEY = "familyhub_tabbar_config";

const currentIndex = ref(props.current);
const expanded = ref(false);

const defaultTabs = [
  { key: "home", label: "首页", icon: "home-4-line", selectedIcon: "home-4-fill", url: "/pages/tabbar/home/index" },
  { key: "family", label: "家庭", icon: "group-line", selectedIcon: "group-fill", url: "/pages/family/index" },
  { key: "plus", label: "", icon: "add-line", selectedIcon: "add-line", url: "" },
  { key: "vehicle", label: "车辆", icon: "car-line", selectedIcon: "car-fill", url: "/pages/tabbar/vehicle/index" },
  { key: "my", label: "我的", icon: "user-line", selectedIcon: "user-fill", url: "/pages/tabbar/my/index" },
];

// Convert icon name to filled variant for selected state
function toFilledIcon(icon: string): string {
  if (icon.endsWith('-fill')) return icon;
  if (icon.endsWith('-line')) return icon.replace('-line', '-fill');
  return icon;
}

function buildVisibleTabs() {
  try {
    const stored = uni.getStorageSync(STORAGE_KEY);
    if (stored) {
      const config = JSON.parse(stored) as Array<{
        key: string; label: string; icon: string; url: string;
        visible: boolean; order: number;
      }>;
      
      // Build tabs from config, overriding defaults with custom url/label/icon
      const nonPlusConfig = config.filter(c => c.key !== "plus");
      const plusTab = defaultTabs.find(t => t.key === "plus")!;

      const sorted = nonPlusConfig
        .filter(c => c.visible !== false)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map(c => {
          const defaultTab = defaultTabs.find(t => t.key === c.key);
          const icon = c.icon || defaultTab?.icon || "grid-line";
          return {
            key: c.key,
            label: c.label || defaultTab?.label || "页面",
            icon: icon,
            selectedIcon: toFilledIcon(icon),
            url: c.url || defaultTab?.url || "/pages/tabbar/home/index",
          };
        });

      // Add any missing default tabs not in config
      for (const dt of defaultTabs) {
        if (dt.key === "plus") continue;
        if (!sorted.find(s => s.key === dt.key)) {
          sorted.push({ ...dt });
        }
      }

      const result = [...sorted];
      result.splice(Math.min(2, result.length), 0, plusTab);
      return result;
    }
  } catch { /* ignore */ }
  return [...defaultTabs];
}

const visibleTabs = ref(buildVisibleTabs());

const tabList = computed(() => {
  return visibleTabs.value.map((t) => ({
    title: t.label,
    icon: t.icon,
    selectedIcon: t.selectedIcon,
    url: "",
    openType: "",
  }));
});

const plusIndex = computed(() => visibleTabs.value.findIndex(t => t.key === "plus"));

function handleTabChange(index: number) {
  if (visibleTabs.value[index]?.key === "plus") {
    expanded.value = !expanded.value;
    return;
  }
  expanded.value = false;
  const tab = visibleTabs.value[index];
  if (tab && tab.url) {
    uni.reLaunch({ url: tab.url });
  }
  emit("change", index);
}

function handleSubClick(type: string) {
  expanded.value = false;
  switch (type) {
    case "refuel":
      uni.navigateTo({ url: "/pages/vehicle/refuel" });
      break;
    case "accounting":
      uni.reLaunch({ url: "/pages/tabbar/accounting/index" });
      break;
    case "todo":
      uni.navigateTo({ url: "/pages/todo/index?add=true" });
      break;
    case "log":
      uni.navigateTo({ url: "/pages/family/log-add" });
      break;
  }
}
</script>

<style scoped>
.fh-tabbar-wrapper {
  position: relative;
  z-index: 100;
}

.fh-tabbar-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  z-index: 99;
}

/* Horizontal Plus Menu Styles */
.fh-fab-menu {
  position: fixed;
  bottom: 180rpx; /* Center above the tab bar */
  left: 50%;
  transform: translate(-50%, 20rpx);
  display: flex;
  gap: 48rpx;
  z-index: 101;
  opacity: 0;
  pointer-events: none;
  transition: all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.fh-fab-menu.active {
  opacity: 1;
  pointer-events: auto;
  transform: translate(-50%, 0);
}

.fh-fab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  cursor: pointer;
}

.fh-fab-circle {
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 52rpx;
  color: #ffffff;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.2);
  transition: transform 0.1s ease;
}

.fh-fab-circle:active {
  transform: scale(0.92);
}

.fh-fab-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #ffffff;
  text-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.4);
  white-space: nowrap;
}

.bg-green { background-color: #1fbe6b; }
.bg-blue { background-color: #4c8df6; }
.bg-purple { background-color: #8b5cf6; }
.bg-orange { background-color: #f5b942; }

.fh-plus-btn {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1fbe6b;
  box-shadow: 0 4rpx 20rpx rgba(31, 190, 107, 0.4);
  transform: translateY(-8rpx);
  transition: all 0.3s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}

.fh-plus-btn:active {
  transform: translateY(-8rpx) scale(0.9);
}

.fh-plus-btn.is-active {
  transform: translateY(-8rpx) rotate(90deg);
}

.fh-tabbar-placeholder {
  height: calc(96px + env(safe-area-inset-bottom));
  width: 100%;
  pointer-events: none;
}
</style>