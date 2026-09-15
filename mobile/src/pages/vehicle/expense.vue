<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" :show-add="true" add-label="添加费用" @add="openAddForm" />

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
            <view>
              <text class="chart-title">费用构成</text>
              <text class="chart-subtitle">近 6 个月</text>
            </view>
            <view style="text-align:right">
              <text class="chart-big-val">¥{{ totalExpenseAmount }}</text>
              <text class="chart-subtitle">累计总支出</text>
            </view>
          </view>
          <view class="chart-container">
            <FHChart type="ring" :categories="pieChartCats" :series="pieChartSeries" :height="200" :colors="pieChartColors" />
          </view>
          <view class="pie-legend">
            <view v-for="item in pieChartData" :key="item.name" class="legend-item">
              <view class="legend-dot" :style="{ background: item.color }"></view>
              <text class="legend-label">{{ item.name }}</text>
              <text class="legend-val">¥{{ item.value.toLocaleString() }}<text class="legend-pct">{{ item.percent }}%</text></text>
            </view>
          </view>
        </view>

        <!-- Filter Toolbar -->
        <view class="toolbar">
          <view class="toolbar-left">
            <view :class="['tool-btn', { active: filterType !== 'all' }]" @click="toggleFilterPanel">
              <text>筛选</text>
            </view>
            <view :class="['tool-btn', { active: sortField !== 'date' || sortDir !== 'desc' }]" @click="toggleSortPanel">
              <text>排序</text>
            </view>
          </view>
          <text class="toolbar-count">{{ filteredRecords.length }} 条记录</text>
        </view>

        <!-- Filter Panel -->
        <view :class="['filter-panel', { show: showFilter }]">
          <view class="filter-row">
            <text class="filter-label">费用类型</text>
            <view class="filter-chips">
              <text :class="['filter-chip', { active: filterType === 'all' }]" @click="filterType = 'all'">全部</text>
              <text :class="['filter-chip', { active: filterType === 'maintenance' }]" @click="filterType = 'maintenance'">🔧 保养维修</text>
              <text :class="['filter-chip', { active: filterType === 'insurance' }]" @click="filterType = 'insurance'">🛡️ 保险</text>
              <text :class="['filter-chip', { active: filterType === 'parking' }]" @click="filterType = 'parking'">🅿️ 停车</text>
              <text :class="['filter-chip', { active: filterType === 'toll' }]" @click="filterType = 'toll'">🛣️ 过路费</text>
              <text :class="['filter-chip', { active: filterType === 'fine' }]" @click="filterType = 'fine'">⚠️ 罚款</text>
              <text :class="['filter-chip', { active: filterType === 'other' }]" @click="filterType = 'other'">📦 其他</text>
            </view>
          </view>
          <view class="filter-row">
            <text class="filter-label">时间范围</text>
            <view class="filter-chips">
              <text :class="['filter-chip', { active: filterTime === 'all' }]" @click="filterTime = 'all'">全部</text>
              <text :class="['filter-chip', { active: filterTime === 'week' }]" @click="filterTime = 'week'">近一周</text>
              <text :class="['filter-chip', { active: filterTime === 'month' }]" @click="filterTime = 'month'">近一月</text>
              <text :class="['filter-chip', { active: filterTime === 'quarter' }]" @click="filterTime = 'quarter'">近三月</text>
            </view>
          </view>
          <view class="filter-row">
            <text class="filter-label">金额范围</text>
            <view class="filter-chips">
              <text :class="['filter-chip', { active: filterAmount === 'all' }]" @click="filterAmount = 'all'">全部</text>
              <text :class="['filter-chip', { active: filterAmount === 'small' }]" @click="filterAmount = 'small'">¥0–100</text>
              <text :class="['filter-chip', { active: filterAmount === 'medium' }]" @click="filterAmount = 'medium'">¥100–500</text>
              <text :class="['filter-chip', { active: filterAmount === 'large' }]" @click="filterAmount = 'large'">¥500+</text>
            </view>
          </view>
          <view class="filter-actions">
            <view class="filter-btn-reset" @click="resetFilters">重置</view>
            <view class="filter-btn-apply" @click="applyFilters">确定</view>
          </view>
        </view>

        <!-- Sort Panel -->
        <view :class="['sort-panel', { show: showSort }]">
          <view :class="['sort-option', { active: sortField === 'date' && sortDir === 'desc' }]" @click="setSort('date', 'desc')">
            <text>日期 · 最新优先</text><text class="sort-check">✓</text>
          </view>
          <view :class="['sort-option', { active: sortField === 'date' && sortDir === 'asc' }]" @click="setSort('date', 'asc')">
            <text>日期 · 最早优先</text><text class="sort-check">✓</text>
          </view>
          <view :class="['sort-option', { active: sortField === 'amount' && sortDir === 'desc' }]" @click="setSort('amount', 'desc')">
            <text>金额 · 从高到低</text><text class="sort-check">✓</text>
          </view>
          <view :class="['sort-option', { active: sortField === 'amount' && sortDir === 'asc' }]" @click="setSort('amount', 'asc')">
            <text>金额 · 从低到高</text><text class="sort-check">✓</text>
          </view>
        </view>

        <!-- Record List -->
        <view v-if="filteredRecords.length === 0" class="empty-state">
          <text class="empty-icon">💰</text>
          <text class="empty-text">暂无费用记录</text>
        </view>

        <view v-for="item in filteredRecords" :key="item.id" class="record-card-wrap">
          <view class="record-card" :style="{ transform: `translateX(${item._swipeX || 0}rpx)` }"
            @touchstart="onTouchStart($event, item)" @touchmove="onTouchMove($event, item)" @touchend="onTouchEnd(item)">
            <view :class="['record-icon', getExpenseIconClass(item.expenseType)]">
              <text>{{ getExpenseEmoji(item.expenseType) }}</text>
            </view>
            <view class="record-info" @click="openEditForm(item)">
              <text class="record-name">{{ item.title || getExpenseTypeLabel(item.expenseType) }}</text>
              <text class="record-detail">{{ item.expenseDate }}{{ item.mileage ? ` · ${item.mileage}km` : '' }}{{ (item.note || item.description) ? ` · ${item.note || item.description}` : '' }}</text>
            </view>
            <view class="record-right" @click="openEditForm(item)">
              <text class="record-amount">¥{{ item.amount }}</text>
              <text class="record-type-tag">{{ getExpenseTypeLabel(item.expenseType) }}</text>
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
      :title="editingId ? '编辑费用' : '新增费用'"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">费用类型</text>
        <FHPickerGrid
          :options="[
            { value: 'maintenance', label: '保养维修', emoji: '🔧' },
            { value: 'insurance', label: '保险', emoji: '🛡️' },
            { value: 'parking', label: '停车', emoji: '🅿️' },
            { value: 'toll', label: '过路费', emoji: '🛣️' },
            { value: 'wash', label: '洗车', emoji: '🧹' },
            { value: 'fine', label: '罚款', emoji: '⚠️' },
            { value: 'tax', label: '税费', emoji: '📋' },
            { value: 'other', label: '其他', emoji: '📦' }
          ]"
          v-model="form.expenseType"
          :cols="2"
        />
      </view>
      <view class="form-row">
        <view class="form-group">
          <text class="form-label">日期</text>
          <FHWheelDatePicker v-model="form.expenseDate" placeholder="选择日期" />
        </view>
        <view class="form-group">
          <text class="form-label">金额 (元)</text>
          <input class="form-input" type="digit" v-model="form.amount" placeholder="费用金额" />
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">费用说明</text>
        <input class="form-input" v-model="form.title" placeholder="简要说明" />
      </view>
      <view class="form-group">
        <text class="form-label">🏷️ 关联实体</text>
        <FHEntitySelector v-model="form.entityIds" />
      </view>
      <view class="form-group">
        <text class="form-label">备注</text>
        <FHMentionTextarea v-model="form.note" placeholder="输入@符号可以插入实体" />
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

// Filter & Sort state
const showFilter = ref(false);
const showSort = ref(false);
const filterType = ref('all');
const filterTime = ref('all');
const filterAmount = ref('all');
const sortField = ref('date');
const sortDir = ref('desc');

// Form state
const showForm = ref(false);
const editingId = ref<number | null>(null);
const form = ref<any>({
  expenseType: 'maintenance',
  expenseDate: '',
  amount: '',
  title: '',
  note: '',
  entityIds: [],
});
const formTypeIndex = ref(0);
const formTypeOptions = [
  { value: 'maintenance', label: '🔧 保养维修' },
  { value: 'insurance', label: '🛡️ 保险' },
  { value: 'tax', label: '📋 税费' },
  { value: 'parking', label: '🅿️ 停车' },
  { value: 'toll', label: '🛣️ 过路费' },
  { value: 'wash', label: '🧹 洗车' },
  { value: 'fine', label: '⚠️ 罚款' },
  { value: 'other', label: '📦 其他' },
];

// Swipe state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

const TYPE_MAP: Record<string, { emoji: string; label: string; color: string; iconClass: string }> = {
  maintenance: { emoji: '🔧', label: '保养维修', color: '#4c8df6', iconClass: 'maintain' },
  insurance:   { emoji: '🛡️', label: '保险', color: '#f5b942', iconClass: 'insurance' },
  tax:         { emoji: '📋', label: '税费', color: '#ec4899', iconClass: 'tax' },
  parking:     { emoji: '🅿️', label: '停车', color: '#8b5cf6', iconClass: 'parking' },
  toll:        { emoji: '🛣️', label: '过路费', color: '#06b6d4', iconClass: 'toll' },
  wash:        { emoji: '🧹', label: '洗车', color: '#f97316', iconClass: 'wash' },
  fine:        { emoji: '⚠️', label: '罚款', color: '#ea5b5b', iconClass: 'fine' },
  other:       { emoji: '📦', label: '其他', color: '#6b6b6b', iconClass: 'other' },
};

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''}${v.series || ''} (${v.plate || '未上牌'})`
  }));
});

function getExpenseTypeLabel(type: string): string {
  return TYPE_MAP[type]?.label || '其他';
}

function getExpenseEmoji(type: string): string {
  return TYPE_MAP[type]?.emoji || '📦';
}

function getExpenseIconClass(type: string): string {
  return TYPE_MAP[type]?.iconClass || 'other';
}

// Pie Chart
const pieChartData = computed(() => {
  const map: Record<string, number> = {};
  const today = new Date();
  const thresholdDate = new Date(today.getFullYear(), today.getMonth() - 5, 1);
  const thresholdStr = `${thresholdDate.getFullYear()}-${String(thresholdDate.getMonth() + 1).padStart(2, '0')}-01`;

  records.value.forEach((r: any) => {
    if (r.expenseDate && r.expenseDate >= thresholdStr) {
      const type = r.expenseType || 'other';
      const label = TYPE_MAP[type]?.label || '其他';
      map[label] = (map[label] || 0) + (parseFloat(r.amount) || 0);
    }
  });

  return Object.entries(map).map(([name, value]) => {
    const type = Object.entries(TYPE_MAP).find(([, v]) => v.label === name);
    return {
      name,
      value: Math.round(value),
      color: type ? type[1].color : '#6b6b6b',
      percent: 0,
    };
  }).sort((a, b) => b.value - a.value);
});

const totalExpenseAmount = computed(() => {
  return pieChartData.value.reduce((sum, d) => sum + d.value, 0);
});

const pieChartCats = computed(() => pieChartData.value.map(d => d.name));
const pieChartColors = computed(() => pieChartData.value.map(d => d.color));
const pieChartSeries = computed(() => {
  if (pieChartData.value.length === 0) return [];
  return pieChartData.value.map(d => ({
    name: d.name,
    data: [d.value]
  }));
});

// Filtered & Sorted records
const filteredRecords = computed(() => {
  let list = [...records.value];

  if (filterType.value !== 'all') {
    list = list.filter((r: any) => r.expenseType === filterType.value);
  }

  if (filterTime.value !== 'all') {
    const now = new Date();
    const ms: Record<string, number> = { week: 7, month: 30, quarter: 90 };
    const cutoff = new Date(now.getTime() - (ms[filterTime.value] || 9999) * 86400000);
    list = list.filter((r: any) => new Date(r.expenseDate?.replace(/-/g, '/')) >= cutoff);
  }

  if (filterAmount.value !== 'all') {
    if (filterAmount.value === 'small') list = list.filter((r: any) => parseFloat(r.amount) <= 100);
    else if (filterAmount.value === 'medium') list = list.filter((r: any) => { const a = parseFloat(r.amount); return a > 100 && a <= 500; });
    else if (filterAmount.value === 'large') list = list.filter((r: any) => parseFloat(r.amount) > 500);
  }

  list.sort((a: any, b: any) => {
    let va: any, vb: any;
    if (sortField.value === 'date') { va = a.expenseDate; vb = b.expenseDate; }
    else if (sortField.value === 'amount') { va = parseFloat(a.amount) || 0; vb = parseFloat(b.amount) || 0; }
    if (va < vb) return sortDir.value === 'asc' ? -1 : 1;
    if (va > vb) return sortDir.value === 'asc' ? 1 : -1;
    return 0;
  });

  return list;
});

function toggleFilterPanel() {
  showFilter.value = !showFilter.value;
  showSort.value = false;
}

function toggleSortPanel() {
  showSort.value = !showSort.value;
  showFilter.value = false;
}

function resetFilters() {
  filterType.value = 'all';
  filterTime.value = 'all';
  filterAmount.value = 'all';
}

function applyFilters() {
  showFilter.value = false;
  uni.showToast({ title: '筛选已应用', icon: 'none' });
}

function setSort(field: string, dir: string) {
  sortField.value = field;
  sortDir.value = dir;
  showSort.value = false;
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
    expenseType: 'maintenance',
    expenseDate: new Date().toISOString().split('T')[0],
    amount: '',
    title: '',
    note: '',
    entityIds: [],
  };
  formTypeIndex.value = 0;
  showForm.value = true;
}

function openEditForm(item: any) {
  editingId.value = item.id;
  form.value = {
    expenseType: item.expenseType || 'other',
    expenseDate: item.expenseDate || '',
    amount: item.amount || '',
    title: item.title || '',
    note: item.note ?? item.description ?? item.remark ?? '',
    entityIds: item.entityIds || [],
  };
  const idx = formTypeOptions.findIndex(o => o.value === item.expenseType);
  formTypeIndex.value = idx >= 0 ? idx : formTypeOptions.length - 1;
  showForm.value = true;
}

function onFormTypeChange(e: any) {
  formTypeIndex.value = e.detail.value;
  form.value.expenseType = formTypeOptions[formTypeIndex.value].value;
}

function onFormDateChange(e: any) {
  form.value.expenseDate = e.detail.value;
}

function onOverlayClick(e: any) {
  if (e.target === e.currentTarget) {
    showForm.value = false;
  }
}

async function submitForm() {
  if (!form.value.expenseDate) return uni.showToast({ title: '请选择日期', icon: 'none' });
  if (!form.value.amount) return uni.showToast({ title: '请输入金额', icon: 'none' });

  const data = {
    expenseType: form.value.expenseType,
    expenseDate: form.value.expenseDate,
    amount: Number(form.value.amount),
    title: form.value.title || undefined,
    description: form.value.note || undefined,
    note: form.value.note || undefined,
    remark: form.value.note || undefined,
    entityIds: form.value.entityIds,
  };

  try {
    if (editingId.value) {
      const res = await api.updateVehicleExpense(vehicleId.value!, editingId.value, data);
      if (res.code === 200) {
        uni.showToast({ title: '更新成功', icon: 'success' });
      } else {
        uni.showToast({ title: res.msg || '更新失败', icon: 'none' });
        return;
      }
    } else {
      const res = await api.createVehicleExpense(vehicleId.value!, data);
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
    const res = await api.getVehicleExpenses(vehicleId.value);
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
  return `确定删除 ${deletingItem.value.expenseDate} 的费用记录 (¥${deletingItem.value.amount})？`;
});

function deleteItem(item: any) {
  item._swipeX = 0;
  deletingItem.value = item;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingItem.value) return;
  try {
    await api.deleteVehicleExpense(vehicleId.value!, deletingItem.value.id);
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
.chart-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20rpx; }
.chart-title { font-size: 30rpx; font-weight: 600; color: #000; }
.chart-subtitle { font-size: 24rpx; color: #8f9499; display: block; margin-top: 4rpx; }
.chart-big-val { font-size: 44rpx; font-weight: 700; color: #000; display: block; }
.chart-container { height: 400rpx; width: 100%; display: flex; justify-content: center; align-items: center; }

/* Pie Legend */
.pie-legend { margin-top: 24rpx; display: flex; flex-direction: column; gap: 16rpx; }
.legend-item { display: flex; align-items: center; gap: 16rpx; }
.legend-dot { width: 20rpx; height: 20rpx; border-radius: 6rpx; flex-shrink: 0; }
.legend-label { font-size: 24rpx; color: #5f6368; flex: 1; }
.legend-val { font-size: 26rpx; font-weight: 600; }
.legend-pct { font-size: 22rpx; color: #8f9499; margin-left: 4rpx; }

/* Toolbar */
.toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20rpx; }
.toolbar-left { display: flex; gap: 16rpx; }
.tool-btn { display: flex; align-items: center; gap: 8rpx; padding: 12rpx 24rpx; border-radius: 16rpx; border: 1rpx solid #e5e5e5; background: #fff; font-size: 24rpx; font-weight: 500; color: #5f6368; }
.tool-btn:active { background: #f6f7f8; }
.tool-btn.active { border-color: #1fbe6b; color: #1fbe6b; background: #f0faf4; }
.toolbar-count { font-size: 24rpx; color: #8f9499; }

/* Filter Panel */
.filter-panel { display: none; background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 28rpx; margin-bottom: 20rpx; }
.filter-panel.show { display: block; }
.filter-row { margin-bottom: 24rpx; }
.filter-row:last-of-type { margin-bottom: 0; }
.filter-label { font-size: 24rpx; color: #8f9499; margin-bottom: 12rpx; font-weight: 500; display: block; }
.filter-chips { display: flex; flex-wrap: wrap; gap: 12rpx; }
.filter-chip { padding: 10rpx 24rpx; border-radius: 28rpx; border: 1rpx solid #e5e5e5; font-size: 24rpx; background: #fff; color: #5f6368; }
.filter-chip.active { border-color: #1fbe6b; color: #1fbe6b; background: #f0faf4; font-weight: 500; }
.filter-actions { display: flex; gap: 16rpx; margin-top: 28rpx; }
.filter-btn-reset { flex: 1; padding: 20rpx; border-radius: 20rpx; font-size: 26rpx; font-weight: 600; text-align: center; background: #f6f7f8; color: #5f6368; }
.filter-btn-apply { flex: 1; padding: 20rpx; border-radius: 20rpx; font-size: 26rpx; font-weight: 600; text-align: center; background: #1fbe6b; color: #fff; }

/* Sort Panel */
.sort-panel { display: none; background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 16rpx; margin-bottom: 20rpx; }
.sort-panel.show { display: block; }
.sort-option { display: flex; align-items: center; justify-content: space-between; padding: 20rpx 24rpx; border-radius: 16rpx; font-size: 26rpx; color: #5f6368; }
.sort-option:active { background: #f6f7f8; }
.sort-option.active { color: #1fbe6b; font-weight: 600; }
.sort-check { font-size: 32rpx; color: #1fbe6b; visibility: hidden; }
.sort-option.active .sort-check { visibility: visible; }

/* Record Cards with Swipe */
.record-card-wrap { position: relative; margin-bottom: 16rpx; overflow: hidden; border-radius: 24rpx; }
.record-card { display: flex; align-items: center; gap: 24rpx; padding: 28rpx; background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; position: relative; z-index: 1; transition: transform 0.2s ease; }
.record-card:active { background: #f9fafb; }
.record-icon { width: 80rpx; height: 80rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 36rpx; flex-shrink: 0; }
.record-icon.maintain { background: #e3f2fd; }
.record-icon.insurance { background: #fff8e1; }
.record-icon.tax { background: #fce4ec; }
.record-icon.parking { background: #f3e5f5; }
.record-icon.toll { background: #e0f7fa; }
.record-icon.wash { background: #fff3e0; }
.record-icon.fine { background: #ffebee; }
.record-icon.other { background: #f5f5f5; }
.record-info { flex: 1; min-width: 0; }
.record-name { font-size: 28rpx; font-weight: 500; color: #000; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.record-detail { font-size: 24rpx; color: #8f9499; margin-top: 4rpx; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.record-right { text-align: right; flex-shrink: 0; }
.record-amount { font-size: 32rpx; font-weight: 600; color: #000; display: block; }
.record-type-tag { font-size: 22rpx; color: #8f9499; margin-top: 4rpx; display: block; }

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
.form-row { display: flex; gap: 20rpx; }
.modal-footer { padding: 16rpx 32rpx calc(16rpx + env(safe-area-inset-bottom)); display: flex; gap: 20rpx; border-top: 1rpx solid #f0f0f0; }
.modal-btn { flex: 1; padding: 28rpx; border-radius: 24rpx; font-size: 30rpx; font-weight: 600; text-align: center; }
.modal-btn.cancel { background: #f6f7f8; color: #5f6368; }
.modal-btn.confirm { background: #1fbe6b; color: #fff; }
</style>
