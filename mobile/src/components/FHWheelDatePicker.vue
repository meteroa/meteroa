<template>
  <view class="fh-date-picker-wrap">
    <!-- Trigger Box -->
    <view class="date-trigger-box" :class="{ 'has-value': !!modelValue }" @click="openPicker">
      <text class="date-icon">📅</text>
      <text class="date-text">{{ modelValue || placeholder }}</text>
      <text class="arrow-icon">▾</text>
    </view>

    <!-- Roller Picker Bottom Sheet Popup -->
    <view class="picker-overlay" :class="{ show: showSheet }" @click.self="cancel">
      <view class="picker-sheet">
        <view class="sheet-header">
          <text class="sheet-cancel" @click="cancel">取消</text>
          <text class="sheet-title">选择日期</text>
          <text class="sheet-confirm" @click="confirm">确定</text>
        </view>

        <picker-view
          class="roller-picker-view"
          :value="pickerIndex"
          indicator-style="height: 80rpx; border-top: 1rpx solid #1fbe6b; border-bottom: 1rpx solid #1fbe6b;"
          @change="onPickerChange"
        >
          <picker-view-column>
            <view v-for="y in years" :key="y" class="picker-item">{{ y }}年</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="m in months" :key="m" class="picker-item">{{ m }}月</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="d in days" :key="d" class="picker-item">{{ d }}日</view>
          </picker-view-column>
        </picker-view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '请选择日期' },
  startYear: { type: Number, default: 2000 },
  endYear: { type: Number, default: 2035 }
});

const emit = defineEmits(['update:modelValue', 'change']);

const showSheet = ref(false);

// Years list
const years = computed(() => {
  const list: number[] = [];
  for (let i = props.startYear; i <= props.endYear; i++) {
    list.push(i);
  }
  return list;
});

// Months list (01 - 12)
const months = computed(() => {
  const list: string[] = [];
  for (let i = 1; i <= 12; i++) {
    list.push(String(i).padStart(2, '0'));
  }
  return list;
});

const selectedYear = ref(new Date().getFullYear());
const selectedMonth = ref(new Date().getMonth() + 1);
const selectedDay = ref(new Date().getDate());

// Days list dynamically calculated per month/year
const days = computed(() => {
  const count = new Date(selectedYear.value, selectedMonth.value, 0).getDate();
  const list: string[] = [];
  for (let i = 1; i <= count; i++) {
    list.push(String(i).padStart(2, '0'));
  }
  return list;
});

const pickerIndex = computed(() => {
  const yIdx = Math.max(0, years.value.indexOf(selectedYear.value));
  const mIdx = Math.max(0, selectedMonth.value - 1);
  const dIdx = Math.max(0, selectedDay.value - 1);
  return [yIdx, mIdx, dIdx];
});

function parseDate(val: string) {
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const parts = val.split('-').map(Number);
    selectedYear.value = parts[0];
    selectedMonth.value = parts[1];
    selectedDay.value = parts[2];
  } else {
    const now = new Date();
    selectedYear.value = now.getFullYear();
    selectedMonth.value = now.getMonth() + 1;
    selectedDay.value = now.getDate();
  }
}

function openPicker() {
  parseDate(props.modelValue);
  showSheet.value = true;
}

function onPickerChange(e: any) {
  const val = e.detail.value;
  const yIndex = val[0] ?? 0;
  const mIndex = val[1] ?? 0;
  const dIndex = val[2] ?? 0;

  selectedYear.value = years.value[yIndex] || years.value[0];
  selectedMonth.value = mIndex + 1;

  const maxDays = new Date(selectedYear.value, selectedMonth.value, 0).getDate();
  selectedDay.value = Math.min(dIndex + 1, maxDays);
}

function cancel() {
  showSheet.value = false;
}

function confirm() {
  const y = selectedYear.value;
  const m = String(selectedMonth.value).padStart(2, '0');
  const d = String(selectedDay.value).padStart(2, '0');
  const formatted = `${y}-${m}-${d}`;
  emit('update:modelValue', formatted);
  emit('change', formatted);
  showSheet.value = false;
}

watch(() => props.modelValue, (newVal) => {
  if (newVal) parseDate(newVal);
}, { immediate: true });
</script>

<style scoped>
.fh-date-picker-wrap {
  width: 100%;
}

.date-trigger-box {
  width: 100%;
  height: 100rpx;
  padding: 0 24rpx;
  border: 2rpx solid #e5e5e5;
  border-radius: 20rpx;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  font-size: 28rpx;
  color: #8f9499;
  cursor: pointer;
  transition: border-color 0.15s;
}

.date-trigger-box.has-value {
  color: #000000;
  font-weight: 500;
}

.date-trigger-box:active {
  border-color: #1fbe6b;
}

.date-icon {
  font-size: 32rpx;
  margin-right: 12rpx;
}

.date-text {
  flex: 1;
}

.arrow-icon {
  font-size: 24rpx;
  color: #8f9499;
}

.picker-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: var(--z-index-modal, 500);
  align-items: flex-end;
  justify-content: center;
}

.picker-overlay.show {
  display: flex;
}

.picker-sheet {
  width: 100%;
  background: #ffffff;
  border-radius: 36rpx 36rpx 0 0;
  padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
  animation: sheetSlideUp 0.25s cubic-bezier(0.2, 0, 0, 1);
  box-sizing: border-box;
}

@keyframes sheetSlideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.sheet-header {
  height: 100rpx;
  padding: 0 32rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1rpx solid #f0f0f0;
}

.sheet-cancel {
  font-size: 30rpx;
  color: #8f9499;
  padding: 10rpx 20rpx;
}

.sheet-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #000000;
}

.sheet-confirm {
  font-size: 30rpx;
  color: #1fbe6b;
  font-weight: 700;
  padding: 10rpx 20rpx;
}

.roller-picker-view {
  width: 100%;
  height: 440rpx;
}

.picker-item {
  line-height: 80rpx;
  text-align: center;
  font-size: 32rpx;
  color: #000000;
  font-weight: 500;
}
</style>
