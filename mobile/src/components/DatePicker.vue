<template>
  <tm-picker-date
    v-if="showPicker"
    v-model="innerValue"
    v-model:model-show="showPicker"
    :title="'选择日期'"
    :format="'YYYY-MM-DD'"
    @change="onChange"
  ></tm-picker-date>
  <view class="form-date-trigger" @click="showPicker = true">
    <tm-text :label="modelValue || '选择日期'" font-size="28" color="#5f6368"></tm-text>
    <tm-icon name="calendar-line" size="28" color="#8f9499"></tm-icon>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";

const props = defineProps({
  modelValue: { type: String, default: "" },
});
const emit = defineEmits(["update:modelValue", "change"]);

const showPicker = ref(false);
const innerValue = ref(props.modelValue);

watch(() => props.modelValue, (v) => { innerValue.value = v; });

function onChange(e: { value: string }) {
  const val = e?.value || innerValue.value;
  emit("update:modelValue", val);
  emit("change", val);
}
</script>

<style scoped>
.form-date-trigger {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
</style>
