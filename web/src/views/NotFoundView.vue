<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

function goHome() {
  router.push('/')
}
</script>

<template>
  <div class="min-h-screen bg-bg-page flex items-center justify-center p-4">
    <div class="text-center">
      <div class="text-6xl mb-4">🔍</div>
      <h1 class="text-2xl font-bold text-text-primary mb-2">404</h1>
      <p class="text-sm text-text-muted mb-6">页面不存在</p>
      <button
        class="h-10 px-6 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark transition-colors"
        @click="goHome"
      >
        返回首页
      </button>
    </div>
  </div>
</template>