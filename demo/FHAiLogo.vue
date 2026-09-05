<template>
  <svg :width="size" :height="size" viewBox="0 0 48 48" fill="none">
    <defs>
      <linearGradient :id="gid" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" :stop-color="c1" />
        <stop offset="1" :stop-color="c2" />
      </linearGradient>
    </defs>
    <!-- L0 背景盘（bg='none' 时透明，可置于任意底上） -->
    <circle v-if="bgFill !== 'none'" cx="24" cy="24" r="24" :fill="bgFill" />
    <!-- L1 召唤法阵：ring='none' 无环 / 'simple' 单环 / 其余双环（符文虚线环 + 内实环） -->
    <template v-if="ring !== 'none'">
      <circle v-if="ring !== 'simple'" cx="24" cy="24" r="20" :stroke="ringStroke" stroke-width="1.4" opacity=".45" stroke-dasharray="6 3.5" />
      <circle cx="24" cy="24" r="15" :stroke="ringStroke" stroke-width="1.4" opacity=".6" />
    </template>
    <!-- L2 魔杖两段居中贯穿 + 四芒星落于杖尖（手柄→杖尖，能量流向） -->
    <path d="M16 32 L24 24" :stroke="wandColorA" stroke-width="5.5" stroke-linecap="round" />
    <path d="M24 24 L32 16" :stroke="wandColorB" stroke-width="5.5" stroke-linecap="round" />
    <path d="M32 9.4 C32.6 13.4 34.6 15.4 38.6 16 C34.6 16.6 32.6 18.6 32 22.6 C31.4 18.6 29.4 16.6 25.4 16 C29.4 15.4 31.4 13.4 32 9.4 Z" :fill="`url(#${gid})`" />
    <circle cx="32" cy="16" r="1.6" :fill="dotColor" />
    <!-- L3 星尘微光（与主星同源渐变） -->
    <path d="M44 22.5 C44.3 24.9 45.1 25.7 47.5 26 C45.1 26.3 44.3 27.1 44 29.5 C43.7 27.1 42.9 26.3 40.5 26 C42.9 25.7 43.7 24.9 44 22.5 Z" :fill="`url(#${gid})`" opacity=".6" />
    <path d="M9 8.5 C9.2 10.5 10 11.3 12 11.5 C10 11.7 9.2 12.5 9 14.5 C8.8 12.5 8 11.7 6 11.5 C8 11.3 8.8 10.5 9 8.5 Z" :fill="`url(#${gid})`" opacity=".6" />
  </svg>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance } from "vue";

const props = withDefaults(defineProps<{
  size?: number;
  light?: boolean; // 深色模式提亮
  mono?: boolean;  // 禁用灰
  white?: boolean; // 纯白（用于渐变色底上的反白图标）
  bg?: "none" | "green" | "purple" | "night" | "navy-royal"; // 背景配色（默认：藏青金·宝蓝）
  ring?: "simple" | "none" | "gradient" | "white" | "gold";  // 边框（法阵环）：simple=单环 / none=无环 / 其余双环
}>(), {
  size: 48,
  light: false,
  mono: false,
  white: false,
  bg: "navy-royal",
  ring: "simple",
});

const uid = getCurrentInstance()?.uid ?? 0;
const gid = computed(() => `fh-ai-grad-${uid}`);

// 主渐变（四芒星 + 星尘）：随模式 / 背景联动
const c1 = computed(() => {
  if (props.mono) return "#8f9499";
  if (props.white) return "#ffffff";
  if (props.light) return "#fbbf24";
  if (props.bg === "green") return "#ffffff";      // 绿底 → 白色星
  if (props.bg === "purple") return "#ffffff";     // 紫底 → 白色星
  if (props.bg === "night") return "#a78bfa";
  if (props.bg === "navy-royal") return "#fde68a"; // 藏青金·宝蓝 → 奶油金星
  return "#f59e0b";
});
const c2 = computed(() => {
  if (props.mono) return "#8f9499";
  if (props.white) return "#ffffff";
  if (props.light) return "#fb7185";
  if (props.bg === "green") return "#c8f5dd";
  if (props.bg === "purple") return "#c7d2fe";
  if (props.bg === "night") return "#fb7185";
  if (props.bg === "navy-royal") return "#f59e0b"; // 藏青金·宝蓝 → 琥珀金尾
  return "#e11d48";
});
// 魔杖两段异色：手柄段 / 杖尖段独立取色（能量从柄流向杖尖）
const wandColorA = computed(() => {
  if (props.mono) return "#8f9499";
  if (props.white) return "#ffffff";
  if (props.bg === "green" || props.bg === "purple") return "#ffd666";
  if (props.bg === "navy-royal") return "#f59e0b"; // 琥珀金手柄
  return "#ffb020";
});
const wandColorB = computed(() => {
  if (props.mono) return "#8f9499";
  if (props.white) return "#ffffff";
  if (props.bg === "green" || props.bg === "purple") return "#ffd666";
  if (props.bg === "navy-royal") return "#fcd34d"; // 亮金杖尖
  return "#ffb020";
});
// 星心圆点：白色星上转金，避免与星同色
const dotColor = computed(() => (c1.value === "#ffffff" ? "#ffd666" : "#ffffff"));
// 背景盘
const bgFill = computed(() => {
  if (props.mono) return "#e9ebee";
  if (props.white || props.light) return "none";
  if (props.bg === "green") return "#1fbe6b";
  if (props.bg === "purple") return "#8b5cf6";
  if (props.bg === "night") return "#161d29";
  if (props.bg === "navy-royal") return "#1e3a8a"; // 宝蓝
  return "none";
});
// 法阵环边框：gradient（跟随主渐变）/ 白 / 金；ring='none' 无环（模板 v-if 控制）
const ringStroke = computed(() => {
  if (props.ring === "white") return "#ffffff";
  if (props.ring === "gold") return "#ffd666";
  return `url(#${gid.value})`;
});
</script>
