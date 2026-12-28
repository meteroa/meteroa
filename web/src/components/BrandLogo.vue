<script setup lang="ts">
import { useId } from 'vue'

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

const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const id = (name: string) => `mt-logo-${uid}-${name}`
</script>

<template>
  <div
    class="relative inline-flex items-center justify-center shrink-0 select-none transition-transform duration-200 hover:scale-[1.03]"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <svg
      viewBox="0 0 120 120"
      fill="none"
      class="w-full h-full drop-shadow-sm"
      :class="rounded ? 'rounded-[22%]' : ''"
      role="img"
      aria-label="觅途家 Meteroa Logo"
    >
      <defs>
        <linearGradient :id="id('bg')" x1="10" y1="4" x2="110" y2="116" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#19392f" />
          <stop offset="48%" stop-color="#0d211b" />
          <stop offset="100%" stop-color="#06120e" />
        </linearGradient>
        <radialGradient :id="id('top-light')" cx="30" cy="14" r="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#6ee7b7" stop-opacity="0.22" />
          <stop offset="45%" stop-color="#10b981" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="id('aura')" cx="60" cy="54" r="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.26" />
          <stop offset="62%" stop-color="#059669" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#059669" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="id('hearth-aura')" cx="60" cy="83" r="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.38" />
          <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.10" />
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="id('star-aura')" cx="60" cy="23" r="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fffbeb" stop-opacity="0.58" />
          <stop offset="45%" stop-color="#fcd34d" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="id('rim')" x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#a7f3d0" stop-opacity="0.46" />
          <stop offset="45%" stop-color="#10b981" stop-opacity="0.16" />
          <stop offset="100%" stop-color="#34d399" stop-opacity="0.30" />
        </linearGradient>
        <linearGradient :id="id('orbit')" x1="16" y1="78" x2="104" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399" stop-opacity="0" />
          <stop offset="28%" stop-color="#6ee7b7" stop-opacity="0.48" />
          <stop offset="72%" stop-color="#fde68a" stop-opacity="0.46" />
          <stop offset="100%" stop-color="#34d399" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="id('leg-l')" x1="36" y1="34" x2="26" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#10b981" />
          <stop offset="55%" stop-color="#059669" />
          <stop offset="100%" stop-color="#046c4e" />
        </linearGradient>
        <linearGradient :id="id('leg-r')" x1="84" y1="34" x2="94" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#14b8a6" />
          <stop offset="55%" stop-color="#0d9488" />
          <stop offset="100%" stop-color="#065f46" />
        </linearGradient>
        <linearGradient :id="id('diag-l')" x1="36" y1="35" x2="64" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399" />
          <stop offset="62%" stop-color="#0ea76b" />
          <stop offset="100%" stop-color="#047857" />
        </linearGradient>
        <linearGradient :id="id('diag-r')" x1="85" y1="34" x2="54" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#a7f3d0" />
          <stop offset="46%" stop-color="#34d399" />
          <stop offset="100%" stop-color="#059669" />
        </linearGradient>
        <linearGradient :id="id('fold-shadow')" x1="60" y1="59" x2="48" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#041812" stop-opacity="0.52" />
          <stop offset="100%" stop-color="#041812" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="id('hearth')" x1="60" y1="73" x2="60" y2="93" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fffbeb" />
          <stop offset="38%" stop-color="#fde68a" />
          <stop offset="100%" stop-color="#f59e0b" />
        </linearGradient>
        <radialGradient :id="id('star')" cx="60" cy="23" r="11" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="42%" stop-color="#fef3c7" />
          <stop offset="82%" stop-color="#fcd34d" />
          <stop offset="100%" stop-color="#f59e0b" />
        </radialGradient>
        <linearGradient :id="id('horizon')" x1="24" y1="99" x2="96" y2="99" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399" stop-opacity="0" />
          <stop offset="50%" stop-color="#6ee7b7" stop-opacity="0.50" />
          <stop offset="100%" stop-color="#34d399" stop-opacity="0" />
        </linearGradient>
        <clipPath :id="id('clip')">
          <rect x="4" y="4" width="112" height="112" rx="28" />
        </clipPath>
        <clipPath :id="id('diag-l-clip')">
          <path d="M35.4 37.8 C36.9 33.8 41.8 32.8 45.0 35.6 L65.2 55.8 C67.7 58.3 67.7 62.4 65.2 64.9 C62.7 67.4 58.6 67.4 56.1 64.9 L36.3 45.1 C34.5 43.3 34.2 40.3 35.4 37.8 Z" />
        </clipPath>
      </defs>

      <g :clip-path="`url(#${id('clip')})`">
        <rect x="4" y="4" width="112" height="112" rx="28" :fill="`url(#${id('bg')})`" />
        <rect x="4" y="4" width="112" height="112" rx="28" :fill="`url(#${id('top-light')})`" />
        <circle cx="60" cy="54" r="46" :fill="`url(#${id('aura')})`" />
        <circle cx="60" cy="83" r="24" :fill="`url(#${id('hearth-aura')})`" />

        <path d="M16 78 A50 25 -22 0 1 104 40" :stroke="`url(#${id('orbit')})`" stroke-width="1.4" stroke-linecap="round" />
        <circle cx="23" cy="30" r="1.5" fill="#a7f3d0" opacity="0.62" />
        <circle cx="96" cy="28" r="1.35" fill="#fde68a" opacity="0.68" />
        <circle cx="98" cy="64" r="1.1" fill="#6ee7b7" opacity="0.40" />

        <path d="M23.6 88.8 C26.2 70.4 30.7 51.8 35.4 37.8 C36.7 33.9 41.4 32.8 44.6 35.4 L48.2 38.7 C42.8 53.5 38.8 71.6 36.5 89.4 C36.1 92.6 32.9 94.6 29.5 94.2 C25.9 93.7 23.1 91.7 23.6 88.8 Z" :fill="`url(#${id('leg-l')})`" />
        <path d="M96.4 88.8 C93.8 70.4 89.3 51.8 84.6 37.8 C83.3 33.9 78.6 32.8 75.4 35.4 L71.8 38.7 C77.2 53.5 81.2 71.6 83.5 89.4 C83.9 92.6 87.1 94.6 90.5 94.2 C94.1 93.7 96.9 91.7 96.4 88.8 Z" :fill="`url(#${id('leg-r')})`" />

        <path d="M35.4 37.8 C36.9 33.8 41.8 32.8 45.0 35.6 L65.2 55.8 C67.7 58.3 67.7 62.4 65.2 64.9 C62.7 67.4 58.6 67.4 56.1 64.9 L36.3 45.1 C34.5 43.3 34.2 40.3 35.4 37.8 Z" :fill="`url(#${id('diag-l')})`" />
        <rect x="44" y="44" width="24" height="24" :fill="`url(#${id('fold-shadow')})`" :clip-path="`url(#${id('diag-l-clip')})`" />
        <path d="M84.6 37.8 C83.1 33.8 78.2 32.8 75.0 35.6 L54.8 55.8 C52.3 58.3 52.3 62.4 54.8 64.9 C57.3 67.4 61.4 67.4 63.9 64.9 L83.7 45.1 C85.5 43.3 85.8 40.3 84.6 37.8 Z" :fill="`url(#${id('diag-r')})`" />

        <path d="M40.8 34.5 C42.4 34.4 43.8 34.9 45.0 36.0 L55.4 46.4" stroke="#d1fae5" stroke-width="1.05" stroke-linecap="round" opacity="0.48" />
        <path d="M79.2 34.5 C77.6 34.4 76.2 34.9 75.0 36.0 L58.4 52.6" stroke="#ecfdf5" stroke-width="1.2" stroke-linecap="round" opacity="0.65" />

        <path d="M51.2 90.8 L51.2 81.8 C51.2 76.9 55.1 73.0 60.0 73.0 C64.9 73.0 68.8 76.9 68.8 81.8 L68.8 90.8 C68.8 92.4 67.5 93.6 66.0 93.6 L54.0 93.6 C52.5 93.6 51.2 92.4 51.2 90.8 Z" :fill="`url(#${id('hearth')})`" />
        <path d="M60.0 73.6 L60.0 93.0 M51.8 83.4 L68.2 83.4" stroke="#0d211b" stroke-width="1.8" opacity="0.52" />
        <rect x="49.2" y="93.2" width="21.6" height="1.8" rx="0.9" fill="#fde68a" opacity="0.72" />

        <circle cx="60" cy="23" r="15" :fill="`url(#${id('star-aura')})`" />
        <path d="M60 12.2 C61.3 19.0 64.0 21.7 70.8 23.0 C64.0 24.3 61.3 27.0 60.0 33.8 C58.7 27.0 56.0 24.3 49.2 23.0 C56.0 21.7 58.7 19.0 60.0 12.2 Z" :fill="`url(#${id('star')})`" />

        <line x1="25" y1="99" x2="95" y2="99" :stroke="`url(#${id('horizon')})`" stroke-width="1.35" stroke-linecap="round" />
      </g>

      <rect x="4.8" y="4.8" width="110.4" height="110.4" rx="27.2" :stroke="`url(#${id('rim')})`" stroke-width="1.5" />
    </svg>
  </div>
</template>
