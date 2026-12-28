<template>
  <view
    class="fh-grid"
    :class="{ 'fh-grid-dragging': dragIndex !== null, 'show-cat': showCategory }"
    :style="gridStyle"
    @touchmove="onGridTouchMove"
    @touchend="onGridTouchEnd"
    @touchcancel="onGridTouchEnd"
  >
    <view
      v-for="(m, idx) in displayList"
      :key="m.key"
      class="fh-grid-cell"
      :class="{ 'fh-grid-cell-dragging': idx === dragIndex }"
      @touchstart="onCellTouchStart"
      @longpress="onCellLongPress(idx)"
      @click="onCellClick(m, idx)"
    >
      <view class="fh-grid-icon" :style="{ background: m.bg || '#e5e7eb' }">
        <FHAiLogo v-if="m.logo === 'ai'" :size="46" />
        <!-- linear 风格：RemixIcon 白色线性图标（图标名必须在 remixicon 子集内） -->
        <tm-icon v-else-if="iconStyle === 'linear' && m.tmIcon" :name="m.tmIcon" size="44" color="#ffffff"></tm-icon>
        <text v-else class="fh-grid-emoji">{{ m.icon }}</text>
      </view>
      <text class="fh-grid-label">{{ m.label }}</text>
      <view v-if="showCategory && catMeta(m.category)" class="fh-grid-cat">
        <text class="fh-grid-cat-dot" :style="{ background: catMeta(m.category).color }"></text>
        <text class="fh-grid-cat-text">{{ catMeta(m.category).label }}</text>
      </view>
    </view>

    <!-- 更多 tile（由父级决定是否显示） -->
    <view v-if="moreTile && !dragging" class="fh-grid-cell" @click="$emit('more')">
      <view class="fh-grid-icon fh-grid-more-icon">
        <text class="fh-grid-emoji">⋯</text>
      </view>
      <text class="fh-grid-label">更多</text>
    </view>

    <!-- 拖动中的浮动块 -->
      <view
        v-if="dragIndex !== null && dragModule"
        class="fh-grid-float"
        :style="{ left: floatX + 'px', top: floatY + 'px', background: dragModule.logo === 'ai' ? 'transparent' : (dragModule.bg || '#e5e7eb') }"
      >
        <FHAiLogo v-if="dragModule.logo === 'ai'" :size="48" />
        <tm-icon v-else-if="iconStyle === 'linear' && dragModule.tmIcon" :name="dragModule.tmIcon" size="46" color="#ffffff"></tm-icon>
        <text v-else class="fh-grid-float-emoji">{{ dragModule.icon }}</text>
      </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch, getCurrentInstance } from "vue";
import FHAiLogo from "./FHAiLogo.vue";
import { MODULE_CATEGORIES } from "../config/modules";
import { useIconStyle } from "../composables/useIconStyle";

const { iconStyle } = useIconStyle();

const props = defineProps<{
  modules: any[];
  columns?: number;
  editable?: boolean;
  moreTile?: boolean;
  showCategory?: boolean;
}>();

function catMeta(cat?: string) {
  return cat ? (MODULE_CATEGORIES as Record<string, any>)[cat] : null;
}

const emit = defineEmits<{
  (e: "open", module: any): void;
  (e: "more"): void;
  (e: "reorder", keys: string[]): void;
  (e: "sortstart"): void;
  (e: "sortend"): void;
}>();

const columns = props.columns || 5;

const dragIndex = ref<number | null>(null);
const dragging = ref(false);
const sortingList = ref<any[]>([]);
const dragModule = computed(() => (dragIndex.value !== null ? sortingList.value[dragIndex.value] : null));

const floatX = ref(0);
const floatY = ref(0);
const cellSize = ref(0);
const gridOrigin = ref({ left: 0, top: 0 });
const lastSwapAt = ref(0);
const lastDragEnd = ref(0);

const displayList = computed(() => (dragging.value ? sortingList.value : props.modules));

// CSS Grid 布局：等分 N 列，图标在每格内居中，均匀分散对齐
const gridStyle = computed(() => {
  const base: Record<string, string> = {
    gridTemplateColumns: `repeat(${columns}, 1fr)`,
  };
  if (dragging.value) {
    base.touchAction = "none";
    base.overflow = "hidden";
  }
  return base;
});

watch(
  () => props.modules,
  (val) => {
    if (!dragging.value) sortingList.value = [...val];
  }
);

function measureGrid() {
  const query = uni.createSelectorQuery().in(getCurrentInstance());
  query.select(".fh-grid").boundingClientRect((rect: any) => {
    if (rect) {
      gridOrigin.value = { left: rect.left, top: rect.top };
      cellSize.value = Math.floor(rect.width / columns);
    }
  }).exec();
}

function getCellIndex(touchX: number, touchY: number): number {
  const size = cellSize.value;
  if (!size) return 0;
  const col = Math.floor((touchX - gridOrigin.value.left) / size);
  const row = Math.floor((touchY - gridOrigin.value.top) / size);
  let idx = row * columns + col;
  const total = sortingList.value.length;
  if (idx < 0) idx = 0;
  if (idx > total - 1) idx = total - 1;
  return idx;
}

function onCellTouchStart() {
  // 起点由 longpress 触发进入拖拽
  void 0;
}

function onCellLongPress(idx: number) {
  if (!props.editable) return;
  dragging.value = true;
  dragIndex.value = idx;
  sortingList.value = [...props.modules];
  emit("sortstart");
  measureGrid();
  uni.vibrateShort?.({ type: "light" });
}

function onGridTouchMove(e: any) {
  if (dragIndex.value === null) return;
  const touch = e.touches?.[0];
  if (!touch) return;
  const size = cellSize.value || 0;
  floatX.value = touch.clientX - size / 2;
  floatY.value = touch.clientY - size / 2;

  const target = getCellIndex(touch.clientX, touch.clientY);
  if (target !== dragIndex.value) {
    const now = Date.now();
    if (now - lastSwapAt.value > 80) {
      lastSwapAt.value = now;
      const list = [...sortingList.value];
      const [moved] = list.splice(dragIndex.value, 1);
      list.splice(target, 0, moved);
      sortingList.value = list;
      dragIndex.value = target;
      uni.vibrateShort?.({ type: "light" });
    }
  }
}

function onGridTouchEnd() {
  if (dragIndex.value === null) return;
  const keys = sortingList.value.map((m) => m.key);
  dragging.value = false;
  dragIndex.value = null;
  lastDragEnd.value = Date.now();
  emit("reorder", keys);
  emit("sortend");
}

function onCellClick(m: any, idx: number) {
  // 刚拖拽结束（400ms 内）不触发跳转
  if (Date.now() - lastDragEnd.value < 400) return;
  void idx;
  emit("open", m);
}
</script>

<style scoped>
.fh-grid {
  display: grid;
  justify-items: center;
  row-gap: 32rpx;
  width: 100%;
  box-sizing: border-box;
}

.fh-grid-dragging {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.fh-grid-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  width: 100%;
  height: 150rpx;
  box-sizing: border-box;
  transition: transform 0.14s cubic-bezier(0.23, 1, 0.32, 1);
}

.fh-grid-cell:active {
  transform: scale(0.93);
}

.fh-grid-cell-dragging {
  opacity: 0.3;
  transform: scale(0.92);
}

.fh-grid-icon {
  width: 92rpx;
  height: 92rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 20rpx -6rpx rgba(16, 30, 24, 0.14), inset 0 2rpx 0 rgba(255, 255, 255, 0.32);
  transition: transform 0.16s cubic-bezier(0.23, 1, 0.32, 1), box-shadow 0.16s ease;
}

.fh-grid-emoji {
  font-size: 44rpx;
  line-height: 1;
}

.fh-grid-more-icon {
  background: #ebefed;
  color: #465851;
  box-shadow: 0 4rpx 12rpx rgba(16, 30, 24, 0.06), inset 0 2rpx 0 rgba(255, 255, 255, 0.8);
}

.fh-grid-label {
  font-size: 23rpx;
  color: #465851;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
}
.fh-grid.show-cat .fh-grid-cell {
  height: 176rpx;
}
.fh-grid-cat {
  display: flex;
  align-items: center;
  gap: 6rpx;
  margin-top: -2rpx;
}
.fh-grid-cat-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
}
.fh-grid-cat-text {
  font-size: 18rpx;
  color: #8f9499;
  line-height: 1;
}

.fh-grid-float {
  position: fixed;
  z-index: var(--z-index-popover, 600);
  width: 96rpx;
  height: 96rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12rpx 32rpx rgba(0, 0, 0, 0.25);
  transform: scale(1.08);
  pointer-events: none;
}

.fh-grid-float-emoji {
  font-size: 48rpx;
  line-height: 1;
}
</style>
