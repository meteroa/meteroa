<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" :show-add="true" add-label="添加日志" @add="openAddForm" />

    <!-- Content Scroll -->
    <scroll-view scroll-y class="content-scroll">
      <!-- 车辆选择器 -->
      <view class="vehicle-select-card" v-if="vehicleOptions.length > 0">
        <picker @change="onVehicleChange" :value="vehicleIndex" :range="vehicleOptions" range-key="label">
          <view class="picker-value">
            <text class="v-label">当前车辆：</text>
            <text class="v-name">{{ vehicleOptions[vehicleIndex]?.label }}</text>
            <tm-icon name="arrow-down-s-line" size="16" color="#666"></tm-icon>
          </view>
        </picker>
      </view>

      <view v-if="vehicleId">
        <!-- Pie Chart Card -->
        <view class="chart-card" v-if="pieChartData.length > 0">
          <view class="chart-header">
            <text class="chart-title">日志类型构成</text>
          </view>
          <view class="chart-container">
            <view class="pie-wrap">
              <FHChart type="ring" :categories="pieChartCats" :series="pieChartSeries" :height="200" :colors="pieChartColors" />
            </view>
          </view>
        </view>

        <!-- Filter Toolbar -->
        <view class="toolbar">
          <view class="toolbar-left">
            <view :class="['tool-btn', { active: currentFilter !== 'all' }]" @click="toggleFilterExpand">
              <text>筛选</text>
            </view>
            <view :class="['tool-btn', { active: sortAsc }]" @click="toggleSort">
              <text>排序</text>
            </view>
          </view>
          <text class="toolbar-count">{{ filteredRecords.length }} 条记录</text>
        </view>

        <!-- Collapsible Filter Chips -->
        <view v-if="filterExpanded" class="filter-chips-row">
          <text :class="['filter-chip', { active: currentFilter === 'all' }]" @click="currentFilter = 'all'">全部</text>
          <text :class="['filter-chip', { active: currentFilter === '保养' }]" @click="currentFilter = '保养'">保养</text>
          <text :class="['filter-chip', { active: currentFilter === '维修' }]" @click="currentFilter = '维修'">维修</text>
          <text :class="['filter-chip', { active: currentFilter === '保险' }]" @click="currentFilter = '保险'">保险</text>
          <text :class="['filter-chip', { active: currentFilter === '年检' }]" @click="currentFilter = '年检'">年检</text>
          <text :class="['filter-chip', { active: currentFilter === '违章' }]" @click="currentFilter = '违章'">违章</text>
          <text :class="['filter-chip', { active: currentFilter === '事故' }]" @click="currentFilter = '事故'">事故</text>
          <text :class="['filter-chip', { active: currentFilter === '其他' }]" @click="currentFilter = '其他'">其他</text>
        </view>

        <!-- Record List -->
        <view v-if="filteredRecords.length === 0" class="empty-state">
          <text class="empty-icon">📋</text>
          <text class="empty-text">暂无日志记录</text>
        </view>

        <view v-for="item in filteredRecords" :key="item.id" class="record-card-wrap">
          <view class="record-card" :style="{ transform: `translateX(${item._swipeX || 0}rpx)` }"
            @touchstart="onTouchStart($event, item)" @touchmove="onTouchMove($event, item)" @touchend="onTouchEnd(item)">
            <view class="record-top-row" @click="openEditForm(item)">
              <view class="record-name">
                <FHMentionText :text="item.title || item.content || '车辆日志'" />
              </view>
              <view class="record-tag" :style="{ background: getTypeColor(item.logType) + '20', color: getTypeColor(item.logType) }">
                {{ getLogTypeLabel(item.logType) }}
              </view>
            </view>
            <view class="record-bottom-row" @click="openEditForm(item)">
              <text class="record-meta">{{ item.logDate }}{{ (item.amount || item.meta?.fineAmount) ? ` · ¥${item.amount || item.meta?.fineAmount}` : '' }}</text>
            </view>
          </view>
          <view class="swipe-actions" v-if="item.userId === currentUserId">
            <view class="swipe-btn edit" @click="openEditForm(item)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              <text>编辑</text>
            </view>
            <view class="swipe-btn delete" @click="deleteItem(item)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              <text>删除</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height: 140rpx;"></view>
    </scroll-view>

    <!-- Bottom Sheet Form -->
    <FHInputModal
      v-model:visible="showForm"
      :title="editingId ? '编辑日志' : '新增日志'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">日志类型</text>
        <FHPickerGrid
          :options="[
            { value: 'maintenance_detail', label: '保养', emoji: '🛠️' },
            { value: 'repair', label: '维修', emoji: '🔩' },
            { value: 'insurance', label: '保险', emoji: '🛡️' },
            { value: 'inspection', label: '年检', emoji: '📋' },
            { value: 'violation', label: '违章', emoji: '⚠️' },
            { value: 'accident', label: '事故', emoji: '🚨' },
            { value: 'custom', label: '其他', emoji: '📦' }
          ]"
          v-model="form.logType"
          :cols="2"
        />
      </view>
      <view class="form-row">
        <view class="form-group">
          <text class="form-label">日期</text>
          <FHWheelDatePicker v-model="form.logDate" placeholder="选择日期" />
        </view>
        <view class="form-group">
          <text class="form-label">费用 (元, 可选)</text>
          <input class="form-input" type="digit" v-model="form.amount" placeholder="0" />
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">🏷️ 关联实体</text>
        <FHEntitySelector v-model="form.entityIds" />
      </view>
      <view class="form-group">
        <text class="form-label">内容描述</text>
        <FHMentionTextarea v-model="form.content" placeholder="输入@符号可以插入实体" />
      </view>
    </FHInputModal>

    <!-- Delete Confirmation Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      :title="deleteConfirmTitle"
      sub-title="删除后无法恢复"
      @confirm="confirmDelete"
    />

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import config from "../../config";
import FHHeader from "../../components/FHHeader.vue";
import FHChart from "../../components/FHChart.vue";
import FHTabbar from "../../components/FHTabbar.vue";
import FHInputModal from "../../components/FHInputModal.vue";
import FHPickerGrid from "../../components/FHPickerGrid.vue";
import FHDeleteModal from "../../components/FHDeleteModal.vue";
import FHWheelDatePicker from "../../components/FHWheelDatePicker.vue";
import FHMentionTextarea from "../../components/FHMentionTextarea.vue";
import FHMentionText from "../../components/FHMentionText.vue";
import FHEntitySelector from "../../components/FHEntitySelector.vue";

const vehicleId = ref<number | null>(null);
const currentUserId = ref<number | null>(null);

try {
  const userData = JSON.parse(uni.getStorageSync(config.userKey) || '{}');
  currentUserId.value = userData.id || null;
} catch (e) {
  currentUserId.value = null;
}
const vehicles = ref<any[]>([]);
const vehicleIndex = ref(0);
const records = ref<any[]>([]);

const currentFilter = ref('all');
const sortAsc = ref(false);
const filterExpanded = ref(false);

// Form state
const showForm = ref(false);
const editingId = ref<number | null>(null);
const form = ref<any>({
  logType: 'maintenance_detail',
  logDate: '',
  content: '',
  amount: '',
  entityIds: [],
});
const formTypeIndex = ref(0);
const formTypeOptions = [
  { value: 'maintenance_detail', label: '保养' },
  { value: 'repair', label: '维修' },
  { value: 'insurance', label: '保险' },
  { value: 'inspection', label: '年检' },
  { value: 'violation', label: '违章' },
  { value: 'accident', label: '事故' },
  { value: 'custom', label: '其他' },
];

// Swipe state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

const LOG_TYPE_COLORS: Record<string, string> = {
  '保养': '#1fbe6b', '维修': '#f39c12', '保险': '#3498db',
  '年检': '#9b59b6', '违章': '#e74c3c', '事故': '#e67e22', '其他': '#95a5a6'
};

const LOG_TYPE_LABELS: Record<string, string> = {
  maintenance_detail: '保养', violation: '违章', inspection: '年检',
  mileage_update: '里程', custom: '其他', repair: '维修',
  insurance: '保险', accident: '事故',
};

function getLogTypeLabel(type: string): string {
  return LOG_TYPE_LABELS[type] || type || '日志';
}

function getTypeColor(type: string): string {
  const label = getLogTypeLabel(type);
  return LOG_TYPE_COLORS[label] || '#95a5a6';
}

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''}${v.series || ''} (${v.plate || '未上牌'})`
  }));
});

// Pie Chart data from record types
const pieChartData = computed(() => {
  const map: Record<string, number> = {};
  records.value.forEach((r: any) => {
    const label = getLogTypeLabel(r.logType);
    map[label] = (map[label] || 0) + 1;
  });
  return Object.entries(map).map(([name, count]) => ({
    name,
    value: count,
    color: LOG_TYPE_COLORS[name] || '#95a5a6',
  })).sort((a, b) => b.value - a.value);
});

const pieChartCats = computed(() => pieChartData.value.map(d => d.name));
const pieChartColors = computed(() => pieChartData.value.map(d => d.color));
const pieChartSeries = computed(() => {
  if (pieChartData.value.length === 0) return [];
  return pieChartData.value.map(d => ({
    name: d.name,
    data: [d.value],
  }));
});

// Filtered & Sorted records
const filteredRecords = computed(() => {
  let list = currentFilter.value === 'all' ? [...records.value] : records.value.filter((r: any) => getLogTypeLabel(r.logType) === currentFilter.value);
  list.sort((a: any, b: any) => sortAsc.value ? a.logDate.localeCompare(b.logDate) : b.logDate.localeCompare(a.logDate));
  return list;
});

function toggleFilterExpand() {
  filterExpanded.value = !filterExpanded.value;
}

function toggleSort() {
  sortAsc.value = !sortAsc.value;
}

// Swipe gesture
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

// Form handlers
function openAddForm() {
  editingId.value = null;
  form.value = {
    logType: 'maintenance_detail',
    logDate: new Date().toISOString().split('T')[0],
    content: '',
    amount: '',
    entityIds: [],
  };
  formTypeIndex.value = 0;
  showForm.value = true;
}

function openEditForm(item: any) {
  editingId.value = item.id;
  const rawMeta = typeof item.meta === 'string' ? JSON.parse(item.meta || '{}') : (item.meta || {});
  form.value = {
    logType: item.logType || 'custom',
    logDate: item.logDate || '',
    content: item.content || item.title || '',
    amount: item.amount ?? rawMeta.fineAmount ?? '',
    entityIds: item.entityIds || [],
  };
  const idx = formTypeOptions.findIndex(o => o.value === item.logType);
  formTypeIndex.value = idx >= 0 ? idx : formTypeOptions.length - 1;
  showForm.value = true;
}

function onFormTypeChange(e: any) {
  formTypeIndex.value = e.detail.value;
  form.value.logType = formTypeOptions[formTypeIndex.value].value;
}

function onFormDateChange(e: any) {
  form.value.logDate = e.detail.value;
}

function onOverlayClick(e: any) {
  if (e.target === e.currentTarget) {
    showForm.value = false;
  }
}

async function submitForm() {
  if (!form.value.logDate) return uni.showToast({ title: '请选择日期', icon: 'none' });
  if (!form.value.content) return uni.showToast({ title: '请输入内容', icon: 'none' });

  const data: any = {
    logType: form.value.logType,
    logDate: form.value.logDate,
    content: form.value.content,
    title: form.value.content,
    entityIds: form.value.entityIds,
  };
  if (form.value.amount) {
    const numAmount = Number(form.value.amount);
    data.amount = numAmount;
    data.meta = { fineAmount: numAmount };
  }

  try {
    if (editingId.value) {
      const res = await api.updateVehicleLog(vehicleId.value!, editingId.value, data);
      if (res.code === 200) {
        uni.showToast({ title: '更新成功', icon: 'success' });
      } else {
        uni.showToast({ title: res.msg || '更新失败', icon: 'none' });
        return;
      }
    } else {
      const res = await api.createVehicleLog(vehicleId.value!, data);
      if (res.code === 200) {
        uni.showToast({ title: '添加成功', icon: 'success' });
      } else {
        uni.showToast({ title: res.msg || '添加失败', icon: 'none' });
        return;
      }
    }
    showForm.value = false;
    await loadData();
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  }
}

async function loadData() {
  if (!vehicleId.value) return;
  uni.showLoading({ title: "加载中..." });
  try {
    const res = await api.getVehicleLogs(vehicleId.value);
    if (res.code === 200 && res.data) {
      records.value = (res.data.items || res.data).map((r: any) => ({ ...r, _swipeX: 0 }));
    }
  } catch (e) {
    uni.showToast({ title: "加载失败", icon: "none" });
  } finally {
    uni.hideLoading();
  }
}

async function loadVehicles() {
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      vehicles.value = res.data;
      vehicleIndex.value = 0;
      vehicleId.value = res.data[0].id;
      await loadData();
    }
  } catch (e) {
    console.error(e);
  }
}

async function onVehicleChange(e: any) {
  vehicleIndex.value = e.detail.value;
  vehicleId.value = vehicles.value[vehicleIndex.value].id;
  await loadData();
}

const showDeleteModal = ref(false);
const deletingItem = ref<any>(null);
const deleteConfirmTitle = computed(() => {
  if (!deletingItem.value) return '确定删除这条记录吗？';
  return `确定删除日志记录「${deletingItem.value.title || deletingItem.value.logDate}」？`;
});

function deleteItem(item: any) {
  item._swipeX = 0;
  deletingItem.value = item;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingItem.value) return;
  try {
    await api.deleteVehicleLog(vehicleId.value!, deletingItem.value.id);
    uni.showToast({ title: '删除成功', icon: 'success' });
    showDeleteModal.value = false;
    await loadData();
  } catch (e) {
    uni.showToast({ title: '删除失败', icon: 'none' });
  }
}

onMounted(() => {
  loadVehicles();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

.vehicle-select-card { background: #fff; padding: 24rpx 32rpx; border-radius: 24rpx; margin-bottom: 24rpx; border: 1rpx solid #e5e5e5; }
.picker-value { display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; height: 50rpx; }
.v-label { color: #9ca3af; font-weight: 500; }
.v-name { color: #1f2937; font-weight: 600; flex: 1; margin-left: 12rpx; }

/* Chart Card */
.chart-card { background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 28rpx; margin-bottom: 24rpx; }
.chart-header { margin-bottom: 20rpx; }
.chart-title { font-size: 30rpx; font-weight: 600; color: #000; }
.chart-container { height: 400rpx; width: 100%; display: flex; justify-content: center; align-items: center; }
.pie-wrap { display: flex; align-items: center; gap: 24rpx; width: 100%; }

/* Toolbar */
.toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20rpx; }
.toolbar-left { display: flex; gap: 16rpx; }
.tool-btn { display: flex; align-items: center; gap: 8rpx; padding: 12rpx 24rpx; border-radius: 16rpx; border: 1rpx solid #e5e5e5; background: #fff; font-size: 24rpx; font-weight: 500; color: #5f6368; }
.tool-btn:active { background: #f6f7f8; }
.tool-btn.active { border-color: #1fbe6b; color: #1fbe6b; background: #f0faf4; }
.toolbar-count { font-size: 24rpx; color: #8f9499; }

/* Filter Chips Row - collapsible */
.filter-chips-row { display: flex; gap: 16rpx; padding-bottom: 20rpx; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
.filter-chips-row::-webkit-scrollbar { display: none; }
.filter-chip { flex-shrink: 0; padding: 12rpx 28rpx; border-radius: 32rpx; border: 1rpx solid #e5e5e5; background: #fff; font-size: 24rpx; color: #5f6368; font-weight: 500; }
.filter-chip:active { background: rgba(31, 190, 107, 0.05); }
.filter-chip.active { background: #1fbe6b; color: #fff; border-color: #1fbe6b; font-weight: 600; }

/* Record Cards with Swipe */
.record-card-wrap { position: relative; margin-bottom: 16rpx; overflow: hidden; border-radius: 24rpx; }
.record-card { background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 28rpx; position: relative; z-index: 1; transition: transform 0.2s ease; }
.record-card:active { background: #f9fafb; }
.record-top-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx; }
.record-name { font-size: 30rpx; font-weight: 500; color: #000; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.record-tag { font-size: 22rpx; padding: 4rpx 16rpx; border-radius: 20rpx; font-weight: 500; flex-shrink: 0; }
.record-bottom-row { display: flex; justify-content: space-between; align-items: center; }
.record-meta { font-size: 26rpx; color: #777; flex: 1; }

/* Swipe Actions */
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.edit { background: #4c8df6; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }

/* Empty State */
.empty-state { text-align: center; padding: 80rpx 0; }
.empty-icon { font-size: 80rpx; display: block; margin-bottom: 16rpx; }
.empty-text { font-size: 28rpx; color: #8f9499; }

/* Bottom Sheet Modal */
.modal-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 101; align-items: flex-end; justify-content: center; }
.modal-overlay.show { display: flex; }
.modal-sheet { background: #fff; border-radius: 40rpx 40rpx 0 0; width: 100%; max-height: 85vh; display: flex; flex-direction: column; animation: sheetUp .25s ease; }
@keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
.modal-handle { width: 72rpx; height: 8rpx; background: #e5e5e5; border-radius: 4rpx; margin: 20rpx auto 0; }
.modal-header { display: flex; justify-content: space-between; align-items: center; padding: 28rpx 32rpx 16rpx; }
.modal-title { font-size: 34rpx; font-weight: 700; color: #000; }
.modal-close { font-size: 36rpx; color: #8f9499; padding: 8rpx; }
.modal-body { padding: 0 32rpx 16rpx; flex: 1; overflow-y: auto; }
.form-group { margin-bottom: 28rpx; }
.form-label { font-size: 26rpx; color: #5f6368; font-weight: 500; margin-bottom: 12rpx; display: block; }
.form-input { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-input:focus { border-color: #1fbe6b; background: #fff; }
.form-picker { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-textarea { width: 100%; padding: 20rpx 24rpx; border: 1rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; min-height: 120rpx; resize: none; box-sizing: border-box; }
.modal-footer { padding: 16rpx 32rpx calc(16rpx + env(safe-area-inset-bottom)); display: flex; gap: 20rpx; border-top: 1rpx solid #f0f0f0; }
.modal-btn { flex: 1; padding: 28rpx; border-radius: 24rpx; font-size: 30rpx; font-weight: 600; text-align: center; }
.modal-btn.cancel { background: #f6f7f8; color: #5f6368; }
.modal-btn.confirm { background: #1fbe6b; color: #fff; }
</style>
