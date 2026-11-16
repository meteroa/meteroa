<template>
  <!-- App 端用 v-if 彻底卸载（display:none 对原生 input 不可靠，详见 FHInputModal） -->
  <view v-if="visible" :class="['modal-overlay', 'delete-modal', { show: visible }]" @click="close">
    <view class="modal-sheet delete-sheet" @click.stop>
      <view class="modal-body delete-body">
        <view class="delete-icon">{{ icon }}</view>
        <view class="delete-msg">{{ title }}</view>
        <view class="delete-sub" v-if="subTitle">{{ subTitle }}</view>
      </view>
      <view class="modal-footer">
        <view class="btn-cancel" @click="close">{{ cancelText }}</view>
        <view class="btn-danger" @click="onConfirm">{{ confirmText }}</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
const props = defineProps({
  visible: { type: Boolean, default: false },
  icon: { type: String, default: '🗑️' },
  title: { type: String, default: '确定删除这条记录吗？' },
  subTitle: { type: String, default: '删除后无法恢复' },
  cancelText: { type: String, default: '取消' },
  confirmText: { type: String, default: '删除' },
});

const emit = defineEmits(['update:visible', 'close', 'cancel', 'confirm']);

function close() {
  emit('update:visible', false);
  emit('cancel');
  emit('close');
}

function onConfirm() {
  emit('confirm');
}
</script>
