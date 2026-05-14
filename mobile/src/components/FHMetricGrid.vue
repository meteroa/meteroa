<template>
  <view class="fh-grid-2">
    <view v-for="item in items" :key="item.label" class="metric-cell">
      <text class="metric-cell__label">{{ item.label }}</text>
      <text class="metric-cell__value" :class="item.highlightClass">{{ item.value }}</text>
    </view>
  </view>
</template>

<script setup>
defineProps({
  items: {
    type: Array,
    default: () => [],
  },
});
</script>

<style scoped>
.metric-cell {
  padding: 20rpx;
  border-radius: 20rpx;
  background: var(--fh-bg-soft);
}

.metric-cell__label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 22rpx;
  color: var(--fh-text-muted);
}

.metric-cell__value {
  font-size: 42rpx;
  line-height: 1.1;
  font-weight: 700;
  color: var(--fh-text-primary);
}

.metric-cell__value.green {
  color: var(--fh-green);
}

.metric-cell__value.red {
  color: var(--fh-red);
}
</style>
