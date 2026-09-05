<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <scroll-view scroll-y class="content-scroll">
      <view class="tip-card">
        <text class="tip-icon">✋</text>
        <view class="tip-text">
          <text class="tip-title">全部服务</text>
          <text class="tip-desc">长按图标拖动可调整顺序，前 4 个会自动同步到首页</text>
        </view>
      </view>

      <view class="cat-legend">
        <view class="cat-legend-item" v-for="c in catList" :key="c.key">
          <text class="cat-legend-dot" :style="{ background: c.color }"></text>
          <text class="cat-legend-label">{{ c.label }}</text>
          <text class="cat-legend-desc">{{ c.desc }}</text>
        </view>
      </view>

      <view class="grid-card">
        <FHModuleGrid
          :modules="orderedModules"
          :editable="true"
          :show-category="true"
          @open="onOpen"
          @reorder="onReorder"
        />
      </view>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHModuleGrid from "../../components/FHModuleGrid.vue";
import { useModuleOrder } from "../../composables/useModuleOrder";
import { openModule, MODULE_CATEGORIES } from "../../config/modules";

const { currentModules, loadOrder, saveOrder, allModules } = useModuleOrder();

const catList = Object.entries(MODULE_CATEGORIES).map(([key, v]: [string, any]) => ({
  key,
  label: v.label,
  color: v.color,
  desc: v.desc,
}));
const loading = ref(true);

const orderedModules = ref<any[]>([]);

async function refresh() {
  loading.value = true;
  await loadOrder();
  orderedModules.value = currentModules();
  loading.value = false;
}

function onOpen(m: any) {
  openModule(m);
}

async function onReorder(keys: string[]) {
  const ok = await saveOrder(keys);
  orderedModules.value = currentModules();
  uni.showToast({
    title: ok ? "排序已保存" : "保存失败，已保留本次排序",
    icon: ok ? "success" : "none",
  });
}

onMounted(() => {
  refresh();
});
</script>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f6f7f8;
  box-sizing: border-box;
}

.content-scroll {
  flex: 1;
  height: 0;
  overflow-y: auto;
  padding: 24rpx;
  box-sizing: border-box;
}

.tip-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: linear-gradient(135deg, #1a1d2e, #2a2f45);
  border-radius: 24rpx;
  padding: 28rpx 32rpx;
  margin-bottom: 24rpx;
}

.tip-icon {
  font-size: 48rpx;
}

.tip-text {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.tip-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #ffffff;
}

.tip-desc {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.72);
}

.grid-card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx 16rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
}

.cat-legend {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.cat-legend-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.cat-legend-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  flex-shrink: 0;
}
.cat-legend-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #374151;
  width: 80rpx;
}
.cat-legend-desc {
  font-size: 22rpx;
  color: #8f9499;
}
</style>
