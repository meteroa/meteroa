import { request } from './client'
import type { ApiResponse, TimelineEvent } from './types'

export function getTimeline(params?: { type?: string; startDate?: string; endDate?: string; page?: number; size?: number }) {
  return request<{ items: TimelineEvent[]; total: number }>('/events/timeline', 'GET', params)
}