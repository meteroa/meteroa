<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
    rounded?: boolean
  }>(),
  {
    size: 36,
    rounded: true,
  }
)
</script>

<template>
  <div
    class="relative inline-flex items-center justify-center shrink-0 select-none transition-transform duration-200"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <svg
      viewBox="0 0 100 100"
      fill="none"
      class="w-full h-full drop-shadow-md"
      :class="rounded ? 'rounded-xl' : ''"
    >
      <circle cx="50" cy="50" r="46" fill="#1a1d2e" />
      <circle cx="50" cy="50" r="42" fill="none" stroke="#07c160" stroke-width="0.6" opacity="0.2" />
      <polygon
        points="50,7 52,14 58,14.5 53,18.5 55,25 50,21 45,25 47,18.5 42,14.5 48,14"
        fill="#07c160"
      />
      <circle cx="18" cy="24" r="1.5" fill="#07c160" opacity="0.4" />
      <circle cx="86" cy="22" r="1.3" fill="#07c160" opacity="0.3" />
      <circle cx="86" cy="54" r="1" fill="#07c160" opacity="0.25" />
      <circle cx="14" cy="54" r="1" fill="#07c160" opacity="0.2" />
      <path
        d="M 22,84 C 28,58 30,36 32,20 C 40,28 47,35 50,40 C 53,35 60,28 68,20 C 70,36 72,58 78,84"
        stroke="#07c160"
        stroke-width="4.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="50" cy="56" r="13" fill="none" stroke="#07c160" stroke-width="3" />
      <line x1="36" y1="56" x2="64" y2="56" stroke="#07c160" stroke-width="1" opacity="0.2" />
      <line x1="28" y1="84" x2="72" y2="84" stroke="#07c160" stroke-width="0.8" opacity="0.25" />
    </svg>
  </div>
</template>
