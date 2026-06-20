<template>
  <view class="page-wrap">
    <!-- Custom Header -->
    <view class="header">
      <view class="header-back" @click="goBack">
        <tm-icon name="arrow-left-s-line" size="25" color="#4b5563"></tm-icon>
      </view>
      <view class="header-logo" style="display: flex; align-items: center; gap: 10rpx; text-decoration: none;">
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="logo-icon" style="color: #1fbe6b;">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
          <circle cx="18" cy="26" r="1.2" fill="#f5a623" opacity="0.25"/>
          <circle cx="84" cy="28" r="1" fill="#f5a623" opacity="0.18"/>
          <circle cx="86" cy="55" r="0.8" fill="#f5a623" opacity="0.12"/>
        </svg>
        <text style="font-size: 40rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
      <view class="header-actions">
        <button class="add-btn" @click="goAdd">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <text>添加</text>
        </button>
      </view>
    </view>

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
        <!-- 统计图表区块 (Pie chart for expenses by type in last 3 months) -->
        <view class="section-card" v-if="hasStatsData">
          <text class="section-title">近三个月费用占比</text>
          <view class="chart-container">
            <FHChart type="pie" :categories="pieChartCats" :series="pieChartSeries" :height="200" />
          </view>
        </view>

        <!-- 记录列表 -->
        <view class="section-card">
          <view class="section-title-row">
            <text class="section-title">费用历史</text>
          </view>
          <view v-if="records.length === 0" class="empty-state">暂无费用记录</view>
          
          <view v-for="item in records" :key="item.id" class="record-item">
            <view class="record-info">
              <view class="record-top">
                <text class="record-title">{{ item.title || '车辆费用项目' }}</text>
                <text class="record-amount">-¥{{ item.amount }}</text>
              </view>
              <view class="record-bottom">
                <text class="record-meta">{{ item.expenseDate }} | {{ getExpenseTypeLabel(item.expenseType) }} <text v-if="item.mileage">| {{ item.mileage }}公里</text></text>
                <text class="record-desc" v-if="item.description">{{ item.description }}</text>
              </view>
            </view>
            <view class="record-actions" v-if="item.userId === currentUserId">
              <button class="action-btn" @click.stop="editItem(item)" title="编辑">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
              <button class="action-btn delete" @click.stop="deleteItem(item)" title="删除">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            </view>
          </view>
        </view>
      </view>

      <view style="height: 140rpx;"></view>
    </scroll-view>


    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import config from "../../config";
import FHChart from "../../components/FHChart.vue";
import FHTabbar from "../../components/FHTabbar.vue";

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

const typeLabels: Record<string, string> = {
  maintenance: '保养维修',
  insurance: '保险费用',
  tax: '税费规费',
  parking: '停车费',
  toll: '路桥费',
  wash: '洗车美容',
  other: '其他杂项'
};

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''}${v.series || ''} (${v.plate || '未上牌'})`
  }));
});

// Pie Chart Calculations
const pieChartData = computed(() => {
  const map: Record<string, number> = {};
  const today = new Date();
  
  // Threshold date for last 3 months
  const thresholdDate = new Date(today.getFullYear(), today.getMonth() - 2, 1);
  const thresholdStr = `${thresholdDate.getFullYear()}-${String(thresholdDate.getMonth() + 1).padStart(2, '0')}-01`;

  records.value.forEach((r: any) => {
    if (r.expenseDate && r.expenseDate >= thresholdStr) {
      const type = r.expenseType || 'other';
      const label = typeLabels[type] || '其他';
      map[label] = (map[label] || 0) + (parseFloat(r.amount) || 0);
    }
  });

  return Object.entries(map).map(([name, value]) => ({
    name,
    value: Math.round(value)
  })).sort((a, b) => b.value - a.value);
});

const pieChartCats = computed(() => pieChartData.value.map(d => d.name));
const pieChartSeries = computed(() => {
  if (pieChartData.value.length === 0) return [];
  // For uCharts pie/ring, it maps data as: [{ name: 'A', data: 10 }, { name: 'B', data: 20 }]
  // inside uCharts internal processing, uCharts format for pie: series: [{ name: "A", data: 10 }, { name: "B", data: 20 }]
  return pieChartData.value.map(d => ({
    name: d.name,
    data: [d.value] // uCharts maps array or single value
  }));
});

const hasStatsData = computed(() => pieChartData.value.length > 0);

function getExpenseTypeLabel(type: string): string {
  return typeLabels[type] || '其他';
}

async function loadData() {
  if (!vehicleId.value) return;
  uni.showLoading({ title: "加载中..." });
  try {
    const res = await api.getVehicleExpenses(vehicleId.value);
    if (res.code === 200 && res.data) {
      records.value = res.data.items || res.data;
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

function goAdd() {
  uni.navigateTo({ url: `/pages/vehicle/expense-add` });
}

function editItem(item: any) {
  uni.navigateTo({ url: `/pages/vehicle/expense-add?id=${item.id}&vehicleId=${vehicleId.value}` });
}

async function deleteItem(item: any) {
  uni.showModal({
    title: '确认删除',
    content: `确定删除 ${item.expenseDate} 的费用记录 (¥${item.amount})？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deleteVehicleExpense(vehicleId.value, item.id);
          uni.showToast({ title: '删除成功', icon: 'success' });
          await loadData();
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    }
  });
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/vehicle/index" });
  }
}

onMounted(() => {
  loadVehicles();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; --accent: #1fbe6b; --accent-hover: #19a85a; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.content-scroll { flex: 1; overflow-x: hidden; }

.vehicle-select-card { background: #fff; padding: 24rpx 32rpx; border-bottom: 1rpx solid #f3f4f6; }
.picker-value { display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; height: 50rpx; }
.v-label { color: #9ca3af; font-weight: 500; }
.v-name { color: #1f2937; font-weight: 600; flex: 1; margin-left: 12rpx; }

.section-card { background: #fff; border-radius: 24rpx; padding: 28rpx; margin: 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.04); }
.section-title-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20rpx; }
.section-title { font-size: 26rpx; font-weight: 700; color: #4b5563; }
.header-actions { position: absolute; right: 16rpx; display: flex; align-items: center; }
.add-btn {
  background: var(--accent);
  color: #fff;
  border: none;
  padding: 12rpx 24rpx;
  border-radius: 12rpx;
  font-size: 24rpx;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8rpx;
  transition: background .15s;
  line-height: 1;
}
.add-btn:active { background: var(--accent-hover); }
.add-btn svg { flex-shrink: 0; }
.chart-container { height: 400rpx; width: 100%; display: flex; justify-content: center; align-items: center; }

.record-item { display: flex; padding: 20rpx 0; border-bottom: 1rpx solid #f3f4f6; align-items: stretch; }
.record-item:last-child { border-bottom: none; }
.record-info { flex: 1; display: flex; flex-direction: column; gap: 8rpx; min-width: 0; }
.record-actions { display: flex; flex-direction: column; gap: 8rpx; justify-content: center; padding-left: 16rpx; flex-shrink: 0; }
.record-actions .action-btn {
  width: 64rpx; height: 64rpx;
  border-radius: 14rpx;
  background: transparent;
  border: 1rpx solid #e5e7eb;
  color: #9ca3af;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: all .15s;
  padding: 0;
  line-height: 1;
}
.record-actions .action-btn:active { border-color: var(--accent); color: var(--accent); background: #f0fdf4; }
.record-actions .action-btn.delete:active { border-color: var(--danger, #ea5b5b); color: var(--danger, #ea5b5b); background: rgba(239,68,68,0.08); }
.record-top { display: flex; justify-content: space-between; align-items: center; }
.record-title { font-size: 26rpx; font-weight: 700; color: #1f2937; }
.record-amount { font-size: 26rpx; font-weight: 700; color: #ea5b5b; }
.record-bottom { display: flex; justify-content: space-between; align-items: flex-start; flex-direction: column; font-size: 20rpx; color: #9ca3af; gap: 4rpx; }
.record-meta { font-weight: 500; }
.record-desc { color: #6b7280; font-size: 22rpx; margin-top: 4rpx; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }


</style>
