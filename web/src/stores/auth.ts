import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '@/api/types'
import * as authApi from '@/api/auth'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('familyhub_token'))
  const user = ref<User | null>(
    localStorage.getItem('familyhub_user')
      ? JSON.parse(localStorage.getItem('familyhub_user')!)
      : null
  )
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isLoggedIn = computed(() => !!token.value)

  function setAuth(newToken: string, newUser: User) {
    token.value = newToken
    user.value = newUser
    localStorage.setItem('familyhub_token', newToken)
    localStorage.setItem('familyhub_user', JSON.stringify(newUser))
  }

  async function login(phone: string, password: string) {
    loading.value = true
    error.value = null
    try {
      const res = await authApi.login(phone, password)
      if (res.code === 200 && res.data) {
        setAuth(res.data.token, res.data.user)
      } else {
        error.value = res.msg || '登录失败'
      }
      return res
    } catch (err: any) {
      const msg = err.response?.data?.msg || err.response?.data?.message || err.message || '网络错误，请重试'
      error.value = msg
      return { code: err.response?.status || 500, msg, data: null }
    } finally {
      loading.value = false
    }
  }

  async function register(data: { phone: string; password: string; nickname: string }) {
    loading.value = true
    error.value = null
    try {
      const res = await authApi.register(data)
      if (res.code === 200 && res.data) {
        setAuth(res.data.token, res.data.user)
      } else {
        error.value = res.msg || '注册失败'
      }
      return res
    } catch {
      error.value = '网络错误，请重试'
      throw error.value
    } finally {
      loading.value = false
    }
  }

  async function fetchUserInfo() {
    try {
      const res = await authApi.getUserInfo()
      if (res.code === 200 && res.data) {
        user.value = res.data
        localStorage.setItem('familyhub_user', JSON.stringify(res.data))
      }
      return res
    } catch {
      // silent — user info fetch is best-effort
    }
  }

  function logout() {
    token.value = null
    user.value = null
    error.value = null
    localStorage.removeItem('familyhub_token')
    localStorage.removeItem('familyhub_user')
  }

  return { token, user, loading, error, isLoggedIn, login, register, fetchUserInfo, logout }
})