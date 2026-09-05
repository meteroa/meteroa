<template>
  <FHInputModal
    v-model:visible="visible"
    title="编辑车辆及资产信息"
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
        <text class="form-label">能源类型/燃油标号</text>
        <input class="form-input" v-model="form.fuelType" placeholder="如：纯电动 或 95#" />
      </view>
      
      <!-- Asset Info -->
      <view class="form-group">
        <text class="form-label">车辆估值 (元)</text>
        <input class="form-input" type="digit" v-model="form.value" placeholder="当前估算价值" />
      </view>
      <view class="form-group">
        <text class="form-label">购入成本 (元)</text>
        <input class="form-input" type="digit" v-model="form.cost" placeholder="初始购入价格" />
      </view>
      <view class="form-group">
        <text class="form-label">车辆图片</text>
        <view class="image-uploader">
          <view v-for="(img, idx) in images" :key="idx" class="uploaded-img-box">
            <image :src="getAbsoluteUrl(img)" class="uploaded-img" mode="aspectFill"></image>
            <view class="del-img-btn" @click.stop="deleteImage(idx)">×</view>
          </view>
          <view v-if="images.length < 3" class="upload-btn" @click="chooseImage">+</view>
        </view>
      </view>
      
      <!-- Value Changes -->
      <view class="form-group" style="margin-top: 16rpx;" v-if="vehicleId">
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
            <input class="form-input" style="background: #fff;" v-model="ch.remark" placeholder="备注 (可选)" />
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
import { ref, watch } from 'vue';
import FHInputModal from '../../../../components/FHInputModal.vue';
import { api } from '../../../../utils/api';
import config from '../../../../config/index.js';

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

function getAbsoluteUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('blob:')) return url;
  return `${config.baseUrl.replace(/\/api$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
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
</style>
