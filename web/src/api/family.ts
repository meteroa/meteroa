import { request } from './client'
import type { ApiResponse, FamilyGroup, FamilyMember, FamilyAsset, AssetChange } from './types'

export function getCurrentFamily() {
  return request<FamilyGroup>('/family')
}

export function getFamilies() {
  return request<FamilyGroup[]>('/family/list')
}

export function switchFamily(familyId: number) {
  return request<null>('/family/switch', 'POST', { familyId })
}

export function getFamilyMembers() {
  return request<FamilyMember[]>('/family/members')
}

export function getAssets(assetType?: string) {
  const params = assetType ? { assetType } : undefined
  return request<FamilyAsset[]>('/family/assets', 'GET', params)
}

export function getAssetStats() {
  return request<{ totalValue: number; totalCount: number }>('/family/assets/stats')
}

export function getAssetChanges(assetId: number) {
  return request<AssetChange[]>(`/family/assets/${assetId}/changes`)
}

export function createAsset(data: Partial<FamilyAsset>) {
  return request<{ id: number }>('/family/assets', 'POST', data)
}