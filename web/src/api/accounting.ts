import { request } from './client'
import type { ApiResponse, AccountingRecord, AccountingCategory, MonthlyStats, YearlyStats } from './types'

export function getCategories(type?: number) {
  const params = type !== undefined ? { type } : undefined
  return request<AccountingCategory[]>('/accounting/categories', 'GET', params)
}

export function getCategoryTree() {
  return request<AccountingCategory[]>('/accounting/categories/tree')
}

export function getRecords(yearMonth: string, page = 1, size = 20) {
  return request<{ items: AccountingRecord[]; total: number }>('/accounting/records', 'GET', { yearMonth, page, size })
}

export function createRecord(data: Partial<AccountingRecord>) {
  return request<{ id: number }>('/accounting/records', 'POST', data)
}

export function updateRecord(id: number, data: Partial<AccountingRecord>) {
  return request<{ id: number }>(`/accounting/records/${id}`, 'PUT', data)
}

export function deleteRecord(id: number) {
  return request<null>(`/accounting/records/${id}`, 'DELETE')
}

export function getMonthlyStats(yearMonth: string) {
  return request<MonthlyStats>('/accounting/statistics/monthly', 'GET', { yearMonth })
}

export function getYearlyStats(year: number) {
  return request<YearlyStats>('/accounting/statistics/yearly', 'GET', { year })
}