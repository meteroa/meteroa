import axios from 'axios'
import type { ApiResponse } from './types'

export const ADMIN_TOKEN_KEY = 'admin_token'
export const ADMIN_API_BASE_KEY = 'admin_api_base'

function resolveBase(): string {
  return localStorage.getItem(ADMIN_API_BASE_KEY) || import.meta.env.VITE_API_BASE_URL || '/api'
}

const client = axios.create({
  baseURL: resolveBase(),
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  config.headers['Cache-Control'] = 'no-cache'
  config.headers['Pragma'] = 'no-cache'
  if (config.method?.toUpperCase() === 'GET') {
    config.params = { ...(config.params || {}), _t: Date.now() }
  }
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(ADMIN_TOKEN_KEY)
      const reqUrl = error.config?.url || ''
      const isLoginReq = reqUrl.includes('/login')
      const isLoginPage = typeof window !== 'undefined' && (
        window.location.pathname === '/login' ||
        window.location.pathname.endsWith('/login') ||
        window.location.hash.includes('/login')
      )
      if (!isLoginReq && !isLoginPage) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export async function request<T>(
  url: string,
  method = 'GET',
  data?: unknown,
  headers?: Record<string, string>
): Promise<ApiResponse<T>> {
  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
  const reqHeaders = { ...(headers || {}) }
  if (isFormData) {
    reqHeaders['Content-Type'] = 'multipart/form-data'
  }
  const res = await client.request<ApiResponse<T>>({
    url,
    method,
    data,
    baseURL: resolveBase(),
    params: method === 'GET' ? data : undefined,
    headers: Object.keys(reqHeaders).length > 0 ? reqHeaders : undefined,
  })
  return res.data
}

export default client