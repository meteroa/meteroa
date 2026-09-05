<template>
  <view style="position: relative;">
    <!-- Filters Row -->
    <view class="filter-row">
      <!-- Type Filter Dropdown -->
      <view class="dropdown-container">
        <view class="dropdown-trigger" @click="toggleTypeDropdown">
          <text class="dropdown-label">类型：</text>
          <text class="dropdown-value">{{ selectedTypeLabel }}</text>
          <tm-icon :name="showTypeDropdown ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="14" color="#5f6368"></tm-icon>
        </view>
        <view class="dropdown-menu" v-if="showTypeDropdown">
          <view
            v-for="opt in typeOptions"
            :key="opt.value"
            class="dropdown-item"
            :class="{ active: selectedType === opt.value }"
            @click="selectType(opt.value)">
            {{ opt.label }}
          </view>
        </view>
      </view>

      <!-- Association Filter Dropdown (Multi-select) -->
      <view class="dropdown-container">
        <view class="dropdown-trigger" @click="toggleAssocDropdown">
          <text class="dropdown-label">关联：</text>
          <text class="dropdown-value">{{ selectedAssocLabel }}</text>
          <tm-icon :name="showAssocDropdown ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="14" color="#5f6368"></tm-icon>
        </view>
        <view class="dropdown-menu wide" v-if="showAssocDropdown">
          <!-- All Option -->
          <view class="dropdown-item checkbox-item" @click="toggleSelectAllEntities" :class="{ active: selectedEntityIds.length === 0 }">
            <view class="custom-check" :class="{ checked: selectedEntityIds.length === 0 }"></view>
            <text>全部展示</text>
          </view>
          <!-- Active entities -->
          <view
            v-for="ent in entities"
            :key="ent.id"
            class="dropdown-item checkbox-item"
            :class="{ active: selectedEntityIds.includes(ent.id) }"
            @click.stop="toggleSelectEntity(ent.id)">
            <view class="custom-check" :class="{ checked: selectedEntityIds.includes(ent.id) }"></view>
            <text>{{ typeIcons[ent.type] || '📋' }} {{ ent.name }}</text>
          </view>
          <!-- Actions footer -->
          <view class="dropdown-actions">
            <button class="dropdown-btn-clear" @click.stop="clearAssocFilters">重置</button>
            <button class="dropdown-btn-ok" @click.stop="showAssocDropdown = false">确定</button>
          </view>
        </view>
      </view>
    </view>

    <!-- Dropdown click mask to close dropdowns when clicking outside -->
    <view class="dropdown-mask" v-if="showTypeDropdown || showAssocDropdown" @click="closeDropdowns"></view>

    <!-- Unified Events List -->
    <view class="events-list">
      <view v-if="filteredEvents.length === 0" style="text-align: center; padding: 120rpx 0;">
        <tm-text label="没有找到符合筛选条件的事件" font-size="28" color="#8f9499"></tm-text>
      </view>

      <!-- Manual event card with swipe-to-delete -->
      <view
        v-for="event in filteredEvents"
        :key="event.id">

        <view v-if="event.category === 'manual'" class="record-card-wrap">
          <view class="swipe-actions">
            <view class="swipe-btn delete" @click="onSwipeDelete(event)">
              <text style="font-size: 32rpx;">🗑️</text>
              <text>删除</text>
            </view>
          </view>
          <view
            class="event-card"
            @touchstart="onTouchStart($event, event)"
            @touchmove.stop.prevent="onTouchMove($event, event)"
            @touchend="onTouchEnd(event)"
            :style="{ transform: `translateX(${event._swipeX || 0}rpx)` }">

            <!-- Manual Note Card -->
            <view>
              <view class="card-header">
                <text :class="['type-badge', event.type]">{{ typeLabels[event.type] || event.type }}</text>
                <text class="category-lbl manual">✏️ 生活记事</text>
              </view>

              <view class="event-title">{{ event.title }}</view>
              <view v-if="event.content" class="event-content"><FHMentionText :text="event.content" /></view>

              <!-- Associated Entities tags -->
              <view v-if="event.relatedEntities && event.relatedEntities.length > 0" class="event-associates">
                <text class="assoc-lbl">关联对象：</text>
                <view class="assoc-tags">
                  <view v-for="ent in event.relatedEntities" :key="ent.id" class="assoc-tag" @click.stop="goToEntityDetail(ent)">
                    {{ typeIcons[ent.type] || '📋' }} {{ ent.name }}
                  </view>
                </view>
              </view>

              <view class="card-footer">
                <text>👤 {{ event.creator?.nickname || '未知' }} · {{ formatEventTime(event.date, event.createdAt) }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- System Activity Card (no swipe) -->
        <view
          v-else-if="event.category === 'system'"
          class="event-card system-card">
          <view class="system-inner">
            <view class="card-header">
              <text class="type-badge system">{{ systemTypeLabels[event.type] || '动态' }}</text>
              <text class="category-lbl system">🤖 家庭动态</text>
            </view>

            <view class="system-body">
              <text class="system-icon">{{ systemIcons[event.type] || '📋' }}</text>
              <view class="system-main">
                <view style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 6rpx; line-height: 1.5;">
                  <text style="font-size: 28rpx; font-weight: 700; color: #1a202c;">{{ event.operator || '家庭成员' }}</text>
                  <text style="font-size: 26rpx; color: #4a5568;">{{ renderEventAction(event) }}</text>
                </view>
                <text v-if="event.targetName" style="font-size: 22rpx; color: #64748b; margin-top: 4rpx; display: block;">关联对象：{{ event.targetName }}</text>
                <view v-if="event.content" class="event-content system"><FHMentionText :text="event.content" /></view>
              </view>
            </view>

            <!-- Resolved Associated Entity for System event -->
            <view v-if="event.relatedEntities && event.relatedEntities.length > 0" class="event-associates system">
              <text class="assoc-lbl">关联对象：</text>
              <view class="assoc-tags">
                <view v-for="ent in event.relatedEntities" :key="ent.id" class="assoc-tag" @click.stop="goToEntityDetail(ent)">
                  {{ typeIcons[ent.type] || '📋' }} {{ ent.name }}
                </view>
              </view>
            </view>

            <view class="card-footer">
              <text>📅 {{ formatEventTime(event.date, event.createdAt) }}</text>
              <text class="readonly-hint">系统自动记录</text>
            </view>
          </view>
        </view>

      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../../../utils/api';
import FHMentionText from '../../../components/FHMentionText.vue';

const props = defineProps({
  members: { type: Array, default: () => [] }
});

const emit = defineEmits(['refresh']);

// Event template mapping for system cards
const EVENT_TEMPLATES: Record<string, string> = {
  consumption: '记录了一笔 {attributes.amount} 元的 {attributes.category}费',
  expense: '记录了一笔 {attributes.amount} 元的 {attributes.expenseType}费',
  task_created: '新增了一项待办：{attributes.taskName}',
  task_completed: '完成了一项待办：{attributes.taskName}',
  asset_change: '更新了资产 {attributes.assetName}',
  refuel: '添加了加油/充电记录',
  vehicle_log: '添加了车辆日志',
};

function renderEventAction(event: any): string {
  const template = EVENT_TEMPLATES[event.type] || '添加了一条新记录';
  return template.replace(/\{(\w+(?:\.\w+)*)\}/g, (_: string, path: string) => {
    const parts = path.split('.');
    let val: any = event;
    for (const p of parts) val = val?.[p];
    return val ?? '未知';
  });
}

function formatEventTime(date: string, createdAt: string): string {
  if (createdAt && createdAt !== "CURRENT_TIMESTAMP") {
    try {
      let cleanStr = createdAt;
      if (cleanStr.includes(' ') && !cleanStr.includes('T')) {
        cleanStr = cleanStr.replace(' ', 'T');
      }
      let d = new Date(cleanStr);
      if (isNaN(d.getTime())) {
        d = new Date(createdAt.replace(/-/g, '/'));
      }
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const h = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${day} ${h}:${min}`;
      }
    } catch { /* fall through */ }
  }
  return date || '';
}

// Data states
const manualLogs = ref<any[]>([]);
const timelineEvents = ref<any[]>([]);
const entities = ref<any[]>([]);

// Dropdown filter states
const showTypeDropdown = ref(false);
const showAssocDropdown = ref(false);

const selectedType = ref('all'); // 'all' | 'manual' | 'system'
const selectedEntityIds = ref<number[]>([]);

const typeOptions = [
  { value: 'all', label: '全部展示' },
  { value: 'manual', label: '生活记事' },
  { value: 'system', label: '家庭动态' }
];

const selectedTypeLabel = computed(() => {
  const opt = typeOptions.find(o => o.value === selectedType.value);
  return opt ? opt.label : '全部展示';
});

const selectedAssocLabel = computed(() => {
  if (selectedEntityIds.value.length === 0) return '全部展示';
  if (selectedEntityIds.value.length === 1) {
    const ent = entities.value.find(e => e.id === selectedEntityIds.value[0]);
    return ent ? ent.name : '全部展示';
  }
  return `已选 ${selectedEntityIds.value.length} 项`;
});

// Icon and type mappings
const typeLabels: Record<string, string> = { general: '日常', milestone: '里程碑', event: '事件', memory: '回忆' };
const typeIcons: Record<string, string> = { person: '👤', vehicle: '🚗', house: '🏠', pet: '🐾', account: '💰', device: '📱', other: '📋' };
const entityTypeLabels: Record<string, string> = { person: '成员', vehicle: '车辆', house: '房产', pet: '宠物', account: '账户', device: '设备', other: '其他' };

const systemTypeLabels: Record<string, string> = {
  consumption: '消费',
  task_created: '待办新增',
  task_completed: '待办完成',
  asset_change: '资产变更',
  refuel: '加油充电',
  expense: '车辆费用',
  vehicle_log: '车辆日志'
};
const systemIcons: Record<string, string> = {
  consumption: '💰',
  task_created: '📝',
  task_completed: '✅',
  asset_change: '💎',
  refuel: '⛽',
  expense: '💵',
  vehicle_log: '🔧'
};

// Toggle dropdown triggers
function toggleTypeDropdown() {
  showTypeDropdown.value = !showTypeDropdown.value;
  showAssocDropdown.value = false;
}

function toggleAssocDropdown() {
  showAssocDropdown.value = !showAssocDropdown.value;
  showTypeDropdown.value = false;
}

function closeDropdowns() {
  showTypeDropdown.value = false;
  showAssocDropdown.value = false;
}

function selectType(val: string) {
  selectedType.value = val;
  showTypeDropdown.value = false;
}

// Entity multi-select logic — use new array assignment for guaranteed reactivity
function toggleSelectEntity(id: number) {
  const current = selectedEntityIds.value;
  if (current.includes(id)) {
    selectedEntityIds.value = current.filter(i => i !== id);
  } else {
    selectedEntityIds.value = [...current, id];
  }
}

function toggleSelectAllEntities() {
  selectedEntityIds.value = [];
}

function clearAssocFilters() {
  selectedEntityIds.value = [];
}

// Load backend data
async function loadManualLogs() {
  try {
    const res = await api.getFamilyLogs(undefined, undefined, 1, 100);
    if (res.code === 200 && res.data) {
      manualLogs.value = res.data.items || res.data || [];
    }
  } catch (e) {
    uni.showToast({ title: '生活记事加载失败', icon: 'none' });
  }
}

async function loadTimeline() {
  try {
    const res = await api.getEventTimeline({ page: 1, size: 100 });
    if (res.code === 200 && res.data) {
      timelineEvents.value = res.data.items || res.data || [];
    }
  } catch (e) {
    uni.showToast({ title: '家庭动态加载失败', icon: 'none' });
  }
}

async function loadEntities() {
  try {
    const res = await api.getEntities();
    if (res.code === 200 && res.data) {
      entities.value = res.data.items || res.data || [];
    }
  } catch (e) {
    console.error('加载关联对象失败', e);
  }
}

async function refreshAll() {
  uni.showLoading({ title: '刷新中...' });
  await Promise.all([loadManualLogs(), loadTimeline(), loadEntities()]);
  uni.hideLoading();
}

// Swipe-to-delete state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

function onTouchStart(e: any, item: any) {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  if (swipedItem && swipedItem !== item) {
    swipedItem._swipeX = 0;
  }
}

function onTouchMove(e: any, item: any) {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  if (Math.abs(dx) < Math.abs(dy)) return;
  if (dx < -30) {
    item._swipeX = -160;
    swipedItem = item;
  } else if (dx > 30) {
    item._swipeX = 0;
    if (swipedItem === item) swipedItem = null;
  }
}

function onTouchEnd(item: any) {
  if ((item._swipeX || 0) > -80) {
    item._swipeX = 0;
  } else {
    item._swipeX = -160;
  }
}

function onSwipeDelete(event: any) {
  event._swipeX = 0;
  if (swipedItem === event) swipedItem = null;
  handleLongPress(event);
}

// Combine and sort events
const allEvents = computed(() => {
  const list: any[] = [];

  // Map manual logs (生活记事)
  manualLogs.value.forEach((l: any) => {
    list.push({
      id: `manual_${l.id}`,
      originalId: l.id,
      category: 'manual',
      title: l.title,
      content: l.content,
      date: l.logDate,
      type: l.logType,
      relatedEntities: l.relatedEntities || [],
      entityId: l.entity?.id || l.entityId,
      creator: l.creator || l.user,
      createdAt: l.createdAt,
      _swipeX: 0,
    });
  });

  // Map timeline events (家庭动态), excluding type: 'log'
  timelineEvents.value.forEach((item: any) => {
    if (item.type === 'log') return;

    // Resolve entity info if present
    const relatedEntities: any[] = [];
    if (item.entityId) {
      const ent = entities.value.find(e => e.id === item.entityId);
      if (ent) {
        relatedEntities.push(ent);
      }
    }

    list.push({
      id: `system_${item.id}`,
      originalId: item.id,
      category: 'system',
      title: item.title,
      content: item.content,
      date: item.date,
      type: item.type,
      relatedEntities,
      entityId: item.entityId,
      creator: null,
      createdAt: item.createdAt,
      userId: item.userId,
      operator: item.operator || item.metadata?.creatorName || '家庭成员',
      targetName: item.targetName || item.metadata?.entityName || null,
      targetType: item.targetType || null,
      attributes: item.attributes || {},
    });
  });

  // Sort by date desc, then by createdAt desc
  list.sort((a, b) => {
    const dateCompare = b.date.localeCompare(a.date);
    if (dateCompare !== 0) return dateCompare;
    const timeA = a.createdAt || '';
    const timeB = b.createdAt || '';
    return timeB.localeCompare(timeA);
  });

  return list;
});

// Apply local filters in memory
const filteredEvents = computed(() => {
  let list = allEvents.value;

  // 1. 类型筛选 (Type Filter)
  if (selectedType.value === 'manual') {
    list = list.filter(e => e.category === 'manual');
  } else if (selectedType.value === 'system') {
    list = list.filter(e => e.category === 'system');
  }

  // 2. 关联筛选 (Entity Filter - Multi-select)
  if (selectedEntityIds.value.length > 0) {
    list = list.filter(e => {
      // Direct entityId match
      if (e.entityId && selectedEntityIds.value.includes(e.entityId)) {
        return true;
      }
      // Related entities match
      if (e.relatedEntities && e.relatedEntities.some((re: any) => selectedEntityIds.value.includes(re.id))) {
        return true;
      }
      // Synced person entity matches creator (userId)
      if (e.creator && e.creator.id) {
        const matchingPerson = entities.value.find(ent => ent.type === 'person' && ent.ownerId === e.creator.id);
        if (matchingPerson && selectedEntityIds.value.includes(matchingPerson.id)) {
          return true;
        }
      }
      if (e.userId) {
        const matchingPerson = entities.value.find(ent => ent.type === 'person' && ent.ownerId === e.userId);
        if (matchingPerson && selectedEntityIds.value.includes(matchingPerson.id)) {
          return true;
        }
      }
      return false;
    });
  }

  return list;
});

// Delete manual log
function handleLongPress(event: any) {
  if (event.category !== 'manual') return; // Read-only system events

  uni.showModal({
    title: '确认删除事件',
    content: `确定要删除生活记事 [${event.title}] 吗？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamilyLog(event.originalId);
          if (r.code === 200) {
            uni.showToast({ title: '删除成功', icon: 'success' });
            loadManualLogs();
            emit('refresh');
          }
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
}

function goToEntityDetail(ent: any) {
  uni.navigateTo({
    url: `/pages/entity/detail?id=${ent.id}`
  });
}

onMounted(() => {
  refreshAll();
});
</script>

<style scoped>
/* Filters Row */
.filter-row {
  display: flex;
  gap: 16rpx;
  margin-bottom: 28rpx;
  z-index: 102;
  position: relative;
}

.dropdown-container {
  position: relative;
  flex: 1;
}

.dropdown-trigger {
  height: 80rpx;
  border: 1.5px solid #e5e5e5;
  border-radius: 18rpx;
  background: #ffffff;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 26rpx;
  color: #000;
  cursor: pointer;
  transition: all 0.2s ease;
  box-sizing: border-box;
}

.dropdown-trigger:active {
  background: #f9fafb;
  border-color: #1fbe6b;
}

.dropdown-label {
  color: #5f6368;
  font-weight: 500;
}

.dropdown-value {
  flex: 1;
  font-weight: 600;
  color: #1fbe6b;
  text-align: left;
  margin-left: 6rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  margin-top: 8rpx;
  background: #ffffff;
  border: 1.5px solid #e5e5e5;
  border-radius: 18rpx;
  box-shadow: 0 10rpx 30rpx rgba(0,0,0,0.08);
  z-index: 105;
  max-height: 480rpx;
  overflow-y: auto;
  padding: 8rpx 0;
  box-sizing: border-box;
}

.dropdown-menu.wide {
  min-width: 310rpx;
  right: 0;
}

.dropdown-item {
  padding: 22rpx 24rpx;
  font-size: 26rpx;
  color: #374151;
  cursor: pointer;
  transition: background 0.15s;
  display: flex;
  align-items: center;
  gap: 12rpx;
  box-sizing: border-box;
}

.dropdown-item:active {
  background: #f3f4f6;
}

.dropdown-item.active {
  color: #1fbe6b;
  font-weight: 600;
  background: #eefcf3;
}

.checkbox-item {
  justify-content: flex-start;
}

.custom-check {
  width: 32rpx;
  height: 32rpx;
  border: 3rpx solid #d1d5db;
  border-radius: 8rpx;
  margin-right: 12rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}
.custom-check.checked {
  background: #1fbe6b;
  border-color: #1fbe6b;
}
.custom-check.checked::after {
  content: '✓';
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
}

.dropdown-actions {
  display: flex;
  padding: 16rpx 20rpx;
  border-top: 1rpx solid #f3f4f6;
  gap: 12rpx;
  background: #fafafa;
  position: sticky;
  bottom: 0;
  z-index: 106;
}

.dropdown-btn-clear {
  flex: 1;
  height: 60rpx;
  font-size: 22rpx;
  font-weight: 500;
  color: #5f6368;
  background: #ffffff;
  border: 1rpx solid #d1d5db;
  border-radius: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  line-height: normal;
}
.dropdown-btn-clear::after {
  border: none;
}

.dropdown-btn-ok {
  flex: 1.5;
  height: 60rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: #ffffff;
  background: #1fbe6b;
  border: none;
  border-radius: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  line-height: normal;
  box-shadow: 0 2rpx 8rpx rgba(31,190,107,0.15);
}
.dropdown-btn-ok::after {
  border: none;
}

.dropdown-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 101;
  background: transparent;
}

/* Event List & Cards */
.events-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  padding-bottom: 60rpx;
}

.event-card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
  border: 1rpx solid #e5e5e5;
  box-shadow: 0 4rpx 16rpx rgba(0,0,0,0.01);
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  transition: transform 0.15s ease;
}

.event-card.system-card {
  border-left: 6rpx solid #3b82f6; /* blue accent for automatic Timeline */
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.type-badge {
  display: inline-block;
  padding: 4rpx 16rpx;
  border-radius: 12rpx;
  font-size: 20rpx;
  font-weight: 600;
}
.type-badge.milestone { background: #e8f5e9; color: #2e7d32; }
.type-badge.event { background: #fff3e0; color: #e65100; }
.type-badge.memory { background: #e3f2fd; color: #1565c0; }
.type-badge.general { background: #f3e5f5; color: #6a1b9a; }
.type-badge.system { background: #eff6ff; color: #1d4ed8; }

.category-lbl {
  font-size: 22rpx;
  font-weight: 500;
}
.category-lbl.manual { color: #1fbe6b; }
.category-lbl.system { color: #3b82f6; }

.event-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #1a202c;
  line-height: 1.4;
  margin-bottom: 8rpx;
}
.event-title.system {
  margin-bottom: 4rpx;
}

.event-content {
  font-size: 26rpx;
  color: #4a5568;
  line-height: 1.5;
  margin-bottom: 16rpx;
}
.event-content.system {
  margin-bottom: 0;
  font-size: 25rpx;
  color: #64748b;
}

/* System event inner design */
.system-inner {
  display: flex;
  flex-direction: column;
}
.system-body {
  display: flex;
  gap: 16rpx;
  align-items: flex-start;
  margin-bottom: 12rpx;
}
.system-icon {
  font-size: 52rpx;
  flex-shrink: 0;
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #f0f9f4 0%, #e8f5ef 100%);
  border-radius: 50%;
}
.system-main {
  flex: 1;
}

/* Associated entities tags */
.event-associates {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 12rpx;
  margin-bottom: 16rpx;
  flex-wrap: wrap;
}
.event-associates.system {
  margin-top: 8rpx;
}
.assoc-lbl {
  font-size: 22rpx;
  color: #8f9499;
  font-weight: 600;
}
.assoc-tags {
  display: flex;
  gap: 10rpx;
  flex-wrap: wrap;
}
.assoc-tag {
  font-size: 20rpx;
  background: #f3f4f6;
  color: #4b5563;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-weight: 600;
}

.card-footer {
  font-size: 22rpx;
  color: #9ca3af;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1rpx solid #f3f4f6;
  padding-top: 14rpx;
}
.readonly-hint {
  color: #9ca3af;
  font-size: 20rpx;
}

/* Swipe-to-delete */
.record-card-wrap {
  position: relative;
  overflow: hidden;
  border-radius: 24rpx;
  margin-bottom: 24rpx;
}

.swipe-actions {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  display: flex;
  z-index: 0;
}

.swipe-btn {
  width: 80rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 20rpx;
  font-weight: 500;
  color: #fff;
  gap: 4rpx;
}

.swipe-btn.delete {
  background: #ea5b5b;
  border-radius: 0 24rpx 24rpx 0;
}
</style>
