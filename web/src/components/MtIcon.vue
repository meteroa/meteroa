<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    name: string
    size?: number
  }>(),
  {
    size: 18,
  }
)

const ICON_PATHS: Record<string, string> = {
  dashboard: `<rect x="3" y="3" width="7.5" height="8.5" rx="2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2" stroke="currentColor" stroke-width="1.75"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><rect x="3" y="14.5" width="7.5" height="6.5" rx="2" stroke="currentColor" stroke-width="1.75"/>`,
  chart: `<path d="M4 19h16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><rect x="6" y="11" width="3" height="8" rx="1" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75"/><rect x="11" y="7" width="3" height="12" rx="1" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75"/><rect x="16" y="4" width="3" height="15" rx="1" stroke="currentColor" stroke-width="1.75"/>`,
  home: `<path d="M3.5 10.8L12 4l8.5 6.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 9.8V19a1.5 1.5 0 001.5 1.5h9A1.5 1.5 0 0018 19V9.8" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M10 20.5v-5a2 2 0 014 0v5" stroke="currentColor" stroke-width="1.75"/>`,
  users: `<circle cx="9.5" cy="8" r="3.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M3.5 19.5c0-3 2.7-5 6-5s6 2 6 5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="16.5" cy="9" r="2.3" stroke="currentColor" stroke-width="1.75"/><path d="M17.2 14.8c2 .5 3.3 1.9 3.3 4.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>`,
  tag: `<path d="M12.5 3.5H6a2.5 2.5 0 00-2.5 2.5v6.5l8.4 8.4a2 2 0 002.8 0l5.2-5.2a2 2 0 000-2.8L12.5 3.5z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><circle cx="8.2" cy="8.2" r="1.4" fill="currentColor"/>`,
  wallet: `<rect x="3" y="6" width="18" height="13" rx="3" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M16 12.5h5v3h-5a1.5 1.5 0 010-3z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.75"/><path d="M6 6V5a2 2 0 012-2h8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>`,
  gift: `<rect x="3.5" y="9" width="17" height="11.5" rx="2.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M12 9v11.5M3.5 13h17" stroke="currentColor" stroke-width="1.65"/><path d="M12 9H8.3a2.3 2.3 0 110-4.6C10.5 4.4 12 9 12 9zm0 0h3.7a2.3 2.3 0 100-4.6C13.5 4.4 12 9 12 9z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>`,
  receipt: `<path d="M6 3.5h12v17l-2.5-1.5L13 20.5 10.5 19 8 20.5 6 19.2V3.5z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M9 8.5h6M9 12.2h6M9 15.8h3.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>`,
  kitchen: `<path d="M4 11h16v2a7 7 0 01-7 7h-2a7 7 0 01-7-7v-2z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M8.5 7.5c0-1.2 1-1.8 1-3M12 7.5c0-1.2 1-1.8 1-3M15.5 7.5c0-1.2 1-1.8 1-3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  checkSquare: `<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M8.5 12.2l2.3 2.3 4.8-5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,
  calendar: `<rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M3.5 9.5h17M8 3v3.5M16 3v3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="9" cy="14" r="1.2" fill="currentColor"/><circle cx="15" cy="14" r="1.2" fill="currentColor"/>`,
  note: `<rect x="5" y="3.5" width="14" height="17" rx="2.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M8.5 8.5h7M8.5 12.5h7M8.5 16.5h4.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>`,
  cart: `<path d="M3.5 5h2.2l2.1 10.2a1.8 1.8 0 001.8 1.4h7.8a1.8 1.8 0 001.7-1.3L20.5 8H6.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.5" cy="19.5" r="1.3" fill="currentColor"/><circle cx="17" cy="19.5" r="1.3" fill="currentColor"/>`,
  clock: `<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  message: `<path d="M4.5 6.5A2.5 2.5 0 017 4h10a2.5 2.5 0 012.5 2.5v7A2.5 2.5 0 0117 16H9.5l-4 3.5V16H7a2.5 2.5 0 01-2.5-2.5v-7z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M8.5 9.5h7M8.5 12.5h4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  inbox: `<path d="M4 13l2.2-7.5A1.5 1.5 0 017.6 4.5h8.8a1.5 1.5 0 011.4 1L20 13v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M4 13h5l1.3 2.2h3.4L15 13h5" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  car: `<path d="M4.5 13l1.6-4.6A2.2 2.2 0 018.2 7h7.6a2.2 2.2 0 012.1 1.4L19.5 13" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><rect x="3.5" y="12.5" width="17" height="5.5" rx="2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M6.5 18v1.5M17.5 18v1.5M7 15.2h1.5M15.5 15.2H17" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>`,
  layers: `<path d="M12 4l8 4.2-8 4.3-8-4.3L12 4z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M4 12.5l8 4.3 8-4.3M4 16.5l8 4.3 8-4.3" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  folder: `<path d="M3.5 7.5A2 2 0 015.5 5.5h4.2l2 2h6.8a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2v-10z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  lock: `<rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M8 10.5V7.8a4 4 0 118 0v2.7" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="12" cy="15.2" r="1.3" fill="currentColor"/>`,
  heart: `<path d="M12 20s-7-4.5-8.5-9A4.8 4.8 0 0112 6.8 4.8 4.8 0 0120.5 11C19 15.5 12 20 12 20z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M8.5 12h2l1.2-2.2 1.6 4 1-1.8h1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  star: `<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.8z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  book: `<path d="M4.5 5.5A2.5 2.5 0 017 3h12.5v16.5H7a2.5 2.5 0 00-2.5 2.5V5.5z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M7 19.5h12.5M9 7.5h6.5M9 11h4.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>`,
  terminal: `<rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M8 9.5l3 2.5-3 2.5M13 14.5h3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  sparkle: `<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="currentColor"/>`,
  bolt: `<path d="M13 2.8L5.8 13h5.4l-1.2 8.2L18.2 11h-5.4L13 2.8z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  transfer: `<path d="M7 7h12m0 0l-3.5-3.5M19 7l-3.5 3.5M17 17H5m0 0l3.5-3.5M5 17l3.5 3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  bell: `<path d="M6.5 16.5h11l-1.2-2.2V10a4.3 4.3 0 10-8.6 0v4.3l-1.2 2.2z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M10 19a2 2 0 004 0" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>`,
  sidebar: `<rect x="3.5" y="4" width="17" height="16" rx="3" stroke="currentColor" stroke-width="1.75"/><path d="M9 4v16" stroke="currentColor" stroke-width="1.75"/><rect x="3.5" y="4" width="5.5" height="16" rx="2" fill="currentColor" fill-opacity="0.14"/>`,
  refresh: `<path d="M20 11a8 8 0 00-14.5-4.6L4 8M4 4v4h4M4 13a8 8 0 0014.5 4.6L20 16M20 20v-4h-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  logout: `<path d="M10 17H9a4 4 0 01-4-4v-2a4 4 0 014-4h1M15 16l4-4-4-4M19 12H10" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  shield: `<path d="M12 3l7 3v5.5c0 4.6-3 8.1-7 9.5-4-1.4-7-4.9-7-9.5V6l7-3z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M9.2 12.2l1.9 1.9 3.8-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  arrowRight: `<path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  sprout: `<path d="M12 20v-9" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><path d="M12 13c-4.5 0-7-2.8-7-7 4.2 0 7 2.5 7 7z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 11c4.2 0 6.8-2.4 6.8-6.4-4 0-6.8 2.2-6.8 6.4z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  sun: `<circle cx="12" cy="12" r="4.2" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>`,
  moon: `<path d="M19.5 14.2A7.8 7.8 0 019.8 4.5a7.8 7.8 0 109.7 9.7z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  search: `<circle cx="11" cy="11" r="6.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M16 16l4.2 4.2" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>`,
  filter: `<path d="M4 5.5h16l-6.2 7.2v5.3l-3.6 1.5v-6.8L4 5.5z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  alertCircle: `<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M12 8v4.5M12 16h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
  key: `<circle cx="8.5" cy="12" r="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M12.5 12h8M17.5 12v3M20.5 12v2.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  chevronDown: `<path d="M6.5 9.5l5.5 5.5 5.5-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  box: `<path d="M12 3.5l8 4.2v8.6l-8 4.2-8-4.2V7.7l8-4.2z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M4 7.7l8 4.3 8-4.3M12 12v8.5" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>`,
  trendingUp: `<path d="M4 16.5l5.5-5.5 3.5 3.5L20 7.5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 7.5h5v5" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,
  checkCircle: `<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,
  upload: `<path d="M12 15.5V5.5M12 5.5l-4 4M12 5.5l4 4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 16.5v1.5A1.5 1.5 0 006.5 19.5h11a1.5 1.5 0 001.5-1.5v-1.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>`,
  x: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
}

const innerSvg = computed(() => ICON_PATHS[props.name] || ICON_PATHS.sparkle)
</script>

<template>
  <svg
    class="inline-block shrink-0 align-middle"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    v-html="innerSvg"
  />
</template>
