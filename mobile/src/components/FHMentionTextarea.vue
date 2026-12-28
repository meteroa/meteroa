<template>
  <view class="fh-mention-wrap">
    <view :class="['textarea-box', { 'remark-bordered-box': showBorder }]">
      <textarea
        class="mention-textarea"
        :class="{ 'no-border': showBorder }"
        :value="modelValue"
        :placeholder="placeholder"
        :placeholder-style="placeholderStyle"
        @input="onInput"
        @focus="onFocus"
        :style="{ height: height }"
      ></textarea>
    </view>

    <!-- @ 关联实体按钮：点击直接打开实体选择器，无需在键盘上敲 @ -->
    <view v-if="showShortcut" class="mention-toolbar">
      <view class="mention-at-btn" @click="openPicker">
        <text class="mention-at-sign">@</text>
        <text class="mention-at-text">关联实体</text>
      </view>
      <text v-if="showTip" class="mention-hint">输入 @ 也可唤起</text>
    </view>

    <!-- Entity Mention Picker Modal / Bottom Sheet -->
    <view class="picker-overlay" :class="{ show: showEntityPicker }" @click.self="showEntityPicker = false">
      <view class="picker-sheet">
        <view class="sheet-header">
          <text class="sheet-title">选择要关联的实体 (@)</text>
          <view class="sheet-close" @click="showEntityPicker = false">✕</view>
        </view>

        <!-- Category Tabs (2 rows grid) -->
        <view class="category-area">
          <view class="category-tabs">
            <view
              v-for="cat in categories"
              :key="cat.key"
              :class="['cat-tab', { active: activeCat === cat.key }]"
              @click="activeCat = cat.key"
            >
              {{ cat.emoji }} {{ cat.label }}
            </view>
          </view>
        </view>

        <!-- Entity Search & List -->
        <scroll-view scroll-y class="entity-list-scroll">
          <view v-if="filteredEntities.length === 0" class="empty-tip">
            暂无相关实体
          </view>
          <view v-else class="entity-grid">
            <view
              v-for="item in filteredEntities"
              :key="item.id"
              class="entity-card"
              @click="selectEntity(item)"
            >
              <text class="card-emoji">{{ getEmoji(item.type) }}</text>
              <view class="card-info">
                <text class="card-name">{{ item.name }}</text>
                <text class="card-type">{{ getTypeLabel(item.type) }}</text>
              </view>
              <text class="card-add-icon">+</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../utils/api';

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '请输入说明' },
  placeholderStyle: { type: String, default: '' },
  height: { type: String, default: '160rpx' },
  showShortcut: { type: Boolean, default: true },
  customMention: { type: Boolean, default: false },
  showBorder: { type: Boolean, default: true },
  showTip: { type: Boolean, default: true }
});

const emit = defineEmits(['update:modelValue', 'change', 'mention', 'trigger-mention']);

const showEntityPicker = ref(false);
const entities = ref<any[]>([]);
const activeCat = ref('all');

const typeEmojis: Record<string, string> = {
  person: '👨',
  vehicle: '🚗',
  house: '🏠',
  pet: '🐾',
  account: '💰',
  device: '📱',
  other: '📦'
};

const typeLabels: Record<string, string> = {
  person: '成员',
  vehicle: '车辆',
  house: '房产',
  pet: '宠物',
  account: '账户',
  device: '设备',
  other: '其他'
};

const categories = [
  { key: 'all', label: '全部', emoji: '🌟' },
  { key: 'person', label: '成员', emoji: '👨' },
  { key: 'vehicle', label: '车辆', emoji: '🚗' },
  { key: 'house', label: '房产', emoji: '🏠' },
  { key: 'pet', label: '宠物', emoji: '🐾' },
  { key: 'account', label: '账户', emoji: '💰' },
  { key: 'device', label: '设备', emoji: '📱' },
  { key: 'other', label: '其他', emoji: '📦' },
];

function getEmoji(type: string) {
  return typeEmojis[type] || '📦';
}

function getTypeLabel(type: string) {
  return typeLabels[type] || '实体';
}

const quickEntities = computed(() => {
  return entities.value.slice(0, 6);
});

const filteredEntities = computed(() => {
  if (activeCat.value === 'all') return entities.value;
  return entities.value.filter(e => e.type === activeCat.value);
});

async function loadEntities() {
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) {
      entities.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error(e);
  }
}

function onInput(e: any) {
  const val = e.detail.value;
  emit('update:modelValue', val);
  emit('change', val);

  // Auto trigger mention picker if typed '@'
  if (val.endsWith('@')) {
    if (props.customMention) {
      emit('trigger-mention');
    } else {
      showEntityPicker.value = true;
    }
  }
}

function onFocus() {
  if (entities.value.length === 0) {
    loadEntities();
  }
}

// 点击 @ 按钮：与键盘输入 @ 的行为保持一致（customMention 模式交由父组件处理）
function openPicker() {
  if (entities.value.length === 0) {
    loadEntities();
  }
  if (props.customMention) {
    emit("trigger-mention");
  } else {
    showEntityPicker.value = true;
  }
}

function insertMention(entity: any) {
  const mentionStr = `@${entity.name} `;
  let currentVal = props.modelValue || '';
  if (currentVal.endsWith('@')) {
    currentVal = currentVal.slice(0, -1);
  }
  const newVal = currentVal ? `${currentVal}${mentionStr}` : mentionStr;
  emit('update:modelValue', newVal);
  emit('change', newVal);
  emit('mention', entity);
}

function selectEntity(entity: any) {
  insertMention(entity);
  showEntityPicker.value = false;
}

onMounted(() => {
  loadEntities();
});
</script>

<style scoped>
.fh-mention-wrap {
  width: 100%;
}

.textarea-box {
  width: 100%;
}

.mention-textarea {
  width: 100%;
  padding: 20rpx 24rpx;
  border: 2rpx solid #e5e5e5;
  border-radius: 20rpx;
  font-size: 28rpx;
  background: #ffffff;
  color: #000000;
  box-sizing: border-box;
  outline: none;
  line-height: 1.5;
}

.mention-textarea.no-border {
  border: none !important;
  padding: 0 !important;
}

.remark-bordered-box {
  border: 2rpx solid #e5e5e5;
  border-radius: 20rpx;
  padding: 16rpx;
  background: #ffffff;
}

.remark-bordered-box:focus-within {
  border-color: #1fbe6b;
}

/* @ 关联实体按钮行 */
.mention-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12rpx;
}
.mention-at-btn {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 24rpx;
  border: 2rpx solid #1fbe6b;
  border-radius: 999rpx;
  background: #eefcf3;
  transition: opacity 0.15s ease;
}
.mention-at-btn:active {
  opacity: 0.6;
}
.mention-at-sign {
  font-size: 26rpx;
  font-weight: 700;
  color: #1fbe6b;
  line-height: 1;
}
.mention-at-text {
  font-size: 24rpx;
  font-weight: 500;
  color: #1fbe6b;
  line-height: 1;
}
.mention-hint {
  font-size: 22rpx;
  color: #9ca3af;
  line-height: 1;
}

/* Mention Picker Bottom Sheet */
.picker-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: var(--z-index-popover, 600);
  align-items: flex-end;
  justify-content: center;
}

.picker-overlay.show {
  display: flex;
}

.picker-sheet {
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

.category-area {
  padding: 16rpx 32rpx 16rpx;
  border-bottom: 1rpx solid #f6f7f8;
}

.category-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16rpx 12rpx;
}

.cat-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12rpx 0;
  border-radius: 32rpx;
  background: #f6f7f8;
  font-size: 24rpx;
  color: #5f6368;
  cursor: pointer;
  text-align: center;
}

.cat-tab.active {
  background: #f0faf4;
  color: #1fbe6b;
  border: 1rpx solid #1fbe6b;
  font-weight: 600;
}

.entity-list-scroll {
  max-height: 50vh;
  padding: 24rpx 32rpx;
  box-sizing: border-box;
}

.empty-tip {
  text-align: center;
  font-size: 26rpx;
  color: #8f9499;
  padding: 60rpx 0;
}

.entity-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.entity-card {
  display: flex;
  align-items: center;
  padding: 20rpx 24rpx;
  background: #f6f7f8;
  border: 1rpx solid #e5e5e5;
  border-radius: 20rpx;
  cursor: pointer;
  transition: all 0.15s;
}

.entity-card:active {
  background: #f0faf4;
  border-color: #1fbe6b;
}

.card-emoji {
  font-size: 40rpx;
  margin-right: 16rpx;
}

.card-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.card-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #000000;
}

.card-type {
  font-size: 20rpx;
  color: #8f9499;
  margin-top: 4rpx;
}

.card-add-icon {
  font-size: 32rpx;
  color: #1fbe6b;
  font-weight: 700;
}
</style>
