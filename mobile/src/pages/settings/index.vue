<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/my/index" />

    <scroll-view scroll-y class="content-scroll">
      <view class="config-card">
        <text class="config-title">底部导航配置</text>
        <text class="config-desc">为每个导航位选择页面，拖动调整顺序，开关控制显隐</text>

        <view v-for="(tab, idx) in tabItems" :key="idx" class="tab-config-row">
          <!-- Reorder buttons -->
          <view class="reorder-col">
            <view class="reorder-btn" @click="moveUp(idx)" :style="{ opacity: idx === 0 ? 0.3 : 1 }">▲</view>
            <view class="reorder-btn" @click="moveDown(idx)" :style="{ opacity: idx === tabItems.length - 1 ? 0.3 : 1 }">▼</view>
          </view>

          <!-- Tab info + page selector -->
          <view class="tab-info-col">
            <view class="tab-info-row">
              <tm-icon :name="tab.icon" size="22" :color="tab.visible ? '#1fbe6b' : '#8f9499'"></tm-icon>
              <picker @change="(e) => onPageChange(idx, e)" :value="getPagePickerIndex(tab.url)" :range="assignablePages" range-key="label">
                <view class="page-picker-display">
                  <text class="page-picker-label">{{ tab.label }}</text>
                  <text class="page-picker-arrow">▼</text>
                </view>
              </picker>
            </view>
          </view>

          <!-- Visibility toggle -->
          <tm-switch v-model="tab.visible" :color="tab.visible ? '#1fbe6b' : '#8f9499'" @change="onVisibilityChange"></tm-switch>
        </view>

        <text class="config-note">（+ 按钮固定在中间，不可隐藏）</text>
      </view>

      <view class="save-btn" @click="handleSave">保存配置</view>

      <!-- 图标风格 -->
      <view class="config-card">
        <text class="config-title">图标风格</text>
        <text class="config-desc">切换首页宫格与底部导航的图标样式，点击立即生效</text>
        <view class="style-options">
          <view :class="['style-option', { active: iconStyle === 'emoji' }]" @click="setIconStyle('emoji')">
            <text class="style-preview-emoji">🏠 🚗 💰</text>
            <text class="style-name">彩色表情</text>
            <text v-if="iconStyle === 'emoji'" class="style-check">✓</text>
          </view>
          <view :class="['style-option', { active: iconStyle === 'linear' }]" @click="setIconStyle('linear')">
            <view class="style-preview-icons">
              <tm-icon name="home-line" size="22" color="#07c160"></tm-icon>
              <tm-icon name="car-line" size="22" color="#e11d48"></tm-icon>
              <tm-icon name="wallet-line" size="22" color="#576b95"></tm-icon>
            </view>
            <text class="style-name">简洁线性</text>
            <text v-if="iconStyle === 'linear'" class="style-check">✓</text>
          </view>
        </view>
      </view>
    </scroll-view>
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import { MODULES } from "../../config/modules";
import { useIconStyle } from "../../composables/useIconStyle";

const { iconStyle, setIconStyle } = useIconStyle();

function goBack() { uni.navigateBack(); }

const STORAGE_KEY = "familyhub_tabbar_config";

// 可分配到底部导航的页面：icon 统一存 RemixIcon 名（linear 预览直接用；
// emoji 风格由 FHTabbar 的 tabIconEmoji 按图标名映射显示）
const corePages = [
  { label: "首页", url: "/pages/tabbar/home/index", icon: "home-line" },
  { label: "家庭", url: "/pages/family/index", icon: "group-line" },
  { label: "车辆", url: "/pages/tabbar/vehicle/index", icon: "car-line" },
  { label: "我的", url: "/pages/tabbar/my/index", icon: "user-line" },
  { label: "系统消息", url: "/pages/notification/index", icon: "notification-line" },
  { label: "实体管理", url: "/pages/entity/index", icon: "apps-line" },
  { label: "家庭管理", url: "/pages/family/manage", icon: "group-line" },
];
const _seenUrl = new Set<string>();
const assignablePages = [
  ...corePages,
  ...MODULES.filter((m: any) => m.tmIcon).map((m: any) => ({ label: m.label, url: m.url, icon: m.tmIcon })),
].filter((p) => { if (_seenUrl.has(p.url)) return false; _seenUrl.add(p.url); return true; });

interface TabItem {
  key: string;
  label: string;
  icon: string;
  url: string;
  visible: boolean;
}

const defaultTabs: TabItem[] = [
  { key: "home", label: "首页", icon: "home-line", url: "/pages/tabbar/home/index", visible: true },
  { key: "family", label: "家庭", icon: "group-line", url: "/pages/family/index", visible: true },
  { key: "vehicle", label: "车辆", icon: "car-line", url: "/pages/tabbar/vehicle/index", visible: true },
  { key: "my", label: "我的", icon: "user-line", url: "/pages/tabbar/my/index", visible: true },
];

const tabItems = ref<TabItem[]>([]);

function getPagePickerIndex(url: string): number {
  const idx = assignablePages.findIndex(p => p.url === url);
  return idx >= 0 ? idx : 0;
}

function onPageChange(idx: number, e: any) {
  const pageIdx = e.detail.value;
  const page = assignablePages[pageIdx];
  if (page) {
    tabItems.value[idx].url = page.url;
    tabItems.value[idx].label = page.label;
    tabItems.value[idx].icon = page.icon;
  }
}

function loadConfig() {
  try {
    const stored = uni.getStorageSync(STORAGE_KEY);
    if (stored) {
      const config = JSON.parse(stored);
      const ordered: TabItem[] = [];
      for (const c of config) {
        if (c.key === "plus") continue;
        ordered.push({
          key: c.key,
          label: c.label || "未命名",
          icon: c.icon || "grid-line",
          url: c.url || "/pages/tabbar/home/index",
          visible: c.visible !== false,
        });
      }
      // Add missing default tabs
      for (const dt of defaultTabs) {
        if (!ordered.find(o => o.key === dt.key)) {
          ordered.push({ ...dt });
        }
      }
      tabItems.value = ordered;
    } else {
      tabItems.value = defaultTabs.map(t => ({ ...t }));
    }
  } catch {
    tabItems.value = defaultTabs.map(t => ({ ...t }));
  }
}

function moveUp(idx: number) {
  if (idx <= 0) return;
  const items = [...tabItems.value];
  [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
  tabItems.value = items;
}

function moveDown(idx: number) {
  if (idx >= tabItems.value.length - 1) return;
  const items = [...tabItems.value];
  [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]];
  tabItems.value = items;
}

function onVisibilityChange() {
  const visibleCount = tabItems.value.filter(t => t.visible).length;
  if (visibleCount === 0) {
    uni.showToast({ title: "至少保留一个导航项", icon: "none" });
    const lastItem = tabItems.value.find(t => !t.visible);
    if (lastItem) lastItem.visible = true;
  }
}

function handleSave() {
  const visibleCount = tabItems.value.filter(t => t.visible).length;
  if (visibleCount === 0) { uni.showToast({ title: "至少保留一个导航项", icon: "none" }); return; }
  const config = tabItems.value.map((t, idx) => ({
    key: t.key,
    label: t.label,
    icon: t.icon,
    url: t.url,
    visible: t.visible,
    order: idx,
  }));
  uni.setStorageSync(STORAGE_KEY, JSON.stringify(config));
  uni.showToast({ title: "保存成功", icon: "success" });
  setTimeout(() => { uni.reLaunch({ url: "/pages/tabbar/home/index" }); }, 1000);
}

loadConfig();
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 32rpx; box-sizing: border-box; }

.config-card { background: #fff; border-radius: 24rpx; padding: 32rpx; }
.config-title { font-size: 30rpx; font-weight: 700; color: #1f2937; display: block; margin-bottom: 8rpx; }
.config-desc { font-size: 22rpx; color: #9ca3af; display: block; margin-bottom: 28rpx; }

.tab-config-row { display: flex; align-items: center; justify-content: space-between; padding: 20rpx 0; border-bottom: 1rpx solid #f3f4f6; gap: 16rpx; }
.reorder-col { display: flex; flex-direction: column; gap: 4rpx; }
.reorder-btn { width: 48rpx; height: 36rpx; display: flex; align-items: center; justify-content: center; font-size: 18rpx; color: #6b7280; cursor: pointer; }
.tab-info-col { flex: 1; }
.tab-info-row { display: flex; align-items: center; gap: 16rpx; }
.page-picker-display { display: flex; align-items: center; gap: 8rpx; padding: 8rpx 20rpx; background: #f3f4f6; border-radius: 12rpx; cursor: pointer; }
.page-picker-label { font-size: 26rpx; font-weight: 500; color: #1f2937; }
.page-picker-arrow { font-size: 18rpx; color: #9ca3af; }

.save-btn { margin-top: 32rpx; height: 88rpx; background: #1fbe6b; color: #fff; font-size: 30rpx; font-weight: 700; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }

/* 图标风格选择 */
.style-options { display: flex; gap: 20rpx; margin-top: 20rpx; }
.style-option {
  position: relative;
  flex: 1;
  border: 2rpx solid #e5e7eb;
  border-radius: 20rpx;
  padding: 24rpx 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  background: #ffffff;
  transition: all 0.15s ease;
}
.style-option.active { border-color: #1fbe6b; background: #f2fbf6; }
.style-preview-emoji { font-size: 30rpx; line-height: 1; }
.style-preview-icons { display: flex; gap: 16rpx; align-items: center; }
.style-name { font-size: 24rpx; color: #374151; font-weight: 500; }
.style-check {
  position: absolute;
  top: 12rpx;
  right: 16rpx;
  font-size: 24rpx;
  color: #1fbe6b;
  font-weight: 700;
}
</style>