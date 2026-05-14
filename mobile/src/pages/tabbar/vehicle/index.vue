<template>
  <view class="fh-page">
    <FHHeader
      :meta="vehicleInfo ? `${vehicleInfo.fuelType} · ¥${vehicleInfo.defaultPrice}/升` : '加载中...'"
      :title="vehicleInfo ? (vehicleInfo.series || vehicleInfo.brand || '我的车') : '油耗'"
      action-text="油耗"
    />

    <!-- No vehicle prompt (requires family first) -->
    <view v-if="!loading && !vehicleId" class="fh-card">
      <view v-if="!hasFamilyId">
        <view class="fh-section-title">请先创建或加入家庭</view>
        <text class="fh-label" style="margin-bottom: 20rpx; display: block;">车辆和油耗需要归属于一个家庭</text>
        <view class="fh-button fh-button--primary" @click="goToHomeToCreateFamily">去主页设置家庭</view>
      </view>
      <view v-else>
        <view class="fh-section-title">还没有车辆</view>
        <text class="fh-label" style="margin-bottom: 20rpx; display: block;">添加车辆后可以记录油耗、查看统计</text>
        <view class="fh-button fh-button--primary" @click="showAddVehicle = true">添加车辆</view>
      </view>
    </view>

    <!-- Vehicle hero card -->
    <view v-if="vehicleId" class="fh-card vehicle-hero">
      <view class="vehicle-hero__row">
        <view>
          <text class="fh-label">最新油耗</text>
          <text class="fh-value-xl">{{ fuelStats.avgConsumption || '--' }}</text>
          <text class="fh-label">升/百公里</text>
        </view>
        <view class="vehicle-hero__grade">
          <text class="fh-label">能耗评级</text>
          <text class="vehicle-hero__grade-value" :class="'grade-' + (fuelStats.grade || 'N')">
            {{ fuelStats.grade || '--' }}
          </text>
        </view>
      </view>
    </view>

    <!-- Stats -->
    <view v-if="vehicleId" class="fh-card">
      <view class="fh-section-title">统计</view>
      <FHMetricGrid :items="statsItems" />
    </view>

    <!-- Quick Actions -->
    <view v-if="vehicleId" class="fh-card">
      <view class="fh-section-title">快捷记录</view>
      <view class="action-grid">
        <navigator url="/pages/vehicle/refuel" class="action-grid__item">
          <text class="action-grid__icon">⛽</text>
          <text class="action-grid__text">加油</text>
        </navigator>
        <navigator url="/pages/vehicle/expense-add" class="action-grid__item">
          <text class="action-grid__icon">💰</text>
          <text class="action-grid__text">记费用</text>
        </navigator>
        <navigator url="/pages/vehicle/log-add" class="action-grid__item">
          <text class="action-grid__icon">📝</text>
          <text class="action-grid__text">写日志</text>
        </navigator>
      </view>
    </view>

    <!-- Lifecycle Stats -->
    <view v-if="vehicleId && lifecycleStats" class="fh-card">
      <view class="fh-section-title">生命周期费用总览</view>
      <view class="lifecycle-grid">
        <view class="lifecycle-item">
          <text class="fh-label">总油费</text>
          <text class="lifecycle-item__value">¥{{ lifecycleStats.fuelCost }}</text>
        </view>
        <view class="lifecycle-item">
          <text class="fh-label">总保养/维修</text>
          <text class="lifecycle-item__value">¥{{ lifecycleStats.maintenanceCost }}</text>
        </view>
        <view class="lifecycle-item">
          <text class="fh-label">总保险</text>
          <text class="lifecycle-item__value">¥{{ lifecycleStats.insuranceCost }}</text>
        </view>
        <view class="lifecycle-item">
          <text class="fh-label">其他杂项</text>
          <text class="lifecycle-item__value">¥{{ lifecycleStats.otherCost }}</text>
        </view>
      </view>
      <view class="lifecycle-total">
        <text class="fh-label">累计总支出：</text>
        <text class="lifecycle-total__value">¥{{ lifecycleStats.totalCost }}</text>
      </view>
    </view>

    <!-- Trend -->
    <view v-if="vehicleId && trendBars.length > 0" class="fh-card">
      <view class="trend-header">
        <text class="fh-section-title">油耗变化趋势</text>
        <navigator url="/pages/vehicle/list" class="fh-label">全部记录</navigator>
      </view>
      <view class="trend-chart">
        <view v-for="(value, index) in trendBars" :key="index" class="trend-chart__bar-wrap">
          <view class="trend-chart__bar" :style="{ height: `${value}%` }"></view>
        </view>
      </view>
      <view class="trend-legend">
        <text class="fh-badge fh-badge--green">油耗</text>
        <text class="fh-badge fh-badge--red">异常区间</text>
      </view>
    </view>

    <!-- Edit vehicle button -->
    <view v-if="vehicleId" class="edit-vehicle-btn" @click="openEditVehicle">
      <text>编辑</text>
    </view>

    <!-- Add/Edit vehicle modal -->
    <view v-if="showAddVehicle" class="modal-mask" @click="closeVehicleModal">
      <view class="modal-body" @click.stop>
        <view class="fh-section-title">{{ isEditMode ? '编辑车辆' : '添加车辆' }}</view>
        <input class="fh-input" v-model="newVehicle.brand" placeholder="品牌（如 雪佛兰）" />
        <view class="form-gap"></view>
        <input class="fh-input" v-model="newVehicle.series" placeholder="车系（如 沃兰多）" />
        <view class="form-gap"></view>
        <input class="fh-input" v-model="newVehicle.plate" placeholder="车牌号" />
        <view class="form-gap"></view>
        <input class="fh-input" type="number" v-model="newVehicle.currentMileage" placeholder="当前里程（公里）" />
        <view class="form-gap"></view>
        <input class="fh-input" v-model="newVehicle.fuelType" placeholder="燃油标号（默认 92#）" />
        <view class="form-gap"></view>
        <input class="fh-input" type="digit" v-model="newVehicle.defaultPrice" placeholder="默认油价（元/升）" />
        <view class="form-gap-lg"></view>
        <view class="fh-button fh-button--primary" @click="handleSaveVehicle">{{ isEditMode ? '保存修改' : '保存车辆' }}</view>
      </view>
    </view>

    <!-- Edit vehicle button -->
    <view v-if="vehicleId" class="edit-vehicle-btn" @click="openEditVehicle">
      <text>编辑</text>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import FHHeader from "../../../components/FHHeader.vue";
import FHMetricGrid from "../../../components/FHMetricGrid.vue";
import { api } from "../../../utils/api.js";

const loading = ref(true);
const vehicleId = ref(null);
const vehicleInfo = ref(null);
const fuelStats = ref({});
const trendBars = ref([]);
const lifecycleStats = ref(null);
const showAddVehicle = ref(false);
const isEditMode = ref(false);
const newVehicle = ref({
  brand: "",
  series: "",
  plate: "",
  currentMileage: "",
  fuelType: "92#",
  defaultPrice: "8.4",
});

const hasFamilyId = ref(false);

const statsItems = computed(() => [
  {
    label: "平均油耗",
    value: fuelStats.value.avgConsumption != null ? String(fuelStats.value.avgConsumption) : "--",
    highlightClass: "green",
  },
  {
    label: "平均行程",
    value: fuelStats.value.avgDailyDistance != null ? String(fuelStats.value.avgDailyDistance) : "--",
  },
  {
    label: "累计油费",
    value: fuelStats.value.totalCost != null ? String(fuelStats.value.totalCost) : "--",
  },
  {
    label: "总计优惠",
    value: fuelStats.value.totalDiscount != null ? String(fuelStats.value.totalDiscount) : "--",
    highlightClass: "green",
  },
]);

async function loadVehicles() {
  // Check user info for family
  try {
    const userStr = uni.getStorageSync("familyhub_user");
    if (userStr) {
      const user = JSON.parse(userStr);
      hasFamilyId.value = !!user.currentFamilyId;
    }
  } catch(e) {}

  if (!hasFamilyId.value) {
    loading.value = false;
    return;
  }

  loading.value = true;
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      const v = res.data[0];
      vehicleId.value = v.id;
      vehicleInfo.value = v;
      await Promise.all([
        loadFuelStats(),
        loadLifecycleStats()
      ]);
    }
  } catch (e) {
    console.error("Failed to fetch vehicles", e);
  } finally {
    loading.value = false;
  }
}

async function loadLifecycleStats() {
  if (!vehicleId.value) return;
  try {
    const res = await api.getVehicleLifecycle(vehicleId.value);
    if (res.code === 200 && res.data) {
      lifecycleStats.value = res.data;
    }
  } catch(e) {
    console.error("Failed to fetch lifecycle stats", e);
  }
}

async function loadFuelStats() {
  if (!vehicleId.value) return;
  try {
    const res = await api.getFuelStats(vehicleId.value);
    if (res.code === 200 && res.data) {
      fuelStats.value = res.data;
      // Convert trend to bar heights
      const trend = res.data.trend || [];
      if (trend.length > 0) {
        const maxVal = Math.max(...trend.map((t) => t.consumption));
        trendBars.value = trend.map((t) =>
          maxVal > 0 ? Math.round((t.consumption / maxVal) * 100) : 0
        );
      }
    }
  } catch (e) {
    console.error("Failed to fetch fuel stats", e);
  }
}

async function handleSaveVehicle() {
  if (!newVehicle.value.brand && !newVehicle.value.series) {
    uni.showToast({ title: "请至少填写品牌或车系", icon: "none" });
    return;
  }
  try {
    const data = {
      brand: newVehicle.value.brand,
      series: newVehicle.value.series,
      plate: newVehicle.value.plate,
      currentMileage: parseInt(newVehicle.value.currentMileage) || 0,
      fuelType: newVehicle.value.fuelType || "92#",
      defaultPrice: newVehicle.value.defaultPrice || "0",
    };

    let res;
    if (isEditMode.value && vehicleId.value) {
      res = await api.updateVehicle(vehicleId.value, data);
    } else {
      res = await api.createVehicle(data);
    }

    if (res.code === 200) {
      uni.showToast({ title: isEditMode.value ? '修改成功' : '添加成功', icon: "success" });
      showAddVehicle.value = false;
      isEditMode.value = false;
      await loadVehicles();
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常", icon: "none" });
  }
}

function openEditVehicle() {
  if (!vehicleInfo.value) return;
  isEditMode.value = true;
  newVehicle.value = {
    brand: vehicleInfo.value.brand || "",
    series: vehicleInfo.value.series || "",
    plate: vehicleInfo.value.plate || "",
    currentMileage: String(vehicleInfo.value.currentMileage || 0),
    fuelType: vehicleInfo.value.fuelType || "92#",
    defaultPrice: vehicleInfo.value.defaultPrice || "8.4",
  };
  showAddVehicle.value = true;
}

function closeVehicleModal() {
  showAddVehicle.value = false;
  isEditMode.value = false;
}

function goToHomeToCreateFamily() {
  uni.switchTab({ url: "/pages/tabbar/home/index" });
}

onMounted(() => {
  loadVehicles();
});
</script>

<style scoped>
.vehicle-hero {
  background: linear-gradient(135deg, #dff7e9 0%, #eaf6ff 100%);
}

.vehicle-hero__row {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
}

.vehicle-hero__grade {
  width: 180rpx;
  height: 180rpx;
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.82);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.vehicle-hero__grade-value {
  margin-top: 8rpx;
  font-size: 64rpx;
  font-weight: 700;
}

.grade-A { color: #1fbe6b; }
.grade-B { color: #88bf22; }
.grade-C { color: #f5b942; }
.grade-D { color: #ea5b5b; }
.grade-N { color: var(--fh-text-muted); }

.trend-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.trend-chart {
  height: 320rpx;
  margin-top: 24rpx;
  padding: 24rpx 0 8rpx;
  display: flex;
  align-items: flex-end;
  gap: 12rpx;
}

.trend-chart__bar-wrap {
  flex: 1;
  display: flex;
  align-items: flex-end;
  height: 100%;
  background: linear-gradient(180deg, rgba(31, 190, 107, 0.04), rgba(31, 190, 107, 0));
  border-radius: 999rpx;
}

.trend-chart__bar {
  width: 100%;
  border-radius: 999rpx;
  background: linear-gradient(180deg, #34d184 0%, #1fbe6b 100%);
}

.trend-legend {
  display: flex;
  gap: 12rpx;
  margin-top: 20rpx;
}

.action-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20rpx;
}

.action-grid__item {
  padding: 24rpx 16rpx;
  border-radius: 24rpx;
  background: var(--fh-bg-soft);
  text-align: center;
}

.action-grid__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: #ffffff;
  font-size: 36rpx;
}

.action-grid__text {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  color: var(--fh-text-primary);
}

.lifecycle-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24rpx;
  margin-bottom: 24rpx;
}

.lifecycle-item__value {
  display: block;
  margin-top: 8rpx;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--fh-text-primary);
}

.lifecycle-total {
  padding-top: 24rpx;
  border-top: 1px solid var(--fh-line);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lifecycle-total__value {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--fh-red);
}

.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.modal-body {
  width: 85%;
  max-height: 80vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx;
  box-shadow: var(--fh-shadow);
}

.form-gap {
  height: 16rpx;
}

.form-gap-lg {
  height: 32rpx;
}

.edit-vehicle-btn {
  position: fixed;
  right: 40rpx;
  top: 200rpx;
  padding: 12rpx 24rpx;
  border-radius: 20rpx;
  background: rgba(0, 0, 0, 0.06);
  font-size: 24rpx;
  color: var(--fh-text-secondary);
}
</style>
