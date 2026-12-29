<template>
  <view class="fh-tabbar-wrapper">
    <!-- Overlay to close expanded menu -->
    <view v-if="expanded" class="fh-tabbar-overlay" @click="expanded = false"></view>

    <!-- Horizontal Plus Menu (5 items, AI center — OpenDesign Spring Fan-Out) -->
    <view class="fh-fab-menu" :class="{ active: expanded }">
      <view class="fh-fab-item" @click="handleSubClick('refuel')">
        <view class="fh-fab-circle bg-green">
          <tm-icon name="car-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">加油充电</text>
      </view>
      <view class="fh-fab-item" @click="handleSubClick('accounting')">
        <view class="fh-fab-circle bg-blue">
          <tm-icon name="wallet-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">记账</text>
      </view>
      <view class="fh-fab-item ai" @click="handleSubClick('ai')">
        <view class="fh-fab-circle ai-circle">
          <FHAiLogo :size="56" />
        </view>
        <text class="fh-fab-label ai-label">AI助手</text>
      </view>
      <view class="fh-fab-item" @click="handleSubClick('todo')">
        <view class="fh-fab-circle bg-purple">
          <tm-icon name="todo-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">任务</text>
      </view>
      <view class="fh-fab-item" @click="handleSubClick('log')">
        <view class="fh-fab-circle bg-orange">
          <tm-icon name="calendar-event-line" size="46" color="#ffffff"></tm-icon>
        </view>
        <text class="fh-fab-label">事件</text>
      </view>
    </view>

    <!-- 完全自研底部毛玻璃导航栏：无 tm-tabbar 状态污染，支持真实跨页滑块过渡 + 弹性图标动效 -->
    <view v-if="visibleTabs.length > 0" class="fh-dock">
      <view class="fh-dock-inner">
        <!-- 真实水平滑动指示层：顶部翡翠光条 + 柔和玉绿胶囊底托（从上一个 Tab 丝滑滑向当前 Tab） -->
        <view
          v-if="showSlider"
          class="fh-dock-slider-track"
          :class="{ 'is-animated': sliderAnimated }"
          :style="sliderStyle"
        >
          <view class="fh-dock-top-bar"></view>
          <view class="fh-dock-pill"></view>
        </view>

        <!-- 5 格导航项 -->
        <view
          v-for="(tab, idx) in visibleTabs"
          :key="tab.key"
          class="fh-dock-slot"
          @click="handleSlotTap(idx)"
        >
          <!-- 中间凸起 + 号快捷按钮 -->
          <template v-if="tab.key === 'plus'">
            <view class="fh-plus-btn" :class="{ 'is-active': expanded }">
              <tm-icon name="add-line" size="56" color="#ffffff"></tm-icon>
            </view>
          </template>

          <!-- 普通 Tab 按钮 -->
          <template v-else>
            <view class="fh-tab-item" :class="{ 'is-active': idx === activeSlot }">
              <view
                :key="idx === activeSlot ? `pop-${idx}-${popTick}` : `idle-${idx}`"
                class="fh-tab-icon"
                :class="{
                  'fh-tab-icon--linear': iconStyle === 'linear',
                  'is-pop': idx === activeSlot && popTick > 0,
                }"
              >
                <view v-if="idx === activeSlot && popTick > 0" class="fh-tab-ripple"></view>
                <tm-icon
                  v-if="iconStyle === 'linear'"
                  :name="normalizeIconName(idx === activeSlot ? toFilledIcon(tab.icon) : tab.icon)"
                  size="44"
                  :color="idx === activeSlot ? '#059669' : '#63756e'"
                ></tm-icon>
                <template v-else>{{ tabIconEmoji(tab.icon) }}</template>
                <view v-if="isMyTab(tab) && unreadBadgeCount > 0" class="fh-tab-badge">
                  {{ unreadBadgeCount > 99 ? '99+' : unreadBadgeCount }}
                </view>
              </view>
              <text
                class="fh-tab-text"
                :class="{ 'is-active': idx === activeSlot }"
                :style="{ color: idx === activeSlot ? '#059669' : '#63756e' }"
              >
                {{ tab.label }}
              </text>
            </view>
          </template>
        </view>
      </view>
      <view class="fh-dock-safe"></view>
    </view>

    <!-- 底部正常文档流占位 -->
    <view v-if="visibleTabs.length > 0" class="fh-tabbar-placeholder"></view>

    <!-- Global Modals（按需懒挂载，避免每页重复实例化 4 套重型弹窗） -->
    <GlobalRefuelModal v-if="mountedModals.refuel" v-model:visible="showRefuelModal" @success="onModalSuccess" />
    <GlobalAccountingModal v-if="mountedModals.accounting" v-model:visible="showAccountingModal" @success="onModalSuccess" />
    <GlobalTodoModal v-if="mountedModals.todo" v-model:visible="showTodoModal" @success="onModalSuccess" />
    <GlobalEventModal v-if="mountedModals.event" v-model:visible="showEventModal" @success="onModalSuccess" />
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick, onMounted } from "vue";
import { onShow } from "@dcloudio/uni-app";
import GlobalRefuelModal from "./GlobalAddModals/GlobalRefuelModal.vue";
import GlobalAccountingModal from "./GlobalAddModals/GlobalAccountingModal.vue";
import GlobalTodoModal from "./GlobalAddModals/GlobalTodoModal.vue";
import GlobalEventModal from "./GlobalAddModals/GlobalEventModal.vue";
import FHAiLogo from "./FHAiLogo.vue";
import { useNotificationStore } from "../stores/notification";
import { MODULES } from "../config/modules";
import { useIconStyle } from "../composables/useIconStyle";
import {
  recordTabTransition,
  peekTabTransition,
  clearTabTransition,
} from "../composables/useTabMotion";

const { iconStyle } = useIconStyle();

const props = defineProps<{
  current: number;
}>();

const emit = defineEmits<{
  (e: "change", index: number): void;
}>();

const STORAGE_KEY = "familyhub_tabbar_config";

const notifyStore = useNotificationStore();
const unreadBadgeCount = computed(() =>
  notifyStore.notifyEnabled === 1 ? notifyStore.unreadCount : 0
);

function isMyTab(tab: any): boolean {
  const icon = tab?.icon || "";
  return tab?.key === "my" || icon.startsWith("user-") || tab?.label === "我的";
}

const expanded = ref(false);
const NATIVE_TAB_URLS = new Set([
  "/pages/tabbar/home/index",
  "/pages/family/index",
  "/pages/tabbar/vehicle/index",
  "/pages/tabbar/my/index",
]);

const defaultTabs = [
  { key: "home", label: "首页", icon: "home-line", selectedIcon: "home-fill", url: "/pages/tabbar/home/index" },
  { key: "family", label: "家庭", icon: "group-line", selectedIcon: "group-fill", url: "/pages/family/index" },
  { key: "plus", label: "", icon: "add-line", selectedIcon: "add-line", url: "" },
  { key: "vehicle", label: "车辆", icon: "car-line", selectedIcon: "car-fill", url: "/pages/tabbar/vehicle/index" },
  { key: "my", label: "我的", icon: "user-line", selectedIcon: "user-fill", url: "/pages/tabbar/my/index" },
];

function normalizeIconName(icon: string): string {
  const alias: Record<string, string> = {
    "home-4-line": "home-line",
    "home-4-fill": "home-fill",
  };
  return alias[icon] || icon;
}

function toFilledIcon(icon: string): string {
  if (icon.endsWith("-fill")) return icon;
  if (icon.endsWith("-line")) return icon.replace("-line", "-fill");
  return icon;
}

function isTmIconName(icon: string): boolean {
  return /^[a-z][a-z0-9-]*$/.test(icon);
}

function tabIconEmoji(icon: string): string {
  if (!isTmIconName(icon)) return icon;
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
      const nonPlusConfig = config.filter((c) => c.key !== "plus");
      const plusTab = defaultTabs.find((t) => t.key === "plus")!;

      const sorted = nonPlusConfig
        .filter((c) => c.visible !== false)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((c) => {
          const defaultTab = defaultTabs.find((t) => t.key === c.key);
          const fallbackIcon = defaultTab?.icon || "grid-line";
          const icon = c.icon && isTmIconName(c.icon) ? c.icon : fallbackIcon;
          return {
            key: c.key,
            label: c.label || defaultTab?.label || "页面",
            icon,
            selectedIcon: toFilledIcon(icon),
            url: c.url || defaultTab?.url || "/pages/tabbar/home/index",
          };
        });

      for (const dt of defaultTabs) {
        if (dt.key === "plus") continue;
        if (!sorted.find((s) => s.key === dt.key)) {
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

// 当前页面对应的激活槽位（严格锚定 props.current，永不因离开页面被污染）
const activeSlot = computed(() => props.current);

// 滑动指示器状态：从上一个 Tab 位置真实滑向当前 Tab
const sliderIndex = ref(props.current >= 0 ? props.current : 0);
const sliderAnimated = ref(false);
const popTick = ref(0);
let slideTimer: any = null;

const showSlider = computed(() => {
  const count = visibleTabs.value.length;
  if (count === 0 || props.current < 0 || props.current >= count) return false;
  return visibleTabs.value[props.current]?.key !== "plus";
});

const sliderStyle = computed(() => {
  const count = Math.max(1, visibleTabs.value.length);
  const pct = 100 / count;
  return {
    width: `${pct}%`,
    transform: `translate3d(${sliderIndex.value * 100}%, 0, 0)`,
  };
});

function playEnterTransition() {
  expanded.value = false;
  if (props.current < 0) return;

  const meta = peekTabTransition(props.current);
  clearTimeout(slideTimer);

  if (meta && meta.from >= 0 && meta.from < visibleTabs.value.length && meta.from !== props.current) {
    // 第 1 帧无过渡定位到来源 Tab，下一帧开启弹簧曲线滑向当前 Tab + 触发图标弹跳波纹
    sliderAnimated.value = false;
    sliderIndex.value = meta.from;
    slideTimer = setTimeout(() => {
      sliderAnimated.value = true;
      sliderIndex.value = props.current;
      popTick.value += 1;
      // 延迟清理，保证页面级 useTabPageMotion 在同一周期也能读到方向
      setTimeout(() => clearTabTransition(), 120);
    }, 24);
  } else {
    sliderAnimated.value = false;
    sliderIndex.value = props.current;
  }
}

watch(
  () => props.current,
  () => {
    playEnterTransition();
  }
);

function triggerLightHaptic() {
  try {
    if (typeof uni.vibrateShort === "function") {
      uni.vibrateShort({ type: "light" } as any);
    }
  } catch {
    /* ignore */
  }
}

function handleSlotTap(index: number) {
  const tab = visibleTabs.value[index];
  if (!tab) return;

  if (tab.key === "plus") {
    triggerLightHaptic();
    expanded.value = !expanded.value;
    return;
  }

  expanded.value = false;

  // 点当前页已选中的 Tab：直接回弹一次确认反馈
  if (index === props.current) {
    triggerLightHaptic();
    popTick.value += 1;
    return;
  }

  triggerLightHaptic();
  // 记录来源与目标 Tab 索引，目标页 onShow 时滑块立即从旧位置丝滑过渡到新位置
  if (props.current >= 0) {
    recordTabTransition(props.current, index);
  }

  if (tab.url) {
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
  triggerLightHaptic();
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
  const pages = getCurrentPages();
  const currentPage = pages[pages.length - 1] as any;
  if (currentPage && currentPage.$vm && typeof currentPage.$vm.loadData === "function") {
    currentPage.$vm.loadData();
  } else if (currentPage && currentPage.$vm && typeof currentPage.$vm.loadTodos === "function") {
    currentPage.$vm.loadTodos();
  } else if (currentPage && currentPage.$vm && typeof currentPage.$vm.loadRecords === "function") {
    currentPage.$vm.loadRecords();
  }
}

onShow(() => {
  try {
    uni.hideTabBar({ animation: false });
  } catch { /* ignore */ }
  visibleTabs.value = buildVisibleTabs();
  playEnterTransition();
});

onMounted(() => {
  try {
    uni.hideTabBar({ animation: false });
  } catch { /* ignore */ }
  notifyStore.init();
  playEnterTransition();
});
</script>

<style scoped>
.fh-tabbar-wrapper {
  position: relative;
  z-index: var(--z-index-modal, 500);
}

/* 固定底部毛玻璃导航栏 */
.fh-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: var(--z-index-modal, 500);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-top: 1rpx solid rgba(20, 33, 28, 0.08);
  box-shadow: 0 -8rpx 28rpx rgba(16, 30, 24, 0.06);
  overflow: visible;
}

.fh-dock-inner {
  position: relative;
  height: 118rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  overflow: visible;
}

.fh-dock-safe {
  height: env(safe-area-inset-bottom);
  width: 100%;
}

/* 跨 Tab 真实水平滑动指示轨道 */
.fh-dock-slider-track {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  pointer-events: none;
  z-index: 0;
  will-change: transform;
}
.fh-dock-slider-track.is-animated {
  transition: transform 340ms cubic-bezier(0.34, 1.32, 0.64, 1);
}

.fh-dock-top-bar {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 52rpx;
  height: 7rpx;
  border-radius: 0 0 10rpx 10rpx;
  background: linear-gradient(90deg, #10b981 0%, #059669 100%);
  box-shadow: 0 4rpx 12rpx rgba(5, 150, 105, 0.42);
}

.fh-dock-pill {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 114rpx;
  height: 86rpx;
  border-radius: 26rpx;
  background: linear-gradient(180deg, rgba(16, 185, 129, 0.13) 0%, rgba(5, 150, 105, 0.06) 100%);
  border: 1rpx solid rgba(5, 150, 105, 0.16);
}

.fh-dock-slot {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}

/* 单个 Tab 项 */
.fh-tab-item {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
}
.fh-tab-item:active {
  transform: scale(0.88);
}

.fh-tab-icon {
  font-size: 44rpx;
  line-height: 1;
  position: relative;
  z-index: 1;
  transition: transform 220ms cubic-bezier(0.34, 1.42, 0.64, 1);
}
.fh-tab-icon.is-pop {
  animation: mtTabPop 380ms cubic-bezier(0.34, 1.42, 0.64, 1) forwards;
}

.fh-tab-ripple {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  border: 3.5rpx solid rgba(16, 185, 129, 0.65);
  background: rgba(16, 185, 129, 0.16);
  pointer-events: none;
  animation: mtTabRipple 460ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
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
  transition: transform 200ms cubic-bezier(0.23, 1, 0.32, 1), color 180ms ease;
}
.fh-tab-text.is-active {
  font-weight: 700;
  transform: translateY(-1rpx);
}

/* 遮罩与 5 项弧形扇出菜单 */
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

.fh-fab-menu {
  position: fixed;
  bottom: calc(168rpx + env(safe-area-inset-bottom));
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

/* 中间悬浮翡翠 + 按钮 */
.fh-plus-btn {
  width: 104rpx;
  height: 104rpx;
  border-radius: 34rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #0ea76b 0%, #059669 65%, #047857 100%);
  box-shadow:
    0 14rpx 30rpx -6rpx rgba(5, 150, 105, 0.48),
    0 4rpx 10rpx rgba(5, 150, 105, 0.25),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.34);
  transform: translateY(-24rpx);
  animation: mtFabBreathe 3.2s ease-in-out infinite;
  transition: transform 280ms cubic-bezier(0.34, 1.42, 0.64, 1), background 200ms ease, box-shadow 200ms ease;
}
.fh-plus-btn:active {
  transform: translateY(-24rpx) scale(0.88);
}
.fh-plus-btn.is-active {
  animation: none;
  transform: translateY(-24rpx) rotate(45deg);
  background: linear-gradient(145deg, #1e322b 0%, #14211c 100%);
  box-shadow: 0 14rpx 30rpx -6rpx rgba(16, 30, 24, 0.48);
}

.fh-tabbar-placeholder {
  height: calc(118rpx + env(safe-area-inset-bottom));
  width: 100%;
  pointer-events: none;
}
</style>
