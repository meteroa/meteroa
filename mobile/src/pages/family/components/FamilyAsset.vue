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
          <view class="expanded-row" style="flex-direction: column; align-items: flex-start; gap: 16rpx; border-top: 1rpx solid #eee; padding-top: 16rpx; margin-top: 8rpx;">
            <view style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
              <text class="expanded-lbl">价值变更记录</text>
              <view class="ai-estimate-btn-mini" @click.stop="openAddChangeForAsset(item)">
                <text>+ 登记价值变更</text>
              </view>
            </view>
            <view v-if="item._changes && item._changes.length > 0" style="display: flex; flex-direction: column; gap: 8rpx; width: 100%;">
              <view v-for="ch in item._changes" :key="ch.id" style="font-size: 24rpx; color: #5f6368; background: #f6f7f8; padding: 12rpx 16rpx; border-radius: 8rpx; width: 100%; box-sizing: border-box; display: flex; justify-content: space-between; align-items: center;">
                <view style="flex: 1; min-width: 0;">
                  <text v-if="ch.changeType === 'value_change'" style="font-weight: 500; color: #1a1a1a;">
                    {{ ch.createdAt ? ch.createdAt.substring(0, 10) : '' }}: 价值变更为 ¥{{ ch.newValue }}
                  </text>
                  <text v-else style="font-weight: 500; color: #1a1a1a;">
                    {{ ch.createdAt ? ch.createdAt.substring(0, 10) : '' }}: {{ ch.remark || '属性更新' }}
                  </text>
                  <text v-if="ch.remark && ch.changeType === 'value_change'" style="display: block; font-size: 22rpx; color: #888; margin-top: 2rpx;">{{ ch.remark }}</text>
                </view>
                <view style="color: #ea5b5b; padding: 4rpx 12rpx; font-size: 22rpx; cursor: pointer;" @click.stop="deleteChangeRecordDirect(item, ch.id)">删除</view>
              </view>
            </view>
            <view v-else style="font-size: 22rpx; color: #999; padding: 4rpx 0;">暂无变更记录</view>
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

      <!-- 实物资产与车辆管理联动选项 -->
      <view v-if="form.assetType === 'physical' && !editId" class="form-group vehicle-link-card">
        <view class="vehicle-toggle-row">
          <view class="vehicle-toggle-info">
            <text class="vehicle-toggle-title">🚗 此实物为机动车辆</text>
            <text class="vehicle-toggle-desc">开启后将同步登记至车辆管理，支持里程与充能追踪</text>
          </view>
          <switch :checked="form.isVehicle" @change="form.isVehicle = $event.detail.value" color="#1fbe6b" style="transform: scale(0.85);" />
        </view>

        <view v-if="form.isVehicle" class="vehicle-fields-box">
          <view class="form-group" style="margin-bottom: 16rpx;">
            <text class="form-label">车牌号</text>
            <input class="form-input" v-model="form.plate" placeholder="如：京A88888（未上牌可留空）" />
          </view>
          <view style="display: flex; gap: 16rpx; margin-bottom: 16rpx;">
            <view class="form-group" style="flex: 1; margin: 0;">
              <text class="form-label">品牌</text>
              <input class="form-input" v-model="form.brand" placeholder="如：特斯拉" />
            </view>
            <view class="form-group" style="flex: 1; margin: 0;">
              <text class="form-label">车系型号</text>
              <input class="form-input" v-model="form.series" placeholder="如：Model Y" />
            </view>
          </view>
          <view style="display: flex; gap: 16rpx; margin-bottom: 8rpx;">
            <view class="form-group" style="flex: 1; margin: 0;">
              <text class="form-label">当前里程 (km)</text>
              <input class="form-input" type="number" v-model="form.currentMileage" placeholder="如：15000" />
            </view>
            <view class="form-group" style="flex: 1; margin: 0;">
              <text class="form-label">能源类型</text>
              <picker :range="fuelTypeOptions" :value="fuelTypeIndex" @change="onFuelTypeChange">
                <view class="form-input" style="display: flex; align-items: center; justify-content: space-between;">
                  <text :style="{ color: form.fuelType ? '#1a1a1a' : '#8f9499' }">{{ form.fuelType || '请选择能源类型' }}</text>
                  <text style="color: #999; font-size: 20rpx;">▼</text>
                </view>
              </picker>
            </view>
          </view>
        </view>
      </view>

      <view class="form-group">
        <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx;">
          <text class="form-label" style="margin: 0;">估算价值（元）</text>
          <view class="ai-estimate-btn" @click="handleAiEstimate">
            <text class="ai-estimate-icon">✨</text>
            <text class="ai-estimate-text">AI 估算价值</text>
          </view>
        </view>
        <input class="form-input" type="digit" v-model="form.value" placeholder="请输入价值或点击 AI 智能估算" />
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
            <image :src="getImageSrc(img)" class="uploaded-img" mode="aspectFill"></image>
            <view class="del-img-btn" @click.stop="deleteImage(idx)">×</view>
          </view>
          <view v-if="images.length < 3" class="upload-btn" @click="chooseImage">+</view>
        </view>
      </view>
      <view class="form-group" style="margin-top: 16rpx;">
        <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx;">
          <text class="form-label" style="margin: 0;">价值变更记录</text>
          <view style="color: #1fbe6b; font-size: 26rpx; font-weight: 500;" @click="addManualChange">+ 添加记录</view>
        </view>
        <view v-for="(ch, idx) in pendingChanges" :key="'p'+idx" class="value-change-item-card">
          <view class="value-change-card-top">
            <text class="value-change-badge">变更记录 #{{ idx + 1 }}</text>
            <view class="value-change-del-btn" @click="removePendingChange(idx)">✕ 删除</view>
          </view>
          <view class="value-change-grid">
            <view class="value-change-field">
              <text class="value-change-label">生效日期</text>
              <input class="value-change-input" v-model="ch.createdAt" placeholder="YYYY-MM-DD" />
            </view>
            <view class="value-change-field">
              <text class="value-change-label">变更为价值 (元)</text>
              <input class="value-change-input" type="digit" v-model="ch.newValue" placeholder="例如 150000" />
            </view>
            <view class="ai-estimate-btn-mini" @click="handleEstimateForPendingChange(ch)">
              <text>✨ AI估值</text>
            </view>
          </view>
          <view class="value-change-field" style="margin-top: 14rpx;">
            <text class="value-change-label">变更原因 / 评估依据</text>
            <input class="value-change-input" v-model="ch.remark" placeholder="如：自然折旧、二手车行情变化、部件维护等" />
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

    <!-- 独立资产变更弹窗 -->
    <FHInputModal
      v-model:visible="showChangeModal"
      title="登记资产价值变更"
      @confirm="submitSingleAssetChange"
    >
      <view style="margin-bottom: 20rpx; padding: 16rpx; background: #f6f7f8; border-radius: 16rpx;">
        <text style="font-size: 26rpx; font-weight: 600; color: #1a1a1a;">{{ activeChangeAsset?.name || '资产' }}</text>
        <text style="display: block; font-size: 22rpx; color: #888; margin-top: 4rpx;">
          当前估值：¥{{ activeChangeAsset?.value || 0 }} · 购入成本：¥{{ activeChangeAsset?.cost || '未填写' }}
        </text>
      </view>
      <view class="form-group">
        <text class="form-label">变更日期</text>
        <FHWheelDatePicker v-model="singleChangeForm.createdAt" placeholder="请选择变更生效日期" />
      </view>
      <view class="form-group">
        <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx;">
          <text class="form-label" style="margin: 0;">变更为价值（元） *</text>
          <view class="ai-estimate-btn" @click="handleEstimateForSingleChangeModal">
            <text class="ai-estimate-icon">✨</text>
            <text class="ai-estimate-text">AI 估算价值</text>
          </view>
        </view>
        <input class="form-input" type="digit" v-model="singleChangeForm.newValue" placeholder="请输入调整后的资产公允估值" />
      </view>
      <view class="form-group">
        <text class="form-label">变更备注说明</text>
        <input class="form-input" v-model="singleChangeForm.remark" placeholder="如：年度折旧调整、二手市场重新评估等" />
      </view>
    </FHInputModal>

  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, getCurrentInstance } from 'vue';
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

// 独立资产变更弹窗状态
const showChangeModal = ref(false);
const activeChangeAsset = ref<any>(null);
const singleChangeForm = ref({
  createdAt: new Date().toISOString().substring(0, 10),
  newValue: '',
  remark: ''
});

defineExpose({ openAddDialog, loadAll });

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

const localPreviews = ref<Record<string, string>>({});

function getAbsoluteUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('blob:') || url.startsWith('file:') || url.startsWith('data:')) return url;
  const base = config.baseUrl.replace(/\/api\/?$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function getImageSrc(url: string) {
  if (localPreviews.value[url]) return localPreviews.value[url];
  return getAbsoluteUrl(url);
}

function previewImage(pics: string[], currentIdx: number) {
  const urls = pics.map(p => getImageSrc(p));
  uni.previewImage({ urls, current: currentIdx });
}

function chooseImage() {
  uni.chooseImage({
    count: 3 - images.value.length,
    success: async (res) => {
      for (const tempPath of res.tempFilePaths) {
        try {
          uni.showLoading({ title: '图片上传中...' });
          const uploadRes = await api.upload(tempPath);
          uni.hideLoading();
          if (uploadRes.code === 200 && uploadRes.data?.url) {
            localPreviews.value[uploadRes.data.url] = tempPath;
            images.value.push(uploadRes.data.url);
          } else {
            uni.showToast({ title: uploadRes.msg || '上传失败', icon: 'none' });
          }
        } catch (e) {
          uni.hideLoading();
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

function getOwnerName(ownerId: number | null) {
  if (!ownerId) return '';
  const p = personEntities.value.find((x: any) => x.ownerId === ownerId);
  if (p) return p.name;
  const m = familyMembers.value.find((x: any) => x.userId === ownerId || x.id === ownerId);
  return m ? (m.nickname || m.name) : '';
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

  try {
    const ctx = uni.createCanvasContext('assetPieChart', instance?.proxy);
    if (!ctx) return;
    const query = uni.createSelectorQuery().in(instance?.proxy);
    query.select('.pie-canvas').boundingClientRect((rect: any) => {
      try {
        if (!rect || !rect.width || !rect.height) return;
        const w = rect.width;
        const h = rect.height;
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.min(cx, cy) - 10;

        if (typeof ctx.clearRect === 'function') {
          ctx.clearRect(0, 0, w, h);
        }
        let startAngle = 0;

        for (const item of chartData.value) {
          const sliceAngle = (item.percent / 100) * 2 * Math.PI;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
          ctx.closePath();
          if (typeof ctx.setFillStyle === 'function') {
            ctx.setFillStyle(item.color);
          }
          ctx.fill();
          startAngle += sliceAngle;
        }

        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.5, 0, 2 * Math.PI);
        if (typeof ctx.setFillStyle === 'function') {
          ctx.setFillStyle('#fff');
        }
        ctx.fill();

        if (typeof ctx.setFontSize === 'function') ctx.setFontSize(14);
        if (typeof ctx.setFillStyle === 'function') ctx.setFillStyle('#333');
        if (typeof ctx.setTextAlign === 'function') ctx.setTextAlign('center');
        if (typeof ctx.fillText === 'function') {
          ctx.fillText(formatMoney(stats.value.totalValue), cx, cy + 5);
        }

        ctx.draw();
      } catch (err) {
        console.error('drawPieChart bounding rect error:', err);
      }
    }).exec();
  } catch (e) {
    console.error('drawPieChart error:', e);
  }
}

function openAddDialog() {
  editId.value = null;
  images.value = [];
  localPreviews.value = {};
  form.value = {
    name: '',
    assetType: 'financial',
    value: '',
    cost: '',
    purchaseDate: '',
    location: '',
    description: '',
    ownerEntityId: [] as number[],
    isVehicle: false,
    plate: '',
    brand: '',
    series: '',
    currentMileage: '',
    fuelType: '汽油',
  };
  typeIndex.value = 0;
  pendingChanges.value = [];
  existingChanges.value = [];
  showAddDialog.value = true;
}

const fuelTypeOptions = ['汽油', '柴油', '纯电', '混动'];
const fuelTypeIndex = computed(() => {
  const idx = fuelTypeOptions.indexOf(form.value.fuelType);
  return idx >= 0 ? idx : 0;
});

function onFuelTypeChange(e: any) {
  form.value.fuelType = fuelTypeOptions[e.detail.value];
}

const isEstimating = ref(false);

async function handleAiEstimate() {
  if (isEstimating.value) return;
  isEstimating.value = true;
  uni.showLoading({ title: 'AI 估算中...' });
  try {
    const payload = {
      assetName: form.value.name,
      assetType: form.value.assetType,
      cost: form.value.cost,
      purchaseDate: form.value.purchaseDate,
      brand: form.value.brand,
      series: form.value.series,
      fuelType: form.value.fuelType,
      currentMileage: form.value.currentMileage,
      description: form.value.description,
      location: form.value.location,
    };
    const res = await api.estimateAssetValue(payload);
    if (res.code === 200 && res.data) {
      form.value.value = String(res.data.estimatedValue);
      uni.showModal({
        title: '✨ AI 估值结果',
        content: `预估当前价值：¥${res.data.estimatedValue.toLocaleString()}\n折旧比例：${res.data.depreciationRate || '正常'}\n\n评估依据：\n${res.data.reasoning}`,
        showCancel: false,
        confirmText: '采纳此估值'
      });
    } else {
      uni.showToast({ title: res.msg || '估算失败', icon: 'none' });
    }
  } catch (err: any) {
    uni.showToast({ title: err?.message || '网络异常', icon: 'none' });
  } finally {
    isEstimating.value = false;
    uni.hideLoading();
  }
}

// 变更记录列表中的单条 AI 估算
async function handleEstimateForPendingChange(ch: any) {
  uni.showLoading({ title: 'AI 估算中...' });
  try {
    const payload = {
      assetName: form.value.name,
      assetType: form.value.assetType,
      cost: form.value.cost,
      purchaseDate: form.value.purchaseDate,
      brand: form.value.brand,
      series: form.value.series,
      fuelType: form.value.fuelType,
      currentMileage: form.value.currentMileage,
      description: form.value.description,
      location: form.value.location,
    };
    const res = await api.estimateAssetValue(payload);
    if (res.code === 200 && res.data) {
      ch.newValue = String(res.data.estimatedValue);
      ch.remark = `AI智能估算（折旧率: ${res.data.depreciationRate || '正常'}）`;
      uni.showToast({ title: '已回填估值', icon: 'success' });
    } else {
      uni.showToast({ title: res.msg || '估算失败', icon: 'none' });
    }
  } catch {
    uni.showToast({ title: '网络异常', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
}

function openAddChangeForAsset(item: any) {
  activeChangeAsset.value = item;
  singleChangeForm.value = {
    createdAt: new Date().toISOString().substring(0, 10),
    newValue: '',
    remark: ''
  };
  showChangeModal.value = true;
}

async function handleEstimateForSingleChangeModal() {
  if (!activeChangeAsset.value) return;
  uni.showLoading({ title: 'AI 估算中...' });
  try {
    const item = activeChangeAsset.value;
    const payload = {
      assetName: item.name,
      assetType: item.assetType,
      cost: item.cost,
      purchaseDate: item.purchaseDate,
      description: item.description,
      location: item.location,
    };
    const res = await api.estimateAssetValue(payload);
    if (res.code === 200 && res.data) {
      singleChangeForm.value.newValue = String(res.data.estimatedValue);
      singleChangeForm.value.remark = `AI估算（折旧率: ${res.data.depreciationRate || '正常'}）`;
      uni.showToast({ title: '已回填估值', icon: 'success' });
    } else {
      uni.showToast({ title: res.msg || '估算失败', icon: 'none' });
    }
  } catch {
    uni.showToast({ title: '网络异常', icon: 'none' });
  } finally {
    uni.hideLoading();
  }
}

async function submitSingleAssetChange() {
  if (!activeChangeAsset.value?.id) return;
  if (!singleChangeForm.value.newValue) {
    uni.showToast({ title: '请输入调整后价值', icon: 'none' });
    return;
  }
  try {
    uni.showLoading({ title: '保存中...' });
    const res = await api.createAssetChange(activeChangeAsset.value.id, {
      changeType: 'value_change',
      newValue: String(singleChangeForm.value.newValue),
      remark: singleChangeForm.value.remark || '手动更新资产价值',
      createdAt: singleChangeForm.value.createdAt ? new Date(singleChangeForm.value.createdAt).toISOString() : new Date().toISOString()
    });
    uni.hideLoading();
    if (res.code === 200) {
      uni.showToast({ title: '变更记录已添加', icon: 'success' });
      showChangeModal.value = false;
      // 刷新当前 asset 的 changes 与资产列表
      const changesRes = await api.getAssetChanges(activeChangeAsset.value.id);
      if (changesRes.code === 200) {
        activeChangeAsset.value._changes = changesRes.data;
      }
      loadAll();
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (err: any) {
    uni.hideLoading();
    uni.showToast({ title: err?.message || '保存失败', icon: 'none' });
  }
}

function deleteChangeRecordDirect(item: any, changeId: number) {
  uni.showModal({
    title: '删除确认',
    content: '确定要删除这条价值变更记录吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteAssetChange(item.id, changeId);
          if (r.code === 200) {
            uni.showToast({ title: '已删除', icon: 'success' });
            item._changes = (item._changes || []).filter((c: any) => c.id !== changeId);
            loadAll();
          }
        } catch {
          uni.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    }
  });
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

    // 如果是新添实物资产且勾选了“机动车辆”，联动调用 createVehicle
    if (!editId.value && form.value.assetType === 'physical' && form.value.isVehicle) {
      uni.showLoading({ title: '保存中...' });
      const vehiclePayload = {
        name: form.value.name,
        plate: form.value.plate || '',
        brand: form.value.brand || form.value.name,
        series: form.value.series || '',
        currentMileage: Number(form.value.currentMileage) || 0,
        fuelType: form.value.fuelType || '92#',
        value: String(form.value.value),
        cost: form.value.cost ? String(form.value.cost) : null,
        purchaseAmount: form.value.cost ? String(form.value.cost) : String(form.value.value),
        purchaseDate: form.value.purchaseDate || null,
        location: form.value.location || null,
        description: form.value.description || null,
        pics: images.value.join(','),
        parentId: form.value.ownerEntityId[0] || null,
      };
      const vRes = await api.createVehicle(vehiclePayload);
      uni.hideLoading();
      if (vRes.code === 200) {
        uni.showToast({ title: '已同步创建车辆及资产', icon: 'success' });
        showAddDialog.value = false;
        loadAll();
        return;
      } else {
        uni.showToast({ title: vRes.msg || '创建车辆失败', icon: 'none' });
        return;
      }
    }

    const payload: any = {
      name: form.value.name,
      assetType: form.value.assetType,
      value: String(form.value.value),
      cost: form.value.cost ? String(form.value.cost) : null,
      purchaseDate: form.value.purchaseDate || null,
      location: form.value.location || null,
      description: form.value.description || null,
      pics: images.value.join(','),
      ownerId: ownerId ? Number(ownerId) : null
    };

    uni.showLoading({ title: '保存中...' });
    const res = editId.value 
      ? await api.updateFamilyAsset(editId.value, payload)
      : await api.createFamilyAsset(payload);
    uni.hideLoading();
      
    if (res.code === 200) {
      const savedAssetId = editId.value || res.data?.id;
      if (savedAssetId) {
        for (const ch of pendingChanges.value) {
          if (ch.newValue || ch.remark) {
            try {
               await api.createAssetChange(savedAssetId, {
                 changeType: ch.newValue ? 'value_change' : 'remark',
                 newValue: ch.newValue ? String(ch.newValue) : null,
                 remark: ch.remark || '',
                 createdAt: ch.createdAt ? new Date(ch.createdAt).toISOString() : new Date().toISOString()
               });
            } catch(e) {}
          }
        }
      }

      uni.showToast({ title: editId.value ? '修改成功' : '添加成功', icon: 'success' });
      showAddDialog.value = false;
      loadAll();
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e: any) {
    uni.hideLoading();
    uni.showToast({ title: e?.message || '保存失败', icon: 'none' });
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

.vehicle-link-card {
  background: #f0faf4;
  border: 1rpx solid #bbf7d0;
  border-radius: 20rpx;
  padding: 20rpx;
  box-sizing: border-box;
  margin-bottom: 24rpx;
}
.vehicle-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.vehicle-toggle-info {
  flex: 1;
  padding-right: 16rpx;
}
.vehicle-toggle-title {
  font-size: 26rpx;
  font-weight: 700;
  color: #166534;
  display: block;
}
.vehicle-toggle-desc {
  font-size: 22rpx;
  color: #15803d;
  display: block;
  margin-top: 4rpx;
}
.vehicle-fields-box {
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx dashed #86efac;
}

.ai-estimate-btn {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: linear-gradient(135deg, #e6f8ef 0%, #d1f2e2 100%);
  border: 1rpx solid #a3e6c5;
  padding: 6rpx 18rpx;
  border-radius: 24rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: #059050;
  cursor: pointer;
  transition: all 0.2s ease;
}
.ai-estimate-btn:active {
  transform: scale(0.96);
  background: #c2ebd6;
}
.ai-estimate-icon {
  font-size: 22rpx;
}
.ai-estimate-text {
  font-size: 22rpx;
}

.ai-estimate-btn-mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f0faf4;
  border: 1rpx solid #a3e6c5;
  color: #059050;
  font-size: 24rpx;
  font-weight: 600;
  padding: 0 16rpx;
  height: 72rpx;
  border-radius: 12rpx;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-sizing: border-box;
}
.ai-estimate-btn-mini:active {
  background: #dcfce7;
}

.value-change-item-card {
  background: #f8fafc;
  border: 2rpx solid #e2e8f0;
  border-radius: 16rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
  position: relative;
}
.value-change-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14rpx;
}
.value-change-badge {
  font-size: 24rpx;
  font-weight: 600;
  color: #1fbe6b;
  background: #e8f8f0;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}
.value-change-del-btn {
  font-size: 24rpx;
  color: #94a3b8;
  padding: 4rpx 8rpx;
}
.value-change-del-btn:active {
  color: #ef4444;
}
.value-change-grid {
  display: flex;
  gap: 12rpx;
  align-items: flex-end;
}
.value-change-field {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.value-change-label {
  font-size: 24rpx;
  font-weight: 500;
  color: #64748b;
  margin-bottom: 8rpx;
}
.value-change-input {
  background: #ffffff;
  border: 2rpx solid #cbd5e1;
  border-radius: 12rpx;
  padding: 0 16rpx;
  height: 72rpx;
  font-size: 28rpx;
  color: #1e293b;
  box-sizing: border-box;
}
</style>
