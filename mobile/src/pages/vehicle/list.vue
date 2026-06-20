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
      <view style="width: 40rpx;"></view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Year selector + stats header -->
      <view class="stats-card-premium">
        <view class="stats-header-row">
          <view class="year-selector">
            <view class="year-btn" @click="prevYear">◀</view>
            <text class="year-text">{{ currentYear }} 年</text>
            <view class="year-btn" @click="nextYear">▶</view>
          </view>
          <text class="vehicle-name-tag">{{ vehicleName }}</text>
        </view>

        <view class="stats-grid-3">
          <view class="stats-grid-item">
            <text class="stats-lbl">年度{{ isEV ? '电费' : '油费' }}</text>
            <text class="stats-val">{{ formatMoney(yearStats.totalCost) }}</text>
          </view>
          <view class="stats-grid-item">
            <text class="stats-lbl">平均{{ isEV ? '电耗' : '油耗' }}</text>
            <text class="stats-val">{{ yearStats.avgConsumption ? yearStats.avgConsumption + ' ' + (isEV ? '度' : 'L') : '--' }}</text>
          </view>
          <view class="stats-grid-item">
            <text class="stats-lbl">行驶里程</text>
            <text class="stats-val">{{ yearStats.totalDistance ? yearStats.totalDistance + ' km' : '--' }}</text>
          </view>
        </view>
      </view>

      <!-- Energy Trend Chart -->
      <view class="section-card" v-if="trendData.length > 0">
        <text class="section-title">{{ isEV ? '百公里电耗趋势 (度/100km)' : '百公里油耗趋势 (L/100km)' }}</text>
        <view class="chart-container">
          <FHChart type="line" :categories="lineChartCats" :series="lineChartSeries" :height="160" :colors="['#1fbe6b']" />
        </view>
      </view>

      <!-- Monthly Cost Bar Chart -->
      <view class="section-card" v-if="records.length > 0">
        <text class="section-title">每月{{ isEV ? '电费' : '油费' }}支出 (元)</text>
        <view class="chart-container">
          <FHChart type="column" :categories="barChartCats" :series="barChartSeries" :height="160" :colors="['#4c8df6']" />
        </view>
      </view>

      <!-- Record list -->
      <view class="section-card">
        <text class="section-title">{{ isEV ? '充电记录' : '加油记录' }}</text>
        <view v-if="records.length === 0" class="empty-state">
          暂无数据
        </view>
        <view v-for="item in records" :key="item.id" class="record-item">
          <view class="record-left">
            <text class="record-date">{{ formatDate(item.fuelDate) }}</text>
            <text class="record-sub">{{ item.fuelTime || '00:00' }} | {{ item.fuelLabel || (isEV ? '充电' : '汽油') }}</text>
          </view>
          <view class="record-middle">
            <text class="record-consumption" :class="{ abnormal: isAbnormal(item.consumption) }">
              {{ item.consumption ? item.consumption + ' ' + (isEV ? '度/100km' : 'L/100km') : '--' }}
            </text>
            <view v-if="isAbnormal(item.consumption)" class="abnormal-badge">异常</view>
          </view>
          <view class="record-right">
            <text class="record-amount">-¥{{ formatShortNum(item.actualAmount) }}</text>
            <text class="record-mileage">{{ item.mileage }} km</text>
          </view>
        </view>
      </view>

      <view style="height: 40rpx;"></view>
    </scroll-view>
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { api } from "../../utils/api";
import FHChart from "../../components/FHChart.vue";
import FHTabbar from "../../components/FHTabbar.vue";

const now = new Date();
const currentYear = ref(now.getFullYear());
const vehicleId = ref<number | null>(null);
const vehicleName = ref("");
const fuelType = ref("92#");
const yearStats = ref<any>({});
const records = ref<any[]>([]);
const trendData = ref<any[]>([]);

const isEV = computed(() => {
  return ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t => 
    fuelType.value.toLowerCase().includes(t)
  );
});

// Line Chart Calculations
const lineChartCats = computed(() => {
  return trendData.value.map(t => formatDate(t.fuelDate || t.date || ""));
});

const lineChartSeries = computed(() => {
  return [{
    name: isEV.value ? "电耗" : "油耗",
    data: trendData.value.map(t => Number(t.consumption) || 0)
  }];
});

// Bar Chart Calculations
const monthlyCosts = computed(() => {
  const map: Record<string, number> = {};
  
  // Initialize 12 months for the selected year
  for (let m = 1; m <= 12; m++) {
    const key = `${currentYear.value}-${String(m).padStart(2, '0')}`;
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
    label: parseInt(month.substring(5)) + "月",
    value: Math.round(val)
  }));
});

const barChartCats = computed(() => monthlyCosts.value.map(c => c.label));
const barChartSeries = computed(() => [{
  name: "费用",
  data: monthlyCosts.value.map(c => c.value)
}]);

function prevYear() { currentYear.value -= 1; }
function nextYear() { currentYear.value += 1; }

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length >= 3) return `${parts[1]}/${parts[2]}`;
  return dateStr;
}

function formatMoney(val: any) {
  if (val == null) return "--";
  return "¥" + Number(val).toFixed(0);
}

function formatShortNum(val: any): string {
  const n = Number(val) || 0;
  if (n % 1 === 0) return n.toFixed(0);
  return n.toFixed(2);
}

function isAbnormal(consumption: string | null) {
  if (!consumption) return false;
  const val = Number(consumption);
  return isEV.value ? val > 30 : val > 12;
}

async function loadData() {
  try {
    const vRes = await api.getVehicles();
    if (vRes.code === 200 && vRes.data && vRes.data.length > 0) {
      const v = vRes.data[0];
      vehicleId.value = v.id;
      vehicleName.value = v.series || v.brand || "我的车";
      fuelType.value = v.fuelType || "92#";
    }
  } catch (e) {
    console.error(e);
    return;
  }

  if (!vehicleId.value) return;
  await loadYearData();
}

async function loadYearData() {
  if (!vehicleId.value) return;

  try {
    const statsRes = await api.getFuelStats(vehicleId.value, currentYear.value);
    if (statsRes.code === 200 && statsRes.data) {
      yearStats.value = statsRes.data;
      trendData.value = statsRes.data.trend || [];
    }
  } catch (e) { console.error(e); }

  try {
    const recRes = await api.getFuelRecords(vehicleId.value, currentYear.value);
    if (recRes.code === 200 && recRes.data) {
      records.value = recRes.data.items || recRes.data || [];
    }
  } catch (e) { console.error(e); }
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/vehicle/index" });
  }
}

watch(currentYear, () => { loadYearData(); });
onMounted(() => { loadData(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx 0; }

.stats-card-premium { background: linear-gradient(135deg, #edf4fa 0%, #f8fbff 100%); border-radius: 24rpx; padding: 32rpx; margin: 0 24rpx 24rpx; box-shadow: 0 4rpx 12rpx rgba(0,0,0,0.03); }
.stats-header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32rpx; }
.year-selector { display: flex; align-items: center; gap: 20rpx; }
.year-btn { width: 48rpx; height: 48rpx; background: #fff; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20rpx; color: #5f6368; box-shadow: 0 2rpx 4rpx rgba(0,0,0,0.05); }
.year-text { font-size: 30rpx; font-weight: 700; color: #000; }
.vehicle-name-tag { font-size: 24rpx; color: #8f9499; font-weight: 500; }

.stats-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16rpx; }
.stats-grid-item { display: flex; flex-direction: column; }
.stats-lbl { font-size: 22rpx; color: #8f9499; font-weight: 500; }
.stats-val { font-size: 32rpx; font-weight: 700; color: #000; margin-top: 8rpx; }

.section-card { background: #fff; border-radius: 24rpx; padding: 28rpx; margin: 0 24rpx 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.02); }
.section-title { font-size: 26rpx; font-weight: 700; color: #4b5563; display: block; margin-bottom: 16rpx; }
.chart-container { height: 320rpx; width: 100%; padding-top: 10rpx; }

.record-item { display: flex; align-items: center; justify-content: space-between; padding: 22rpx 0; border-bottom: 1rpx solid rgba(0,0,0,0.06); }
.record-item:last-child { border-bottom: none; }
.record-left { display: flex; flex-direction: column; gap: 4rpx; flex: 1; }
.record-date { font-size: 28rpx; font-weight: 600; color: #1f2937; }
.record-sub { font-size: 20rpx; color: #9ca3af; }

.record-middle { display: flex; align-items: center; gap: 12rpx; flex: 1.2; justify-content: center; }
.record-consumption { font-size: 28rpx; font-weight: 600; color: #374151; }
.record-consumption.abnormal { color: #ea5b5b; }
.abnormal-badge { background: #ea5b5b; color: white; font-size: 18rpx; padding: 2rpx 8rpx; border-radius: 6rpx; font-weight: 600; }

.record-right { text-align: right; display: flex; flex-direction: column; gap: 4rpx; flex: 0.8; }
.record-amount { font-size: 28rpx; font-weight: 700; color: #ea5b5b; }
.record-mileage { font-size: 22rpx; color: #9ca3af; }

.empty-state { text-align: center; padding: 48rpx 0; font-size: 26rpx; color: #9ca3af; }
</style>