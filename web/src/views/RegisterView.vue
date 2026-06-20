<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const phone = ref('')
const password = ref('')
const nickname = ref('')

async function handleRegister() {
  if (!phone.value || !password.value || !nickname.value) return
  const res = await auth.register({ phone: phone.value, password: password.value, nickname: nickname.value })
  if (res?.code === 200) {
    router.push('/')
  }
}
</script>

<template>
  <div class="min-h-screen bg-bg-page flex items-center justify-center p-4">
    <div class="w-full max-w-sm bg-bg-card rounded-xl p-8 shadow-sm border border-line">
      <div class="text-center mb-8">
        <h1 class="text-2xl font-bold text-text-primary">注册账号</h1>
        <p class="text-sm text-text-muted mt-1">加入 FamilyHub</p>
      </div>

      <form @submit.prevent="handleRegister" class="space-y-4">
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
          <label class="block text-sm text-text-secondary mb-1">昵称</label>
          <input
            v-model="nickname"
            type="text"
            placeholder="请输入昵称"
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
          {{ auth.loading ? '注册中...' : '注册' }}
        </button>
      </form>

      <p class="text-center text-sm text-text-muted mt-6">
        已有账号？
        <router-link to="/login" class="text-primary hover:underline">去登录</router-link>
      </p>
    </div>
  </div>
</template>