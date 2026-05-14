<template>
  <view class="date-picker-wrapper">
    <!-- H5 平台使用原生 input -->
    <!-- #ifdef H5 -->
    <input
      type="date"
      class="date-input-h5"
      :value="modelValue"
      @change="onH5Change"
    />
    <!-- #endif -->

    <!-- App/小程序平台使用 uni.showDatePicker -->
    <!-- #ifndef H5 -->
    <view class="date-display" @click="showNativePicker">
      <text class="date-text">{{ modelValue || '选择日期' }}</text>
      <text class="date-icon">›</text>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup>
import { defineProps, defineEmits } from 'vue';

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['update:modelValue', 'change']);

// H5 平台处理
function onH5Change(e) {
  const newDate = e.target.value;
  emit('update:modelValue', newDate);
  emit('change', newDate);
}

// App/小程序平台处理
function showNativePicker() {
  // #ifndef H5
  if (typeof uni.showDatePicker === 'function') {
    uni.showDatePicker({
      value: props.modelValue,
      success: (res) => {
        emit('update:modelValue', res.value);
        emit('change', res.value);
      },
      fail: () => {
        // 如果 showDatePicker 失败，使用备选方案
        showFallbackPicker();
      },
    });
  } else {
    showFallbackPicker();
  }
  // #endif
}

// 备选方案：使用 actionSheet 选择
function showFallbackPicker() {
  const today = new Date();

  uni.showActionSheet({
    itemList: ['今天', '昨天', '本周', '选择其他日期'],
    success: (res) => {
      let selectedDate;
      switch (res.tapIndex) {
        case 0: // 今天
          selectedDate = formatDate(today);
          break;
        case 1: // 昨天
          const yesterday = new Date(today);
          yesterday.setDate(yesterday.getDate() - 1);
          selectedDate = formatDate(yesterday);
          break;
        case 2: // 本周 - 默认今天
          selectedDate = formatDate(today);
          break;
        case 3: // 选择其他日期 - 弹出输入框
          showManualInput();
          return;
      }
      if (selectedDate) {
        emit('update:value', selectedDate);
        emit('change', selectedDate);
      }
    },
  });
}

// 手动输入日期
function showManualInput() {
  uni.showModal({
    title: '输入日期',
    editable: true,
    placeholderText: 'YYYY-MM-DD',
    success: (res) => {
      if (res.confirm && res.content) {
        // 验证日期格式
        const dateStr = res.content.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          emit('update:value', dateStr);
          emit('change', dateStr);
        } else {
          uni.showToast({ title: '日期格式错误', icon: 'none' });
        }
      }
    },
  });
}

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
</script>

<style scoped>
.date-picker-wrapper {
  display: flex;
  align-items: center;
}

.date-input-h5 {
  font-size: 28rpx;
  color: var(--fh-text-secondary);
  border: none;
  background: transparent;
  padding: 0;
  outline: none;
}

.date-display {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.date-text {
  font-size: 28rpx;
  color: var(--fh-text-secondary);
}

.date-icon {
  font-size: 28rpx;
  color: var(--fh-text-tertiary);
}
</style>