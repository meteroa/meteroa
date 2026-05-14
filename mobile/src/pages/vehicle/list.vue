<template>
  <view class="fh-page">
    <view class="fh-card vehicle-year">
      <view class="vehicle-year__header">
        <view class="year-switcher">
          <view class="year-switcher__btn" @click="prevYear">◀</view>
          <text class="fh-section-title">{{ currentYear }} 年</text>
          <view class="year-switcher__btn" @click="nextYear">▶</view>
        </view>
        <text class="fh-label">{{ vehicleName }}</text>
      </view>
      <view class="fh-grid-3">
        <view>
          <text class="fh-label">年度油费</text>
          <text class="vehicle-year__value">{{ yearStats.totalCost || '--' }}</text>
        </view>
        <view>
          <text class="fh-label">平均油耗</text>
          <text class="vehicle-year__value">{{ yearStats.avgConsumption || '--' }}</text>
        </view>
        <view>
          <text class="fh-label">累计里程</text>
          <text class="vehicle-year__value">{{ yearStats.totalDistance || '--' }}</text>
        </view>
      </view>
    </view>

    <view class="fh-card">
      <view v-if="records.length === 0" class="empty-hint">
        <text class="fh-label">暂无加油记录</text>
      </view>
      <view class="fuel-item" v-for="item in records" :key="item.id">
        <view class="fuel-item__date">{{ formatDate(item.fuelDate) }}</view>
        <view class="fuel-item__center" :class="{ red: isAbnormal(item.consumption) }">
          {{ item.consumption ? `${item.consumption} 升/百公里` : '--' }}
        </view>
        <view class="fuel-item__mileage">{{ item.mileage }} 公里</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted, watch } from "vue";
import { api } from "../../utils/api.js";

const now = new Date();
const currentYear = ref(now.getFullYear());
const vehicleId = ref(null);
const vehicleName = ref("");
const yearStats = ref({});
const records = ref([]);

function prevYear() { currentYear.value -= 1; }
function nextYear() { currentYear.value += 1; }

function formatDate(dateStr) {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  return `${parts[1]}/${parts[2]}`;
}

function isAbnormal(consumption) {
  if (!consumption) return false;
  return Number(consumption) > 12;
}

async function loadData() {
  // Get first vehicle
  try {
    const vRes = await api.getVehicles();
    if (vRes.code === 200 && vRes.data && vRes.data.length > 0) {
      const v = vRes.data[0];
      vehicleId.value = v.id;
      vehicleName.value = v.series || v.brand || "我的车";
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
    }
  } catch (e) {
    console.error(e);
  }

  try {
    const recRes = await api.getFuelRecords(vehicleId.value, currentYear.value);
    if (recRes.code === 200 && recRes.data) {
      records.value = recRes.data.items || [];
    }
  } catch (e) {
    console.error(e);
  }
}

watch(currentYear, () => {
  loadYearData();
});

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.vehicle-year {
  background: linear-gradient(135deg, #edf4fa 0%, #f8fbff 100%);
}

.vehicle-year__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28rpx;
}

.year-switcher {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.year-switcher__btn {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20rpx;
}

.vehicle-year__value {
  display: block;
  margin-top: 12rpx;
  font-size: 34rpx;
  font-weight: 700;
}

.fuel-item {
  display: grid;
  grid-template-columns: 120rpx 1fr auto;
  gap: 16rpx;
  align-items: center;
  padding: 22rpx 0;
  border-bottom: 1px solid var(--fh-line);
}

.fuel-item:last-child {
  border-bottom: none;
}

.fuel-item__date,
.fuel-item__mileage {
  font-size: 28rpx;
}

.fuel-item__center {
  font-size: 30rpx;
  text-align: center;
  color: var(--fh-text-primary);
}

.fuel-item__center.red {
  color: var(--fh-red);
}

.empty-hint {
  padding: 40rpx 0;
  text-align: center;
}
</style>
