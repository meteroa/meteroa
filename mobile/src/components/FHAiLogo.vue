<template>
  <!-- App 端（含模拟器）不支持内联 <svg>：改用 <image> 加载静态 SVG 资源，跨端稳定 -->
  <image
    class="fh-ai-logo"
    :src="logoSrc"
    mode="aspectFit"
    :style="imgStyle"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(defineProps<{
  size?: number;
  light?: boolean; // 深色模式提亮（静态资源：忽略）
  mono?: boolean;  // 禁用灰（静态资源：灰化滤镜）
  white?: boolean; // 纯白（静态资源：忽略）
  bg?: "none" | "green" | "purple" | "night" | "navy-royal"; // 背景配色（静态资源：固定 navy-royal）
  ring?: "simple" | "none" | "gradient" | "white" | "gold";  // 边框（静态资源：固定 simple）
}>(), {
  size: 48,
  light: false,
  mono: false,
  white: false,
  bg: "navy-royal",
  ring: "simple",
});

const logoSrc = "/static/ai-logo.png";

const imgStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  filter: props.mono ? "grayscale(1)" : "none",
}));
</script>

<style scoped>
.fh-ai-logo {
  flex-shrink: 0;
  border-radius: 9999rpx;
  overflow: hidden;
  background: transparent;
}
</style>