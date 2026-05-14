<template>
  <view class="fh-page">
    <view class="fh-card">
      <view class="fh-section-title">车辆费用录入</view>

      <view class="form-field">
        <text class="form-field__label">费用类型 *</text>
        <picker @change="onTypeChange" :value="typeIndex" :range="types" range-key="label">
          <view class="fh-input fh-input--picker">
            {{ types[typeIndex]?.label || '请选择费用类型' }}
          </view>
        </picker>
      </view>

      <view class="form-field">
        <text class="form-field__label">发生日期 *</text>
        <picker mode="date" :value="form.expenseDate" @change="onDateChange">
          <view class="fh-input fh-input--picker">
            {{ form.expenseDate || '请选择发生日期' }}
          </view>
        </picker>
      </view>

      <view class="form-field">
        <text class="form-field__label">费用金额 *</text>
        <input class="fh-input" type="digit" v-model="form.amount" placeholder="¥ 0.00" />
      </view>

      <view class="form-field">
        <text class="form-field__label">费用标题 *</text>
        <input class="fh-input" v-model="form.title" placeholder="如：更换机油、续保等" />
      </view>

      <view class="form-field">
        <text class="form-field__label">详细说明（选填）</text>
        <textarea class="fh-input" style="height: 120rpx; padding-top: 20rpx" v-model="form.description" placeholder="更详细的说明..."></textarea>
      </view>

      <view class="form-field">
        <text class="form-field__label">当时里程（选填，公里）</text>
        <input class="fh-input" type="number" v-model="form.mileage" placeholder="有助于记录保养时的里程" />
      </view>
    </view>

    <view class="fh-button fh-button--primary" :class="{ 'fh-button--loading': saving }" @click="handleSave">
      {{ saving ? '保存中...' : '保存并同步记账' }}
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../../utils/api.js';

const saving = ref(false);
const vehicleId = ref(null);

const types = [
  { value: 'maintenance', label: '保养维修' },
  { value: 'insurance', label: '保险' },
  { value: 'tax', label: '税费' },
  { value: 'parking', label: '停车费' },
  { value: 'toll', label: '过路费' },
  { value: 'wash', label: '洗车' },
  { value: 'other', label: '其他杂项' }
];

const typeIndex = ref(0);
const now = new Date();

const form = ref({
  expenseType: types[0].value,
  expenseDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
  amount: '',
  title: '',
  description: '',
  mileage: ''
});

function onTypeChange(e) {
  typeIndex.value = e.detail.value;
  form.value.expenseType = types[typeIndex.value].value;
}

function onDateChange(e) {
  form.value.expenseDate = e.detail.value;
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
  if (!form.value.amount || Number(form.value.amount) <= 0) {
    uni.showToast({ title: '请输入正确的金额', icon: 'none' });
    return;
  }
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
      expenseType: form.value.expenseType,
      expenseDate: form.value.expenseDate,
      amount: form.value.amount,
      title: form.value.title,
      description: form.value.description || null,
      mileage: form.value.mileage ? parseInt(form.value.mileage) : null
    };

    const res = await api.createVehicleExpense(vehicleId.value, data);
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
