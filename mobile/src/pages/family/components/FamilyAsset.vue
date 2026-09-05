<template>
  <view>
    <!-- Asset Summary Grid -->
    <view class="asset-summary">
      <view class="asset-stat green">
        <view class="val">{{ getAssetTypeVal('financial') }}</view>
        <view class="lbl">金融资产</view>
      </view>
      <view class="asset-stat blue">
        <view class="val">{{ getAssetTypeVal('real_estate') }}</view>
        <view class="lbl">不动产</view>
      </view>
      <view class="asset-stat purple">
        <view class="val">{{ getAssetTypeVal('physical') }}</view>
        <view class="lbl">实物资产</view>
      </view>
      <view class="asset-stat orange">
        <view class="val">{{ getAssetTypeVal('other') }}</view>
        <view class="lbl">其他</view>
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
      <view v-for="item in assets" :key="item.id" class="record-card-wrap" style="overflow: visible;">
        <view class="asset-item" @click="toggleExpand(item)" style="padding-bottom: 24rpx;">
          <view class="icon-box" :style="{ background: getAssetIconBg(item.assetType) }">
            <text :style="{ color: getAssetIconColor(item.assetType) }" style="font-size: 40rpx;">
              {{ getAssetEmoji(item.assetType) }}
            </text>
          </view>
          <view class="info">
            <view class="name" style="display: flex; align-items: center;">
              {{ item.name }}
              <tm-icon :name="item._expanded ? 'arrow-up-s-line' : 'arrow-down-s-line'" size="20" color="#9ca3af" style="margin-left: 8rpx;"></tm-icon>
            </view>
            <view class="sub">{{ item.assetTypeLabel }} · {{ item.purchaseDate || '无购入日期' }}</view>
          </view>
          <view class="val-actions" style="display: flex; flex-direction: column; align-items: flex-end; justify-content: center; gap: 8rpx;">
            <view class="val" :style="{ color: getAssetIconColor(item.assetType) }">
              ¥{{ formatShortMoney(item.value) }}
            </view>
            <view class="operation-bar" style="margin-top: 4rpx;">
              <view class="circle-btn btn-edit" @click.stop="openEditDialog(item)" style="width: 48rpx; height: 48rpx;">
                <text class="btn-emoji" style="font-size: 24rpx;">✏️</text>
              </view>
              <view class="circle-btn btn-delete" @click.stop="deleteAsset(item)" style="width: 48rpx; height: 48rpx;">
                <text class="btn-emoji" style="font-size: 24rpx;">🗑️</text>
              </view>
            </view>
          </view>
        </view>
        <view v-if="item._expanded" class="asset-expanded">
          <view class="expanded-row" v-if="item.createdAt">
            <text class="expanded-lbl">登记时间</text>
            <text class="expanded-val">{{ item.createdAt }}</text>
          </view>
          <view class="expanded-row" v-if="item.cost">
            <text class="expanded-lbl">购入成本</text>
            <text class="expanded-val">¥{{ item.cost }}</text>
          </view>
          <view class="expanded-row" v-if="item.ownerId">
            <text class="expanded-lbl">所属人</text>
            <text class="expanded-val">{{ getOwnerName(item.ownerId) }}</text>
          </view>
          <view class="expanded-row" v-if="item.updatedAt">
            <text class="expanded-lbl">更新时间</text>
            <text class="expanded-val">{{ item.updatedAt }}</text>
          </view>
          <view class="expanded-row" v-if="item.location">
            <text class="expanded-lbl">存放位置</text>
            <text class="expanded-val">{{ item.location }}</text>
          </view>
          <view class="expanded-row" v-if="item.description">
            <text class="expanded-lbl">备注说明</text>
            <view class="expanded-val" style="flex: 1; word-break: break-all;">
              <FHMentionText :text="item.description" />
            </view>
          </view>
          <view class="expanded-row" v-if="item.entityIds && item.entityIds.length > 0">
            <text class="expanded-lbl">关联实体</text>
            <text class="expanded-val">已关联 {{ item.entityIds.length }} 个实体</text>
          </view>
          <view class="expanded-row" v-if="item.pics" style="flex-direction: column; align-items: flex-start; gap: 16rpx;">
            <text class="expanded-lbl">相关图片</text>
            <view style="display: flex; gap: 16rpx; flex-wrap: wrap;">
              <image v-for="(pic, idx) in item.pics.split(',')" :key="idx" :src="getAbsoluteUrl(pic)" mode="aspectFill" style="width: 140rpx; height: 140rpx; border-radius: 12rpx; border: 1rpx solid #eee;" @click="previewImage(item.pics.split(','), idx)"></image>
            </view>
          </view>
          <view v-if="item._changes && item._changes.length > 0" class="expanded-row" style="flex-direction: column; align-items: flex-start; gap: 16rpx; border-top: 1rpx solid #eee; padding-top: 16rpx; margin-top: 8rpx;">
            <text class="expanded-lbl">价值变更记录</text>
            <view v-for="ch in item._changes" :key="ch.id" style="font-size: 24rpx; color: #5f6368; background: #f6f7f8; padding: 12rpx; border-radius: 8rpx; width: 100%; box-sizing: border-box;">
              <text v-if="ch.changeType === 'value_change'">{{ ch.createdAt.substring(0, 10) }}: 价值变更为 ¥{{ ch.newValue }}</text>
              <text v-else-if="ch.remark">{{ ch.createdAt.substring(0, 10) }}: {{ ch.remark }}</text>
              <text v-else>{{ ch.createdAt.substring(0, 10) }}: 属性更新</text>
            </view>
          </view>
          <view v-if="!item.location && !item.description && !item.pics && (!item._changes || item._changes.length === 0) && (!item.entityIds || item.entityIds.length === 0)" class="expanded-row">
            <text class="expanded-lbl" style="width: 100%; text-align: center;">无更多详细信息</text>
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
            { value: 'financial', label: '金融资产', emoji: '💰' },
            { value: 'real_estate', label: '不动产', emoji: '🏠' },
            { value: 'physical', label: '实物资产', emoji: '🚗' },
            { value: 'other', label: '其他', emoji: '📦' }
          ]"
          v-model="form.assetType"
          :cols="4"
        />
      </view>
      <view class="form-group">
        <text class="form-label">估算价值（元）</text>
        <input class="form-input" type="digit" v-model="form.value" placeholder="请输入价值" />
      </view>
      <view class="form-group">
        <text class="form-label">购入成本</text>
        <input class="form-input" type="digit" v-model="form.cost" placeholder="可选" />
      </view>
      <view class="form-group">
        <text class="form-label">购入日期</text>
        <FHWheelDatePicker v-model="form.purchaseDate" placeholder="可选日期" />
      </view>
      <view class="form-group">
        <text class="form-label">所属人</text>
        <FHEntitySelector v-model="form.ownerEntityId" single filter-type="person">
          <template #trigger="{ open }">
            <view class="form-input" @click="open">
              {{ getOwnerNameByEntity(form.ownerEntityId[0]) || '无（全家共有）' }}
            </view>
          </template>
        </FHEntitySelector>
      </view>
      <view class="form-group">
        <text class="form-label">存放位置</text>
        <input class="form-input" v-model="form.location" placeholder="可选" />
      </view>
      <view class="form-group">
        <text class="form-label">备注说明</text>
        <FHMentionTextarea v-model="form.description" placeholder="可选，输入 @ 关联实体" />
      </view>
      <view class="form-group">
        <text class="form-label">资产图片</text>
        <view class="image-uploader">
          <view v-for="(img, idx) in images" :key="idx" class="uploaded-img-box">
            <image :src="getAbsoluteUrl(img)" class="uploaded-img" mode="aspectFill"></image>
            <view class="del-img-btn" @click.stop="deleteImage(idx)">×</view>
          </view>
          <view v-if="images.length < 3" class="upload-btn" @click="chooseImage">+</view>
        </view>
      </view>
      <view class="form-group" style="margin-top: 16rpx;">
        <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx;">
          <text class="form-label" style="margin: 0;">价值变更记录</text>
          <view style="color: #1fbe6b; font-size: 24rpx;" @click="addManualChange">+ 添加记录</view>
        </view>
        <view v-for="(ch, idx) in pendingChanges" :key="'p'+idx" style="background: #f6f7f8; border-radius: 12rpx; padding: 16rpx; margin-bottom: 12rpx; position: relative;">
          <view class="del-img-btn" style="right: 8rpx; top: 8rpx;" @click="removePendingChange(idx)">✕</view>
          <view class="form-row" style="margin-bottom: 8rpx;">
            <view class="form-group" style="flex: 1; margin: 0; padding-right: 8rpx;">
              <input class="form-input" style="background: #fff;" v-model="ch.createdAt" placeholder="日期 (YYYY-MM-DD)" />
            </view>
            <view class="form-group" style="flex: 1; margin: 0; padding-left: 8rpx;">
              <input class="form-input" style="background: #fff;" type="digit" v-model="ch.newValue" placeholder="变更为价值" />
            </view>
          </view>
          <view class="form-group" style="margin: 0;">
            <input class="form-input" style="background: #fff;" v-model="ch.remark" placeholder="备注说明" />
          </view>
        </view>
        <view v-for="ch in existingChanges" :key="ch.id" style="background: #f6f7f8; border-radius: 12rpx; padding: 16rpx; margin-bottom: 12rpx; font-size: 24rpx; color: #5f6368; position: relative;">
          <view class="del-img-btn" style="right: 8rpx; top: 8rpx; background: rgba(255,0,0,0.5);" @click="deleteChangeRecord(ch.id)">✕</view>
          <text v-if="ch.changeType === 'value_change'">{{ ch.createdAt.substring(0, 10) }}: 价值变更为 ¥{{ ch.newValue }}</text>
          <text v-else-if="ch.remark">{{ ch.createdAt.substring(0, 10) }}: {{ ch.remark }}</text>
          <text v-else>{{ ch.createdAt.substring(0, 10) }}: 属性更新</text>
        </view>
      </view>
    </FHInputModal>

  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, getCurrentInstance } from 'vue';
import { api } from '../../../utils/api';
import FHInputModal from '../../../components/FHInputModal.vue';
import FHPickerGrid from '../../../components/FHPickerGrid.vue';
import FHWheelDatePicker from '../../../components/FHWheelDatePicker.vue';
import FHMentionTextarea from '../../../components/FHMentionTextarea.vue';
import FHEntitySelector from '../../../components/FHEntitySelector.vue';
import FHMentionText from '../../../components/FHMentionText.vue';
import config from '../../../config/index';

const instance = getCurrentInstance();

const assets = ref<any[]>([]);
const stats = ref<any>({ totalValue: 0, totalCount: 0 });
const chartData = ref<any[]>([]);
const showAddDialog = ref(false);
const editId = ref<number | null>(null);
const familyMembers = ref<any[]>([]);
const personEntities = ref<any[]>([]);
const images = ref<string[]>([]);
const pendingChanges = ref<any[]>([]);
const existingChanges = ref<any[]>([]);

defineExpose({ openAddDialog });

// No swipe needed anymore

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
  const emojis: Record<string, string> = { financial: '💰', real_estate: '🏠', physical: '🚗', other: '📦' };
  return emojis[type] || '📦';
};

const getAssetIconBg = (type: string) => {
  const bgs: Record<string, string> = { financial: '#dbeafe', real_estate: '#fed7aa', physical: '#e0e7ff', other: '#f3f4f6' };
  return bgs[type] || '#f3f4f6';
};

const getAssetIconColor = (type: string) => {
  const colors: Record<string, string> = { financial: '#3b82f6', real_estate: '#f97316', physical: '#6366f1', other: '#6b7280' };
  return colors[type] || '#666666';
};

function formatShortMoney(val: any) {
  const num = Number(val || 0);
  if (num >= 10000) {
    return `${(num / 10000).toFixed(num % 10000 === 0 ? 0 : 1)}万`;
  }
  return num.toLocaleString();
}

function getAbsoluteUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${config.baseUrl.replace(/\/api$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}

function previewImage(pics: string[], currentIdx: number) {
  const urls = pics.map(p => getAbsoluteUrl(p));
  uni.previewImage({ urls, current: currentIdx });
}

function chooseImage() {
  uni.chooseImage({
    count: 3 - images.value.length,
    success: async (res) => {
      for (const tempPath of res.tempFilePaths) {
        try {
          const uploadRes = await api.upload(tempPath);
          if (uploadRes.code === 200 && uploadRes.data?.url) {
            images.value.push(uploadRes.data.url);
          }
        } catch (e) {
          uni.showToast({ title: '图片上传失败', icon: 'none' });
        }
      }
    }
  });
}

function deleteImage(i: number) {
  images.value.splice(i, 1);
}

function getOwnerNameByEntity(id: number | null) {
  if (!id) return '';
  const e = personEntities.value.find((x: any) => x.id === id);
  return e ? e.name : '';
}

function addManualChange() {
  pendingChanges.value.push({
    createdAt: new Date().toISOString().substring(0, 10),
    newValue: '',
    remark: ''
  });
}

function removePendingChange(idx: number) {
  pendingChanges.value.splice(idx, 1);
}

function deleteChangeRecord(changeId: number) {
  uni.showModal({
    title: '删除确认',
    content: '确定要删除这条变更记录吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteAssetChange(editId.value!, changeId);
          if (r.code === 200) {
            uni.showToast({ title: '已删除', icon: 'success' });
            existingChanges.value = existingChanges.value.filter(c => c.id !== changeId);
            loadAll();
          }
        } catch(e) {}
      }
    }
  });
}

async function toggleExpand(item: any) {
  item._expanded = !item._expanded;
  if (item._expanded && !item._changesLoaded) {
    try {
      const res = await api.getAssetChanges(item.id);
      if (res.code === 200) {
        item._changes = res.data;
      }
    } catch(e) {}
    item._changesLoaded = true;
  }
}

async function openEditDialog(item: any) {
  editId.value = item.id;
  images.value = item.pics ? item.pics.split(',') : [];
  
  const entityId = item.ownerId ? personEntities.value.find((x: any) => x.ownerId === item.ownerId)?.id : null;

  form.value = {
    name: item.name,
    assetType: item.assetType,
    value: item.value?.toString() || '',
    cost: item.cost?.toString() || '',
    purchaseDate: item.purchaseDate || '',
    location: item.location || '',
    description: item.description || '',
    ownerEntityId: entityId ? [entityId] : []
  };
  
  const foundIdx = typeOptions.findIndex(t => t.value === item.assetType);
  typeIndex.value = foundIdx >= 0 ? foundIdx : 0;
  
  pendingChanges.value = [];
  existingChanges.value = [];
  showAddDialog.value = true;

  try {
    const r = await api.getAssetChanges(item.id);
    if (r.code === 200) existingChanges.value = r.data;
  } catch(e) {}
}

const typeColors: Record<string, string> = {
  financial: '#1fbe6b', real_estate: '#ffb74d', physical: '#4fc3f7', other: '#bdbdbd',
};

const typeOptions = [
  { value: 'financial', label: '金融资产' },
  { value: 'real_estate', label: '不动产' },
  { value: 'physical', label: '实物资产' },
  { value: 'other', label: '其他' },
];
const typeIndex = ref(0);

const form = ref({ name: '', assetType: 'financial', value: '', cost: '', purchaseDate: '', location: '', description: '', ownerEntityId: [] as number[] });

function formatMoney(num: any) {
  if (!num && num !== 0) return '¥0.00';
  return '¥' + Number(num).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getIcon(type: string) {
  const icons: Record<string, string> = {
    financial: 'wallet-line', real_estate: 'home-line', physical: 'car-line', other: 'folder-line',
  };
  return icons[type] || 'folder-line';
}

async function loadAll() {
  try {
    const memRes = await api.getEntities('person');
    if (memRes.code === 200) {
      personEntities.value = memRes.data.items || memRes.data || [];
    }
  } catch(e) {}
  await Promise.all([loadAssets(), loadStats(), loadChart()]);
  await nextTick();
  drawPieChart();
}

async function loadAssets() {
  try {
    const res = await api.getFamilyAssets();
    if (res.code === 200) {
      assets.value = (res.data || []).map((a: any) => ({ ...a, _expanded: false }));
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
  editId.value = null;
  images.value = [];
  form.value = { name: '', assetType: 'property', value: '', cost: '', purchaseDate: '', location: '', description: '', ownerEntityId: [] as number[] };
  typeIndex.value = 0;
  pendingChanges.value = [];
  existingChanges.value = [];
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

// Swipe gestures removed

async function submitForm() {
  if (!form.value.name) return uni.showToast({ title: '请输入名称', icon: 'none' });
  if (!form.value.value) return uni.showToast({ title: '请输入价值', icon: 'none' });

  try {
    const e = personEntities.value.find(x => x.id === form.value.ownerEntityId[0]);
    const ownerId = e ? e.ownerId : null;

    const payload: any = {
      ...form.value,
      value: parseFloat(form.value.value),
      cost: form.value.cost ? parseFloat(form.value.cost) : null,
      pics: images.value.join(','),
      ownerId
    };
    delete payload.ownerEntityId;

    const res = editId.value 
      ? await api.updateFamilyAsset(editId.value, payload)
      : await api.createFamilyAsset(payload);
      
    if (res.code === 200) {
      const savedAssetId = editId.value || res.data.id;
      for (const ch of pendingChanges.value) {
        if (ch.newValue || ch.remark) {
          try {
             await api.createAssetChange(savedAssetId, {
               changeType: ch.newValue ? 'value_change' : 'remark',
               newValue: ch.newValue || null,
               remark: ch.remark || '',
               createdAt: ch.createdAt ? new Date(ch.createdAt).toISOString() : new Date().toISOString()
             });
          } catch(e) {}
        }
      }

      uni.showToast({ title: editId.value ? '修改成功' : '添加成功', icon: 'success' });
      showAddDialog.value = false;
      loadAll();
    }
  } catch (e) {
    uni.showToast({ title: '保存失败', icon: 'none' });
  }
}

function deleteAsset(item: any) {
  uni.showModal({
    title: '确定处置此资产吗？',
    content: '资产将标记为已处置',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteFamilyAsset(item.id);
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

/* Record Cards */
.record-card-wrap { position: relative; margin-bottom: 16rpx; border-radius: 24rpx; background: #ffffff; border: 1rpx solid #e5e5e5; }
.asset-item { display: flex; align-items: center; gap: 24rpx; padding: 28rpx; box-sizing: border-box; }
.asset-item:active { background: #f9fafb; }
.asset-item .icon-box { width: 84rpx; height: 84rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.asset-item .info { flex: 1; min-width: 0; }
.asset-item .info .name { font-size: 28rpx; font-weight: 600; color: #000000; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-item .info .sub { font-size: 24rpx; color: #8f9499; margin-top: 4rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.asset-item .val { font-size: 30rpx; font-weight: 600; text-align: right; }

/* Operation Bar */
.operation-bar { display: flex; align-items: center; gap: 16rpx; margin-top: 8rpx; }
.circle-btn { width: 56rpx; height: 56rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
.btn-edit { background: #fef3c7; }
.btn-delete { background: #fee2e2; }
.btn-emoji { font-size: 28rpx; }

/* Expanded Area */
.asset-expanded { padding: 0 28rpx 28rpx; margin-top: -12rpx; border-top: 1rpx dashed #f0f0f0; padding-top: 16rpx; }
.expanded-row { display: flex; margin-top: 12rpx; }
.expanded-lbl { font-size: 24rpx; color: #8f9499; width: 140rpx; flex-shrink: 0; }
.expanded-val { font-size: 24rpx; color: #333; flex: 1; word-break: break-all; }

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
/* Image Uploader */
.image-uploader {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 10rpx;
}

.uploaded-img-box {
  position: relative;
  width: 140rpx;
  height: 140rpx;
  border-radius: 16rpx;
  border: 1rpx solid #e5e5e5;
  overflow: hidden;
}

.uploaded-img {
  width: 100%;
  height: 100%;
}

.del-img-btn {
  position: absolute;
  top: 4rpx;
  right: 4rpx;
  width: 36rpx;
  height: 36rpx;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  z-index: 10;
}

.upload-btn {
  width: 140rpx;
  height: 140rpx;
  border-radius: 16rpx;
  background: #f6f7f8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48rpx;
  color: #8f9499;
  border: 1rpx dashed #d1d5db;
}

:deep(.picker-grid) {
  gap: 12rpx;
}
:deep(.picker-option) {
  padding: 16rpx 12rpx;
  border-radius: 16rpx;
}
:deep(.picker-option .picker-emoji) {
  font-size: 36rpx;
  margin-bottom: 4rpx;
}
:deep(.picker-option .picker-label) {
  font-size: 22rpx;
}
</style>
