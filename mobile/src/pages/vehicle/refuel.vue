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
        <!-- 统计图表区块 (仅在有数据时显示) -->
        <view class="section-card" v-if="hasStatsData">
          <text class="section-title">{{ isEV ? '电耗趋势 (度/100km)' : '油耗趋势 (L/100km)' }}</text>
          <view class="chart-container">
            <FHChart type="line" :categories="lineChartCats" :series="lineChartSeries" :height="160" :colors="['#1fbe6b']" />
          </view>
        </view>

        <view class="section-card" v-if="hasStatsData">
          <text class="section-title">每月{{ isEV ? '电费' : '油费' }}支出 (元)</text>
          <view class="chart-container">
            <FHChart type="column" :categories="barChartCats" :series="barChartSeries" :height="160" :colors="['#4c8df6']" />
          </view>
        </view>

        <!-- 记录列表 -->
        <view class="section-card">
          <view class="section-title-row">
            <text class="section-title">历史记录</text>
          </view>
          <view v-if="records.length === 0" class="empty-state">暂无记录</view>
          
          <view v-for="item in records" :key="item.id" class="record-item">
            <view class="record-info">
              <view class="record-top">
                <text class="record-station">{{ item.station || (isEV ? '未知充电站' : '未知加油站') }}</text>
                <text class="record-amount">-¥{{ item.actualAmount }}</text>
              </view>
              <view class="record-bottom">
                <text class="record-meta">{{ item.fuelDate }} {{ item.fuelTime }} | {{ item.fuelLabel || (isEV ? '充电' : '汽油') }} | {{ item.mileage }}公里</text>
                <text class="record-consumption" v-if="item.consumption">能耗: {{ item.consumption }} {{ isEV ? '度/100km' : 'L/100km' }}</text>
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

// 读取当前登录用户 ID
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

// Line Chart calculations: L/100km or kWh/100km trend (last 8 records)
const lineChartCats = computed(() => {
  if (!stats.value || !stats.value.trend) return [];
  const list = stats.value.trend.slice(-8); // Show up to 8 points
  return list.map((t: any) => t.fuelDate ? t.fuelDate.substring(5) : "");
});

const lineChartSeries = computed(() => {
  if (!stats.value || !stats.value.trend) return [];
  const list = stats.value.trend.slice(-8);
  return [{
    name: isEV.value ? "电耗" : "能耗",
    data: list.map((t: any) => Number(t.consumption) || 0)
  }];
});

// Bar Chart calculations: Monthly fuel/charging cost
const monthlyCosts = computed(() => {
  const map: Record<string, number> = {};
  const today = new Date();
  
  // Initialize last 3 months
  for (let i = 2; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    map[key] = 0;
  }

  // Sum actualAmount for each month
  records.value.forEach((r: any) => {
    if (r.fuelDate) {
      const monthKey = r.fuelDate.substring(0, 7);
      if (map[monthKey] !== undefined) {
        map[monthKey] += parseFloat(r.actualAmount) || 0;
      }
    }
  });

  return Object.entries(map).map(([month, val]) => ({
    label: month.substring(5) + "月",
    value: Math.round(val)
  }));
});

const barChartCats = computed(() => monthlyCosts.value.map(c => c.label));
const barChartSeries = computed(() => [{
  name: "金额",
  data: monthlyCosts.value.map(c => c.value)
}]);

const hasStatsData = computed(() => {
  return stats.value && stats.value.trend && stats.value.trend.length > 0;
});

async function loadData() {
  if (!vehicleId.value) return;
  uni.showLoading({ title: "加载中..." });
  try {
    const [recRes, statsRes] = await Promise.all([
      api.getFuelRecords(vehicleId.value),
      api.getFuelStats(vehicleId.value)
    ]);
    if (recRes.code === 200 && recRes.data) {
      records.value = recRes.data.items || recRes.data;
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

function goAdd() {
  uni.navigateTo({ url: `/pages/vehicle/refuel-add` });
}

function editItem(item: any) {
  uni.navigateTo({ url: `/pages/vehicle/refuel-add?id=${item.id}&vehicleId=${vehicleId.value}` });
}

async function deleteItem(item: any) {
  uni.showModal({
    title: '确认删除',
    content: `确定删除 ${item.fuelDate} 的能耗记录 (¥${item.actualAmount})？`,
    success: async (res) => {
      if (res.confirm) {
        try {
          await api.deleteFuelRecord(vehicleId.value, item.id);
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
.chart-container { height: 320rpx; width: 100%; padding-top: 10rpx; }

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
.record-station { font-size: 26rpx; font-weight: 700; color: #1f2937; }
.record-amount { font-size: 26rpx; font-weight: 700; color: #ea5b5b; }
.record-bottom { display: flex; justify-content: space-between; align-items: center; font-size: 20rpx; color: #9ca3af; }
.record-consumption { font-weight: 600; color: #1fbe6b; }

.empty-state { text-align: center; padding: 80rpx 0; font-size: 26rpx; color: #9ca3af; }
</style>
