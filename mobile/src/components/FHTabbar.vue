<template>
  <view class="fh-tabbar-wrapper">
    <!-- Overlay to close expanded menu -->
    <view v-if="expanded" class="fh-tabbar-overlay" @click="expanded = false"></view>

    <!-- Horizontal Plus Menu (5 items, AI center — OpenDesign Spring Fan-Out) -->
    <view class="fh-fab-menu" :class="{ active: expanded }">
      <!-- 加油 / 充电 -->
      <view class="fh-fab-item" @click="handleSubClick('refuel')">
        <view class="fh-fab-circle bg-green">
          <tm-icon name="car-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">加油充电</text>
      </view>
      <!-- 记账 -->
      <view class="fh-fab-item" @click="handleSubClick('accounting')">
        <view class="fh-fab-circle bg-blue">
          <tm-icon name="wallet-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">记账</text>
      </view>
      <!-- AI 助手（居中突出，森屿玉绿微光 + 定稿法阵图标） -->
      <view class="fh-fab-item ai" @click="handleSubClick('ai')">
        <view class="fh-fab-circle ai-circle">
          <FHAiLogo :size="56" />
        </view>
        <text class="fh-fab-label ai-label">AI助手</text>
      </view>
      <!-- 任务 -->
      <view class="fh-fab-item" @click="handleSubClick('todo')">
        <view class="fh-fab-circle bg-purple">
          <tm-icon name="todo-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">任务</text>
      </view>
      <!-- 事件 -->
      <view class="fh-fab-item" @click="handleSubClick('log')">
        <view class="fh-fab-circle bg-orange">
          <tm-icon name="calendar-event-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">事件</text>
      </view>
    </view>

    <!-- Custom tabbar — only render when tabs are loaded -->
    <tm-tabbar
      v-if="visibleTabs.length > 0"
      v-model:activeIndex="currentIndex"
      :list="tabList"
      :out-index="plusIndex"
      out-bg-color="#059669"
      out-icon-color="white"
      selected-color="#059669"
      :show-top-border="true"
      border-color="rgba(20, 33, 28, 0.08)"
      @change="handleTabChange"
    >
      <template #out>
        <view class="fh-plus-btn" :class="{ 'is-active': expanded }" @click="expanded = !expanded">
          <tm-icon name="add-line" size="56" color="white"></tm-icon>
        </view>
      </template>
      <!-- tab 图标：linear 风格用 RemixIcon 字体图标（须为子集内图标名），emoji 风格用系统表情 -->
      <template #item="{ isactive, children }">
        <view class="fh-tab-item" :class="{ 'is-active': isactive }">
          <view class="fh-tab-top-bar" :class="{ 'is-active': isactive }"></view>
          <view class="fh-tab-pill" :class="{ 'is-active': isactive }"></view>
          <view class="fh-tab-icon" :class="{ 'fh-tab-icon--linear': iconStyle === 'linear', 'is-pop': isactive }">
            <view v-if="isactive" class="fh-tab-ripple"></view>
            <tm-icon
              v-if="iconStyle === 'linear'"
              :name="normalizeIconName(isactive ? toFilledIcon(children.icon) : children.icon)"
              size="44"
              :color="isactive ? '#059669' : '#63756e'"
            ></tm-icon>
            <template v-else>{{ tabIconEmoji(children.icon) }}</template>
            <view v-if="isMyTab(children) && unreadBadgeCount > 0" class="fh-tab-badge">{{ unreadBadgeCount > 99 ? '99+' : unreadBadgeCount }}</view>
          </view>
          <text class="fh-tab-text" :class="{ 'is-active': isactive }" :style="{ color: isactive ? '#059669' : '#63756e' }">{{ children.title }}</text>
        </view>
      </template>
    </tm-tabbar>

    <!-- Placeholder to occupy space in normal document flow -->
    <view v-if="visibleTabs.length > 0" class="fh-tabbar-placeholder"></view>

    <!-- Global Modals（按需懒挂载，避免每次打开页面重复实例化 4 套弹窗导致卡顿） -->
    <GlobalRefuelModal v-if="mountedModals.refuel" v-model:visible="showRefuelModal" @success="onModalSuccess" />
    <GlobalAccountingModal v-if="mountedModals.accounting" v-model:visible="showAccountingModal" @success="onModalSuccess" />
    <GlobalTodoModal v-if="mountedModals.todo" v-model:visible="showTodoModal" @success="onModalSuccess" />
    <GlobalEventModal v-if="mountedModals.event" v-model:visible="showEventModal" @success="onModalSuccess" />
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick, onMounted } from "vue";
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

watch(
  () => props.current,
  (val) => {
    currentIndex.value = val;
  }
);

const NATIVE_TAB_URLS = new Set([
  "/pages/tabbar/home/index",
  "/pages/family/index",
  "/pages/tabbar/vehicle/index",
  "/pages/tabbar/my/index",
]);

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
  if (index === props.current) {
    return;
  }
  const tab = visibleTabs.value[index];
  if (tab && tab.url) {
    // 4 个核心主 Tab 使用 switchTab 常驻内存瞬切（不再用 reLaunch 销毁重建 WebView 导致白闪卡顿）
    if (NATIVE_TAB_URLS.has(tab.url)) {
      uni.switchTab({ url: tab.url });
    } else {
      uni.redirectTo({ url: tab.url });
    }
  }
  emit("change", index);
}

const mountedModals = reactive({
  refuel: false,
  accounting: false,
  todo: false,
  event: false,
});
const showRefuelModal = ref(false);
const showAccountingModal = ref(false);
const showTodoModal = ref(false);
const showEventModal = ref(false);

function openLazyModal(key: keyof typeof mountedModals, showRef: { value: boolean }) {
  if (!mountedModals[key]) {
    mountedModals[key] = true;
    nextTick(() => {
      showRef.value = true;
    });
  } else {
    showRef.value = true;
  }
}

function handleSubClick(type: string) {
  expanded.value = false;
  switch (type) {
    case "refuel":
      openLazyModal("refuel", showRefuelModal);
      break;
    case "accounting":
      openLazyModal("accounting", showAccountingModal);
      break;
    case "todo":
      openLazyModal("todo", showTodoModal);
      break;
    case "log":
      openLazyModal("event", showEventModal);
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
  try {
    uni.hideTabBar({ animation: false });
  } catch {
    /* ignore */
  }
  // 首轮拉取未读数 + 启动 30s 轮询（幂等，多页面共享同一 store）
  notifyStore.init();
});
</script>

<style scoped>
.fh-tabbar-wrapper {
  position: relative;
  z-index: var(--z-index-modal, 500);
}

/* Enlarge tabbar icons */
::v-deep .tm-tabbar-item-text {
  font-size: 22rpx !important;
  margin-top: 8rpx !important;
}

/* 自定义 tab 项（弹性缩放 + 顶部指示条 + 柔和胶囊背景 + 选中波纹） */
.fh-tab-item {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  transition: transform 0.16s cubic-bezier(0.23, 1, 0.32, 1);
}
.fh-tab-item:active {
  transform: scale(0.90);
}
.fh-tab-top-bar {
  position: absolute;
  top: 0;
  left: 50%;
  width: 44rpx;
  height: 6rpx;
  border-radius: 0 0 8rpx 8rpx;
  background: linear-gradient(90deg, #10b981, #059669);
  transform: translateX(-50%) scaleX(0);
  opacity: 0;
  transition: transform 0.28s cubic-bezier(0.34, 1.42, 0.64, 1), opacity 0.2s ease;
}
.fh-tab-top-bar.is-active {
  transform: translateX(-50%) scaleX(1);
  opacity: 1;
}
.fh-tab-pill {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 106rpx;
  height: 82rpx;
  border-radius: 26rpx;
  background: rgba(5, 150, 105, 0.09);
  transform: translate(-50%, -50%) scale(0.65);
  opacity: 0;
  pointer-events: none;
  transition: transform 0.28s cubic-bezier(0.34, 1.42, 0.64, 1), opacity 0.2s ease;
}
.fh-tab-pill.is-active {
  transform: translate(-50%, -50%) scale(1);
  opacity: 1;
}
.fh-tab-icon {
  font-size: 44rpx;
  line-height: 1;
  position: relative;
  z-index: 1;
  transition: transform 0.24s cubic-bezier(0.34, 1.42, 0.64, 1);
}
.fh-tab-icon.is-pop {
  animation: mtTabPop 0.36s cubic-bezier(0.34, 1.42, 0.64, 1) forwards;
}
.fh-tab-ripple {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  border: 3rpx solid rgba(16, 185, 129, 0.55);
  pointer-events: none;
  animation: mtTabRipple 0.44s cubic-bezier(0.23, 1, 0.32, 1) forwards;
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
  background: #e5484d;
  color: #ffffff;
  font-size: 20rpx;
  font-weight: 700;
  text-align: center;
  box-sizing: border-box;
  border: 2rpx solid #ffffff;
  box-shadow: 0 4rpx 10rpx rgba(229, 72, 77, 0.32);
}

/* linear 风格图标行高对齐（tm-icon 为内联 text 元素） */
.fh-tab-icon--linear {
  display: flex;
  align-items: center;
  justify-content: center;
}
.fh-tab-text {
  position: relative;
  z-index: 1;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
  transition: transform 0.2s cubic-bezier(0.23, 1, 0.32, 1), color 0.18s ease;
}
.fh-tab-text.is-active {
  font-weight: 700;
  transform: translateY(-1rpx);
}

.fh-tabbar-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 26, 22, 0.48);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  z-index: var(--z-index-modal-backdrop, 400);
  animation: overlayFade 0.22s cubic-bezier(0.23, 1, 0.32, 1);
}

/* Horizontal Plus Menu Styles */
.fh-fab-menu {
  position: fixed;
  bottom: 196rpx;
  left: 50%;
  transform: translate(-50%, 0);
  display: flex;
  gap: 20rpx;
  z-index: var(--z-index-popover, 600);
  pointer-events: none;
}

.fh-fab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  cursor: pointer;
  opacity: 0;
  transform: translateY(44rpx) scale(0.55);
  transition:
    transform 0.34s cubic-bezier(0.34, 1.42, 0.64, 1),
    opacity 0.2s cubic-bezier(0.23, 1, 0.32, 1);
  pointer-events: none;
}

.fh-fab-menu.active .fh-fab-item {
  opacity: 1;
  pointer-events: auto;
}

/* Fan arc: AI center pops first, sides stagger smoothly */
.fh-fab-menu.active .fh-fab-item:nth-child(1) {
  transform: translateY(-18rpx) rotate(-14deg) scale(1);
  transition-delay: 0.06s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(2) {
  transform: translateY(-48rpx) rotate(-7deg) scale(1);
  transition-delay: 0.03s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(3) {
  transform: translateY(-92rpx) rotate(0deg) scale(1.16);
  transition-delay: 0s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(4) {
  transform: translateY(-48rpx) rotate(7deg) scale(1);
  transition-delay: 0.03s;
}
.fh-fab-menu.active .fh-fab-item:nth-child(5) {
  transform: translateY(-18rpx) rotate(14deg) scale(1);
  transition-delay: 0.06s;
}

.fh-fab-circle {
  width: 108rpx;
  height: 108rpx;
  border-radius: 34rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48rpx;
  color: #ffffff;
  border: 2rpx solid rgba(255, 255, 255, 0.28);
  box-shadow: 0 14rpx 32rpx -6rpx rgba(10, 20, 16, 0.36), inset 0 2rpx 0 rgba(255, 255, 255, 0.32);
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1);
  overflow: hidden;
}

.fh-fab-circle:active {
  transform: scale(0.92);
}

.fh-fab-label {
  font-size: 23rpx;
  font-weight: 600;
  color: #ffffff;
  text-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.45);
  white-space: nowrap;
}

.bg-green { background: linear-gradient(145deg, #0ea76b 0%, #059669 100%); }
.bg-blue { background: linear-gradient(145deg, #3b82f6 0%, #2563eb 100%); }
.bg-purple { background: linear-gradient(145deg, #8b5cf6 0%, #6d28d9 100%); }
.bg-orange { background: linear-gradient(145deg, #f59e0b 0%, #d97706 100%); }
.bg-dark { background: linear-gradient(145deg, #1a2d26 0%, #12201b 100%); }

/* AI 助手居中突出：森屿玉绿微光气泡 + 定稿法阵图标 */
.fh-fab-circle.ai-circle {
  width: 132rpx;
  height: 132rpx;
  border-radius: 42rpx;
  background: linear-gradient(145deg, #10b981 0%, #059669 52%, #0d9488 100%);
  border: 3rpx solid rgba(255, 255, 255, 0.48);
  box-shadow:
    0 0 0 12rpx rgba(16, 185, 129, 0.24),
    0 18rpx 40rpx -6rpx rgba(5, 150, 105, 0.56);
}
.fh-fab-label.ai-label {
  font-size: 24rpx;
  font-weight: 700;
  color: #a7f3d0;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(8, 39, 30, 0.76);
  text-shadow: none;
}

.fh-plus-btn {
  width: 102rpx;
  height: 102rpx;
  border-radius: 34rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #0ea76b 0%, #059669 65%, #047857 100%);
  box-shadow:
    0 14rpx 30rpx -6rpx rgba(5, 150, 105, 0.48),
    0 4rpx 10rpx rgba(5, 150, 105, 0.25),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.34);
  transform: translateY(-10rpx);
  animation: mtFabBreathe 3.2s ease-in-out infinite;
  transition: transform 0.28s cubic-bezier(0.34, 1.42, 0.64, 1), background 0.2s ease, box-shadow 0.2s ease;
}

.fh-plus-btn:active {
  transform: translateY(-10rpx) scale(0.90);
}

.fh-plus-btn.is-active {
  animation: none;
  transform: translateY(-10rpx) rotate(45deg);
  background: linear-gradient(145deg, #1e322b 0%, #14211c 100%);
  box-shadow: 0 14rpx 30rpx -6rpx rgba(16, 30, 24, 0.48);
}

.fh-tabbar-placeholder {
  height: calc(96px + env(safe-area-inset-bottom));
  width: 100%;
  pointer-events: none;
}
</style>