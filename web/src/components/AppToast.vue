<script setup lang="ts">
import { toasts } from '@/composables/toast'

function removeToast(id: number) {
  const idx = toasts.value.findIndex(t => t.id === id)
  if (idx !== -1) toasts.value.splice(idx, 1)
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-4 right-4 flex flex-col gap-2 max-w-sm"
      style="z-index: var(--z-index-toast);"
      role="status"
      aria-live="polite"
    >
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="px-4 py-3 rounded-lg shadow-md text-sm font-medium cursor-pointer transition-all"
          :class="{
            'bg-primary text-white': toast.type === 'success',
            'bg-danger text-white': toast.type === 'error',
            'bg-info text-white': toast.type === 'info',
          }"
          @click="removeToast(toast.id)"
        >
          {{ toast.text }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active {
  transition: all 0.25s ease-out;
}
.toast-leave-active {
  transition: all 0.2s ease-in;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>