import { request } from './client'

export interface VectorStatus {
  engine: string
  collectionName: string
  storagePath: string
  docCount: number
  dimension: number
  metric: string
  isReady: boolean
}

export interface VectorSearchResultItem {
  id: string
  score: number
  docType: 'log' | 'note' | 'recipe' | 'gift' | 'asset' | string
  sourceId: number
  title: string
  content: string
  date: string
}

export interface VectorSearchResult {
  items: VectorSearchResultItem[]
  query: string
  provider: 'cloud' | 'local'
}

export interface VectorRagResult {
  question: string
  answer: string
  retrievedChunks: VectorSearchResultItem[]
  provider: string
}

export function getVectorStatus() {
  return request<VectorStatus>('/admin/vector/status', 'GET')
}

export function syncVectorKnowledge(familyId?: number) {
  return request<{ totalIndexed: number; familiesCount: number; types: Record<string, number> }>(
    '/admin/vector/sync',
    'POST',
    familyId ? { familyId } : {}
  )
}

export function searchVector(data: { familyId: number; query: string; docType?: string; topK?: number }) {
  return request<VectorSearchResult>('/admin/vector/search', 'POST', data)
}

export function askVectorRag(data: { familyId: number; question: string }) {
  return request<VectorRagResult>('/admin/vector/ask', 'POST', data)
}
