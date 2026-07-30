import axios from 'axios'
import type { ApiResponse } from './types'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('familyhub_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('familyhub_token')
      localStorage.removeItem('familyhub_user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export async function request<T>(url: string, method = 'GET', data?: unknown): Promise<ApiResponse<T>> {
  const res = await client.request<ApiResponse<T>>({ url, method, data, params: method === 'GET' ? data : undefined })
  return res.data
}

export default client