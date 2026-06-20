<template>
  <view class="page-wrap">
    <!-- Custom Header -->
    <view class="header">
      <view class="header-back" @click="goBack">
        <tm-icon name="arrow-left-s-line" size="25" color="#4b5563"></tm-icon>
      </view>
      <view class="header-logo" style="display: flex; align-items: center; gap: 10rpx; text-decoration: none;">
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none" class="logo-icon" style="color: #1fbe6b;">
          <circle cx="50" cy="50" r="46" fill="#1a1d2e"/>
          <polygon points="50,8 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14" fill="#f5a623"/>
          <path d="M 26,84 C 30,58 31,36 32,22 C 39,30 45,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 74,84 C 70,58 69,36 68,22 C 61,30 55,36 50,40" stroke="#1fbe6b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="50" cy="57" r="12" fill="none" stroke="#f5a623" stroke-width="2.8"/>
          <circle cx="18" cy="26" r="1.2" fill="#f5a623" opacity="0.25"/>
          <circle cx="84" cy="28" r="1" fill="#f5a623" opacity="0.18"/>
          <circle cx="86" cy="55" r="0.8" fill="#f5a623" opacity="0.12"/>
        </svg>
        <text style="font-size: 40rpx; font-weight: 700; color: #000; letter-spacing: -0.6rpx;"><text style="color:#f5a623">觅</text>途家</text>
      </view>
      <view style="width: 40rpx;"></view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <tm-sheet :padding="[32, 32]" color="transparent">
        <tm-sheet :padding="[28, 28]" :round="24" :shadow="2" :margin="[0, 0, 0, 24]">
          <view style="margin-bottom: 24rpx;">
            <tm-text label="费用类型 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <picker @change="onTypeChange" :value="typeIndex" :range="types" range-key="label">
              <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">
                {{ types[typeIndex]?.label || '请选择费用类型' }}
              </view>
            </picker>
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="发生日期 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <picker mode="date" :value="form.expenseDate" @change="onDateChange">
              <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">
                {{ form.expenseDate || '请选择发生日期' }}
              </view>
            </picker>
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="费用金额 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <tm-input v-model="form.amount" placeholder="¥ 0.00" type="digit"></tm-input>
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="费用标题 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <tm-input v-model="form.title" placeholder="如：更换机油、续保等"></tm-input>
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="详细说明（选填）" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <textarea v-model="form.description" placeholder="更详细的说明..." style="width: 100%; min-height: 120rpx; background: #f5f7f6; border-radius: 12rpx; padding: 20rpx; font-size: 28rpx; box-sizing: border-box;"></textarea>
          </view>

          <view>
            <tm-text label="当时里程（选填，公里）" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <tm-input v-model="form.mileage" placeholder="有助于记录保养时的里程" type="number"></tm-input>
          </view>
        </tm-sheet>

        <tm-button color="green" :block="true" :loading="saving" @click="handleSave" :round="24" :height="88">
          <tm-icon name="check-line" size="22" color="white" v-if="!saving"></tm-icon>
          <tm-text :label="saving ? '保存中...' : '保存并同步记账'" color="white" font-size="30" _style="margin-left: 8rpx;"></tm-text>
        </tm-button>
      </tm-sheet>
    </scroll-view>
    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { api } from '../../utils/api';
import FHTabbar from "../../components/FHTabbar.vue";

const saving = ref(false);
const vehicleId = ref<number | null>(null);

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

function onTypeChange(e: any) {
  typeIndex.value = e.detail.value;
  form.value.expenseType = types[typeIndex.value].value;
}

function onDateChange(e: any) {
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

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/vehicle/index" });
  }
}
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.content-scroll { flex: 1; overflow-x: hidden; }
</style>
