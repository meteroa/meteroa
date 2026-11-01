<template>
  <FHInputModal
    v-model:visible="showForm"
    title="新增充能记录"
    @confirm="submitForm"
    @close="onClose"
    @cancel="onClose"
  >
    <view class="form-group" v-if="vehicles.length > 0">
      <text class="form-label">所属车辆</text>
      <picker @change="onVehicleChange" :value="vehicleIndex" :range="vehicleOptions" range-key="label">
        <view class="picker-value" style="height: 84rpx; padding: 0 24rpx; display: flex; align-items: center; border: 2rpx solid #e5e5e5; border-radius: 20rpx; justify-content: space-between;">
          <text :style="{ color: vehicles[vehicleIndex] ? '#1a1a1a' : '#888', fontWeight: '500' }">
            {{ vehicleOptions[vehicleIndex]?.label || '请选择车辆' }}
          </text>
          <tm-icon name="arrow-down-s-line" size="16" color="#666"></tm-icon>
        </view>
      </picker>
    </view>
    
    <view class="form-group">
      <text class="form-label">充能类型</text>
      <FHPickerGrid
        :options="[
          { value: '汽油', label: '加油', emoji: '⛽' },
          { value: '充电', label: '充电', emoji: '🔌' }
        ]"
        v-model="form.fuelLabel"
      />
    </view>
    <view class="form-group">
      <text class="form-label">日期</text>
      <FHWheelDatePicker v-model="form.fuelDate" placeholder="选择日期" />
    </view>
    <view class="form-group">
      <text class="form-label">里程 (km)</text>
      <input class="form-input" type="number" v-model="form.mileage" placeholder="当前里程" />
    </view>
    <view class="form-group">
      <text class="form-label">升数 / kWh</text>
      <input class="form-input" type="digit" v-model="form.liters" @input="onCalcFieldInput('liters')" placeholder="加油量/充电量" />
    </view>
    <view class="form-group">
      <text class="form-label">单价 (元)</text>
      <input class="form-input" type="digit" v-model="form.pricePerUnit" @input="onCalcFieldInput('pricePerUnit')" placeholder="每升/每度" />
    </view>
    <view class="form-group">
      <text class="form-label">金额 (元)</text>
      <input class="form-input" type="digit" v-model="form.actualAmount" @input="onCalcFieldInput('actualAmount')" placeholder="总金额" />
    </view>
    <view class="form-group">
      <text class="form-label">加油站 / 充电站</text>
      <input class="form-input" v-model="form.station" placeholder="名称" />
    </view>
    <view class="form-group">
      <text class="form-label">🏷️ 关联实体</text>
      <FHEntitySelector v-model="form.entityIds" />
    </view>
    <view class="form-group">
      <text class="form-label">备注</text>
      <FHMentionTextarea v-model="form.note" placeholder="💡 提示：输入 @ 符号可以插入实体" placeholderStyle="color: #cccccc; padding-top: 10rpx;" />
    </view>
  </FHInputModal>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { api } from "../../utils/api";
import FHInputModal from "../FHInputModal.vue";
import FHPickerGrid from "../FHPickerGrid.vue";
import FHWheelDatePicker from "../FHWheelDatePicker.vue";
import FHMentionTextarea from "../FHMentionTextarea.vue";
import FHEntitySelector from "../FHEntitySelector.vue";

const props = defineProps({
  visible: { type: Boolean, default: false }
});

const emit = defineEmits(['update:visible', 'success']);

const showForm = ref(props.visible);

watch(() => props.visible, (val) => {
  showForm.value = val;
  if (val) {
    // reset form
    form.value = {
      fuelLabel: '汽油',
      fuelDate: new Date().toISOString().substring(0, 10),
      mileage: '',
      liters: '',
      pricePerUnit: '',
      actualAmount: '',
      station: '',
      note: '',
      entityIds: []
    };
    if (vehicles.value.length === 0) {
      loadVehicles();
    }
  }
});

watch(showForm, (val) => {
  emit('update:visible', val);
});

function onClose() {
  showForm.value = false;
}

const vehicles = ref<any[]>([]);
const vehicleIndex = ref(0);
const vehicleId = ref<number | null>(null);

const vehicleOptions = computed(() => {
  return vehicles.value.map((v: any) => ({
    value: v.id,
    label: `${v.brand || ''} ${v.series || ''} (${v.plate || '未上牌'})`.trim() || v.name || '车辆'
  }));
});

function onVehicleChange(e: any) {
  vehicleIndex.value = Number(e.detail.value);
  const selected = vehicles.value[vehicleIndex.value];
  if (selected) {
    vehicleId.value = selected.id;
    const selectedIsEV = ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t =>
      (selected.fuelType || '').toLowerCase().includes(t)
    );
    form.value.fuelLabel = selectedIsEV ? '充电' : '汽油';
  }
}

async function loadVehicles() {
  try {
    const res = await api.getVehicles();
    if (res.code === 200 && res.data && res.data.length > 0) {
      vehicles.value = res.data;
      vehicleIndex.value = 0;
      vehicleId.value = res.data[0].id;
      const selected = res.data[0];
      const selectedIsEV = ['纯电动', '插电混动', '增程式', '电', 'ev', 'battery'].some(t =>
        (selected.fuelType || '').toLowerCase().includes(t)
      );
      form.value.fuelLabel = selectedIsEV ? '充电' : '汽油';
    }
  } catch (e) {
    console.error(e);
  }
}

const form = ref<any>({
  fuelLabel: '汽油',
  fuelDate: new Date().toISOString().substring(0, 10),
  mileage: '',
  liters: '',
  pricePerUnit: '',
  actualAmount: '',
  station: '',
  note: '',
  entityIds: []
});

function onCalcFieldInput(field: string) {
  setTimeout(() => {
    const L = parseFloat(form.value.liters);
    const P = parseFloat(form.value.pricePerUnit);
    const A = parseFloat(form.value.actualAmount);

    if (field === 'liters') {
      if (!isNaN(L) && !isNaN(P)) {
        form.value.actualAmount = (L * P).toFixed(2);
      } else if (!isNaN(L) && !isNaN(A) && L > 0) {
        form.value.pricePerUnit = (A / L).toFixed(2);
      }
    } else if (field === 'pricePerUnit') {
      if (!isNaN(L) && !isNaN(P)) {
        form.value.actualAmount = (L * P).toFixed(2);
      } else if (!isNaN(P) && !isNaN(A) && P > 0) {
        form.value.liters = (A / P).toFixed(2);
      }
    } else if (field === 'actualAmount') {
      if (!isNaN(A) && !isNaN(P) && P > 0) {
        form.value.liters = (A / P).toFixed(2);
      } else if (!isNaN(A) && !isNaN(L) && L > 0) {
        form.value.pricePerUnit = (A / L).toFixed(2);
      }
    }
  }, 0);
}

async function submitForm() {
  if (!vehicleId.value) return uni.showToast({ title: '没有可选车辆', icon: 'none' });
  if (!form.value.fuelDate) return uni.showToast({ title: '请选择日期', icon: 'none' });
  if (!form.value.actualAmount) return uni.showToast({ title: '请输入金额', icon: 'none' });

  const data = {
    fuelLabel: form.value.fuelLabel,
    fuelDate: form.value.fuelDate,
    mileage: form.value.mileage ? Number(form.value.mileage) : undefined,
    liters: form.value.liters ? Number(form.value.liters) : undefined,
    volume: form.value.liters ? Number(form.value.liters) : undefined,
    pricePerUnit: form.value.pricePerUnit ? Number(form.value.pricePerUnit) : undefined,
    unitPrice: form.value.pricePerUnit ? Number(form.value.pricePerUnit) : undefined,
    actualAmount: Number(form.value.actualAmount),
    station: form.value.station || undefined,
    note: form.value.note || undefined,
    remark: form.value.note || undefined,
    entityIds: form.value.entityIds,
  };

  uni.showLoading({ title: '保存中' });
  try {
    const res = await api.createFuelRecord(vehicleId.value, data);
    uni.hideLoading();
    if (res.code === 200) {
      uni.showToast({ title: '添加成功', icon: 'success' });
      emit('success');
      showForm.value = false;
    } else {
      uni.showToast({ title: res.msg || '添加失败', icon: 'none' });
    }
  } catch (e) {
    uni.hideLoading();
    uni.showToast({ title: '操作失败', icon: 'none' });
  }
}

onMounted(() => {
  loadVehicles();
});
</script>
