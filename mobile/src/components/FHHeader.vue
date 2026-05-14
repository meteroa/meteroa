<template>
  <view class="fh-topbar">
    <view>
      <view class="fh-topbar__meta">{{ meta }}</view>
      <view class="fh-topbar__title">{{ title }}</view>
    </view>
    <view v-if="actionText" class="fh-badge fh-badge--green">{{ actionText }}</view>
  </view>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    default: "",
  },
  meta: {
    type: String,
    default: "",
  },
  actionText: {
    type: String,
    default: "",
  },
});
</script>
