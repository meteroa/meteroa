<template>
  <view class="fh-dropdown">
    <view class="fh-dropdown-trigger" :class="{ active: visible }" @click="visible = true">
      <text class="trigger-label">{{ selectedLabel }}</text>
      <text class="trigger-arrow">▾</text>
    </view>

    <view class="fh-dropdown-overlay" :class="{ show: visible }" @click.self="visible = false">
      <view class="fh-dropdown-sheet">
        <view class="sheet-header">
          <text class="sheet-title">{{ title }}</text>
          <text class="sheet-close" @click="visible = false">✕</text>
        </view>
        <scroll-view scroll-y class="sheet-list">
          <view
            v-for="opt in options"
            :key="String(opt.value)"
            :class="['sheet-option', { selected: isSelected(opt.value) }]"
            @click="select(opt.value)"
          >
            <text class="opt-emoji" v-if="opt.emoji">{{ opt.emoji }}</text>
            <text class="opt-label">{{ opt.label }}</text>
            <text class="opt-check" v-if="isSelected(opt.value)">✓</text>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';

const props = defineProps({
  modelValue: { type: null as any, default: '' },
  options: { type: Array as any, default: () => [] },
  title: { type: String, default: '请选择' },
  placeholder: { type: String, default: '请选择' },
});

const emit = defineEmits(['update:modelValue', 'change']);

const visible = ref(false);

function isSelected(v: any) {
  return String(props.modelValue) === String(v);
}

const selectedLabel = computed(() => {
  const found = props.options.find((o: any) => String(o.value) === String(props.modelValue));
  return found ? found.label : props.placeholder;
});

function select(v: any) {
  emit('update:modelValue', v);
  emit('change', v);
  visible.value = false;
}
</script>

<style scoped>
.fh-dropdown {
  width: 100%;
}

.fh-dropdown-trigger {
  width: 100%;
  min-height: 88rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24rpx;
  background: #ffffff;
  border: 2rpx solid #e5e7eb;
  border-radius: 18rpx;
  font-size: 28rpx;
  color: #1f2937;
}
.fh-dropdown-trigger.active {
  border-color: #1fbe6b;
}
.trigger-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.trigger-arrow {
  color: #9ca3af;
  font-size: 24rpx;
  margin-left: 12rpx;
}

/* Bottom sheet */
.fh-dropdown-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: var(--z-index-tooltip, 700);
  align-items: flex-end;
  justify-content: center;
}
.fh-dropdown-overlay.show {
  display: flex;
}

.fh-dropdown-sheet {
  width: 100%;
  max-height: 70vh;
  background: #ffffff;
  border-radius: 36rpx 36rpx 0 0;
  display: flex;
  flex-direction: column;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
  animation: sheetSlideUp 0.25s cubic-bezier(0.2, 0, 0, 1);
  box-sizing: border-box;
}

@keyframes sheetSlideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.sheet-header {
  height: 96rpx;
  padding: 0 32rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}
.sheet-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #000000;
}
.sheet-close {
  font-size: 36rpx;
  color: #8f9499;
  padding: 8rpx 16rpx;
  cursor: pointer;
}

.sheet-list {
  max-height: 50vh;
  padding: 8rpx 24rpx;
  box-sizing: border-box;
}
.sheet-option {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 26rpx 16rpx;
  border-bottom: 1rpx solid #f3f4f6;
  cursor: pointer;
}
.sheet-option:active {
  background: #f6f7f8;
}
.sheet-option.selected .opt-label {
  color: #1fbe6b;
  font-weight: 600;
}
.opt-emoji {
  font-size: 34rpx;
  flex-shrink: 0;
}
.opt-label {
  flex: 1;
  font-size: 28rpx;
  color: #1f2937;
}
.opt-check {
  color: #1fbe6b;
  font-size: 32rpx;
  font-weight: 700;
  flex-shrink: 0;
}
</style>
