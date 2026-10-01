import { request } from './client'

export interface GiftPersonItem {
  id: number
  familyId: number
  familyName?: string
  name: string
  relationship: string
  phone?: string | null
  wechat?: string | null
  notes?: string | null
  giveAmount?: number
  receiveAmount?: number
  balance?: number
  recordCount?: number
  createdAt?: string
}

export interface GiftRecordItem {
  id: number
  familyId: number
  personId: number
  direction: 'give' | 'receive'
  eventType: string
  date: string
  lunarDate?: string | null
  amount: number
  giftItem?: string | null
  returnAmount: number
  returnItem?: string | null
  returnDate?: string | null
  isReturned: boolean
  todoId?: number | null
  notes?: string | null
  createdAt: string
  updatedAt: string
  person?: {
    id: number
    name: string
    relationship: string
    phone?: string | null
    wechat?: string | null
  }
  family?: {
    id: number
    name: string
  }
}

export interface GiftStats {
  totalGive: number
  totalReceive: number
  netBalance: number
  giveCount: number
  receiveCount: number
  totalRecords: number
}

export function getGiftRecords(params: {
  page?: number
  size?: number
  keyword?: string
  familyId?: number
  personId?: number
  direction?: string
  eventType?: string
}) {
  return request<{ items: GiftRecordItem[]; total: number; page: number; size: number }>('/admin/gift/records', 'GET', params)
}

export function createGiftRecord(data: Partial<GiftRecordItem>) {
  return request<GiftRecordItem>('/admin/gift/records', 'POST', data)
}

export function updateGiftRecord(id: number, data: Partial<GiftRecordItem>) {
  return request<GiftRecordItem>(`/admin/gift/records/${id}`, 'PUT', data)
}

export function deleteGiftRecord(id: number) {
  return request<{ deletedId: number }>(`/admin/gift/records/${id}`, 'DELETE')
}

export function batchDeleteGiftRecords(ids: number[]) {
  return request<{ deletedCount: number }>('/admin/gift/records', 'DELETE', { ids })
}

export function getGiftPersons(params?: { familyId?: number; keyword?: string }) {
  return request<{ list: GiftPersonItem[] }>('/admin/gift/persons', 'GET', params)
}

export function createGiftPerson(data: Partial<GiftPersonItem>) {
  return request<GiftPersonItem>('/admin/gift/persons', 'POST', data)
}

export function updateGiftPerson(id: number, data: Partial<GiftPersonItem>) {
  return request<GiftPersonItem>(`/admin/gift/persons/${id}`, 'PUT', data)
}

export function deleteGiftPerson(id: number) {
  return request<{ deletedId: number }>(`/admin/gift/persons/${id}`, 'DELETE')
}

export function getGiftStats(familyId?: number) {
  return request<GiftStats>('/admin/gift/stats', 'GET', familyId ? { familyId } : undefined)
}
