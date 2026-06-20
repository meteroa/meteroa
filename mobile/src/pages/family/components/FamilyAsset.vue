<template>
  <view>
    <!-- Asset Summary Grid -->
    <view class="asset-summary">
      <view class="asset-stat green">
        <view class="val">{{ getAssetTypeVal('property') }}</view>
        <view class="lbl">房产</view>
      </view>
      <view class="asset-stat blue">
        <view class="val">{{ getAssetTypeVal('vehicle') }}</view>
        <view class="lbl">车辆</view>
      </view>
      <view class="asset-stat purple">
        <view class="val">{{ getAssetTypeVal('savings') }}</view>
        <view class="lbl">存款</view>
      </view>
      <view class="asset-stat orange">
        <view class="val">{{ getAssetTypeVal('investment') }}</view>
        <view class="lbl">投资</view>
      </view>
    </view>

    <!-- Distribution Chart Card -->
    <view v-if="chartData.length > 0" class="asset-chart-card">
      <text class="section-title">资产分布</text>
      <canvas canvas-id="assetPieChart" class="pie-canvas" id="assetPieChart"></canvas>
      <view style="margin-top: 16rpx;">
        <view v-for="item in chartData" :key="item.assetType" style="display: flex; align-items: center; gap: 12rpx; padding: 8rpx 0; font-size: 24rpx;">
          <view style="width: 20rpx; height: 20rpx; border-radius: 4rpx;" :style="{ background: item.color }"></view>
          <text style="color: #333; min-width: 80rpx;">{{ item.assetTypeLabel }}</text>
          <text style="color: #666;">{{ formatMoney(item.value) }} ({{ item.percent }}%)</text>
        </view>
      </view>
    </view>

    <!-- Asset 明细列表 -->
    <view style="display: flex; justify-content: space-between; align-items: center; margin-top: 32rpx; margin-bottom: 20rpx;">
      <text class="section-title" style="margin: 0;">资产明细</text>
      <view @click="openAddDialog" style="color: #1fbe6b; font-size: 26rpx; font-weight: 600; display: flex; align-items: center; gap: 4rpx; cursor: pointer;">
        <tm-icon name="add-line" size="14" color="#1fbe6b"></tm-icon>
        <text>添加资产</text>
      </view>
    </view>
    <view class="asset-list">
      <view v-for="item in assets" :key="item.id" class="asset-item" @click="handleAssetClick(item)" @longpress="handleDelete(item.id)">
        <view class="icon-box" :style="{ background: getAssetIconBg(item.assetType) }">
          <text :style="{ color: getAssetIconColor(item.assetType) }" style="font-size: 40rpx;">
            {{ getAssetEmoji(item.assetType) }}
          </text>
        </view>
        <view class="info">
          <view class="name">{{ item.name }}</view>
          <view class="sub">{{ item.assetTypeLabel }} · {{ item.purchaseDate || '无购入日期' }}</view>
        </view>
        <view class="val" :style="{ color: getAssetIconColor(item.assetType) }">
          ¥{{ formatShortMoney(item.value) }}
        </view>
      </view>
      <view v-if="assets.length === 0" style="text-align: center; padding: 60rpx 0; background: #fff; border-radius: 24rpx; border: 1rpx solid #e5e5e5; font-size: 26rpx; color: #8f9499;">
        暂无资产记录
      </view>
    </view>

    <tm-modal v-model:show="showAddDialog" title="添加家庭资产" :height="750">
      <view style="margin-bottom: 30rpx;">
        <tm-text label="资产名称" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <tm-input v-model="form.name" placeholder="如：三室两厅住宅"></tm-input>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="资产类型" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <picker @change="onTypeChange" :value="typeIndex" :range="typeOptions" range-key="label">
          <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ typeOptions[typeIndex]?.label }}</view>
        </picker>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="估算价值（元）" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <tm-input v-model="form.value" placeholder="请输入价值" type="digit"></tm-input>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="购入日期" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <picker mode="date" @change="onDateChange">
          <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">{{ form.purchaseDate || '可选' }}</view>
        </picker>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="存放位置" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <tm-input v-model="form.location" placeholder="可选"></tm-input>
      </view>
      <view style="margin-bottom: 30rpx;">
        <tm-text label="备注说明" font-size="28" color="#666" _style="margin-bottom: 10rpx; display: block;"></tm-text>
        <tm-input v-model="form.description" placeholder="可选"></tm-input>
      </view>
      <tm-button color="green" :block="true" @click="submitForm" :round="40">
        <tm-icon name="check-line" size="18" color="white"></tm-icon>
        <tm-text label="保存" color="white" font-size="28" _style="margin-left: 8rpx;"></tm-text>
      </tm-button>
    </tm-modal>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, getCurrentInstance } from 'vue';
import { api } from '../../../utils/api';

const instance = getCurrentInstance();

const assets = ref<any[]>([]);
const stats = ref<any>({ totalValue: 0, totalCount: 0 });
const chartData = ref<any[]>([]);
const showAddDialog = ref(false);

const getAssetTypeVal = (type: string) => {
  if (!stats.value || !stats.value.byType) return '¥0';
  const found = stats.value.byType.find((item: any) => item.assetType === type);
  if (!found) return '¥0';
  const val = Number(found.value);
  if (val >= 10000) {
    return `¥${(val / 10000).toFixed(val % 10000 === 0 ? 0 : 1)}万`;
  }
  return `¥${val.toLocaleString()}`;
};

const getAssetEmoji = (type: string) => {
  const emojis: Record<string, string> = { property: '🏠', vehicle: '🚗', savings: '🏦', investment: '📈', jewelry: '💎', electronics: '📱', furniture: '🛋️', other: '💼' };
  return emojis[type] || '💼';
};

const getAssetIconBg = (type: string) => {
  const bgs: Record<string, string> = { property: '#e8f5e9', vehicle: '#e3f2fd', savings: '#f3e5f5', investment: '#fff3e0', other: '#f3f4f6' };
  return bgs[type] || '#f3f4f6';
};

const getAssetIconColor = (type: string) => {
  const colors: Record<string, string> = { property: '#2e7d32', vehicle: '#1565c0', savings: '#6a1b9a', investment: '#e65100', other: '#666666' };
  return colors[type] || '#666666';
};

function formatShortMoney(val: any) {
  const num = Number(val || 0);
  if (num >= 10000) {
    return `${(num / 10000).toFixed(num % 10000 === 0 ? 0 : 1)}万`;
  }
  return num.toLocaleString();
}

function handleAssetClick(item: any) {
  uni.navigateTo({ url: '/pages/asset/index' });
}

const typeColors: Record<string, string> = {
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

function formatMoney(num: any) {
  if (!num && num !== 0) return '¥0.00';
  return '¥' + Number(num).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getIcon(type: string) {
  const icons: Record<string, string> = {
    property: 'home-line', vehicle: 'car-line', jewelry: 'star-line',
    electronics: 'phone-line', furniture: 'store-2-line', savings: 'wallet-line',
    investment: 'stock-line', other: 'folder-line',
  };
  return icons[type] || 'folder-line';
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

function drawPieChart() {
  if (chartData.value.length === 0) return;

  const ctx = uni.createCanvasContext('assetPieChart', instance?.proxy);
  const query = uni.createSelectorQuery().in(instance?.proxy);
  query.select('.pie-canvas').boundingClientRect((rect: any) => {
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

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, 2 * Math.PI);
    ctx.setFillStyle('#fff');
    ctx.fill();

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
  showAddDialog.value = true;
}

function onTypeChange(e: any) {
  typeIndex.value = e.detail.value;
  form.value.assetType = typeOptions[typeIndex.value].value;
}

function onDateChange(e: any) {
  form.value.purchaseDate = e.detail.value;
}

async function submitForm() {
  if (!form.value.name) return uni.showToast({ title: '请输入名称', icon: 'none' });
  if (!form.value.value) return uni.showToast({ title: '请输入价值', icon: 'none' });

  try {
    const res = await api.createFamilyAsset(form.value);
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      showAddDialog.value = false;
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

function handleDelete(id: number) {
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
.asset-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16rpx; margin-bottom: 32rpx; }
.asset-stat { border-radius: 20rpx; padding: 20rpx 8rpx; text-align: center; box-sizing: border-box; }
.asset-stat .val { font-size: 28rpx; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-stat .lbl { font-size: 22rpx; margin-top: 4rpx; display: block; }
.asset-stat.green { background: rgba(31, 190, 107, 0.08); border: 1rpx solid rgba(31, 190, 107, 0.3); }
.asset-stat.green .val { color: #1fbe6b; }
.asset-stat.green .lbl { color: #1fbe6b; opacity: 0.8; }
.asset-stat.blue { background: rgba(76, 141, 246, 0.08); border: 1rpx solid rgba(76, 141, 246, 0.3); }
.asset-stat.blue .val { color: #4c8df6; }
.asset-stat.blue .lbl { color: #4c8df6; opacity: 0.8; }
.asset-stat.purple { background: rgba(139, 92, 246, 0.08); border: 1rpx solid rgba(139, 92, 246, 0.3); }
.asset-stat.purple .val { color: #8b5cf6; }
.asset-stat.purple .lbl { color: #8b5cf6; opacity: 0.8; }
.asset-stat.orange { background: rgba(245, 185, 66, 0.08); border: 1rpx solid rgba(245, 185, 66, 0.3); }
.asset-stat.orange .val { color: #e65100; }
.asset-stat.orange .lbl { color: #e65100; opacity: 0.8; }

.asset-chart-card { background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; padding: 32rpx; margin-bottom: 32rpx; box-sizing: border-box; }
.section-title { font-size: 28rpx; font-weight: 700; color: #000000; }

.pie-canvas {
  width: 100%;
  height: 300rpx;
}

.asset-list { display: flex; flex-direction: column; gap: 16rpx; }
.asset-item { display: flex; align-items: center; gap: 24rpx; padding: 28rpx; background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; box-sizing: border-box; }
.asset-item:active { background: #f9fafb; }
.asset-item .icon-box { width: 84rpx; height: 84rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.asset-item .info { flex: 1; min-width: 0; }
.asset-item .info .name { font-size: 28rpx; font-weight: 600; color: #000000; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-item .info .sub { font-size: 24rpx; color: #8f9499; margin-top: 4rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-item .val { font-size: 30rpx; font-weight: 600; text-align: right; }
</style>
