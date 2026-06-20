<template>
  <view style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20rpx;">
    <tm-sheet
      v-for="item in items"
      :key="item.label"
      :padding="[20, 20]"
      :round="20"
      color="grey-lighten-5"
    >
      <tm-text :label="item.label" font-size="22" color="#8f9499"></tm-text>
      <tm-text
        :label="item.value"
        font-size="42"
        :color="item.highlightClass === 'green' ? 'green' : item.highlightClass === 'red' ? 'red' : '#000000'"
        _style="font-weight: 700; display: block; margin-top: 12rpx;"
      ></tm-text>
    </tm-sheet>
  </view>
</template>

<script setup lang="ts">
defineProps({
  items: { type: Array, default: () => [] },
});
</script>
