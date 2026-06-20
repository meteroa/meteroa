<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const phone = ref('')
const password = ref('')

async function handleLogin() {
  if (!phone.value || !password.value) return
  const res = await auth.login(phone.value, password.value)
  if (res?.code === 200) {
    router.push('/')
  }
}
</script>

<template>
  <div class="min-h-screen bg-bg-page flex items-center justify-center p-4">
    <div class="w-full max-w-sm bg-bg-card rounded-xl p-8 shadow-sm border border-line">
      <div class="text-center mb-8">
        <h1 class="text-2xl font-bold text-text-primary">FamilyHub</h1>
        <p class="text-sm text-text-muted mt-1">家庭管理中心</p>
      </div>

      <form @submit.prevent="handleLogin" class="space-y-4">
        <div>
          <label class="block text-sm text-text-secondary mb-1">手机号</label>
          <input
            v-model="phone"
            type="tel"
            placeholder="请输入手机号"
            class="w-full h-10 px-3 rounded-lg border border-line bg-bg-page text-sm text-text-primary outline-none focus:border-primary transition-colors"
          />
        </div>

        <div>
          <label class="block text-sm text-text-secondary mb-1">密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="请输入密码"
            class="w-full h-10 px-3 rounded-lg border border-line bg-bg-page text-sm text-text-primary outline-none focus:border-primary transition-colors"
          />
        </div>

        <p v-if="auth.error" class="text-sm text-danger">{{ auth.error }}</p>

        <button
          type="submit"
          :disabled="auth.loading"
          class="w-full h-10 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
        >
          {{ auth.loading ? '登录中...' : '登录' }}
        </button>
      </form>

      <p class="text-center text-sm text-text-muted mt-6">
        还没有账号？
        <router-link to="/register" class="text-primary hover:underline">去注册</router-link>
      </p>
    </div>
  </div>
</template>