<template>
  <view class="entity-selector-wrap">
    <slot name="trigger" :open="openAssociateModal">
      <view class="entity-chips-row">
        <!-- Top 2 Quick Entity Chips -->
        <view
          v-for="e in topEntities"
          :key="e.id"
          :class="['entity-quick-chip', { selected: modelValue.includes(e.id) }]"
          @click="toggleEntitySelect(e.id)"
        >
          {{ getEmoji(e.type) }} {{ e.name }}
          <text
            v-if="modelValue.includes(e.id)"
            class="entity-nav-icon"
            @click.stop="goToEntityDetail(e.id)"
          >↗</text>
        </view>

        <!-- Other Selected Entities -->
        <view
          v-for="e in selectedOtherEntities"
          :key="e.id"
          class="entity-quick-chip selected"
        >
          <text @click="toggleEntitySelect(e.id)">{{ getEmoji(e.type) }} {{ e.name }} ✕</text>
          <text class="entity-nav-icon" @click.stop="goToEntityDetail(e.id)">↗</text>
        </view>

        <!-- Trigger Button for Custom Multi-Select Modal -->
        <view class="entity-quick-chip other-chip" @click="openAssociateModal">
          其他 ▾
        </view>
      </view>
    </slot>

    <!-- Unified Entity Modal -->
    <FHInputModal
      v-model:visible="showModal"
      title="选择关联的实体"
      :show-footer="true"
      confirm-text="确定"
      :z-index="1100"
      @confirm="showModal = false"
    >
      <!-- Category Tabs (2 rows grid) -->
      <view class="category-area-unified">
        <view class="category-tabs-unified">
          <view
            v-for="cat in displayCategories"
            :key="cat.key"
            :class="['cat-tab-unified', { active: activeCat === cat.key }]"
            @click="activeCat = cat.key"
          >
            {{ cat.emoji }} {{ cat.label }}
          </view>
        </view>
      </view>

      <!-- Entity Grid -->
      <scroll-view scroll-y class="entity-grid-scroll-unified">
        <view v-if="filteredEntities.length === 0" class="empty-tip">
          暂无相关实体
        </view>
        <view v-else class="entity-grid-unified">
          <view
            v-for="item in filteredEntities"
            :key="item.id"
            :class="['entity-card-unified', { selected: modelValue.includes(item.id) }]"
            @click="toggleEntitySelect(item.id)"
          >
            <text class="card-emoji-unified">{{ getEmoji(item.type) }}</text>
            <view class="card-info-unified">
              <text class="card-name-unified">{{ item.name }}</text>
              <text class="card-type-unified">{{ getTypeLabel(item.type) }}</text>
            </view>
            <view class="checkbox-box-unified">
               <text class="checkbox-tick-unified" v-if="modelValue.includes(item.id)">✓</text>
            </view>
          </view>
        </view>
      </scroll-view>
    </FHInputModal>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../utils/api';
import FHInputModal from './FHInputModal.vue';

const props = defineProps({
  modelValue: { type: Array as () => number[], default: () => [] },
  single: { type: Boolean, default: false },
  filterType: { type: String, default: '' }
});

const emit = defineEmits(['update:modelValue']);

const showModal = ref(false);
const entities = ref<any[]>([]);
const activeCat = ref('all');

const pickerCategories = [
  { key: 'all', label: '全部', emoji: '🌟' },
  { key: 'person', label: '成员', emoji: '👨' },
  { key: 'vehicle', label: '车辆', emoji: '🚗' },
  { key: 'house', label: '房产', emoji: '🏠' },
  { key: 'pet', label: '宠物', emoji: '🐾' },
  { key: 'account', label: '账户', emoji: '💰' },
  { key: 'device', label: '设备', emoji: '📱' },
  { key: 'other', label: '其他', emoji: '📦' }
];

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

const displayCategories = computed(() => {
  if (props.filterType) {
    return pickerCategories.filter(c => c.key === 'all' || c.key === props.filterType);
  }
  return pickerCategories;
});

const filteredEntities = computed(() => {
  let list = entities.value;
  if (props.filterType) {
    list = list.filter(e => e.type === props.filterType);
  }
  if (activeCat.value === 'all') return list;
  return list.filter(e => e.type === activeCat.value);
});

const topEntities = computed(() => {
  return filteredEntities.value.slice(0, 2);
});

const selectedOtherEntities = computed(() => {
  const topIds = topEntities.value.map(e => e.id);
  return filteredEntities.value.filter(e => props.modelValue.includes(e.id) && !topIds.includes(e.id));
});

function getEmoji(type: string) {
  const map: Record<string, string> = { person: '👨', vehicle: '🚗', house: '🏠', pet: '🐾', account: '💰', device: '📱', other: '📦' };
  return map[type] || '📦';
}

function getTypeLabel(type: string) {
  const map: Record<string, string> = {
    person: '成员', vehicle: '车辆', house: '房产', pet: '宠物', account: '账户', device: '设备', other: '其他'
  };
  return map[type] || '其他';
}

function toggleEntitySelect(entityId: number) {
  if (props.single) {
    emit('update:modelValue', [entityId]);
    showModal.value = false;
    return;
  }
  const ids = [...props.modelValue];
  const idx = ids.indexOf(entityId);
  if (idx > -1) {
    ids.splice(idx, 1);
  } else {
    ids.push(entityId);
  }
  emit('update:modelValue', ids);
}

function openAssociateModal() {
  showModal.value = true;
}

function goToEntityDetail(entityId: number) {
  uni.navigateTo({ url: `/pages/entity/detail?id=${entityId}` });
}

onMounted(() => {
  loadEntities();
});
</script>

<style scoped>
.entity-selector-wrap {
  width: 100%;
}

.entity-chips-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-wrap: wrap;
}

.entity-quick-chip {
  padding: 10rpx 24rpx;
  border-radius: 28rpx;
  border: 2rpx solid #e5e5e5;
  background: #f7f7f7;
  font-size: 24rpx;
  color: #1a1a1a;
  cursor: pointer;
  transition: all 0.15s;
}

.entity-quick-chip.selected {
  border-color: #1fbe6b;
  background: #e8f8ef;
  color: #1fbe6b;
  font-weight: 600;
}

.entity-nav-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20rpx;
  color: #1fbe6b;
  margin-left: 6rpx;
  opacity: 0.7;
}

.entity-nav-icon:active {
  opacity: 1;
}

.other-chip {
  color: #888888;
  background: #f6f7f8;
}

/* Category grid & tabs in picker */
.category-area-unified {
  padding: 16rpx 20rpx 16rpx;
  border-bottom: 1rpx solid #f6f7f8;
}

.category-tabs-unified {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16rpx 12rpx;
}

.cat-tab-unified {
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

.cat-tab-unified.active {
  background: #f0faf4;
  color: #1fbe6b;
  border: 1rpx solid #1fbe6b;
  font-weight: 600;
}

/* Entity Grid Modal Styles */
.entity-grid-scroll-unified {
  height: 600rpx;
}

.empty-tip {
  text-align: center;
  padding: 60rpx;
  color: #8f9499;
  font-size: 28rpx;
}

.entity-grid-unified {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
  padding: 24rpx 32rpx;
}

.entity-card-unified {
  display: flex;
  align-items: center;
  padding: 24rpx;
  border-radius: 20rpx;
  background: #f6f7f8;
  border: 2rpx solid transparent;
  gap: 16rpx;
  position: relative;
}

.entity-card-unified.selected {
  background: #f0faf4;
  border-color: #1fbe6b;
}

.card-emoji-unified {
  font-size: 48rpx;
}

.card-info-unified {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.card-name-unified {
  font-size: 28rpx;
  font-weight: 600;
  color: #000000;
  margin-bottom: 4rpx;
}

.card-type-unified {
  font-size: 22rpx;
  color: #8f9499;
}

.checkbox-box-unified {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 2rpx solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
}

.entity-card-unified.selected .checkbox-box-unified {
  background: #1fbe6b;
  border-color: #1fbe6b;
}

.checkbox-tick-unified {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: bold;
}
</style>
