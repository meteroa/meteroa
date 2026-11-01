import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as adminApi from '@/api/admin'
import { ADMIN_TOKEN_KEY } from '@/api/client'

export const useAdminAuthStore = defineStore('adminAuth', () => {
  const token = ref<string | null>(localStorage.getItem(ADMIN_TOKEN_KEY))
  const admin = ref<adminApi.AdminInfo | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isLoggedIn = computed(() => !!token.value)

  function setAuth(newToken: string, info: adminApi.AdminInfo) {
    token.value = newToken
    admin.value = info
    localStorage.setItem(ADMIN_TOKEN_KEY, newToken)
  }

  async function login(username: string, password: string) {
    loading.value = true
    error.value = null
    try {
      const res = await adminApi.login(username, password)
      if (res.code === 200 && res.data) {
        setAuth(res.data.token, res.data.admin)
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

  async function fetchMe() {
    try {
      const res = await adminApi.getMe()
      if (res.code === 200 && res.data) admin.value = res.data
    } catch {
      /* best effort */
    }
  }

  function logout() {
    token.value = null
    admin.value = null
    localStorage.removeItem(ADMIN_TOKEN_KEY)
  }

  return { token, admin, loading, error, isLoggedIn, login, fetchMe, logout }
})
