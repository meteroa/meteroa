<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" :show-add="true" add-label="添加记录" @add="openAddForm" />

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
        <!-- Trend Chart Card -->
        <view class="chart-card" v-if="hasStatsData">
          <view class="chart-header">
            <view>
              <text class="chart-title">能耗趋势</text>
              <text class="chart-subtitle">{{ isEV ? '近 6 个月 · kWh/100km' : '近 6 个月 · L/100km' }}</text>
            </view>
            <view style="text-align:right">
              <text class="chart-big-val" v-if="avgConsumption">{{ avgConsumption }}</text>
              <text class="chart-subtitle">平均能耗</text>
            </view>
          </view>
          <view class="chart-container">
            <FHChart type="line" :categories="lineChartCats" :series="lineChartSeries" :height="195" :colors="['#1fbe6b']" />
          </view>
        </view>

        <!-- Filter Toolbar -->
        <view class="toolbar">
          <view class="toolbar-left">
            <view :class="['tool-btn', { active: filterType !== 'all' }]" @click="toggleFilterPanel">
              <text>筛选</text>
              <tm-icon v-if="filterType !== 'all'" name="check-line" size="12" color="#1fbe6b"></tm-icon>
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
            <text class="filter-label">充能类型</text>
            <view class="filter-chips">
              <text :class="['filter-chip', { active: filterType === 'all' }]" @click="filterType = 'all'">全部</text>
              <text :class="['filter-chip', { active: filterType === 'fuel' }]" @click="filterType = 'fuel'">⛽ 加油</text>
              <text :class="['filter-chip', { active: filterType === 'elec' }]" @click="filterType = 'elec'">🔌 充电</text>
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
            <text class="filter-label">能耗状态</text>
            <view class="filter-chips">
              <text :class="['filter-chip', { active: filterStatus === 'all' }]" @click="filterStatus = 'all'">全部</text>
              <text :class="['filter-chip', { active: filterStatus === 'normal' }]" @click="filterStatus = 'normal'">正常</text>
              <text :class="['filter-chip', { active: filterStatus === 'high' }]" @click="filterStatus = 'high'">异常</text>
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
          <view :class="['sort-option', { active: sortField === 'consumption' && sortDir === 'asc' }]" @click="setSort('consumption', 'asc')">
            <text>能耗 · 从低到高</text><text class="sort-check">✓</text>
          </view>
        </view>

        <!-- Record List -->
        <view v-if="filteredRecords.length === 0" class="empty-state">
          <text class="empty-icon">⛽</text>
          <text class="empty-text">暂无充能记录</text>
        </view>

        <view v-for="item in filteredRecords" :key="item.id" class="record-card-wrap">
          <view class="record-card" :style="{ transform: `translateX(${item._swipeX || 0}rpx)` }"
            @touchstart="onTouchStart($event, item)" @touchmove="onTouchMove($event, item)" @touchend="onTouchEnd(item)">
            <view :class="['record-icon', isRecordEV(item) ? 'elec' : 'fuel']">
              <text>{{ isRecordEV(item) ? '🔌' : '⛽' }}</text>
            </view>
            <view class="record-info" @click="openEditForm(item)">
              <text class="record-name">{{ item.station || (isEV ? '未知充电站' : '未知加油站') }}</text>
              <text class="record-detail">{{ item.fuelDate }} · {{ item.fuelLabel || (isEV ? '充电' : '汽油') }} · {{ item.liters ?? item.volume ?? 0 }}{{ isRecordEV(item) ? 'kWh' : 'L' }}</text>
            </view>
            <view class="record-right" @click="openEditForm(item)">
              <text class="record-amount">¥{{ item.actualAmount }}</text>
              <text :class="['record-consumption', isConsumptionHigh(item) ? 'high' : 'normal']" v-if="item.consumption">
                {{ item.consumption }} {{ isEV ? 'kWh/100km' : 'L/100km' }}
              </text>
              <text class="record-date-tag" v-else>{{ item.fuelDate?.substring(5) }}</text>
            </view>
          </view>
          <view class="swipe-actions" v-if="item.userId === currentUserId">
            <view class="swipe-btn edit" @click="openEditForm(item)">
              <text style="font-size:32rpx; line-height:1;">✏️</text>
              <text>编辑</text>
            </view>
            <view class="swipe-btn delete" @click="deleteItem(item)">
              <text style="font-size:32rpx; line-height:1;">🗑️</text>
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
      :title="editingId ? '编辑充能记录' : '新增充能记录'"
      @confirm="submitForm"
    >
      <!-- 所属车辆选择 -->
      <view class="form-group" v-if="vehicles.length > 0">
        <text class="form-label">所属车辆</text>
        <picker @change="onFormVehicleChange" :value="formVehicleIndex" :range="vehicleOptions" range-key="label">
          <view class="form-input" style="display: flex; justify-content: space-between; align-items: center;">
            <text :style="{ color: vehicles[formVehicleIndex] ? '#1a1a1a' : '#888', fontWeight: '500' }">
              {{ vehicleOptions[formVehicleIndex]?.label || '请选择车辆' }}
            </text>
            <tm-icon name="arrow-down-s-line" size="20" color="#666"></tm-icon>
          </view>
        </picker>
      </view>

      <view class="form-group">
        <text class="form-label">充能类型</text>
        <FHPickerGrid
          :options="[
            { value: '汽油', label: '加油', emoji: '⛽' },
            { value: '充电', label: '充电', emoji: '🔌' }
          ]"
          v-model="form.fuelLabel"
        />
      </view>
      <view class="form-row">
        <view class="form-group">
          <text class="form-label">日期</text>
          <FHWheelDatePicker v-model="form.fuelDate" placeholder="选择日期" />
        </view>
        <view class="form-group">
          <text class="form-label">里程 (km)</text>
          <input class="form-input" type="number" v-model="form.mileage" placeholder="当前里程" />
        </view>
      </view>
      <view class="form-row">
        <view class="form-group">
          <text class="form-label">升数 / kWh</text>
          <input class="form-input" type="digit" v-model="form.liters" @input="onCalcFieldInput('liters')" placeholder="加油量/充电量" />
        </view>
        <view class="form-group">
          <text class="form-label">单价 (元)</text>
          <input class="form-input" type="digit" v-model="form.pricePerUnit" @input="onCalcFieldInput('pricePerUnit')" placeholder="每升/每度" />
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">金额 (元)</text>
        <input class="form-input" type="digit" v-model="form.actualAmount" @input="onCalcFieldInput('actualAmount')" placeholder="总金额" />
      </view>
      <view class="form-group">
        <text class="form-label">加油站 / 充电站</text>
        <input class="form-input" v-model="form.station" placeholder="名称" />
      </view>
      <view class="form-group">
        <text class="form-label">🏷️ 关联实体</text>
        <FHEntitySelector v-model="form.entityIds" />
      </view>
      <view class="form-group">
        <text class="form-label">备注</text>
        <FHMentionTextarea v-model="form.note" placeholder="请输入内容" />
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
import { todayStr } from '../../utils/date';
import { onLoad } from "@dcloudio/uni-app";
import { api } from "../../utils/api";
import config from "../../config";
import FHChart from "../../components/FHChart.vue";
import FHHeader from "../../components/FHHeader.vue";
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
const stats = ref<any>(null);

// Filter & Sort state
const showFilter = ref(false);
const showSort = ref(false);
const filterType = ref('all');
const filterTime = ref('all');
const filterStatus = ref('all');
const sortField = ref('date');
const sortDir = ref('desc');

// Form state
const showForm = ref(false);
const editingId = ref<number | null>(null);
const form = ref<any>({
  fuelLabel: '汽油',
  fuelDate: '',
  mileage: '',
  liters: '',
  pricePerUnit: '',
  actualAmount: '',
  station: '',
  note: '',
  entityIds: [],
});
const formTypeIndex = ref(0);
const formTypeOptions = [
  { value: '汽油', label: '⛽ 加油' },
  { value: '充电', label: '🔌 充电' },
];

// Swipe state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''}${v.series || ''} (${v.plate || '未上牌'})`
  }));
});

const isEV = computed(() => {
  const v = vehicles.value[vehicleIndex.value];
  if (!v || !v.fuelType) return false;
  return ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t =>
    v.fuelType.toLowerCase().includes(t)
  );
});

const avgConsumption = computed(() => {
  if (!stats.value || !stats.value.trend) return null;
  const list = stats.value.trend;
  if (list.length === 0) return null;
  const sum = list.reduce((acc: number, t: any) => acc + (Number(t.consumption) || 0), 0);
  return (sum / list.length).toFixed(1);
});

function isRecordEV(item: any) {
  return isEV.value || (item.fuelLabel && ['充电', '纯电'].some(t => item.fuelLabel.includes(t)));
}

function isConsumptionHigh(item: any) {
  const c = parseFloat(item.consumption || '0');
  const threshold = isRecordEV(item) ? 25 : 12;
  return c > threshold;
}

// Line Chart（近 6 个月记录，若近 6 个月暂无数据则回退至最新记录起算的 6 个月）
const recent6mTrend = computed(() => {
  if (!stats.value || !stats.value.trend) return [];
  const raw = stats.value.trend
    .filter((t: any) => t && t.fuelDate)
    .slice()
    .sort((a: any, b: any) =>
      String(a.fuelDate).localeCompare(String(b.fuelDate)) || (Number(a.mileage) || 0) - (Number(b.mileage) || 0)
    );
  if (raw.length === 0) return [];

  const getCutoff = (base: Date) => {
    const start = new Date(base.getFullYear(), base.getMonth() - 5, 1);
    return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`;
  };

  const recent = raw.filter((t: any) => String(t.fuelDate) >= getCutoff(new Date()));
  if (recent.length > 0) return recent;

  const lastParts = String(raw[raw.length - 1].fuelDate).split('-').map(Number);
  if (lastParts.length >= 2 && !isNaN(lastParts[0]) && !isNaN(lastParts[1])) {
    return raw.filter((t: any) => String(t.fuelDate) >= getCutoff(new Date(lastParts[0], lastParts[1] - 1, 1)));
  }
  return raw.slice(-12);
});

const lineChartCats = computed(() => {
  return recent6mTrend.value.map((t: any) => {
    const parts = String(t.fuelDate || '').split('-');
    if (parts.length >= 3) return `${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}`;
    if (parts.length >= 2) return `${parseInt(parts[1], 10)}月`;
    return '';
  });
});

const lineChartSeries = computed(() => {
  if (recent6mTrend.value.length === 0) return [];
  return [{
    name: isEV.value ? "电耗" : "能耗",
    data: recent6mTrend.value.map((t: any) => Number(t.consumption) || 0)
  }];
});

const hasStatsData = computed(() => {
  return recent6mTrend.value.length > 0;
});

// Filtered & Sorted records
const filteredRecords = computed(() => {
  let list = [...records.value];

  // Filter by type
  if (filterType.value === 'fuel') {
    list = list.filter((r: any) => !isRecordEV(r));
  } else if (filterType.value === 'elec') {
    list = list.filter((r: any) => isRecordEV(r));
  }

  // Filter by time
  if (filterTime.value !== 'all') {
    const now = new Date();
    const ms: Record<string, number> = { week: 7, month: 30, quarter: 90 };
    const cutoff = new Date(now.getTime() - (ms[filterTime.value] || 9999) * 86400000);
    list = list.filter((r: any) => new Date(r.fuelDate?.replace(/-/g, '/')) >= cutoff);
  }

  // Filter by consumption status
  if (filterStatus.value === 'normal') {
    list = list.filter((r: any) => !isConsumptionHigh(r));
  } else if (filterStatus.value === 'high') {
    list = list.filter((r: any) => isConsumptionHigh(r));
  }

  // Sort
  list.sort((a: any, b: any) => {
    let va: any, vb: any;
    if (sortField.value === 'date') { va = a.fuelDate; vb = b.fuelDate; }
    else if (sortField.value === 'amount') { va = parseFloat(a.actualAmount) || 0; vb = parseFloat(b.actualAmount) || 0; }
    else if (sortField.value === 'consumption') { va = parseFloat(a.consumption) || 0; vb = parseFloat(b.consumption) || 0; }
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
  filterStatus.value = 'all';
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
  // Reset previously swiped item
  if (swipedItem && swipedItem !== item) {
    swipedItem._swipeX = 0;
  }
}

function onTouchMove(e: any, item: any) {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  // Only swipe if horizontal movement dominates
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
  // Snap to position
  if ((item._swipeX || 0) > -80) {
    item._swipeX = 0;
  } else {
    item._swipeX = -160;
  }
}

// Form handlers
const formVehicleIndex = ref(0);
const formVehicleId = ref<number | null>(null);

function onFormVehicleChange(e: any) {
  formVehicleIndex.value = Number(e.detail.value);
  const selected = vehicles.value[formVehicleIndex.value];
  if (selected) {
    formVehicleId.value = selected.id;
    const selectedIsEV = ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t =>
      (selected.fuelType || '').toLowerCase().includes(t)
    );
    form.value.fuelLabel = selectedIsEV ? '充电' : '汽油';
  }
}

function openAddForm() {
  editingId.value = null;
  formVehicleIndex.value = vehicleIndex.value >= 0 ? vehicleIndex.value : 0;
  formVehicleId.value = vehicles.value[formVehicleIndex.value]?.id || vehicleId.value;

  const currentV = vehicles.value[formVehicleIndex.value];
  const currentIsEV = currentV && ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t =>
    (currentV.fuelType || '').toLowerCase().includes(t)
  );

  form.value = {
    fuelLabel: currentIsEV ? '充电' : '汽油',
    fuelDate: todayStr(),
    mileage: '',
    liters: '',
    pricePerUnit: '',
    actualAmount: '',
    station: '',
    note: '',
    entityIds: [],
  };
  formTypeIndex.value = currentIsEV ? 1 : 0;
  showForm.value = true;
}

function openEditForm(item: any) {
  editingId.value = item.id;
  formVehicleIndex.value = vehicleIndex.value >= 0 ? vehicleIndex.value : 0;
  formVehicleId.value = vehicleId.value;
  form.value = {
    fuelLabel: item.fuelLabel || (isRecordEV(item) ? '充电' : '汽油'),
    fuelDate: item.fuelDate || '',
    mileage: item.mileage ?? '',
    liters: item.liters ?? item.volume ?? '',
    pricePerUnit: item.pricePerUnit ?? item.unitPrice ?? '',
    actualAmount: item.actualAmount ?? '',
    station: item.station || '',
    note: item.note ?? item.remark ?? '',
    entityIds: item.entityIds || [],
  };
  formTypeIndex.value = isRecordEV(item) ? 1 : 0;
  showForm.value = true;
}

function onCalcFieldInput(field: string) {
  setTimeout(() => {
    const L = parseFloat(form.value.liters);
    const P = parseFloat(form.value.pricePerUnit);
    const A = parseFloat(form.value.actualAmount);

    if (field === 'liters') {
      if (!isNaN(L) && !isNaN(P)) {
        form.value.actualAmount = (L * P).toFixed(2);
      } else if (!isNaN(L) && !isNaN(A) && L > 0) {
        form.value.pricePerUnit = (A / L).toFixed(2);
      }
    } else if (field === 'pricePerUnit') {
      if (!isNaN(L) && !isNaN(P)) {
        form.value.actualAmount = (L * P).toFixed(2);
      } else if (!isNaN(P) && !isNaN(A) && P > 0) {
        form.value.liters = (A / P).toFixed(2);
      }
    } else if (field === 'actualAmount') {
      if (!isNaN(A) && !isNaN(P) && P > 0) {
        form.value.liters = (A / P).toFixed(2);
      } else if (!isNaN(A) && !isNaN(L) && L > 0) {
        form.value.pricePerUnit = (A / L).toFixed(2);
      }
    }
  }, 0);
}

function onFormTypeChange(e: any) {
  formTypeIndex.value = e.detail.value;
  form.value.fuelLabel = formTypeOptions[formTypeIndex.value].value;
}

function onFormDateChange(e: any) {
  form.value.fuelDate = e.detail.value;
}

function onOverlayClick(e: any) {
  if (e.target === e.currentTarget) {
    showForm.value = false;
  }
}

async function submitForm() {
  const targetVehicleId = formVehicleId.value || vehicleId.value;
  if (!targetVehicleId) return uni.showToast({ title: '请选择车辆', icon: 'none' });
  if (!form.value.fuelDate) return uni.showToast({ title: '请选择日期', icon: 'none' });
  if (!form.value.actualAmount) return uni.showToast({ title: '请输入金额', icon: 'none' });

  const data = {
    fuelLabel: form.value.fuelLabel,
    fuelDate: form.value.fuelDate,
    mileage: form.value.mileage ? Number(form.value.mileage) : undefined,
    liters: form.value.liters ? Number(form.value.liters) : undefined,
    volume: form.value.liters ? Number(form.value.liters) : undefined,
    pricePerUnit: form.value.pricePerUnit ? Number(form.value.pricePerUnit) : undefined,
    unitPrice: form.value.pricePerUnit ? Number(form.value.pricePerUnit) : undefined,
    actualAmount: Number(form.value.actualAmount),
    station: form.value.station || undefined,
    note: form.value.note || undefined,
    remark: form.value.note || undefined,
    entityIds: form.value.entityIds,
  };

  try {
    if (editingId.value) {
      const res = await api.updateFuelRecord(targetVehicleId, editingId.value, data);
      if (res.code === 200) {
        uni.showToast({ title: '更新成功', icon: 'success' });
      } else {
        uni.showToast({ title: res.msg || '更新失败', icon: 'none' });
        return;
      }
    } else {
      const res = await api.createFuelRecord(targetVehicleId, data);
      if (res.code === 200) {
        uni.showToast({ title: '添加成功', icon: 'success' });
      } else {
        uni.showToast({ title: res.msg || '添加失败', icon: 'none' });
        return;
      }
    }
    if (targetVehicleId !== vehicleId.value) {
      vehicleId.value = targetVehicleId;
      vehicleIndex.value = formVehicleIndex.value;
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
    const [recRes, statsRes] = await Promise.all([
      api.getFuelRecords(vehicleId.value),
      api.getFuelStats(vehicleId.value)
    ]);
    if (recRes.code === 200 && recRes.data) {
      records.value = (recRes.data.items || recRes.data).map((r: any) => ({ ...r, _swipeX: 0 }));
    }
    if (statsRes.code === 200 && statsRes.data) {
      stats.value = statsRes.data;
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
  return `确定删除 ${deletingItem.value.fuelDate} 的充能记录 (¥${deletingItem.value.actualAmount})？`;
});

function deleteItem(item: any) {
  item._swipeX = 0;
  deletingItem.value = item;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingItem.value) return;
  try {
    await api.deleteFuelRecord(vehicleId.value!, deletingItem.value.id);
    uni.showToast({ title: '删除成功', icon: 'success' });
    showDeleteModal.value = false;
    await loadData();
  } catch (e) {
    uni.showToast({ title: '删除失败', icon: 'none' });
  }
}

onLoad((options: any) => {
  if (options?.add === 'true') {
    openAddForm();
  }
});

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
.chart-card { background: #fff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 28rpx 28rpx 20rpx; margin-bottom: 24rpx; }
.chart-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16rpx; }
.chart-title { font-size: 30rpx; font-weight: 600; color: #000; }
.chart-subtitle { font-size: 24rpx; color: #8f9499; display: block; margin-top: 4rpx; }
.chart-big-val { font-size: 44rpx; font-weight: 700; color: #1fbe6b; display: block; }
.chart-container { width: 100%; }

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
.record-icon.fuel { background: #fff3e0; }
.record-icon.elec { background: #e3f2fd; }
.record-info { flex: 1; min-width: 0; }
.record-name { font-size: 28rpx; font-weight: 500; color: #000; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.record-detail { font-size: 24rpx; color: #8f9499; margin-top: 4rpx; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.record-right { text-align: right; flex-shrink: 0; }
.record-amount { font-size: 32rpx; font-weight: 600; color: #000; display: block; }
.record-consumption { font-size: 24rpx; margin-top: 4rpx; display: block; }
.record-consumption.normal { color: #1fbe6b; }
.record-consumption.high { color: #ea5b5b; }
.record-date-tag { font-size: 22rpx; color: #8f9499; margin-top: 4rpx; display: block; }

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
.form-input { width: 100%; padding: 20rpx 24rpx; border: 2rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-input:focus { border-color: #1fbe6b; background: #fff; }
.form-picker { width: 100%; padding: 20rpx 24rpx; border: 2rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; box-sizing: border-box; }
.form-textarea { width: 100%; padding: 20rpx 24rpx; border: 2rpx solid #e5e5e5; border-radius: 20rpx; font-size: 28rpx; background: #fafafa; color: #000; min-height: 120rpx; resize: none; box-sizing: border-box; }
.form-row { display: flex; gap: 20rpx; }
.modal-footer { padding: 16rpx 32rpx calc(16rpx + env(safe-area-inset-bottom)); display: flex; gap: 20rpx; border-top: 1rpx solid #f0f0f0; }
.modal-btn { flex: 1; padding: 28rpx; border-radius: 24rpx; font-size: 30rpx; font-weight: 600; text-align: center; }
.modal-btn.cancel { background: #f6f7f8; color: #5f6368; }
.modal-btn.confirm { background: #1fbe6b; color: #fff; }
</style>
