import request from './client'
import type { Entity, EntityTreeNode, EntityDetail, EntitySummary } from './types'

export function getEntities(type?: string) {
  return request.get<Entity[]>('/entities', { params: { type } })
}

export function getEntityTree(type?: string) {
  return request.get<EntityTreeNode[]>('/entities/tree', { params: { type } })
}

export function getEntity(id: number) {
  return request.get<EntityDetail>(`/entities/${id}`)
}

export function createEntity(data: { type: string; name: string; icon?: string; parentId?: number; ownerId?: number; meta?: Record<string, unknown> }) {
  return request.post<{ id: number }>('/entities', data)
}

export function updateEntity(id: number, data: { type?: string; name?: string; icon?: string; parentId?: number | null; ownerId?: number | null; meta?: Record<string, unknown> | null; status?: number }) {
  return request.put<{ id: number }>(`/entities/${id}`, data)
}

export function deleteEntity(id: number) {
  return request.delete<null>(`/entities/${id}`)
}

export function getEntitySummary(id: number, includeChildren = true, startDate?: string, endDate?: string) {
  return request.get<EntitySummary>(`/entities/${id}/summary`, {
    params: { includeChildren: String(includeChildren), startDate, endDate },
  })
}