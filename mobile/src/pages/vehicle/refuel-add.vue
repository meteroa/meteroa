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
      <view style="width: 44rpx;"></view>
    </view>

    <scroll-view scroll-y class="content-scroll">
      <!-- Form Card -->
      <view class="section-card">
        <!-- 选择车辆 -->
        <view class="form-item">
          <text class="form-label">选择车辆 *</text>
          <picker @change="onVehicleChange" :value="vehicleIndex" :range="vehicleOptions" range-key="label">
            <view class="picker-value">
              <text>{{ vehicleOptions[vehicleIndex]?.label || '加载中...' }}</text>
              <tm-icon name="arrow-down-s-line" size="16" color="#9ca3af"></tm-icon>
            </view>
          </picker>
        </view>

        <!-- 日期与时间 -->
        <view class="form-row">
          <view class="form-item flex-1">
            <text class="form-label">发生日期 *</text>
            <picker mode="date" @change="onDateChange" :value="form.fuelDate">
              <view class="picker-value">
                <text>{{ form.fuelDate || '选择日期' }}</text>
                <tm-icon name="calendar-event-line" size="16" color="#9ca3af"></tm-icon>
              </view>
            </picker>
          </view>
          <view class="form-item flex-1">
            <text class="form-label">发生时间</text>
            <picker mode="time" @change="onTimeChange" :value="form.fuelTime">
              <view class="picker-value">
                <text>{{ form.fuelTime || '选择时间' }}</text>
                <tm-icon name="time-line" size="16" color="#9ca3af"></tm-icon>
              </view>
            </picker>
          </view>
        </view>

        <!-- 当前里程 -->
        <view class="form-item">
          <text class="form-label">当前里程 * (公里)</text>
          <tm-input v-model="form.mileage" placeholder="请输入公里数" type="number" :margin="[0]"></tm-input>
        </view>

        <!-- 金额计算网格 -->
        <view class="form-row">
          <view class="form-item flex-1">
            <text class="form-label">单价 ({{ isEV ? '元/度' : '元/升' }})</text>
            <tm-input v-model="form.unitPrice" type="digit" @input="calcDisplayAmount" :margin="[0]"></tm-input>
          </view>
          <view class="form-item flex-1">
            <text class="form-label">{{ isEV ? '充电量 (度)' : '加油量 (升)' }}</text>
            <tm-input v-model="form.volume" type="digit" @input="calcDisplayAmount" :margin="[0]"></tm-input>
          </view>
        </view>

        <view class="form-row" style="margin-top: 16rpx;">
          <view class="form-item flex-1">
            <text class="form-label">机显总额 (元)</text>
            <tm-input v-model="form.displayAmount" type="digit" @input="onDisplayAmountInput" :margin="[0]"></tm-input>
          </view>
          <view class="form-item flex-1">
            <text class="form-label">优惠金额 (元)</text>
            <tm-input v-model="form.discountAmount" type="digit" @input="calcActualAmount" :margin="[0]"></tm-input>
          </view>
        </view>

        <view class="form-row" style="margin-top: 16rpx;">
          <view class="form-item flex-1">
            <text class="form-label">实付单价 (元)</text>
            <tm-input v-model="form.actualUnitPrice" type="digit" :margin="[0]"></tm-input>
          </view>
          <view class="form-item flex-1">
            <text class="form-label">实付金额 * (元)</text>
            <tm-input v-model="form.actualAmount" type="digit" :margin="[0]"></tm-input>
          </view>
        </view>

        <!-- 状态开关 -->
        <view class="form-row" style="margin-top: 20rpx;">
          <view class="form-item flex-1">
            <text class="form-label">{{ isEV ? '是否充满' : '是否加满' }}</text>
            <view class="toggle-group">
              <view class="toggle-item" :class="{ active: form.isFullTank }" @click="form.isFullTank = true">
                {{ isEV ? '已充满' : '已加满/跳枪' }}
              </view>
              <view class="toggle-item" :class="{ active: !form.isFullTank }" @click="form.isFullTank = false">未满</view>
            </view>
          </view>
          <view class="form-item flex-1">
            <text class="form-label">{{ isEV ? '低电警告灯' : '低油警告灯' }}</text>
            <view class="toggle-group">
              <view class="toggle-item warning" :class="{ active: form.fuelWarning }" @click="form.fuelWarning = true">亮灯</view>
              <view class="toggle-item" :class="{ active: !form.fuelWarning }" @click="form.fuelWarning = false">未亮</view>
            </view>
          </view>
        </view>

        <!-- 选填 -->
        <view class="form-row" style="margin-top: 16rpx;">
          <view class="form-item flex-1">
            <text class="form-label">{{ isEV ? '充电站名称' : '加油站名称' }}</text>
            <tm-input v-model="form.station" :placeholder="isEV ? '如：特来电充电站' : '如：中石化某站'" :margin="[0]"></tm-input>
          </view>
          <view class="form-item flex-1">
            <text class="form-label">{{ isEV ? '充电类型' : '燃油标号' }}</text>
            <tm-input v-model="form.fuelLabel" :placeholder="isEV ? '如：快充、慢充' : '如：92#、95#'" :margin="[0]"></tm-input>
          </view>
        </view>

        <!-- 备注 -->
        <view class="form-item" style="margin-top: 16rpx;">
          <text class="form-label">备注说明</text>
          <tm-input v-model="form.remark" placeholder="补充说明" :margin="[0]"></tm-input>
        </view>
      </view>

      <!-- Submit Button -->
      <view style="padding: 0 24rpx; margin-top: 32rpx;">
        <tm-button color="green" :block="true" :loading="saving" @click="handleSave" :round="24" :height="88">
          <tm-icon name="check-line" size="22" color="white" v-if="!saving"></tm-icon>
          <tm-text :label="saving ? '保存中...' : '保存记录'" color="white" font-size="30" _style="margin-left: 8rpx;"></tm-text>
        </tm-button>
      </view>

      <!-- Calc Result Box -->
      <view v-if="savedConsumption !== null" class="section-card result-box">
        <text class="result-label">计算所得平均{{ isEV ? '电耗' : '油耗' }}</text>
        <text class="result-val">{{ savedConsumption }} {{ isEV ? '度' : '升' }}/百公里</text>
      </view>

      <view style="height: 60rpx;"></view>
    </scroll-view>

    <FHTabbar :current="-1" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "../../utils/api";
import FHTabbar from "../../components/FHTabbar.vue";

const saving = ref(false);
const vehicleId = ref<number | null>(null);
const savedConsumption = ref<string | null>(null);
const vehicles = ref<any[]>([]);
const vehicleIndex = ref(0);

const now = new Date();
const form = ref({
  fuelDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
  fuelTime: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
  mileage: "",
  unitPrice: "8.4",
  volume: "",
  displayAmount: "",
  actualUnitPrice: "8.4",
  discountAmount: "0",
  actualAmount: "",
  isFullTank: true,
  fuelWarning: false,
  station: "",
  fuelLabel: "92#",
  remark: "",
});

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''}${v.series || ''} (${v.plate || '未上牌'})`
  }));
});

const isEV = computed(() => {
  const v = vehicles.value[vehicleIndex.value];
  if (!v || !v.fuelType) return false;
  return ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t => 
    v.fuelType.toLowerCase().includes(t)
  );
});

function calcDisplayAmount() {
  const price = parseFloat(form.value.unitPrice) || 0;
  const vol = parseFloat(form.value.volume) || 0;
  if (price > 0 && vol > 0) {
    form.value.displayAmount = (price * vol).toFixed(2);
    calcActualAmount();
  }
}

function calcActualAmount() {
  const display = parseFloat(form.value.displayAmount) || 0;
  const discount = parseFloat(form.value.discountAmount) || 0;
  form.value.actualAmount = (display - discount).toFixed(2);
}

function onDisplayAmountInput() {
  calcActualAmount();
}

async function loadVehicles() {
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      vehicles.value = res.data;
      vehicleIndex.value = 0;
      vehicleId.value = res.data[0].id;
      
      const v = res.data[0];
      form.value.unitPrice = v.defaultPrice || (isEV.value ? "1.2" : "8.4");
      form.value.actualUnitPrice = v.defaultPrice || (isEV.value ? "1.2" : "8.4");
      form.value.fuelLabel = v.fuelType || (isEV.value ? "快充" : "92#");
    }
  } catch (e) {
    console.error(e);
  }
}

function onVehicleChange(e: any) {
  vehicleIndex.value = e.detail.value;
  const v = vehicles.value[vehicleIndex.value];
  if (v) {
    vehicleId.value = v.id;
    form.value.unitPrice = v.defaultPrice || (isEV.value ? "1.2" : "8.4");
    form.value.actualUnitPrice = v.defaultPrice || (isEV.value ? "1.2" : "8.4");
    form.value.fuelLabel = v.fuelType || (isEV.value ? "快充" : "92#");
  }
}

function onDateChange(e: any) {
  form.value.fuelDate = e.detail.value;
}

function onTimeChange(e: any) {
  form.value.fuelTime = e.detail.value;
}

async function handleSave() {
  if (!form.value.fuelDate) {
    uni.showToast({ title: "请选择发生日期", icon: "none" });
    return;
  }
  if (!form.value.mileage || Number(form.value.mileage) <= 0) {
    uni.showToast({ title: "请输入当前里程", icon: "none" });
    return;
  }
  if (!vehicleId.value) {
    uni.showToast({ title: "请先添加车辆", icon: "none" });
    return;
  }
  if (saving.value) return;
  saving.value = true;
  savedConsumption.value = null;

  try {
    const res = await api.createFuelRecord(vehicleId.value, {
      fuelDate: form.value.fuelDate,
      fuelTime: form.value.fuelTime,
      mileage: parseInt(form.value.mileage),
      unitPrice: form.value.unitPrice || "0",
      volume: form.value.volume || "0",
      displayAmount: form.value.displayAmount || "0",
      actualUnitPrice: form.value.actualUnitPrice || "0",
      discountAmount: form.value.discountAmount || "0",
      actualAmount: form.value.actualAmount || "0",
      isFullTank: form.value.isFullTank,
      fuelWarning: form.value.fuelWarning,
      station: form.value.station || null,
      fuelLabel: form.value.fuelLabel || null,
      remark: form.value.remark || null,
    });

    if (res.code === 200) {
      uni.showToast({ title: "保存成功", icon: "success" });
      if (res.data && res.data.consumption) {
        savedConsumption.value = res.data.consumption;
      }
      setTimeout(() => {
        goBack();
      }, 1000);
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常", icon: "none" });
  } finally {
    saving.value = false;
  }
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.reLaunch({ url: "/pages/tabbar/vehicle/index" });
  }
}

onMounted(() => {
  loadVehicles();
});
</script>

<style scoped>
.page-wrap { display: flex; flex-direction: column; height: 100vh; background: #f3f4f6; overflow: hidden; box-sizing: border-box; }
.header { flex-shrink: 0; height: 88rpx; background: #fff; display: flex; align-items: center; justify-content: center; border-bottom: 1rpx solid #e5e5e5; box-sizing: border-box; position: relative; }
.header-logo { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10rpx; }
.header-back { position: absolute; left: 16rpx; display: flex; align-items: center; justify-content: center; width: 80rpx; height: 80rpx; }
.content-scroll { flex: 1; overflow-x: hidden; padding: 24rpx 0; }

.section-card { background: #fff; border-radius: 24rpx; padding: 24rpx; margin: 0 24rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.04); display: flex; flex-direction: column; gap: 20rpx; }
.form-row { display: flex; gap: 16rpx; width: 100%; }
.flex-1 { flex: 1; }

.form-item { display: flex; flex-direction: column; gap: 6rpx; }
.form-label { font-size: 20rpx; color: #9ca3af; font-weight: 600; }
.picker-value { height: 80rpx; border: 2rpx solid #f3f4f6; border-radius: 16rpx; padding: 0 20rpx; display: flex; align-items: center; justify-content: space-between; font-size: 26rpx; color: #374151; background: #fff; box-sizing: border-box; }

.toggle-group { display: flex; border: 2rpx solid #f3f4f6; border-radius: 16rpx; overflow: hidden; height: 80rpx; box-sizing: border-box; }
.toggle-item { flex: 1; display: flex; align-items: center; justify-content: center; font-size: 22rpx; color: #6b7280; background: #fff; transition: all 0.2s; }
.toggle-item.active { background: #1fbe6b; color: #fff; font-weight: 700; }
.toggle-item.warning.active { background: #ef4444; color: #fff; font-weight: 700; }

.result-box { margin-top: 24rpx; align-items: center; justify-content: center; padding: 32rpx; border: 2rpx solid #dcfce7; background: #f0fdf4; }
.result-label { font-size: 22rpx; color: #16a34a; }
.result-val { font-size: 32rpx; font-weight: 700; color: #16a34a; margin-top: 8rpx; }
</style>
