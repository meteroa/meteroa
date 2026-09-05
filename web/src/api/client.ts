import axios from 'axios'
import type { ApiResponse } from './types'

export const ADMIN_TOKEN_KEY = 'admin_token'
export const ADMIN_API_BASE_KEY = 'admin_api_base'

function resolveBase(): string {
  return localStorage.getItem(ADMIN_API_BASE_KEY) || 'http://localhost:8001/api'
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
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(ADMIN_TOKEN_KEY)
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export async function request<T>(url: string, method = 'GET', data?: unknown): Promise<ApiResponse<T>> {
  const res = await client.request<ApiResponse<T>>({
    url,
    method,
    data,
    baseURL: resolveBase(),
    params: method === 'GET' ? data : undefined,
  })
  return res.data
}

export default client