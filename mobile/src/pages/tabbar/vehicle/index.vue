<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/home/index" />

    <scroll-view scroll-y class="content-scroll">
      <!-- No vehicle prompt -->
      <template v-if="!loading && !vehicleId">
        <view class="empty-prompt-card" v-if="!hasFamilyId">
          <text class="prompt-title">请先创建或加入家庭</text>
          <text class="prompt-desc">车辆和油耗需要归属于一个家庭</text>
          <view class="btn-primary" @click="goToHomeToCreateFamily">去主页设置家庭</view>
        </view>
        <view class="empty-prompt-card" v-else>
          <text class="prompt-title">还没有家庭车辆</text>
          <text class="prompt-desc">添加家庭车辆后即可追踪里程、能耗与各项用车开销</text>
          <view class="btn-primary" style="margin-top: 24rpx;" @click="openAddVehicleModal">+ 添加车辆</view>
        </view>
      </template>

      <template v-if="vehicleId">
        <!-- Vehicle Hero Card (Dark Blue/Purple Premium Gradient) -->
        <view class="vehicle-hero" @click="openEditVehicleModal">
          <view class="vhero-bg-circle"></view>
          <view class="vhero-left">
            <view style="display: flex; align-items: center; gap: 12rpx; flex-wrap: wrap;">
              <text class="vhero-brand">{{ vehicleInfo.brand || '未设置品牌' }}</text>
              <view @click.stop="triggerSwitchVehicle" style="background: rgba(255,255,255,0.2); padding: 4rpx 12rpx; border-radius: 8rpx; font-size: 20rpx; display: flex; align-items: center; gap: 4rpx;">
                切换车辆 <tm-icon name="arrow-down-s-line" size="16"></tm-icon>
              </view>
              <view @click.stop="openAddVehicleModal" style="background: rgba(31,190,107,0.35); border: 1rpx solid rgba(255,255,255,0.4); padding: 4rpx 12rpx; border-radius: 8rpx; font-size: 20rpx; display: flex; align-items: center; gap: 4rpx; color: #fff;">
                + 添加车辆
              </view>
            </view>
            <text class="vhero-model">{{ vehicleInfo.series || vehicleInfo.brand || '未知型号' }}</text>
            <view class="vhero-plate-row">
              <text class="vhero-plate">{{ vehicleInfo.plate || '未上牌' }}</text>
            </view>
            <view class="vhero-stats-row">
              <view class="vhero-stat-item">
                <text class="vhero-stat-val">{{ vehicleInfo.currentMileage || 0 }}</text>
                <text class="vhero-stat-lbl">当前里程 (km)</text>
              </view>
              <view class="vhero-stat-item">
                <text class="vhero-stat-val">{{ vehicleInfo.fuelType || '未知' }}</text>
                <text class="vhero-stat-lbl">{{ isEV ? '能源类型' : '燃油标号' }}</text>
              </view>
            </view>
          </view>
          <view class="vhero-image-badge" v-if="vehicleInfo.pics || vehicleInfo.icon">
            <image class="vhero-image" :src="getVehicleImage(vehicleInfo.pics ? vehicleInfo.pics.split(',')[0] : vehicleInfo.icon)" mode="aspectFill"></image>
          </view>
          
          <view class="vhero-edit-btn" @click.stop="showEditModal = true">
            <tm-icon name="pencil-line" size="28" color="white"></tm-icon>
          </view>
        </view>

        <!-- Quick Entry Row matching demo -->
        <view class="quick-entry-row">
          <button class="btn-quick-primary" @click="goRefuel">{{ isEV ? '⚡ 充能记录' : '⛽ 充能记录' }}</button>
          <button class="btn-quick-secondary" @click="goExpense">💰 车辆费用</button>
          <button class="btn-quick-secondary" @click="goLog">📝 车辆日志</button>
        </view>

        <!-- Fuel Stats Grid (4 columns) -->
        <view class="section-header">
          <text class="section-title">{{ isEV ? '电耗统计' : '能耗统计' }}</text>
          <text class="section-more" @click="goList">详情</text>
        </view>
        <view class="stats-grid">
          <view class="stat-card">
            <view class="stat-val color-green">
              <text class="stat-val-num">{{ fuelStats.avgConsumption || '--' }}</text>
              <text class="stat-unit">{{ isEV ? 'kWh/100km' : 'L/100km' }}</text>
            </view>
            <text class="stat-lbl">{{ isEV ? '平均电耗' : '平均能耗' }}</text>
          </view>
          <view class="stat-card">
            <view class="stat-val color-blue">
              <text class="stat-val-num">{{ avgDistance }}</text>
              <text class="stat-unit">km</text>
            </view>
            <text class="stat-lbl">平均行程</text>
          </view>
          <view class="stat-card">
            <view class="stat-val color-orange">
              <text class="stat-val-num">¥{{ formatShortNum(fuelStats.totalCost) }}</text>
            </view>
            <text class="stat-lbl">{{ isEV ? '累计电费' : '累计油费' }}</text>
          </view>
          <view class="stat-card">
            <view class="stat-val color-green">
              <text class="stat-val-num">¥{{ formatShortNum(fuelStats.totalDiscount) }}</text>
            </view>
            <text class="stat-lbl">总计优惠</text>
          </view>
        </view>

        <!-- 6-Month Energy Consumption Bar Chart -->
        <view class="section-header" v-if="trendCats.length > 0">
          <text class="section-title">近6个月能耗趋势</text>
        </view>
        <view class="chart-card" v-if="trendCats.length > 0">
          <text class="chart-title">{{ isEV ? '能耗 (kWh/100km)' : '能耗 (L/100km)' }}</text>
          <view class="trend-chart-area">
            <FHChart type="column" :categories="trendCats" :series="trendSeries" :height="160" :colors="['#1fbe6b']" />
          </view>
        </view>

        <!-- Fuel Trend Line Chart -->
        <view class="section-header" v-if="trendCats.length > 0">
          <text class="section-title">{{ isEV ? '电耗走势 (近半年)' : '能耗走势 (近半年)' }}</text>
        </view>
        <view class="chart-card" v-if="trendCats.length > 0">
          <text class="chart-title">近 6 个月{{ isEV ? '电耗 (kWh/100km)' : '能耗 (L/100km)' }}</text>
          <view class="trend-chart-area">
            <FHChart type="line" :categories="trendCats" :series="trendSeries" :height="160" :colors="['#1fbe6b']" />
          </view>
        </view>

        <!-- Lifecycle Cost Breakdown (List with colored bullets) -->
        <view class="section-header" v-if="lifecycleStats">
          <text class="section-title">生命周期费用</text>
          <text class="section-more" @click="goReport">报表</text>
        </view>
        <view class="lifecycle-card" v-if="lifecycleStats">
          <view class="lifecycle-list">
            <view v-for="item in lifecycleItems" :key="item.label" class="lifecycle-item">
              <view class="lifecycle-info">
                <view class="lifecycle-dot" :style="{ background: item.color }"></view>
                <text class="lifecycle-name">{{ item.label }}</text>
              </view>
              <text class="lifecycle-amount" :style="{ color: item.color }">{{ item.value }}</text>
            </view>
            <view class="lifecycle-item total-item">
              <view class="lifecycle-info">
                <view class="lifecycle-dot bg-fg"></view>
                <text class="lifecycle-name bold">累计总支出</text>
              </view>
              <text class="lifecycle-amount bold">¥{{ formatShortNum(totalCost) }}</text>
            </view>
          </view>
        </view>

        <!-- Recent Operations -->
        <view class="section-header">
          <text class="section-title">最近记录</text>
          <text class="section-more" @click="goOperations">查看全部</text>
        </view>

        <view v-if="recentOps.length === 0" class="empty-state-card">
          <text class="empty-text">暂无记录</text>
        </view>

        <view v-else class="operations-list">
          <view v-for="item in recentOps" :key="item.id" class="operation-item" @click="handleOpClick(item)">
            <view class="op-icon" :style="{ background: getOpBg(item.type) }">
              <text class="op-emoji">{{ getOpEmoji(item.type) }}</text>
            </view>
            <view class="op-info">
              <text class="op-title">{{ item.title }}</text>
              <text class="op-detail">{{ getOpDetail(item) }}</text>
            </view>
            <view class="op-right">
              <text class="op-amount" v-if="item.amount > 0">-¥{{ formatShortNum(item.amount) }}</text>
              <text class="op-consumption" :class="getConsumptionClass(item)" v-if="item.type === 'fuel' && item.meta?.consumption">
                {{ item.meta.consumption }} {{ isEV ? 'kWh/100km' : 'L/100km' }} {{ parseFloat(item.meta.consumption) > (isEV ? 25 : 10) ? '⚠️' : '' }}
              </text>
              <text class="op-date" v-else>{{ item.date.substring(5) }}</text>
            </view>
          </view>
        </view>
      </template>

      <view style="height: calc(96px + env(safe-area-inset-bottom) + 40rpx);"></view>
    </scroll-view>

    <VehicleEditModal 
      v-model="showEditModal" 
      :vehicle-data="editingVehicleData"
      @saved="loadVehicles"
    />

    <FHTabbar :current="3" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import FHHeader from "../../../components/FHHeader.vue";
import FHTabbar from "../../../components/FHTabbar.vue";

const goBack = () => {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/home/index" });
  }
};
import FHChart from "../../../components/FHChart.vue";
import { api } from "../../../utils/api";
import config from "../../../config/index.js";
import VehicleEditModal from "./components/VehicleEditModal.vue";

const loading = ref(true);
const vehicleList = ref<any[]>([]);
const vehicleId = ref<any>(null);
const vehicleInfo = ref<any>(null);
const fuelStats = ref<any>({});
const lifecycleStats = ref<any>(null);
const hasFamilyId = ref(false);
const recentOps = ref<any[]>([]);
const showEditModal = ref(false);
const editingVehicleData = ref<any>(null);

function openAddVehicleModal() {
  editingVehicleData.value = null;
  showEditModal.value = true;
}

function openEditVehicleModal() {
  editingVehicleData.value = vehicleInfo.value;
  showEditModal.value = true;
}

// Determine if vehicle is an Electric Vehicle (EV)
const isEV = computed(() => {
  if (!vehicleInfo.value || !vehicleInfo.value.fuelType) return false;
  return ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t => 
    vehicleInfo.value.fuelType.toLowerCase().includes(t)
  );
});

function getVehicleImage(icon: string) {
  if (icon && icon !== 'car' && icon !== 'default') {
    if (icon.startsWith('http') || icon.startsWith('blob:')) {
      return icon;
    }
    // config.baseUrl 以 /api 结尾，静态图片需去掉 /api 前缀拼接（图片走 /uploads 静态路径）
    const origin = config.baseUrl.replace(/\/api\/?$/, '');
    return `${origin}${icon.startsWith('/') ? '' : '/'}${icon}`;
  }
  return '/static/default_car_3d.png';
}

// Removed triggerAddVehicle, triggerEditVehicle, and chooseVehicleImage

const totalCost = computed(() => {
  if (!lifecycleStats.value) return 0;
  return Number(lifecycleStats.value.grandTotal) || 0;
});

const LIFECYCLE_COLORS: Record<string, string> = {
  fuel: '#1fbe6b', maintenance: '#4c8df6', insurance: '#f5b942',
  tax: '#ec4899', parking: '#8b5cf6', toll: '#06b6d4',
  wash: '#f97316', other: '#8f9499',
};

const lifecycleItems = computed(() => {
  const stats = lifecycleStats.value;
  if (!stats || !stats.breakdown) return [];
  return stats.breakdown.map((b: any) => ({
    label: b.type === 'fuel' ? (isEV.value ? '总电费' : '总油费') : b.label,
    value: '¥' + formatShortNum(b.total),
    percent: b.percent,
    color: LIFECYCLE_COLORS[b.type] || '#8f9499',
  }));
});

const avgDistance = computed(() => {
  const statsObj = fuelStats.value;
  if (statsObj.totalDistance && statsObj.recordCount && statsObj.recordCount > 1) {
    return Math.round(statsObj.totalDistance / (statsObj.recordCount - 1));
  }
  return 0;
});

const trendCats = computed(() => {
  const trend = fuelStats.value.trend || [];
  return trend.map((t: any) => {
    try {
      const parts = (t.fuelDate || "").split("-");
      if (parts.length >= 2) return `${parseInt(parts[1])}月`;
    } catch {}
    return t.month || t.date || "";
  });
});

const trendSeries = computed(() => {
  const trend = fuelStats.value.trend || [];
  return [{
    name: isEV.value ? "电耗" : "油耗",
    data: trend.map((t: any) => Number(t.consumption) || 0)
  }];
});

function getPercent(val: string | number): number {
  const n = Number(val) || 0;
  if (n === 0 || totalCost.value === 0) return 0;
  return Math.round((n / totalCost.value) * 100);
}

function formatShortNum(val: any): string {
  const n = Number(val) || 0;
  if (n % 1 === 0) return n.toFixed(0);
  return n.toFixed(2);
}

function getOpBg(type: string) {
  const map: Record<string, string> = {
    fuel: "#fff3e0",
    expense: "#fce4ec",
    log: "#f3e5f5"
  };
  return map[type] || "#f5f5f5";
}

function getOpEmoji(type: string) {
  const map: Record<string, string> = {
    fuel: isEV.value ? "⚡" : "⛽",
    expense: "💰",
    log: "📝"
  };
  return map[type] || "⚙️";
}

function getOpDetail(item: any) {
  if (item.type === 'fuel') {
    const unit = isEV.value ? '度' : 'L';
    const label = isEV.value ? '充电' : '加油';
    return `${item.description || label} · ${item.meta?.volume || 0}${unit}`;
  }
  return item.description || '车辆记录';
}

function getConsumptionClass(item: any) {
  const c = parseFloat(item.meta?.consumption || '0');
  const threshold = isEV.value ? 25 : 10;
  return c > threshold ? 'consumption-high' : 'consumption-normal';
}

async function loadVehicles() {
  let currentUserId: number | null = null;
  try {
    const userStr = uni.getStorageSync("familyhub_user");
    if (userStr) {
      const u = JSON.parse(userStr);
      hasFamilyId.value = !!u.currentFamilyId;
      currentUserId = u.id;
    }
  } catch { /* ignore */ }
  if (!hasFamilyId.value) { loading.value = false; return; }
  loading.value = true;
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      vehicleList.value = res.data;
      
      // Default to the one owned by current user, or else the first one
      let v = res.data.find((x: any) => x.ownerId === currentUserId);
      if (!v) v = res.data[0];
      
      // If we already have a selected vehicleId from a switch, try to keep it
      if (vehicleId.value) {
        const found = res.data.find((x: any) => x.id === vehicleId.value);
        if (found) v = found;
      }
      
      vehicleId.value = v.id;
      vehicleInfo.value = v;
      
      await Promise.allSettled([
        loadFuelStats(),
        loadLifecycleStats(),
        loadRecentOps()
      ]);
    } else {
      vehicleList.value = [];
      vehicleId.value = null;
      vehicleInfo.value = null;
    }
  } catch { /* ignore */ } finally { loading.value = false; }
}

function triggerSwitchVehicle() {
  const items = vehicleList.value.map(v => `${v.plate || ''} ${v.brand || ''}${v.series || ''}`.trim() || v.name || '车辆');
  items.push('+ 添加新车辆');
  uni.showActionSheet({
    itemList: items,
    success: (res) => {
      if (res.tapIndex === items.length - 1) {
        openAddVehicleModal();
        return;
      }
      const v = vehicleList.value[res.tapIndex];
      vehicleId.value = v.id;
      vehicleInfo.value = v;
      loadFuelStats();
      loadLifecycleStats();
      loadRecentOps();
    }
  });
}

async function loadLifecycleStats() {
  if (!vehicleId.value) return;
  try { const res = await api.getVehicleLifecycle(vehicleId.value); if (res.code === 200 && res.data) lifecycleStats.value = res.data; } catch { /* ignore */ }
}

async function loadFuelStats() {
  if (!vehicleId.value) return;
  try {
    const res = await api.getFuelStats(vehicleId.value);
    if (res.code === 200 && res.data) {
      fuelStats.value = res.data;
    }
  } catch { /* ignore */ }
}

async function loadRecentOps() {
  if (!vehicleId.value) return;
  try {
    const res = await api.getVehicleOperations(vehicleId.value, { page: 1, size: 5 });
    if (res.code === 200 && res.data) {
      recentOps.value = res.data.items || [];
    }
  } catch (e) {
    console.error(e);
  }
}

// Removed handleSaveVehicle

function handleOpClick(item: any) {
  if (item.description) {
    uni.showModal({
      title: item.title,
      content: `${item.date} | 里程: ${item.mileage || '--'}KM\n\n${item.description}`,
      showCancel: false
    });
  }
}

function goToHomeToCreateFamily() { uni.reLaunch({ url: "/pages/tabbar/home/index" }); }
function goRefuel() { uni.navigateTo({ url: "/pages/vehicle/refuel" }); }
function goExpense() { uni.navigateTo({ url: "/pages/vehicle/expense" }); }
function goLog() { uni.navigateTo({ url: "/pages/vehicle/log" }); }
function goList() { uni.navigateTo({ url: "/pages/vehicle/list" }); }
function goOperations() { uni.navigateTo({ url: `/pages/vehicle/operations?vehicleId=${vehicleId.value}` }); }
function goReport() { uni.showToast({ title: "费用报表生成中", icon: "none" }); }

onShow(() => { loadVehicles(); });
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f6f7f8; overflow: hidden; box-sizing: border-box; }
.content-scroll { flex: 1; height: 0; overflow-y: auto; overflow-x: hidden; padding: 24rpx; box-sizing: border-box; }

/* Vehicle Hero Card */
.vehicle-hero { position: relative; overflow: hidden; background: linear-gradient(135deg, #1a1a2e 0%, #2d2d5e 100%); border-radius: 32rpx; padding: 40rpx; color: #ffffff; box-shadow: 0 8rpx 24rpx rgba(26, 26, 46, 0.15); animation: fadeIn 0.3s ease; }
.vhero-bg-circle { position: absolute; top: -100rpx; right: -40rpx; width: 400rpx; height: 400rpx; background: rgba(255, 255, 255, 0.04); border-radius: 50%; pointer-events: none; }
.vhero-left { position: relative; z-index: 3; display: flex; flex-direction: column; width: 100%; }
.vhero-brand { font-size: 26rpx; opacity: 0.7; }
.vhero-model { font-size: 42rpx; font-weight: 700; margin-top: 4rpx; letter-spacing: -1rpx; max-width: calc(100% - 240rpx); word-break: break-all; }
.vhero-plate-row { margin-top: 12rpx; max-width: calc(100% - 240rpx); }
.vhero-plate { display: inline-block; background: rgba(255, 255, 255, 0.12); padding: 6rpx 20rpx; border-radius: 12rpx; font-size: 26rpx; letter-spacing: 2rpx; font-weight: 600; }
.vhero-stats-row { display: flex; gap: 48rpx; margin-top: 32rpx; }
.vhero-stat-item { display: flex; flex-direction: column; }
.vhero-stat-val { font-size: 36rpx; font-weight: 600; }
.vhero-image-badge {
  position: absolute;
  top: 32rpx;
  right: 32rpx;
  width: 220rpx;
  height: 148rpx;
  border-radius: 20rpx;
  border: 3rpx solid rgba(255, 255, 255, 0.28);
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.4), inset 0 0 0 1rpx rgba(255, 255, 255, 0.15);
  background: rgba(0, 0, 0, 0.25);
  overflow: hidden;
  z-index: 3;
}
.vhero-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.vhero-edit-btn:active { background: rgba(255, 255, 255, 0.25); }

/* Quick Entry Row */
.quick-entry-row { display: flex; gap: 16rpx; margin-top: 24rpx; }
.btn-quick-primary { flex: 1; padding: 24rpx 12rpx; background: #07c160; color: #ffffff; border: none; border-radius: 24rpx; font-size: 26rpx; font-weight: 600; text-align: center; white-space: nowrap; transition: background 0.15s ease; }
.btn-quick-primary:active { background: #059050; }
.btn-quick-secondary { flex: 1; padding: 24rpx 12rpx; background: #ffffff; color: #1a1a1a; border: 1.5px solid #e0e0e0; border-radius: 24rpx; font-size: 26rpx; font-weight: 500; text-align: center; white-space: nowrap; }
.btn-quick-secondary:active { background: #f7f7f7; }

/* Section Header */
.section-header { display: flex; justify-content: space-between; align-items: center; margin: 40rpx 0 20rpx; }
.section-title { font-size: 32rpx; font-weight: 600; color: #1a1a1a; }
.section-more { font-size: 26rpx; color: #576b95; font-weight: 500; }

/* Fuel Stats Grid */
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16rpx; animation: fadeIn 0.3s ease 0.08s both; }
.stat-card { background: #ffffff; border: 1rpx solid #e0e0e0; border-radius: 24rpx; padding: 28rpx 20rpx; text-align: center; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.stat-val { font-size: 32rpx; font-weight: 700; line-height: 1.2; display: flex; flex-direction: row; align-items: baseline; justify-content: center; gap: 4rpx; }
.stat-val-num { display: inline; }
.stat-unit { font-size: 18rpx; font-weight: 400; color: #888888; }
.color-green { color: #07c160; }
.color-blue { color: #576b95; }
.color-orange { color: #fab702; }
.stat-lbl { font-size: 20rpx; color: #888888; margin-top: 8rpx; display: block; }

/* Chart Card */
.chart-card { background: #ffffff; border: 1rpx solid #e0e0e0; border-radius: 24rpx; padding: 32rpx; animation: fadeIn 0.3s ease 0.15s both; }
.chart-title { font-size: 26rpx; font-weight: 600; margin-bottom: 24rpx; color: #555555; display: block; }
.trend-chart-area { height: 320rpx; }

/* Lifecycle Cost Breakdown */
.lifecycle-card { background: #ffffff; border: 1rpx solid #e0e0e0; border-radius: 24rpx; padding: 0 32rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.lifecycle-list { display: flex; flex-direction: column; }
.lifecycle-item { display: flex; justify-content: space-between; align-items: center; padding: 28rpx 0; border-bottom: 1rpx solid #e0e0e0; }
.lifecycle-info { display: flex; align-items: center; gap: 20rpx; }
.lifecycle-dot { width: 16rpx; height: 16rpx; border-radius: 50%; }
.lifecycle-name { font-size: 28rpx; color: #555555; }
.lifecycle-name.bold { font-weight: 600; color: #1a1a1a; }
.lifecycle-amount { font-size: 28rpx; font-weight: 600; }
.lifecycle-amount.bold { font-weight: 700; font-size: 34rpx; color: #1a1a1a; }
.total-item { border-bottom: none; border-top: 2rpx dashed #e0e0e0; margin-top: 8rpx; padding-top: 36rpx; padding-bottom: 16rpx; background: linear-gradient(to right, #e6f8ef, #ffffff); margin-left: -32rpx; margin-right: -32rpx; padding-left: 32rpx; padding-right: 32rpx; border-radius: 0; }
.bg-fg { background-color: #07c160; }

/* Operations List */
.operations-list { display: flex; flex-direction: column; gap: 16rpx; }
.operation-item { display: flex; align-items: center; gap: 24rpx; padding: 28rpx; background: #ffffff; border: 1rpx solid #e0e0e0; border-radius: 24rpx; cursor: pointer; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03); }
.op-icon { width: 80rpx; height: 80rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; font-size: 36rpx; flex-shrink: 0; }
.op-info { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.op-title { font-size: 28rpx; font-weight: 500; color: #1a1a1a; }
.op-detail { font-size: 22rpx; color: #888888; }
.op-right { text-align: right; display: flex; flex-direction: column; gap: 4rpx; }
.op-amount { font-size: 28rpx; font-weight: 600; color: #fa5151; }
.op-consumption { font-size: 24rpx; font-weight: 500; }
.op-consumption.consumption-normal { color: #07c160; }
.op-consumption.consumption-high { color: #fa5151; }
.op-date { font-size: 22rpx; color: #888888; }

.empty-state-card { background: #ffffff; border-radius: 24rpx; padding: 60rpx 0; text-align: center; border: 1rpx solid #e0e0e0; }
.empty-text { font-size: 26rpx; color: #888888; }

.empty-prompt-card { background: #ffffff; border-radius: 24rpx; padding: 48rpx; text-align: center; border: 1rpx solid #e0e0e0; }
.modal-form-wrap { padding-top: 16rpx; display: flex; flex-direction: column; }
.fuel-type-dropdown { position: absolute; top: 84rpx; left: 0; right: 0; background: #ffffff; border: 1rpx solid #e0e0e0; border-radius: 12rpx; box-shadow: 0 8rpx 32rpx rgba(0,0,0,0.12); z-index: 10; overflow: hidden; }
.fuel-type-option { display: flex; align-items: center; justify-content: space-between; padding: 24rpx 20rpx; font-size: 28rpx; color: #1a1a1a; border-bottom: 1rpx solid #eeeeee; }
.fuel-type-option:active { background: #e6f8ef; }
.fuel-type-option:last-child { border-bottom: none; }
.fuel-type-option.selected { color: #07c160; font-weight: 600; background: #e6f8ef; }

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

</style>
