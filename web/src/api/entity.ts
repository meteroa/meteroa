import { request } from './client'
import type { Entity, EntityTreeNode, EntityDetail, EntitySummary } from './types'

export function getEntities(type?: string) {
  return request<Entity[]>('/entities', 'GET', type ? { type } : undefined)
}

export function getEntityTree(type?: string) {
  return request<EntityTreeNode[]>('/entities/tree', 'GET', type ? { type } : undefined)
}

export function getEntity(id: number) {
  return request<EntityDetail>(`/entities/${id}`)
}

export function createEntity(data: { type: string; name: string; icon?: string; parentId?: number; ownerId?: number; meta?: Record<string, unknown> }) {
  return request<{ id: number }>('/entities', 'POST', data)
}

export function updateEntity(id: number, data: { type?: string; name?: string; icon?: string; parentId?: number | null; ownerId?: number | null; meta?: Record<string, unknown> | null; status?: number }) {
  return request<{ id: number }>(`/entities/${id}`, 'PUT', data)
}

export function deleteEntity(id: number) {
  return request<null>(`/entities/${id}`, 'DELETE')
}

export function getEntitySummary(id: number, includeChildren = true, startDate?: string, endDate?: string) {
  const params: Record<string, unknown> = { includeChildren: String(includeChildren) }
  if (startDate) params.startDate = startDate
  if (endDate) params.endDate = endDate
  return request<EntitySummary>(`/entities/${id}/summary`, 'GET', params)
}
