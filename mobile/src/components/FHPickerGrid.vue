<template>
  <view class="picker-grid" :style="{ gridTemplateColumns: `repeat(${cols}, 1fr)` }">
    <view
      v-for="opt in options"
      :key="String(opt.value)"
      :class="['picker-option', { selected: modelValue === opt.value }]"
      @click="selectOption(opt.value)"
    >
      <text class="picker-emoji" v-if="opt.emoji || opt.icon">{{ opt.emoji || opt.icon }}</text>
      <text class="picker-label">{{ opt.label }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
const props = defineProps({
  options: { type: Array as () => Array<{ value: any; label: string; emoji?: string; icon?: string }>, required: true },
  modelValue: { type: [String, Number, Boolean], default: '' },
  cols: { type: Number, default: 2 },
});

const emit = defineEmits(['update:modelValue', 'change']);

function selectOption(val: any) {
  emit('update:modelValue', val);
  emit('change', val);
}
</script>
