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
    </view>
    <view class="asset-list">
      <view v-for="item in assets" :key="item.id" class="record-card-wrap">
        <view class="asset-item" :style="{ transform: `translateX(${item._swipeX || 0}rpx)` }"
          @touchstart="onTouchStart($event, item)" @touchmove="onTouchMove($event, item)" @touchend="onTouchEnd(item)"
          @click="handleAssetClick(item)">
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
        <view class="swipe-actions">
          <view class="swipe-btn delete" @click="handleDelete(item.id)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            <text>删除</text>
          </view>
        </view>
      </view>
      <view v-if="assets.length === 0" style="text-align: center; padding: 60rpx 0; background: #fff; border-radius: 24rpx; border: 1rpx solid #e5e5e5; font-size: 26rpx; color: #8f9499;">
        暂无资产记录
      </view>
    </view>

    <!-- Bottom Sheet Form -->
    <FHInputModal
      v-model:visible="showAddDialog"
      title="添加家庭资产"
      @confirm="submitForm"
    >
      <view class="form-group">
        <text class="form-label">资产名称</text>
        <input class="form-input" v-model="form.name" placeholder="如：三室两厅住宅" />
      </view>
      <view class="form-group">
        <text class="form-label">资产类型</text>
        <FHPickerGrid
          :options="[
            { value: 'real_estate', label: '房产', emoji: '🏠' },
            { value: 'vehicle', label: '车辆', emoji: '🚗' },
            { value: 'deposit', label: '存款/理财', emoji: '💰' },
            { value: 'investment', label: '股票/基金', emoji: '📈' },
            { value: 'other', label: '其他', emoji: '📦' }
          ]"
          v-model="form.assetType"
          :cols="2"
        />
      </view>
      <view class="form-group">
        <text class="form-label">估算价值（元）</text>
        <input class="form-input" type="digit" v-model="form.value" placeholder="请输入价值" />
      </view>
      <view class="form-row">
        <view class="form-group">
          <text class="form-label">购入日期</text>
          <FHWheelDatePicker v-model="form.purchaseDate" placeholder="可选日期" />
        </view>
        <view class="form-group">
          <text class="form-label">存放位置</text>
          <input class="form-input" v-model="form.location" placeholder="可选" />
        </view>
      </view>
      <view class="form-group">
        <text class="form-label">🏷️ 关联实体</text>
        <FHEntitySelector v-model="form.entityIds" />
      </view>
      <view class="form-group">
        <text class="form-label">备注说明</text>
        <FHMentionTextarea v-model="form.description" placeholder="可选，输入 @ 关联实体" />
      </view>
    </FHInputModal>

    <!-- Delete Confirmation Modal -->
    <FHDeleteModal
      v-model:visible="showDeleteModal"
      title="确定处置此资产吗？"
      sub-title="资产将标记为已处置"
      @confirm="confirmDelete"
    />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, getCurrentInstance } from 'vue';
import { api } from '../../../utils/api';
import FHInputModal from '../../../components/FHInputModal.vue';
import FHPickerGrid from '../../../components/FHPickerGrid.vue';
import FHDeleteModal from '../../../components/FHDeleteModal.vue';
import FHWheelDatePicker from '../../../components/FHWheelDatePicker.vue';
import FHMentionTextarea from '../../../components/FHMentionTextarea.vue';
import FHEntitySelector from '../../../components/FHEntitySelector.vue';

const instance = getCurrentInstance();

const assets = ref<any[]>([]);
const stats = ref<any>({ totalValue: 0, totalCount: 0 });
const chartData = ref<any[]>([]);
const showAddDialog = ref(false);

defineExpose({ openAddDialog });

// Swipe state
let touchStartX = 0;
let touchStartY = 0;
let swipedItem: any = null;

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

const form = ref({ name: '', assetType: 'property', value: '', purchaseDate: '', location: '', description: '', entityIds: [] as number[] });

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
      assets.value = (res.data || []).map((a: any) => ({ ...a, _swipeX: 0 }));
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
  form.value = { name: '', assetType: 'property', value: '', purchaseDate: '', location: '', description: '', entityIds: [] };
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

function onOverlayClick(e: any) {
  if (e.target === e.currentTarget) {
    showAddDialog.value = false;
  }
}

// Swipe gesture handlers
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

const showDeleteModal = ref(false);
const deletingAssetId = ref<number | null>(null);

function handleDelete(id: number) {
  const item = assets.value.find((a: any) => a.id === id);
  if (item) item._swipeX = 0;
  if (swipedItem && swipedItem.id === id) swipedItem = null;
  deletingAssetId.value = id;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!deletingAssetId.value) return;
  try {
    const r = await api.deleteFamilyAsset(deletingAssetId.value);
    if (r.code === 200) {
      uni.showToast({ title: '已处置', icon: 'success' });
      showDeleteModal.value = false;
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' });
  }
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

/* Record Cards with Swipe */
.record-card-wrap { position: relative; margin-bottom: 16rpx; overflow: hidden; border-radius: 24rpx; }
.asset-item { display: flex; align-items: center; gap: 24rpx; padding: 28rpx; background: #ffffff; border: 1rpx solid #e5e5e5; border-radius: 24rpx; box-sizing: border-box; position: relative; z-index: 1; transition: transform 0.2s ease; }
.asset-item:active { background: #f9fafb; }
.asset-item .icon-box { width: 84rpx; height: 84rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.asset-item .info { flex: 1; min-width: 0; }
.asset-item .info .name { font-size: 28rpx; font-weight: 600; color: #000000; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-item .info .sub { font-size: 24rpx; color: #8f9499; margin-top: 4rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-item .val { font-size: 30rpx; font-weight: 600; text-align: right; }

/* Swipe Actions */
.swipe-actions { position: absolute; right: 0; top: 0; bottom: 0; display: flex; z-index: 0; }
.swipe-btn { width: 80rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20rpx; font-weight: 500; color: #fff; gap: 4rpx; }
.swipe-btn.delete { background: #ea5b5b; border-radius: 0 24rpx 24rpx 0; }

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
.modal-footer { padding: 16rpx 32rpx calc(16rpx + env(safe-area-inset-bottom)); display: flex; gap: 20rpx; border-top: 1rpx solid #f0f0f0; }
.modal-btn { flex: 1; padding: 28rpx; border-radius: 24rpx; font-size: 30rpx; font-weight: 600; text-align: center; }
.modal-btn.cancel { background: #f6f7f8; color: #5f6368; }
.modal-btn.confirm { background: #1fbe6b; color: #fff; }
</style>
