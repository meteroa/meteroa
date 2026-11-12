<template>
  <view class="page-wrap">
    <FHHeader fallback-url="/pages/tabbar/vehicle/index" />

    <scroll-view scroll-y class="content-scroll">
      <tm-sheet :padding="[32, 32]" color="transparent">
        <tm-sheet :padding="[28, 28]" :round="24" :shadow="2" :margin="[0, 0, 0, 24]">
          <view style="margin-bottom: 24rpx;">
            <tm-text label="日志类型 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <picker @change="onTypeChange" :value="typeIndex" :range="types" range-key="label">
              <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">
                {{ types[typeIndex]?.label || '请选择日志类型' }}
              </view>
            </picker>
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="记录日期 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <picker mode="date" :value="form.logDate" @change="onDateChange">
              <view style="height: 80rpx; background: #f5f7f6; border-radius: 12rpx; padding: 0 20rpx; display: flex; align-items: center; font-size: 28rpx; color: #333;">
                {{ form.logDate || '请选择发生日期' }}
              </view>
            </picker>
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="日志标题 *" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <input class="form-input" v-model="form.title" placeholder="如：车辆年检、违章记录等" />
          </view>

          <view v-if="form.logType === 'violation'" style="margin-bottom: 24rpx;">
            <tm-text label="罚款金额（选填，元）" font-size="26" color="#ea5b5b" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <input class="form-input" v-model="form.fineAmount" placeholder="登记后将同步记录到车辆费用" type="digit" />
          </view>

          <view style="margin-bottom: 24rpx;">
            <tm-text label="详细说明（选填）" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <textarea v-model="form.content" placeholder="更详细的说明..." class="form-textarea" style="width: 100%; min-height: 120rpx; background: #f5f7f6; border-radius: 12rpx; padding: 20rpx; font-size: 28rpx; box-sizing: border-box;"></textarea>
          </view>

          <view>
            <tm-text label="当前里程（选填，公里）" font-size="26" color="#5f6368" _style="margin-bottom: 12rpx; display: block;"></tm-text>
            <input class="form-input" v-model="form.mileage" placeholder="录入里程将同步更新车辆状态" type="number" />
          </view>
        </tm-sheet>

        <tm-button color="green" :block="true" :loading="saving" @click="handleSave" :round="24" :height="88">
          <tm-icon name="check-line" size="22" color="white" v-if="!saving"></tm-icon>
          <tm-text :label="saving ? '保存中...' : '保存日志'" color="white" font-size="30" _style="margin-left: 8rpx;"></tm-text>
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
  mileage: '',
  fineAmount: ''
});

function onTypeChange(e: any) {
  typeIndex.value = e.detail.value;
  form.value.logType = types[typeIndex.value].value;
}

function onDateChange(e: any) {
  form.value.logDate = e.detail.value;
}

async function loadVehicle() {
  // 编辑模式下 vehicleId 已由 onLoad 按路由参数设置，此处仅在未设置时给默认值，
  // 避免把 B 车的日志记录覆盖保存到 A 车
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
    const data: any = {
      logType: form.value.logType,
      logDate: form.value.logDate,
      title: form.value.title,
      content: form.value.content || null,
      mileage: form.value.mileage ? parseInt(form.value.mileage) : null
    };
    if (form.value.logType === 'violation' && form.value.fineAmount) {
      data.meta = { fineAmount: form.value.fineAmount };
      data.amount = Number(form.value.fineAmount);
    }

    const res = editId.value
      ? await api.updateVehicleLog(vehicleId.value, editId.value, data)
      : await api.createVehicleLog(vehicleId.value, data);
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
  const idx = types.findIndex(t => t.value === d.logType);
  if (idx >= 0) typeIndex.value = idx;
  let parsedMeta = d.meta;
  if (typeof d.meta === 'string') {
    try { parsedMeta = JSON.parse(d.meta); } catch (e) {}
  }
  form.value = {
    logType: d.logType || types[0].value,
    logDate: d.logDate || form.value.logDate,
    title: d.title || '',
    content: d.content || '',
    mileage: String(d.mileage || ''),
    fineAmount: (parsedMeta && parsedMeta.fineAmount ? String(parsedMeta.fineAmount) : '') || (d.amount ? String(d.amount) : '')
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
