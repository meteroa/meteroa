<template>
  <view class="fh-page">
    <view class="fh-card">
      <view class="fh-section-title">车辆日志录入</view>

      <view class="form-field">
        <text class="form-field__label">日志类型 *</text>
        <picker @change="onTypeChange" :value="typeIndex" :range="types" range-key="label">
          <view class="fh-input fh-input--picker">
            {{ types[typeIndex]?.label || '请选择日志类型' }}
          </view>
        </picker>
      </view>

      <view class="form-field">
        <text class="form-field__label">记录日期 *</text>
        <picker mode="date" :value="form.logDate" @change="onDateChange">
          <view class="fh-input fh-input--picker">
            {{ form.logDate || '请选择发生日期' }}
          </view>
        </picker>
      </view>

      <view class="form-field">
        <text class="form-field__label">日志标题 *</text>
        <input class="fh-input" v-model="form.title" placeholder="如：车辆年检、违章记录等" />
      </view>

      <view class="form-field">
        <text class="form-field__label">详细说明（选填）</text>
        <textarea class="fh-input" style="height: 120rpx; padding-top: 20rpx" v-model="form.content" placeholder="更详细的说明..."></textarea>
      </view>

      <view class="form-field">
        <text class="form-field__label">当前里程（选填，公里）</text>
        <input class="fh-input" type="number" v-model="form.mileage" placeholder="录入里程将同步更新车辆状态" />
      </view>
    </view>

    <view class="fh-button fh-button--primary" :class="{ 'fh-button--loading': saving }" @click="handleSave">
      {{ saving ? '保存中...' : '保存日志' }}
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../../utils/api.js';

const saving = ref(false);
const vehicleId = ref(null);

const types = [
  { value: 'mileage_update', label: '更新里程' },
  { value: 'maintenance_detail', label: '保养记录' },
  { value: 'violation', label: '违章记录' },
  { value: 'inspection', label: '车辆年检' },
  { value: 'custom', label: '自定义记录' }
];

const typeIndex = ref(0);
const now = new Date();

const form = ref({
  logType: types[0].value,
  logDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
  title: '',
  content: '',
  mileage: ''
});

function onTypeChange(e) {
  typeIndex.value = e.detail.value;
  form.value.logType = types[typeIndex.value].value;
}

function onDateChange(e) {
  form.value.logDate = e.detail.value;
}

async function loadVehicle() {
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      vehicleId.value = res.data[0].id;
    }
  } catch (e) {
    console.error(e);
  }
}

async function handleSave() {
  if (!form.value.title) {
    uni.showToast({ title: '请输入标题', icon: 'none' });
    return;
  }
  if (!vehicleId.value) {
    uni.showToast({ title: '没有找到车辆', icon: 'none' });
    return;
  }
  if (saving.value) return;

  saving.value = true;
  try {
    const data = {
      logType: form.value.logType,
      logDate: form.value.logDate,
      title: form.value.title,
      content: form.value.content || null,
      mileage: form.value.mileage ? parseInt(form.value.mileage) : null
    };

    const res = await api.createVehicleLog(vehicleId.value, data);
    if (res.code === 200) {
      uni.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        uni.navigateBack();
      }, 800);
    } else {
      uni.showToast({ title: res.msg || '保存失败', icon: 'none' });
    }
  } catch (e) {
    uni.showToast({ title: '网络异常', icon: 'none' });
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadVehicle();
});
</script>

<style scoped>
.form-field + .form-field {
  margin-top: 24rpx;
}

.form-field__label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 26rpx;
  color: var(--fh-text-secondary);
}

.fh-input--picker {
  display: flex;
  align-items: center;
}
</style>
