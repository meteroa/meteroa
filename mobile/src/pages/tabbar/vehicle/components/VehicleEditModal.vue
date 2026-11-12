<template>
  <FHInputModal
    v-model:visible="visible"
    :title="vehicleId ? '编辑车辆及资产信息' : '添加新车辆'"
    @confirm="submitForm"
  >
    <scroll-view scroll-y style="max-height: 60vh; padding-right: 8rpx;">
      <!-- Vehicle Info -->
      <view class="form-group">
        <text class="form-label">车牌号</text>
        <input class="form-input" v-model="form.plate" placeholder="如：京A88888" />
      </view>
      <view class="form-group">
        <text class="form-label">品牌</text>
        <input class="form-input" v-model="form.brand" placeholder="如：特斯拉" />
      </view>
      <view class="form-group">
        <text class="form-label">车系/型号</text>
        <input class="form-input" v-model="form.series" placeholder="如：Model Y" />
      </view>
      <view class="form-group">
        <text class="form-label">当前里程 (km)</text>
        <input class="form-input" type="number" v-model="form.currentMileage" placeholder="如：50000" />
      </view>
      <view class="form-group">
        <text class="form-label">能源类型/动力形式</text>
        <picker :range="fuelTypeOptions" :value="fuelTypeIndex" @change="onFuelTypeChange">
          <view class="form-input" style="display: flex; align-items: center; justify-content: space-between;">
            <text :style="{ color: form.fuelType ? '#1a1a1a' : '#8f9499' }">{{ form.fuelType || '请选择能源类型' }}</text>
            <text style="color: #999; font-size: 20rpx;">▼</text>
          </view>
        </picker>
      </view>
      
      <!-- Asset Info -->
      <view class="form-group">
        <view style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx;">
          <text class="form-label" style="margin: 0;">车辆估值 (元)</text>
          <view class="ai-estimate-btn" @click="handleAiEstimate">
            <text class="ai-estimate-icon">✨</text>
            <text class="ai-estimate-text">AI 估算价值</text>
          </view>
        </view>
        <input class="form-input" type="digit" v-model="form.value" placeholder="当前估算价值或点击 AI 估算" />
      </view>
      <view class="form-group">
        <text class="form-label">购入成本 (元)</text>
        <input class="form-input" type="digit" v-model="form.cost" placeholder="初始购入价格" />
      </view>
      <view class="form-group">
        <text class="form-label">车辆图片</text>
        <view class="image-uploader">
          <view v-for="(img, idx) in images" :key="idx" class="uploaded-img-box">
            <image :src="getImageSrc(img)" class="uploaded-img" mode="aspectFill"></image>
            <view class="del-img-btn" @click.stop="deleteImage(idx)">×</view>
          </view>
          <view v-if="images.length < 3" class="upload-btn" @click="chooseImage">+</view>
        </view>
      </view>
      
      <!-- Value Changes -->
      <view class="form-group" style="margin-top: 16rpx;" v-if="vehicleId">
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
        
        <view v-for="ch in existingChanges" :key="ch.id" style="background: #f6f7f8; border-radius: 12rpx; padding: 16rpx; margin-bottom: 12rpx; display: flex; justify-content: space-between; align-items: center;">
          <view style="font-size: 24rpx; color: #5f6368; flex: 1;">
            <text v-if="ch.changeType === 'value_change'" style="display: block;">{{ ch.createdAt.substring(0,10) }}: 价值 ¥{{ ch.newValue }}</text>
            <text v-if="ch.remark" style="display: block; font-size: 22rpx; margin-top: 4rpx; color: #888;">备注: {{ ch.remark }}</text>
          </view>
          <view @click="deleteChangeRecord(ch.id)" style="color: #fa5151; font-size: 24rpx; padding: 8rpx;">删除</view>
        </view>
      </view>
    </scroll-view>
  </FHInputModal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { todayStr } from '../../../../utils/date';
import FHInputModal from '../../../../components/FHInputModal.vue';
import { api } from '../../../../utils/api';
import config from '../../../../config/index.js';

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
      assetName: (form.value.brand + ' ' + form.value.series).trim() || '机动车辆',
      assetType: 'vehicle',
      cost: form.value.cost,
      brand: form.value.brand,
      series: form.value.series,
      fuelType: form.value.fuelType,
      currentMileage: form.value.currentMileage,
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

async function handleEstimateForPendingChange(ch: any) {
  uni.showLoading({ title: 'AI 估算中...' });
  try {
    const payload = {
      assetName: `${form.value.brand || ''} ${form.value.series || ''}`.trim() || '车辆',
      assetType: 'physical',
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

const props = defineProps<{
  modelValue: boolean;
  vehicleData: any;
}>();

const emit = defineEmits(['update:modelValue', 'saved']);

const visible = ref(false);
const vehicleId = ref<number | null>(null);
const form = ref<any>({});
const images = ref<string[]>([]);
const pendingChanges = ref<any[]>([]);
const existingChanges = ref<any[]>([]);
const assetId = ref<number | null>(null);

watch(() => props.modelValue, (val) => {
  visible.value = val;
  if (val) {
    initForm();
  }
});

watch(visible, (val) => {
  emit('update:modelValue', val);
});

async function initForm() {
  const v = props.vehicleData || {};
  vehicleId.value = v.id || null;
  assetId.value = v.assetId || null;
  
  form.value = {
    brand: v.brand || '',
    series: v.series || '',
    plate: v.plate || '',
    currentMileage: v.currentMileage?.toString() || '',
    fuelType: v.fuelType || '',
    value: v.value || '',
    cost: v.cost || '',
  };
  
  images.value = v.pics ? v.pics.split(',').filter((x: string) => x) : (v.icon && v.icon !== 'car' && v.icon !== 'default' ? [v.icon] : []);
  pendingChanges.value = [];
  existingChanges.value = [];
  
  if (assetId.value) {
    try {
      const res = await api.getAssetChanges(assetId.value);
      if (res.code === 200) existingChanges.value = res.data;
    } catch(e) {}
  }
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

function addManualChange() {
  pendingChanges.value.push({
    createdAt: todayStr(),
    newValue: '',
    remark: ''
  });
}

function removePendingChange(idx: number) {
  pendingChanges.value.splice(idx, 1);
}

function deleteChangeRecord(changeId: number) {
  if (!assetId.value) return;
  uni.showModal({
    title: '删除确认',
    content: '确定要删除这条变更记录吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          const r = await api.deleteAssetChange(assetId.value!, changeId);
          if (r.code === 200) {
            uni.showToast({ title: '已删除', icon: 'success' });
            existingChanges.value = existingChanges.value.filter((c: any) => c.id !== changeId);
          }
        } catch(e) {}
      }
    }
  });
}

async function submitForm() {
  const payload = {
    ...form.value,
    pics: images.value.join(','),
  };
  
  try {
    uni.showLoading({ title: '保存中...' });
    let res;
    if (vehicleId.value) {
      res = await api.updateVehicle(vehicleId.value, payload);
    } else {
      res = await api.createVehicle(payload);
    }
    
    if (res.code === 200) {
      if (assetId.value && pendingChanges.value.length > 0) {
        for (const ch of pendingChanges.value) {
          if (!ch.newValue) continue;
          await api.createAssetChange(assetId.value, {
            changeType: 'value_change',
            newValue: ch.newValue,
            remark: ch.remark,
            createdAt: ch.createdAt
          });
        }
      }
      uni.hideLoading();
      uni.showToast({ title: '保存成功', icon: 'success' });
      visible.value = false;
      emit('saved');
    } else {
      uni.hideLoading();
      uni.showToast({ title: res.message || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.hideLoading();
    uni.showToast({ title: '请求出错', icon: 'none' });
  }
}
</script>

<style scoped>
.form-group {
  margin-bottom: 24rpx;
  display: flex;
  flex-direction: column;
}
.form-label {
  font-size: 26rpx;
  color: #333;
  margin-bottom: 12rpx;
}
.form-input {
  background: #f6f7f8;
  border-radius: 12rpx;
  padding: 16rpx 24rpx;
  font-size: 28rpx;
  color: #333;
}
.form-row {
  display: flex;
}
.image-uploader {
  display: flex;
  gap: 16rpx;
  flex-wrap: wrap;
}
.uploaded-img-box {
  width: 140rpx;
  height: 140rpx;
  position: relative;
}
.uploaded-img {
  width: 100%;
  height: 100%;
  border-radius: 12rpx;
  border: 1rpx solid #eee;
}
.del-img-btn {
  position: absolute;
  top: -12rpx;
  right: -12rpx;
  background: rgba(0,0,0,0.5);
  color: #fff;
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  z-index: 10;
}
.upload-btn {
  width: 140rpx;
  height: 140rpx;
  border-radius: 12rpx;
  background: #f6f7f8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 60rpx;
  color: #999;
  border: 1rpx dashed #ccc;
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
