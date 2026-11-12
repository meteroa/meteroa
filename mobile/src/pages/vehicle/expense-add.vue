<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" />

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
            <input class="form-input" v-model="form.amount" placeholder="¥ 0.00" type="digit" />
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="费用标题 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <input class="form-input" v-model="form.title" placeholder="如：更换机油、续保等" />
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="详细说明（选填）" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <textarea v-model="form.description" placeholder="更详细的说明..." class="form-textarea" style="width: 100%; min-height: 120rpx; background: #f5f7f6; border-radius: 12rpx; padding: 20rpx; font-size: 28rpx; box-sizing: border-box;"></textarea>
          </view>

          <view>
            <tm-text label="当时里程（选填，公里）" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <input class="form-input" v-model="form.mileage" placeholder="有助于记录保养时的里程" type="number" />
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
import { onLoad } from "@dcloudio/uni-app";
import { api } from '../../utils/api';
import FHHeader from "../../components/FHHeader.vue";
import FHTabbar from "../../components/FHTabbar.vue";

const saving = ref(false);
const vehicleId = ref<number | null>(null);
const editId = ref<number | null>(null);

const types = [
  { value: 'maintenance', label: '保养维修' },
  { value: 'insurance', label: '保险' },
  { value: 'tax', label: '税费' },
  { value: 'parking', label: '停车费' },
  { value: 'toll', label: '过路费' },
  { value: 'wash', label: '洗车' },
  { value: 'fine', label: '罚款' },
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
  // 编辑模式下 vehicleId 已由 onLoad 按路由参数设置，此处仅在未设置时给默认值，
  // 避免把 B 车的费用记录覆盖保存到 A 车
  if (vehicleId.value) return;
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
      note: form.value.description || null,
      remark: form.value.description || null,
      mileage: form.value.mileage ? parseInt(form.value.mileage) : null
    };

    const res = editId.value
      ? await api.updateVehicleExpense(vehicleId.value, editId.value, data)
      : await api.createVehicleExpense(vehicleId.value, data);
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

function loadEditData(d: any) {
  const idx = types.findIndex(t => t.value === d.expenseType);
  if (idx >= 0) typeIndex.value = idx;
  form.value = {
    expenseType: d.expenseType || types[0].value,
    expenseDate: d.expenseDate || form.value.expenseDate,
    amount: String(d.amount || ''),
    title: d.title || '',
    description: d.description || d.note || d.remark || '',
    mileage: String(d.mileage || '')
  };
}

onLoad((options: any) => {
  if (options.id && options.vehicleId) {
    editId.value = parseInt(options.id);
    vehicleId.value = parseInt(options.vehicleId);
  }
  if (options.data) {
    try {
      const parsed = JSON.parse(decodeURIComponent(options.data));
      loadEditData(parsed);
    } catch (e) {
      console.error("解析编辑数据失败", e);
    }
  }
});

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
.content-scroll { flex: 1; overflow-x: hidden; }
</style>
