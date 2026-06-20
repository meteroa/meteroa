import { request } from './client'
import type { ApiResponse, User } from './types'

export function login(phone: string, password: string) {
  return request<{ token: string; user: User }>('/auth/login', 'POST', { phone, password })
}

export function register(data: { phone: string; password: string; nickname: string }) {
  return request<{ token: string; user: User }>('/auth/register', 'POST', data)
}

export function getUserInfo() {
  return request<User>('/user/info')
}