<template>
  <view class="asset-module">
    <!-- 总资产概览 -->
    <view class="summary-card">
      <view class="summary-title">家庭总资产</view>
      <view class="summary-amount">{{ formatMoney(stats.totalValue) }}</view>
      <view class="summary-count">共 {{ stats.totalCount || assets.length }} 项资产</view>
    </view>

    <!-- 饼图 -->
    <view v-if="chartData.length > 0" class="chart-section">
      <view class="fh-section-title">资产分布</view>
      <canvas canvas-id="assetPieChart" class="pie-canvas" id="assetPieChart" />
      <view class="chart-legend">
        <view v-for="item in chartData" :key="item.assetType" class="legend-item">
          <view class="legend-dot" :style="{ background: item.color }" />
          <text class="legend-label">{{ item.assetTypeLabel }}</text>
          <text class="legend-value">{{ formatMoney(item.value) }} ({{ item.percent }}%)</text>
        </view>
      </view>
    </view>

    <!-- 资产列表 -->
    <view class="fh-section-title" style="margin-top: 24rpx;">资产明细</view>
    <view v-for="item in assets" :key="item.id" class="asset-card" @longpress="handleDelete(item.id)">
      <view class="asset-icon-wrap" :style="{ background: typeColors[item.assetType] || '#e0e0e0' }">
        <uni-icons :type="getIcon(item.assetType)" size="26" color="#fff" />
      </view>
      <view class="asset-info">
        <text class="asset-name">{{ item.name }}</text>
        <text class="asset-type">{{ item.assetTypeLabel }}</text>
        <text class="asset-meta" v-if="item.location">{{ item.location }}</text>
      </view>
      <view class="asset-value">{{ formatMoney(parseFloat(item.value)) }}</view>
    </view>

    <view v-if="assets.length === 0" class="empty-state"><text>暂无资产记录</text></view>

    <!-- 添加按钮 -->
    <view class="fab" @click="openAddDialog">
      <uni-icons type="plusempty" size="24" color="#fff" />
    </view>

    <!-- 添加弹窗 -->
    <uni-popup ref="popup" type="bottom" background-color="#fff">
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">添加家庭资产</text>
          <uni-icons type="closeempty" size="24" @click="closeDialog" />
        </view>

        <view class="form-item">
          <text class="label">资产名称</text>
          <input class="input" v-model="form.name" placeholder="如：三室两厅住宅" />
        </view>

        <view class="form-item">
          <text class="label">资产类型</text>
          <picker @change="onTypeChange" :value="typeIndex" :range="typeOptions" range-key="label">
            <view class="uni-input">{{ typeOptions[typeIndex]?.label }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">估算价值（元）</text>
          <input class="input" type="digit" v-model="form.value" placeholder="请输入价值" />
        </view>

        <view class="form-item">
          <text class="label">购入日期</text>
          <picker mode="date" @change="onDateChange">
            <view class="uni-input">{{ form.purchaseDate || '可选' }}</view>
          </picker>
        </view>

        <view class="form-item">
          <text class="label">存放位置</text>
          <input class="input" v-model="form.location" placeholder="可选" />
        </view>

        <view class="form-item">
          <text class="label">备注说明</text>
          <input class="input" v-model="form.description" placeholder="可选" />
        </view>

        <button class="submit-btn" @click="submitForm">保存</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue';
import { api } from '../../../utils/api.js';

const assets = ref([]);
const stats = ref({ totalValue: 0, totalCount: 0 });
const chartData = ref([]);
const popup = ref(null);

const typeColors = {
  property: '#1fbe6b', vehicle: '#4fc3f7', jewelry: '#ffb74d',
  electronics: '#e57373', furniture: '#ba68c8', savings: '#81c784',
  investment: '#64b5f6', other: '#bdbdbd',
};

const typeOptions = [
  { value: 'property', label: '房产' },
  { value: 'vehicle', label: '车辆' },
  { value: 'jewelry', label: '珠宝' },
  { value: 'electronics', label: '电子设备' },
  { value: 'furniture', label: '家具' },
  { value: 'savings', label: '存款' },
  { value: 'investment', label: '投资' },
  { value: 'other', label: '其他' },
];
const typeIndex = ref(0);

const form = ref({ name: '', assetType: 'property', value: '', purchaseDate: '', location: '', description: '' });

function formatMoney(num) {
  if (!num && num !== 0) return '¥0.00';
  return '¥' + Number(num).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getIcon(type) {
  const icons = {
    property: 'home', vehicle: 'car', jewelry: 'star',
    electronics: 'phone', furniture: 'shop', savings: 'wallet',
    investment: 'trending-up', other: 'folder',
  };
  return icons[type] || 'folder';
}

async function loadAll() {
  await Promise.all([loadAssets(), loadStats(), loadChart()]);
  await nextTick();
  drawPieChart();
}

async function loadAssets() {
  try {
    const res = await api.getFamilyAssets();
    if (res.code === 200) {
      assets.value = res.data || [];
    }
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' });
  }
}

async function loadStats() {
  try {
    const res = await api.getFamilyAssetStats();
    if (res.code === 200 && res.data) {
      stats.value = res.data;
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadChart() {
  try {
    const res = await api.getFamilyAssetChart();
    if (res.code === 200 && res.data) {
      chartData.value = res.data.pie || [];
    }
  } catch (e) {
    console.error(e);
  }
}

// 绘制饼图
function drawPieChart() {
  if (chartData.value.length === 0) return;

  const ctx = uni.createCanvasContext('assetPieChart', this);
  const query = uni.createSelectorQuery().in(this);
  query.select('.pie-canvas').boundingClientRect(rect => {
    if (!rect) return;
    const w = rect.width;
    const h = rect.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(cx, cy) - 10;

    ctx.clearRect(0, 0, w, h);
    let startAngle = 0;

    for (const item of chartData.value) {
      const sliceAngle = (item.percent / 100) * 2 * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.setFillStyle(item.color);
      ctx.fill();
      startAngle += sliceAngle;
    }

    // 中心空白（环形效果）
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, 2 * Math.PI);
    ctx.setFillStyle('#fff');
    ctx.fill();

    // 中心文字
    ctx.setFontSize(14);
    ctx.setFillStyle('#333');
    ctx.setTextAlign('center');
    ctx.fillText(formatMoney(stats.value.totalValue), cx, cy + 5);

    ctx.draw();
  }).exec();
}

function openAddDialog() {
  form.value = { name: '', assetType: 'property', value: '', purchaseDate: '', location: '', description: '' };
  typeIndex.value = 0;
  popup.value.open();
}

function closeDialog() {
  popup.value.close();
}

function onTypeChange(e) {
  typeIndex.value = e.detail.value;
  form.value.assetType = typeOptions[typeIndex.value].value;
}

function onDateChange(e) {
  form.value.purchaseDate = e.detail.value;
}

async function submitForm() {
  if (!form.value.name) return uni.showToast({ title: '请输入名称', icon: 'none' });
  if (!form.value.value) return uni.showToast({ title: '请输入价值', icon: 'none' });

  try {
    const res = await api.createFamilyAsset(form.value);
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      closeDialog();
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

function handleDelete(id) {
  uni.showModal({
    title: '确认删除',
    content: '资产将标记为已处置，确定？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamilyAsset(id);
          if (r.code === 200) {
            uni.showToast({ title: '已处置', icon: 'success' });
            loadAll();
          }
        } catch (e) {
          uni.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    }
  });
}

onMounted(() => loadAll());
</script>

<style scoped>
.summary-card {
  background: linear-gradient(135deg, #1fbe6b, #159b56);
  border-radius: 20rpx;
  padding: 32rpx;
  color: white;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(31,190,107,0.3);
}

.summary-title { font-size: 26rpx; opacity: 0.9; }
.summary-amount { font-size: 48rpx; font-weight: bold; margin-top: 8rpx; }
.summary-count { font-size: 22rpx; opacity: 0.8; margin-top: 8rpx; }

.chart-section {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.pie-canvas {
  width: 100%;
  height: 300rpx;
}

.chart-legend {
  margin-top: 16rpx;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 8rpx 0;
  font-size: 24rpx;
}

.legend-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 4rpx;
}

.legend-label { color: #333; min-width: 80rpx; }
.legend-value { color: #666; }

.asset-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 12rpx;
  display: flex;
  align-items: center;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.03);
}

.asset-icon-wrap {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  margin-right: 20rpx;
}

.asset-info { flex: 1; }
.asset-name { font-size: 28rpx; color: #333; font-weight: 500; display: block; }
.asset-type { font-size: 22rpx; color: #999; display: block; margin-top: 4rpx; }
.asset-meta { font-size: 22rpx; color: #999; display: block; }
.asset-value { font-size: 30rpx; font-weight: bold; color: #333; }

.fab {
  position: fixed;
  right: 40rpx;
  bottom: 60rpx;
  width: 100rpx;
  height: 100rpx;
  background: var(--fh-green);
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(31,190,107,0.4);
}

.popup-content { padding: 40rpx; }
.popup-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40rpx; }
.popup-title { font-size: 32rpx; font-weight: bold; }
.form-item { margin-bottom: 30rpx; }
.form-item .label { display: block; font-size: 28rpx; color: #666; margin-bottom: 10rpx; }
.form-item .input, .uni-input {
  width: 100%; height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx;
  font-size: 28rpx; box-sizing: border-box;
}
.uni-input { display: flex; align-items: center; }
.submit-btn { background: var(--fh-green); color: white; border-radius: 40rpx; margin-top: 40rpx; font-size: 32rpx; }
.empty-state { text-align: center; padding: 60rpx 0; color: #999; font-size: 28rpx; }
</style>