<template>
  <view class="fh-page">
    <view class="fh-card">
      <view class="fh-section-title">必填项</view>
      <view class="form-field">
        <text class="form-field__label">加油日期 *</text>
        <input class="fh-input" v-model="form.fuelDate" placeholder="2026-04-22" />
      </view>
      <view class="form-field">
        <text class="form-field__label">加油时间</text>
        <input class="fh-input" v-model="form.fuelTime" placeholder="16:19" />
      </view>
      <view class="form-field">
        <text class="form-field__label">当前里程 * (公里)</text>
        <input class="fh-input" type="number" v-model="form.mileage" placeholder="请输入公里数" />
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">金额计算</view>
      <view class="fh-grid-3 calc-grid">
        <view>
          <text class="fh-label">机显单价</text>
          <input class="fh-input fh-input--small" type="digit" v-model="form.unitPrice" @input="calcDisplayAmount" />
        </view>
        <view>
          <text class="fh-label">加油量(升)</text>
          <input class="fh-input fh-input--small" type="digit" v-model="form.volume" @input="calcDisplayAmount" />
        </view>
        <view>
          <text class="fh-label">机显金额</text>
          <input class="fh-input fh-input--small" type="digit" v-model="form.displayAmount" />
        </view>
      </view>

      <view class="fh-grid-3 calc-grid calc-grid--top">
        <view>
          <text class="fh-label">实付单价</text>
          <input class="fh-input fh-input--small" type="digit" v-model="form.actualUnitPrice" />
        </view>
        <view>
          <text class="fh-label">优惠金额</text>
          <input class="fh-input fh-input--small" type="digit" v-model="form.discountAmount" @input="calcActualAmount" />
        </view>
        <view>
          <text class="fh-label">实付金额</text>
          <input class="fh-input fh-input--small" type="digit" v-model="form.actualAmount" />
        </view>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">状态选项</view>
      <view class="toggle-row">
        <text class="toggle-row__label">是否加满跳枪</text>
        <view class="toggle-row__actions">
          <view
            class="toggle-row__button"
            :class="{ 'toggle-row__button--active': form.isFullTank }"
            @click="form.isFullTank = true"
          >已跳枪</view>
          <view
            class="toggle-row__button"
            :class="{ 'toggle-row__button--active': !form.isFullTank }"
            @click="form.isFullTank = false"
          >未跳枪</view>
        </view>
      </view>
      <view class="toggle-row">
        <text class="toggle-row__label">油量警告灯</text>
        <view class="toggle-row__actions">
          <view
            class="toggle-row__button"
            :class="{ 'toggle-row__button--active': form.fuelWarning }"
            @click="form.fuelWarning = true"
          >油灯亮</view>
          <view
            class="toggle-row__button"
            :class="{ 'toggle-row__button--active': !form.fuelWarning }"
            @click="form.fuelWarning = false"
          >没有亮</view>
        </view>
      </view>
    </view>

    <view class="fh-card">
      <view class="fh-section-title">选填项</view>
      <view class="form-field">
        <text class="form-field__label">加油站</text>
        <input class="fh-input" v-model="form.station" placeholder="输入加油站名称" />
      </view>
      <view class="form-field">
        <text class="form-field__label">燃油标号</text>
        <input class="fh-input" v-model="form.fuelLabel" placeholder="92# 汽油" />
      </view>
      <view class="form-field">
        <text class="form-field__label">备注</text>
        <input class="fh-input" v-model="form.remark" placeholder="补充说明" />
      </view>
    </view>

    <view
      class="fh-button fh-button--primary"
      :class="{ 'fh-button--loading': saving }"
      @click="handleSave"
    >{{ saving ? '保存中...' : '保存加油记录' }}</view>

    <!-- Result toast -->
    <view v-if="savedConsumption !== null" class="result-card fh-card">
      <text class="fh-label">本次油耗</text>
      <text class="fh-value-lg" style="color: var(--fh-green);">{{ savedConsumption }} 升/百公里</text>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { api } from "../../utils/api.js";

const saving = ref(false);
const vehicleId = ref(null);
const savedConsumption = ref(null);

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

function calcDisplayAmount() {
  const price = parseFloat(form.value.unitPrice) || 0;
  const vol = parseFloat(form.value.volume) || 0;
  if (price > 0 && vol > 0) {
    form.value.displayAmount = (price * vol).toFixed(2);
    // Auto-fill actual amount if not manually set
    if (!form.value.actualAmount || form.value.actualAmount === "0") {
      calcActualAmount();
    }
  }
}

function calcActualAmount() {
  const display = parseFloat(form.value.displayAmount) || 0;
  const discount = parseFloat(form.value.discountAmount) || 0;
  form.value.actualAmount = (display - discount).toFixed(2);
}

async function loadVehicle() {
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      const v = res.data[0];
      vehicleId.value = v.id;
      form.value.unitPrice = v.defaultPrice || "8.4";
      form.value.actualUnitPrice = v.defaultPrice || "8.4";
      form.value.fuelLabel = v.fuelType || "92#";
    }
  } catch (e) {
    console.error(e);
  }
}

async function handleSave() {
  if (!form.value.fuelDate) {
    uni.showToast({ title: "请输入加油日期", icon: "none" });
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
    } else {
      uni.showToast({ title: res.msg || "保存失败", icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: "网络异常", icon: "none" });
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
  margin-top: 20rpx;
}

.form-field__label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 24rpx;
  color: var(--fh-text-secondary);
}

.calc-grid {
  gap: 16rpx;
}

.calc-grid--top {
  margin-top: 20rpx;
}

.fh-input--small {
  height: 80rpx;
  padding: 0 20rpx;
}

.toggle-row + .toggle-row {
  margin-top: 24rpx;
}

.toggle-row__label {
  display: block;
  margin-bottom: 16rpx;
  font-size: 24rpx;
  color: var(--fh-text-secondary);
}

.toggle-row__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.toggle-row__button {
  height: 82rpx;
  border-radius: 24rpx;
  border: 1px solid var(--fh-line);
  background: #ffffff;
  color: var(--fh-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.toggle-row__button--active {
  background: var(--fh-green);
  color: #ffffff;
  border-color: var(--fh-green);
}

.result-card {
  margin-top: 24rpx;
  text-align: center;
  padding: 32rpx;
}

.fh-button--loading {
  opacity: 0.7;
}
</style>
