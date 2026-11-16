<template>
  <!-- App 端 input/textarea 为原生组件，父容器 display:none 隐藏不可靠，
       隐藏的原生输入框会残留在屏幕上成为透明命中层（点哪都弹键盘）。
       因此必须用 v-if 彻底卸载，而不是 class + display 切换。 -->
  <view v-if="visible" :class="['modal-overlay', { show: visible, 'delete-modal': isDelete }]" :style="{ zIndex: zIndex }" @click.self="close">
    <view class="modal-sheet" :class="{ 'delete-sheet': isDelete }">
      <view class="modal-handle" v-if="!isDelete"></view>
      <view class="modal-header" v-if="(title || showClose) && !isDelete">
        <text class="modal-title">{{ title }}</text>
        <view class="modal-close" v-if="showClose" @click="close">✕</view>
      </view>
      <scroll-view scroll-y class="modal-body" :class="{ 'delete-body': isDelete }">
        <slot></slot>
      </scroll-view>
      <view class="modal-footer" v-if="showFooter">
        <view class="btn-cancel" v-if="showCancel" @click="onCancel">{{ cancelText }}</view>
        <view :class="[confirmDanger ? 'btn-danger' : 'btn-confirm']" v-if="showConfirm" @click="onConfirm">{{ confirmText }}</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  showClose: { type: Boolean, default: true },
  showFooter: { type: Boolean, default: true },
  showCancel: { type: Boolean, default: true },
  showConfirm: { type: Boolean, default: true },
  cancelText: { type: String, default: '取消' },
  confirmText: { type: String, default: '保存' },
  confirmDanger: { type: Boolean, default: false },
  isDelete: { type: Boolean, default: false },
  zIndex: { type: Number, default: 999 },
});

const emit = defineEmits(['update:visible', 'close', 'cancel', 'confirm']);

function close() {
  emit('update:visible', false);
  emit('close');
}

function onOverlayClick() {
  close();
}

function onCancel() {
  emit('cancel');
  close();
}

function onConfirm() {
  emit('confirm');
}
</script>
