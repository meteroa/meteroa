<template>
  <view class="fh-tabbar-wrapper">
    <!-- Overlay to close expanded menu -->
    <view v-if="expanded" class="fh-tabbar-overlay" @click="expanded = false"></view>

    <!-- Horizontal Plus Menu (5 items, AI center) -->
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
      <!-- AI 助手（居中突出，不透明藏青底 + 定稿法阵图标） -->
      <view class="fh-fab-item ai" @click="handleSubClick('ai')">
        <view class="fh-fab-circle ai-circle">
          <FHAiLogo :size="56" />
        </view>
        <text class="fh-fab-label ai-label">AI助手</text>
      </view>
      <!-- 任务 -->
      <view class="fh-fab-item" @click="handleSubClick('todo')">
        <view class="fh-fab-circle bg-purple">📋</view>
        <text class="fh-fab-label">任务</text>
      </view>
      <!-- 事件 -->
      <view class="fh-fab-item" @click="handleSubClick('log')">
        <view class="fh-fab-circle bg-orange">🎉</view>
        <text class="fh-fab-label">事件</text>
      </view>
    </view>

    <!-- Custom tabbar — only render when tabs are loaded -->
    <tm-tabbar
      v-if="visibleTabs.length > 0"
      v-model:activeIndex="currentIndex"
      :list="tabList"
      :out-index="plusIndex"
      out-bg-color="#07c160"
      out-icon-color="white"
      selected-color="#07c160"
      :show-top-border="true"
      border-color="#e0e0e0"
      @change="handleTabChange"
    >
      <template #out>
        <view class="fh-plus-btn" :class="{ 'is-active': expanded }" @click="expanded = !expanded">
          <tm-icon :name="expanded ? 'close-line' : 'add-line'" size="60" color="white"></tm-icon>
        </view>
      </template>
      <!-- tab 图标：linear 风格用 RemixIcon 字体图标（须为子集内图标名），emoji 风格用系统表情 -->
      <template #item="{ isactive, children }">
        <view class="fh-tab-item">
          <view class="fh-tab-icon" :class="{ 'fh-tab-icon--linear': iconStyle === 'linear' }">
            <tm-icon
              v-if="iconStyle === 'linear'"
              :name="normalizeIconName(isactive ? toFilledIcon(children.icon) : children.icon)"
              size="44"
              :color="isactive ? '#07c160' : '#9ca3af'"
            ></tm-icon>
            <template v-else>{{ tabIconEmoji(children.icon) }}</template>
            <view v-if="isMyTab(children) && unreadBadgeCount > 0" class="fh-tab-badge">{{ unreadBadgeCount > 99 ? '99+' : unreadBadgeCount }}</view>
          </view>
          <text class="fh-tab-text" :style="{ color: isactive ? '#07c160' : '#9ca3af' }">{{ children.title }}</text>
        </view>
      </template>
    </tm-tabbar>

    <!-- Placeholder to occupy space in normal document flow -->
    <view v-if="visibleTabs.length > 0" class="fh-tabbar-placeholder"></view>

    <!-- Global Modals -->
    <GlobalRefuelModal v-model:visible="showRefuelModal" @success="onModalSuccess" />
    <GlobalAccountingModal v-model:visible="showAccountingModal" @success="onModalSuccess" />
    <GlobalTodoModal v-model:visible="showTodoModal" @success="onModalSuccess" />
    <GlobalEventModal v-model:visible="showEventModal" @success="onModalSuccess" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import GlobalRefuelModal from "./GlobalAddModals/GlobalRefuelModal.vue";
import GlobalAccountingModal from "./GlobalAddModals/GlobalAccountingModal.vue";
import GlobalTodoModal from "./GlobalAddModals/GlobalTodoModal.vue";
import GlobalEventModal from "./GlobalAddModals/GlobalEventModal.vue";
import FHAiLogo from "./FHAiLogo.vue";
import { useNotificationStore } from "../stores/notification";
import { MODULES } from "../config/modules";
import { useIconStyle } from "../composables/useIconStyle";

const { iconStyle } = useIconStyle();

const props = defineProps<{
  current: number;
}>();

const emit = defineEmits<{
  (e: "change", index: number): void;
}>();

const STORAGE_KEY = "familyhub_tabbar_config";

const notifyStore = useNotificationStore();
const unreadBadgeCount = computed(() => (notifyStore.notifyEnabled === 1 ? notifyStore.unreadCount : 0));

// 判断是否为「我的」Tab（可能被用户重排/改图标，故同时按 key 与文案兜底）
function isMyTab(children: any): boolean {
  const icon = children?.icon || "";
  return children?.key === "my" || icon.startsWith("user-") || children?.title === "我的";
}

const currentIndex = ref(props.current);
const expanded = ref(false);

const defaultTabs = [
  // 图标名必须是 remixicon.css 子集内实际存在的名字（home-4-line 不在子集内，会渲染空白）
  { key: "home", label: "首页", icon: "home-line", selectedIcon: "home-fill", url: "/pages/tabbar/home/index" },
  { key: "family", label: "家庭", icon: "group-line", selectedIcon: "group-fill", url: "/pages/family/index" },
  { key: "plus", label: "", icon: "add-line", selectedIcon: "add-line", url: "" },
  { key: "vehicle", label: "车辆", icon: "car-line", selectedIcon: "car-fill", url: "/pages/tabbar/vehicle/index" },
  { key: "my", label: "我的", icon: "user-line", selectedIcon: "user-fill", url: "/pages/tabbar/my/index" },
];

// 兼容历史存储的图标名：home-4-line/fill 不在字体子集内，映射到可用的等价图标
function normalizeIconName(icon: string): string {
  const alias: Record<string, string> = {
    "home-4-line": "home-line",
    "home-4-fill": "home-fill",
  };
  return alias[icon] || icon;
}

// Convert icon name to filled variant for selected state
function toFilledIcon(icon: string): string {
  if (icon.endsWith('-fill')) return icon;
  if (icon.endsWith('-line')) return icon.replace('-line', '-fill');
  return icon;
}

// 图标名是否为合法的 RemixIcon 名（小写字母/数字/连字符），emoji 等旧存储格式不匹配
function isTmIconName(icon: string): boolean {
  return /^[a-z][a-z0-9-]*$/.test(icon);
}

// 底部导航图标：linear 模式直接用图标名；emoji 模式按名字映射为系统表情
// （settings 存储的 icon 已统一为 RemixIcon 名；模块页图标从 MODULES 反查 emoji）
function tabIconEmoji(icon: string): string {
  if (!isTmIconName(icon)) return icon; // 旧配置里的 emoji 原样显示
  const name = normalizeIconName(icon);
  const staticMap: Record<string, string> = {
    "home-line": "🏠", "home-fill": "🏠", "home-4-line": "🏠", "home-4-fill": "🏠",
    "group-line": "👨‍👩‍👧‍👦", "group-fill": "👨‍👩‍👧‍👦",
    "car-line": "🚘", "car-fill": "🚘",
    "user-line": "👤", "user-fill": "👤",
    "notification-line": "🔔", "apps-line": "🗂️", "grid-line": "🔢",
    "add-line": "", "close-line": "",
  };
  if (staticMap[name] !== undefined) return staticMap[name];
  const mod = MODULES.find((m: any) => m.tmIcon === name || normalizeIconName(name) === m.tmIcon);
  return mod?.icon ?? "📱";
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
          // 兼容旧存储：icon 若是 emoji（非合法图标名）则回退默认图标，
          // 保证 linear 风格下不会出现无字形的空白图标
          const fallbackIcon = defaultTab?.icon || "grid-line";
          const icon = c.icon && isTmIconName(c.icon) ? c.icon : fallbackIcon;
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

const showRefuelModal = ref(false);
const showAccountingModal = ref(false);
const showTodoModal = ref(false);
const showEventModal = ref(false);

function handleSubClick(type: string) {
  expanded.value = false;
  switch (type) {
    case "refuel":
      showRefuelModal.value = true;
      break;
    case "accounting":
      showAccountingModal.value = true;
      break;
    case "todo":
      showTodoModal.value = true;
      break;
    case "log":
      showEventModal.value = true;
      break;
    case "ai":
      uni.navigateTo({ url: "/pages/ai/index" });
      break;
  }
}

function onModalSuccess() {
  // Optionally refresh current page data
  const pages = getCurrentPages();
  const currentPage = pages[pages.length - 1] as any;
  if (currentPage && currentPage.$vm && typeof currentPage.$vm.loadData === 'function') {
    currentPage.$vm.loadData();
  } else if (currentPage && currentPage.$vm && typeof currentPage.$vm.loadTodos === 'function') {
    currentPage.$vm.loadTodos();
  } else if (currentPage && currentPage.$vm && typeof currentPage.$vm.loadRecords === 'function') {
    currentPage.$vm.loadRecords();
  }
}

onMounted(() => {
  // 首轮拉取未读数 + 启动 30s 轮询（幂等，多页面共享同一 store）
  notifyStore.init();
});
</script>

<style scoped>
.fh-tabbar-wrapper {
  position: relative;
  z-index: 100;
}

/* Enlarge tabbar icons */
::v-deep .tm-tabbar-item-text {
  font-size: 22rpx !important;
  margin-top: 8rpx !important;
}

/* 自定义 tab 项（emoji 图标） */
.fh-tab-item {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}
.fh-tab-icon {
  font-size: 44rpx;
  line-height: 1;
  position: relative;
}

/* 「我的」Tab 未读系统消息角标 */
.fh-tab-badge {
  position: absolute;
  top: -10rpx;
  right: -24rpx;
  min-width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  padding: 0 10rpx;
  border-radius: 20rpx;
  background: #fa5151;
  color: #ffffff;
  font-size: 20rpx;
  font-weight: 700;
  text-align: center;
  box-sizing: border-box;
  border: 2rpx solid #ffffff;
}

/* linear 风格图标行高对齐（tm-icon 为内联 text 元素） */
.fh-tab-icon--linear {
  display: flex;
  align-items: center;
  justify-content: center;
}
.fh-tab-text {
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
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
  bottom: 190rpx;
  left: 50%;
  transform: translate(-50%, 0);
  display: flex;
  gap: 20rpx;
  z-index: 101;
  pointer-events: none;
}

.fh-fab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  cursor: pointer;
  opacity: 0;
  transform: translateY(40rpx) rotate(20deg) scale(0.5);
  transition: all 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  pointer-events: none;
}

.fh-fab-menu.active .fh-fab-item {
  opacity: 1;
  pointer-events: auto;
}

/* Fan arc: each item gets a different rotation and Y offset */
.fh-fab-menu.active .fh-fab-item:nth-child(1) {
  transform: translateY(-20rpx) rotate(-22deg) scale(1);
  transition-delay: 0s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(2) {
  transform: translateY(-46rpx) rotate(-11deg) scale(1);
  transition-delay: 0.05s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(3) {
  transform: translateY(-90rpx) rotate(0deg) scale(1.18);
  transition-delay: 0.1s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(4) {
  transform: translateY(-46rpx) rotate(11deg) scale(1);
  transition-delay: 0.15s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(5) {
  transform: translateY(-20rpx) rotate(22deg) scale(1);
  transition-delay: 0.2s;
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
  overflow: hidden;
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

.bg-green { background-color: #07c160; }
.bg-blue { background-color: #576b95; }
.bg-purple { background-color: #8b5cf6; }
.bg-orange { background-color: #fab702; }
.bg-dark { background-color: #1a1d2e; }

/* AI 助手居中突出：不透明藏青底 + 定稿法阵图标 */
.fh-fab-circle.ai-circle {
  width: 136rpx;
  height: 136rpx;
  background: #1e3a8a;
  box-shadow: 0 10rpx 40rpx rgba(30, 58, 138, 0.45);
}
.fh-fab-label.ai-label {
  font-size: 26rpx;
  font-weight: 700;
  color: #ffffff;
  text-shadow: 0 2rpx 8rpx rgba(30, 58, 138, 0.45);
}

.fh-plus-btn {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #07c160;
  box-shadow: 0 4rpx 20rpx rgba(7, 193, 96, 0.4);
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