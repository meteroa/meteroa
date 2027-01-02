import { request } from './client'
import type { ApiResponse } from './types'

export interface AdminInfo {
  id: number
  username: string
  nickname: string | null
}

export interface AdminUserRow {
  id: number
  phone: string
  nickname: string
  avatar: string | null
  gender: string | null
  birthday: string | null
  status: number
  currentFamilyId: number | null
  createdAt: string
  familyCount: number
}

export function login(username: string, password: string) {
  return request<{ token: string; admin: AdminInfo }>('/admin/login', 'POST', { username, password })
}

export function getMe() {
  return request<AdminInfo>('/admin/me')
}

export function changeAdminPassword(data: { oldPassword: string; newPassword: string }) {
  return request<{ updated: boolean }>('/admin/password', 'PUT', data)
}

export function getUsers(params: { page?: number; size?: number; keyword?: string; status?: number }) {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.size) q.set('size', String(params.size))
  if (params.keyword) q.set('keyword', params.keyword)
  if (params.status !== undefined) q.set('status', String(params.status))
  const qs = q.toString()
  return request<{ total: number; page: number; size: number; items: AdminUserRow[] }>(
    `/admin/users${qs ? '?' + qs : ''}`
  )
}

export function uploadAdminFile(file: File) {
  const fd = new FormData()
  fd.append('file', file)
  return request<{ url: string; filename: string; originalName: string; size: number; mimeType: string }>(
    '/admin/upload',
    'POST',
    fd
  )
}

export function updateUser(id: number, data: { phone?: string; nickname?: string; gender?: string; birthday?: string; status?: number; password?: string; avatar?: string }) {
  return request<{ id: number }>(`/admin/users/${id}`, 'PUT', data)
}

export function deleteUser(id: number) {
  return request<{ success: boolean }>(`/admin/users/${id}`, 'DELETE')
}

export function batchDeleteUsers(ids: number[]) {
  return request<{ success: boolean; count: number }>('/admin/users/batch-delete', 'POST', { ids })
}

export interface AdminAccountingRow {
  id: number
  familyId: number
  familyName: string
  userId: number
  creatorName: string
  type: number
  categoryId: number
  categoryName: string
  amount: string
  remark: string | null
  recordDate: string
  pics?: string | null
  entityId?: number | null
  createdAt: string
}

export interface AdminEntityRow {
  id: number
  familyId: number
  familyName: string
  type: string
  name: string
  icon: string
  status: number
  createdAt: string
}

function toQs(params: Record<string, unknown>): string {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) q.set(k, String(v))
  })
  const s = q.toString()
  return s ? '?' + s : ''
}

export function getAccountingRecords(params: {
  page?: number
  size?: number
  keyword?: string
  type?: number
  familyId?: number
  startDate?: string
  endDate?: string
  sortField?: string
  sortOrder?: string
}) {
  return request<{ total: number; page: number; size: number; items: AdminAccountingRow[] }>(
    `/admin/accounting/records${toQs(params as Record<string, unknown>)}`
  )
}

export function deleteAccountingRecord(id: number) {
  return request<{ success: boolean }>(`/admin/accounting/records/${id}`, 'DELETE')
}

export function batchDeleteAccounting(ids: number[]) {
  return request<{ success: boolean; count: number }>('/admin/accounting/records/batch-delete', 'POST', { ids })
}

export function getEntities(params: { page?: number; size?: number; keyword?: string; type?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminEntityRow[] }>(
    `/admin/entities${toQs(params as Record<string, unknown>)}`
  )
}

export type HardDeleteOpts = { hard?: boolean; action?: 'restore' } | boolean | undefined

function resolveHardOpts(opts: HardDeleteOpts): { hard?: boolean; action?: 'restore' } {
  if (opts === true) return { hard: true }
  if (opts === false || opts === undefined) return {}
  return opts
}

export function deleteEntity(id: number, opts?: HardDeleteOpts) {
  const { hard, action } = resolveHardOpts(opts)
  const q = new URLSearchParams()
  if (hard) q.set('hard', '1')
  if (action) q.set('action', action)
  const qs = q.toString()
  return request<{ success?: boolean; archived?: boolean; hardDeleted?: boolean; restored?: boolean }>(
    `/admin/entities/${id}${qs ? '?' + qs : ''}`,
    'DELETE'
  )
}

export function restoreEntity(id: number) {
  return deleteEntity(id, { action: 'restore' })
}

export function batchDeleteEntities(ids: number[], hard?: boolean) {
  return request<{ success: boolean; count: number; hardDeleted?: boolean; archived?: boolean }>(
    '/admin/entities/batch-delete',
    'POST',
    { ids, hard }
  )
}

export interface AdminTodoRow {
  id: number
  familyId: number
  familyName: string
  creatorName: string
  assigneeName: string
  title: string
  description?: string | null
  status: number
  priority: number
  dueDate: string | null
  assigneeId?: number | null
  entityId?: number | null
  reminderTime?: string | null
  createdAt: string
}

export interface AdminFamilyRow {
  id: number
  name: string
  ownerId: number
  inviteCode: string
  memberCount: number
  createdAt: string
}

export function getTodos(params: { page?: number; size?: number; keyword?: string; status?: number; familyId?: number; sortField?: string; sortOrder?: string }) {
  return request<{ total: number; page: number; size: number; items: AdminTodoRow[] }>(
    `/admin/todos${toQs(params as Record<string, unknown>)}`
  )
}

export function deleteTodo(id: number) {
  return request<{ success: boolean }>(`/admin/todos/${id}`, 'DELETE')
}

export function batchDeleteTodos(ids: number[]) {
  return request<{ success: boolean; count: number }>('/admin/todos/batch-delete', 'POST', { ids })
}

export function getFamilies(params: { page?: number; size?: number; keyword?: string }) {
  return request<{ total: number; page: number; size: number; items: AdminFamilyRow[] }>(
    `/admin/families${toQs(params as Record<string, unknown>)}`
  )
}

export interface AdminOverview {
  userCount: number
  familyCount: number
  recordCount: number
  todoCount: number
  entityCount: number
}
export interface AdminTrend { months: string[]; income: number[]; expense: number[] }
export interface AdminCategoryStat { name: string; amount: number; percent: number }
export interface AdminEntityTypeStat { type: string; count: number }

export function getStatsOverview() {
  return request<AdminOverview>('/admin/stats/overview')
}
export function getAccountingTrend(months = 6) {
  return request<AdminTrend>(`/admin/stats/accounting-trend?months=${months}`)
}
export function getAccountingCategories(type: number) {
  return request<{ items: AdminCategoryStat[]; total: number }>(`/admin/stats/accounting-categories?type=${type}`)
}
export function getEntityTypes() {
  return request<AdminEntityTypeStat[]>('/admin/stats/entity-types')
}

export interface AdminAiConfig { enabled: boolean; baseUrl: string; apiKey: string; hasKey?: boolean; model: string }

export interface AdminAccountingCategory {
  id: number
  familyId: number | null
  parentId: number | null
  name: string
  type: number
  icon: string
  sort: number
}

export function getAiConfig() {
  return request<AdminAiConfig>('/admin/ai/config')
}
export function updateAiConfig(data: { baseUrl?: string; apiKey?: string; model?: string }) {
  return request<AdminAiConfig>('/admin/ai/config', 'PUT', data)
}
export function testAiConfig(data?: { baseUrl?: string; apiKey?: string; model?: string }) {
  return request<{ ok: boolean; latencyMs: number; model: string; replyPreview: string }>('/admin/ai/test', 'POST', data || {})
}
export function getCategories(type?: number) {
  return request<AdminAccountingCategory[]>(`/admin/accounting/categories${type ? `?type=${type}` : ''}`)
}
export function createAccountingCategory(data: { name: string; type: number; icon?: string; sort?: number; parentId?: number }) {
  return request<{ id: number }>('/admin/accounting/categories', 'POST', data)
}
export function updateAccountingCategory(id: number, data: { name?: string; icon?: string; sort?: number; type?: number }) {
  return request<{ id: number }>(`/admin/accounting/categories/${id}`, 'PUT', data)
}
export function deleteAccountingCategory(id: number) {
  return request<{ success: boolean }>(`/admin/accounting/categories/${id}`, 'DELETE')
}

export function adminExportData(familyId: number) {
  return request<Record<string, unknown>>(`/admin/data/export?familyId=${familyId}`)
}
export function adminImportData(familyId: number, data: Record<string, unknown>) {
  return request<{ message: string; counts: Record<string, number> }>(`/admin/data/import?familyId=${familyId}`, 'POST', { data })
}

export interface AdminNotification {
  id: number
  familyId: number
  userId: number
  userNickname: string
  title: string
  content: string | null
  type: string
  isRead: number
  senderId?: number | null
  senderName?: string
  senderRole?: string
  createdAt: string
}

export function sendNotification(data: { target: 'all' | 'family' | 'user'; familyId?: number; userId?: number; title: string; content?: string; type?: string }) {
  return request<{ count: number; skipped: number }>('/admin/notifications', 'POST', data)
}

export interface AdminInboxRow {
  id: number
  familyId: number
  familyName: string
  senderId: number
  senderName: string
  senderPhone: string
  content: string
  type: string
  isRead: number
  createdAt: string
}

export function getAdminInbox(params: { page?: number; size?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminInboxRow[] }>(
    `/admin/messages/inbox${toQs(params as Record<string, unknown>)}`
  )
}
export function replyInboxMessage(id: number, content: string) {
  return request<{ id: number }>(`/admin/messages/inbox/${id}/reply`, 'POST', { content })
}
export function getNotifications(params: { page?: number; size?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminNotification[] }>(
    `/admin/notifications${toQs(params as Record<string, unknown>)}`
  )
}

export function createUser(data: { phone: string; password: string; nickname?: string }) {
  return request<{ id: number }>('/admin/users', 'POST', data)
}
export function createAccountingRecord(data: { familyId: number; type: number; categoryId: number; amount: string; remark?: string; recordDate?: string; userId?: number; pics?: string; entityId?: number }) {
  return request<{ id: number }>('/admin/accounting/records', 'POST', data)
}
export function updateAccountingRecord(id: number, data: { type?: number; categoryId?: number; amount?: string; remark?: string; recordDate?: string; pics?: string; entityId?: number }) {
  return request<{ id: number }>(`/admin/accounting/records/${id}`, 'PUT', data)
}
export function createEntity(data: { familyId: number; type: string; name: string; icon?: string }) {
  return request<{ id: number }>('/admin/entities', 'POST', data)
}
export function updateEntity(id: number, data: { type?: string; name?: string; icon?: string; status?: number }) {
  return request<{ id: number }>(`/admin/entities/${id}`, 'PUT', data)
}
export function createTodo(data: { familyId: number; title: string; description?: string; dueDate?: string; priority?: number; status?: number; assigneeId?: number }) {
  return request<{ id: number }>('/admin/todos', 'POST', data)
}
export function updateTodo(id: number, data: { title?: string; description?: string; dueDate?: string; priority?: number; status?: number; assigneeId?: number }) {
  return request<{ id: number }>(`/admin/todos/${id}`, 'PUT', data)
}
export function createFamily(data: { name: string }) {
  return request<{ id: number; inviteCode: string }>('/admin/families', 'POST', data)
}
export function updateFamily(id: number, data: { name: string }) {
  return request<{ id: number }>(`/admin/families/${id}`, 'PUT', data)
}
export function deleteFamily(id: number) {
  return request<{ success: boolean }>(`/admin/families/${id}`, 'DELETE')
}

export interface AdminEventRow {
  id: number
  familyId: number
  familyName: string
  userId: number
  creatorName: string
  title: string
  content: string | null
  logDate: string
  logType: string
  createdAt: string
}

export function getEvents(params: { page?: number; size?: number; keyword?: string; logType?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminEventRow[] }>(
    `/admin/events${toQs(params as Record<string, unknown>)}`
  )
}
export function createEvent(data: { familyId: number; title: string; content?: string; logDate?: string; logType?: string; userId?: number }) {
  return request<{ id: number }>('/admin/events', 'POST', data)
}
export function updateEvent(id: number, data: { title?: string; content?: string; logDate?: string; logType?: string }) {
  return request<{ id: number }>(`/admin/events/${id}`, 'PUT', data)
}
export function deleteEvent(id: number) {
  return request<{ success: boolean }>(`/admin/events/${id}`, 'DELETE')
}

export interface AdminNoteRow {
  id: number; familyId: number; familyName: string; userId: number; creatorName: string
  title: string; content: string | null; createdAt: string
}
export function getNotes(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminNoteRow[] }>(`/admin/notes${toQs(params as Record<string, unknown>)}`)
}
export function createNote(data: { familyId: number; title: string; content?: string; userId?: number }) {
  return request<{ id: number }>('/admin/notes', 'POST', data)
}
export function updateNote(id: number, data: { title?: string; content?: string }) {
  return request<{ id: number }>(`/admin/notes/${id}`, 'PUT', data)
}
export function deleteNote(id: number) {
  return request<{ success: boolean }>(`/admin/notes/${id}`, 'DELETE')
}

export function batchDeleteNotes(ids: number[]) {
  return request<{ success: boolean; count: number }>('/admin/notes/batch-delete', 'POST', { ids })
}

export interface AdminPurchaseRow {
  id: number; familyId: number; familyName: string; userId: number; creatorName: string
  title: string; status: number; items: string; totalAmount: string | null; createdAt: string
}
export function getPurchases(params: { page?: number; size?: number; keyword?: string; status?: number; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminPurchaseRow[] }>(`/admin/purchases${toQs(params as Record<string, unknown>)}`)
}
export function createPurchase(data: { familyId: number; title: string; items?: string; totalAmount?: string; status?: number; userId?: number }) {
  return request<{ id: number }>('/admin/purchases', 'POST', data)
}
export function updatePurchase(id: number, data: { title?: string; items?: string; totalAmount?: string; status?: number }) {
  return request<{ id: number }>(`/admin/purchases/${id}`, 'PUT', data)
}
export function deletePurchase(id: number) {
  return request<{ success: boolean }>(`/admin/purchases/${id}`, 'DELETE')
}

export interface AdminDateRow {
  id: number; familyId: number; familyName: string; userId: number | null
  title: string; date: string; dateType: string; entityId?: number | null; repeatYearly: number; remindDays: number; notes: string | null
}
export function getDates(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminDateRow[] }>(`/admin/dates${toQs(params as Record<string, unknown>)}`)
}
export function createDate(data: { familyId: number; title: string; date: string; dateType?: string; entityId?: number; repeatYearly?: number; remindDays?: number; notes?: string }) {
  return request<{ id: number }>('/admin/dates', 'POST', data)
}
export function updateDate(id: number, data: { title?: string; date?: string; dateType?: string; entityId?: number; repeatYearly?: number; remindDays?: number; notes?: string }) {
  return request<{ id: number }>(`/admin/dates/${id}`, 'PUT', data)
}
export function deleteDate(id: number) {
  return request<{ success: boolean }>(`/admin/dates/${id}`, 'DELETE')
}

export function batchDeleteDates(ids: number[]) {
  return request<{ success: boolean; count: number }>('/admin/dates/batch-delete', 'POST', { ids })
}

export interface AdminMessageRow {
  id: number; familyId: number; familyName: string; userId: number; creatorName: string
  type: string; content: string; createdAt: string
}
export function getMessages(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminMessageRow[] }>(`/admin/messages${toQs(params as Record<string, unknown>)}`)
}
export function createMessage(data: { familyId: number; content: string; type?: string; userId?: number }) {
  return request<{ id: number }>('/admin/messages', 'POST', data)
}
export function updateMessage(id: number, data: { content?: string; type?: string }) {
  return request<{ id: number }>(`/admin/messages/${id}`, 'PUT', data)
}
export function deleteMessage(id: number) {
  return request<{ success: boolean }>(`/admin/messages/${id}`, 'DELETE')
}

export interface AdminAssetRow {
  id: number; familyId: number; familyName: string; userId: number; creatorName: string
  name: string; assetType: string; value: string; cost: string | null; purchaseDate: string | null
  location: string | null; description: string | null; pics: string | null; ownerId: number | null; status: number; createdAt: string
}
export function getAssets(params: { page?: number; size?: number; keyword?: string; assetType?: string; familyId?: number; status?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminAssetRow[] }>(`/admin/assets${toQs(params as Record<string, unknown>)}`)
}
export function createAsset(data: { familyId: number; name: string; assetType?: string; value?: string; cost?: string; purchaseDate?: string; location?: string; description?: string; userId?: number; pics?: string; ownerId?: number }) {
  return request<{ id: number }>('/admin/assets', 'POST', data)
}
export function updateAsset(id: number, data: { name?: string; assetType?: string; value?: string; cost?: string; purchaseDate?: string; location?: string; description?: string; status?: number; pics?: string; ownerId?: number }) {
  return request<{ id: number }>(`/admin/assets/${id}`, 'PUT', data)
}
export function deleteAsset(id: number, opts?: HardDeleteOpts) {
  const { hard, action } = resolveHardOpts(opts)
  const q = new URLSearchParams()
  if (hard) q.set('hard', '1')
  if (action) q.set('action', action)
  const qs = q.toString()
  return request<{ success?: boolean; archived?: boolean; hardDeleted?: boolean; restored?: boolean; fileCleaned?: boolean; retainedFiles?: string[] }>(
    `/admin/assets/${id}${qs ? '?' + qs : ''}`,
    'DELETE'
  )
}
export function restoreAsset(id: number) {
  return deleteAsset(id, { action: 'restore' })
}
export function batchDeleteAssets(ids: number[], hard?: boolean) {
  return request<{ success: boolean; count: number; hardDeleted?: boolean; archived?: boolean }>(
    '/admin/assets/batch-delete',
    'POST',
    { ids, hard }
  )
}

export interface AdminAssetAiEstimateResult {
  estimatedValue: number
  depreciationRate: string
  reasoning: string
  yearsElapsed: number
  source: 'ai' | 'fallback'
  model: string
  matchedVehicle: string | null
}

export interface AdminAssetEvaluationDimension {
  key: string
  label: string
  score: number
  comment: string
}

export interface AdminAssetEvaluationReview {
  id: number
  name: string
  assetType: string
  familyName: string
  currentValue: number
  cost: number
  suggestedValue: number
  delta: number
  verdict: string
  reason: string
  matchedVehicle: string | null
}

export interface AdminAssetAiEvaluateResult {
  empty: boolean
  source: 'ai' | 'fallback'
  model: string
  evaluatedAt: string
  scopeLabel: string
  currentTotalValue: number
  estimatedTotalValue: number
  totalCost: number
  healthScore: number
  healthLevel: string
  summary: string
  dimensions: AdminAssetEvaluationDimension[]
  assetReviews: AdminAssetEvaluationReview[]
  risks: string[]
  suggestions: string[]
}

export function aiEstimateAsset(data: {
  id?: number
  familyId?: number
  name?: string
  assetType?: string
  value?: string | number
  cost?: string | number
  purchaseDate?: string
  location?: string
  description?: string
}) {
  return request<AdminAssetAiEstimateResult>('/admin/assets/ai-estimate', 'POST', data)
}

export function aiEvaluateAssets(params?: { familyId?: number; status?: number }) {
  return request<AdminAssetAiEvaluateResult>('/admin/assets/ai-evaluate', 'POST', params || {})
}

export function applyAssetValuations(items: Array<{ id: number; value: number | string; reason?: string }>) {
  return request<{ updatedCount: number }>('/admin/assets/apply-valuations', 'POST', { items })
}

export interface AdminFileRow {
  id: number; familyId: number; familyName: string; userId: number; creatorName: string
  name: string; category: string; tags: string | null; fileUrl: string; size: number | null
  expiryDate: string | null; remark: string | null; isPrivate: number; createdAt: string
}
export function getFiles(params: { page?: number; size?: number; keyword?: string; category?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminFileRow[] }>(`/admin/files${toQs(params as Record<string, unknown>)}`)
}
export function createFile(data: { familyId: number; name: string; category?: string; fileUrl: string; tags?: string; size?: number; expiryDate?: string; remark?: string; isPrivate?: number }) {
  return request<{ id: number }>('/admin/files', 'POST', data)
}
export function updateFile(id: number, data: { name?: string; category?: string; remark?: string; expiryDate?: string; isPrivate?: number; tags?: string; fileUrl?: string }) {
  return request<{ id: number }>(`/admin/files/${id}`, 'PUT', data)
}
export function checkFileReferences(url: string, excludeTable?: string, excludeId?: number) {
  return request<{ references: { table: string; id: number; name: string }[] }>(
    '/admin/files/check-refs',
    'POST',
    { url, excludeTable, excludeId }
  )
}
export function deleteFile(id: number) {
  return request<{
    success: boolean
    fileCleaned?: boolean
    fileMessage?: string
    references?: { table: string; id: number; name: string }[]
  }>(`/admin/files/${id}`, 'DELETE')
}
export function batchDeleteFiles(ids: number[]) {
  return request<{
    success: boolean
    deletedCount: number
    cleanedFilesCount: number
    retainedFiles: { name: string; message: string; references: any[] }[]
  }>('/admin/files/batch-delete', 'POST', { ids })
}

export interface AdminBiographyRow {
  id: number; familyId: number; familyName: string; entityId: number | null; entityName: string
  title: string; content: string | null; periodStart: string | null; periodEnd: string | null; createdAt: string
}
export function getBiographies(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminBiographyRow[] }>(`/admin/biographies${toQs(params as Record<string, unknown>)}`)
}
export function createBiography(data: { familyId: number; title: string; entityId?: number; content?: string; periodStart?: string; periodEnd?: string }) {
  return request<{ id: number }>('/admin/biographies', 'POST', data)
}
export function updateBiography(id: number, data: { entityId?: number; title?: string; content?: string; periodStart?: string; periodEnd?: string }) {
  return request<{ id: number }>(`/admin/biographies/${id}`, 'PUT', data)
}
export function deleteBiography(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/biographies', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/biographies/${idOrIds}`, 'DELETE')
}
export const batchDeleteBiographies = (ids: number[]) => deleteBiography(ids)

export interface AdminRewardRuleRow {
  id: number; familyId: number; familyName: string; title: string; type: string; points: number
  description: string | null; status: number; createdAt: string
}
export function getRewardRules(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminRewardRuleRow[] }>(`/admin/rewards/rules${toQs(params as Record<string, unknown>)}`)
}
export function createRewardRule(data: { familyId: number; title: string; type?: string; points?: number; description?: string; status?: number }) {
  return request<{ id: number }>('/admin/rewards/rules', 'POST', data)
}
export function updateRewardRule(id: number, data: { title?: string; type?: string; points?: number; description?: string; status?: number }) {
  return request<{ id: number }>(`/admin/rewards/rules/${id}`, 'PUT', data)
}
export function deleteRewardRule(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/rewards/rules', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/rewards/rules/${idOrIds}`, 'DELETE')
}
export const batchDeleteRewardRules = (ids: number[]) => deleteRewardRule(ids)

export interface AdminRewardRecordRow {
  id: number; familyId: number; familyName: string; entityId: number; entityName: string
  title: string; type: string; points: number; status: number; remark: string | null; createdAt: string
}
export function getRewardRecords(params: { page?: number; size?: number; status?: number; familyId?: number; keyword?: string }) {
  return request<{ total: number; page: number; size: number; items: AdminRewardRecordRow[] }>(`/admin/rewards/records${toQs(params as Record<string, unknown>)}`)
}
export function createRewardRecord(data: { familyId: number; entityId: number; title: string; type?: string; points?: number; status?: number; remark?: string; ruleId?: number | null }) {
  return request<{ id: number }>('/admin/rewards/records', 'POST', data)
}
export function updateRewardRecord(id: number, data: { status: number }) {
  return request<{ id: number }>(`/admin/rewards/records/${id}`, 'PUT', data)
}
export function deleteRewardRecord(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/rewards/records', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/rewards/records/${idOrIds}`, 'DELETE')
}
export const batchDeleteRewardRecords = (ids: number[]) => deleteRewardRecord(ids)

export interface AdminVehicleRow {
  id: number
  familyId: number
  familyName: string
  name: string
  status: number
  icon: string | null
  ownerId: number | null
  brand: string
  series: string
  modelYear: string
  model: string
  plate: string
  currentMileage: number
  fuelType: string
  defaultPrice: string
  purchaseDate: string | null
  purchaseAmount: string | null
  vin: string | null
  insuranceExpiry: string | null
  inspectionExpiry: string | null
  assetId: number | null
  value: string
  cost: string | null
  pics: string | null
  fuelCount: number
  expenseCount: number
  statYear?: string
  yearFuelAmount?: number
  yearExpenseAmount?: number
  yearTotalCost?: number
}
export function getVehicles(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminVehicleRow[] }>(`/admin/vehicles${toQs(params as Record<string, unknown>)}`)
}
export function createVehicle(data: {
  familyId: number
  name?: string
  plate?: string
  brand?: string
  series?: string
  modelYear?: string
  model?: string
  purchaseDate?: string
  purchaseAmount?: string
  currentMileage?: number
  fuelType?: string
  defaultPrice?: string
  vin?: string
  insuranceExpiry?: string
  inspectionExpiry?: string
  value?: string
  cost?: string
  pics?: string
  ownerId?: number
}) {
  return request<{ id: number }>('/admin/vehicles', 'POST', data)
}
export function updateVehicle(
  id: number,
  data: {
    name?: string
    plate?: string
    brand?: string
    series?: string
    modelYear?: string
    model?: string
    purchaseDate?: string
    purchaseAmount?: string
    currentMileage?: number
    fuelType?: string
    defaultPrice?: string
    vin?: string
    insuranceExpiry?: string
    inspectionExpiry?: string
    value?: string
    cost?: string
    pics?: string
    ownerId?: number
    status?: number
  }
) {
  return request<{ id: number }>(`/admin/vehicles/${id}`, 'PUT', data)
}
export function deleteVehicle(id: number, opts?: HardDeleteOpts) {
  const { hard, action } = resolveHardOpts(opts)
  const q = new URLSearchParams()
  if (hard) q.set('hard', '1')
  if (action) q.set('action', action)
  const qs = q.toString()
  return request<{ success?: boolean; archived?: boolean; hardDeleted?: boolean; restored?: boolean }>(
    `/admin/vehicles/${id}${qs ? '?' + qs : ''}`,
    'DELETE'
  )
}
export function restoreVehicle(id: number) {
  return deleteVehicle(id, { action: 'restore' })
}
export function batchDeleteVehicles(ids: number[], hard?: boolean) {
  return request<{ success: boolean; count: number; hardDeleted?: boolean; archived?: boolean }>(
    '/admin/vehicles/batch-delete',
    'POST',
    { ids, hard }
  )
}
export interface AdminFuelRow {
  id: number; entityId: number; vehicleName: string; familyId: number; familyName: string
  fuelDate: string; mileage: number; unitPrice: string; volume: string; actualAmount: string
  station: string | null; remark: string | null
}
export function getFuel(params: { page?: number; size?: number; vehicleId?: number; familyId?: number; keyword?: string }) {
  return request<{ total: number; page: number; size: number; items: AdminFuelRow[] }>(`/admin/fuel${toQs(params as Record<string, unknown>)}`)
}
export function updateFuel(id: number, data: { fuelDate?: string; mileage?: number; unitPrice?: string; volume?: string; actualAmount?: string; station?: string; remark?: string }) {
  return request<{ id: number }>(`/admin/fuel/${id}`, 'PUT', data)
}
export function deleteFuel(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/fuel', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/fuel/${idOrIds}`, 'DELETE')
}
export const batchDeleteFuel = (ids: number[]) => deleteFuel(ids)

export interface AdminHealthMetricRow {
  id: number; entityId: number; entityName: string; familyId: number; familyName: string
  metricType: string; value: string; unit: string; recordDate: string; remark: string | null
}
export function getHealthMetrics(params: { page?: number; size?: number; metricType?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminHealthMetricRow[] }>(`/admin/health/metrics${toQs(params as Record<string, unknown>)}`)
}
export function deleteHealthMetric(id: number) {
  return request<{ success: boolean }>(`/admin/health/metrics/${id}`, 'DELETE')
}
export function batchDeleteHealthMetrics(ids: number[]) {
  return request<{ success: boolean; count: number }>('/admin/health/metrics/batch-delete', 'POST', { ids })
}
export interface AdminHealthProfileRow {
  id: number; entityId: number; entityName: string; familyId: number; familyName: string
  bloodType: string | null; allergies: string | null; chronicConditions: string | null; medicationInfo: string | null; notes: string | null
}
export function getHealthProfiles() {
  return request<AdminHealthProfileRow[]>('/admin/health/profiles')
}
export function deleteHealthProfile(id: number) {
  return request<{ success: boolean }>(`/admin/health/profiles/${id}`, 'DELETE')
}
export interface AdminMedicationRow {
  id: number; entityId: number; entityName: string; familyId: number; familyName: string
  name: string; dosage: string | null; schedule: string | null; startDate: string | null; endDate: string | null; note: string | null
}
export function getMedications() {
  return request<AdminMedicationRow[]>('/admin/health/medications')
}
export function deleteMedication(id: number) {
  return request<{ success: boolean }>(`/admin/health/medications/${id}`, 'DELETE')
}

export interface AdminSecretRow {
  id: number; familyId: number; familyName: string; userId: number; creatorName: string
  title: string; category: string; username: string | null; notes: string | null; createdAt: string
}
export function getSecrets(params: { page?: number; size?: number; keyword?: string; familyId?: number }) {
  return request<{ total: number; page: number; size: number; items: AdminSecretRow[] }>(`/admin/secrets${toQs(params as Record<string, unknown>)}`)
}
export function deleteSecret(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/secrets', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/secrets/${idOrIds}`, 'DELETE')
}
export const batchDeleteSecrets = (ids: number[]) => deleteSecret(ids)

export interface AdminVehicleExpenseRow {
  id: number; entityId: number; vehicleName: string; familyId: number; familyName: string
  expenseType: string; expenseDate: string; amount: string; title: string; description: string | null; mileage: number | null
  parts?: string | null; pics?: string | null; accountingRecordId?: number | null
}
export function getVehicleExpenses(params: { page?: number; size?: number; vehicleId?: number; familyId?: number; expenseType?: string; keyword?: string }) {
  return request<{ total: number; page: number; size: number; items: AdminVehicleExpenseRow[] }>(`/admin/vehicle-expenses${toQs(params as Record<string, unknown>)}`)
}
export function createVehicleExpense(data: { vehicleId: number; expenseType?: string; expenseDate?: string; amount: string; title?: string; description?: string; mileage?: number; parts?: string; pics?: string }) {
  return request<{ id: number }>('/admin/vehicle-expenses', 'POST', data)
}
export function updateVehicleExpense(id: number, data: { expenseType?: string; expenseDate?: string; amount?: string; title?: string; description?: string; mileage?: number; parts?: string; pics?: string }) {
  return request<{ id: number }>(`/admin/vehicle-expenses/${id}`, 'PUT', data)
}
export function deleteVehicleExpense(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/vehicle-expenses', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/vehicle-expenses/${idOrIds}`, 'DELETE')
}
export const batchDeleteVehicleExpenses = (ids: number[]) => deleteVehicleExpense(ids)

export interface AdminVehicleLogRow {
  id: number; entityId: number; vehicleName: string; familyId: number; familyName: string
  logType: string; logDate: string; title: string; content: string | null; mileage: number | null
  pics?: string | null; meta?: string | null
}
export function getVehicleLogs(params: { page?: number; size?: number; vehicleId?: number; familyId?: number; logType?: string; keyword?: string }) {
  return request<{ total: number; page: number; size: number; items: AdminVehicleLogRow[] }>(`/admin/vehicle-logs${toQs(params as Record<string, unknown>)}`)
}
export function createVehicleLog(data: { vehicleId: number; logType?: string; logDate?: string; title: string; content?: string; mileage?: number; pics?: string; meta?: string }) {
  return request<{ id: number }>('/admin/vehicle-logs', 'POST', data)
}
export function updateVehicleLog(id: number, data: { logType?: string; logDate?: string; title?: string; content?: string; mileage?: number; pics?: string; meta?: string }) {
  return request<{ id: number }>(`/admin/vehicle-logs/${id}`, 'PUT', data)
}
export function deleteVehicleLog(idOrIds: number | number[]) {
  if (Array.isArray(idOrIds)) {
    return request<{ success: boolean; count: number }>('/admin/vehicle-logs', 'DELETE', { ids: idOrIds })
  }
  return request<{ success: boolean }>(`/admin/vehicle-logs/${idOrIds}`, 'DELETE')
}
export const batchDeleteVehicleLogs = (ids: number[]) => deleteVehicleLog(ids)

export function createFuel(data: { vehicleId: number; fuelDate: string; mileage?: number; unitPrice?: string; volume?: string; actualAmount?: string; station?: string; remark?: string }) {
  return request<{ id: number }>('/admin/fuel', 'POST', data)
}

export function createHealthMetric(data: { familyId: number; entityId: number; metricType: string; value: string; unit?: string; recordDate?: string; remark?: string }) {
  return request<{ id: number }>('/admin/health/metrics', 'POST', data)
}
export function updateHealthMetric(id: number, data: { value?: string; unit?: string; recordDate?: string; remark?: string }) {
  return request<{ id: number }>(`/admin/health/metrics/${id}`, 'PUT', data)
}
export function updateHealthProfile(entityId: number, data: { familyId?: number; bloodType?: string; allergies?: string; chronicConditions?: string; medicationInfo?: string; notes?: string }) {
  return request<{ id: number }>(`/admin/health/profiles/${entityId}`, 'PUT', data)
}
export function createMedication(data: { familyId: number; entityId: number; name: string; dosage?: string; schedule?: string; startDate?: string; endDate?: string; note?: string }) {
  return request<{ id: number }>('/admin/health/medications', 'POST', data)
}
export function updateMedication(id: number, data: { name?: string; dosage?: string; schedule?: string; startDate?: string; endDate?: string; note?: string }) {
  return request<{ id: number }>(`/admin/health/medications/${id}`, 'PUT', data)
}

// ── 操作审计日志 (Logs) ──
export interface AdminLogItem {
  id: number
  familyId: number | null
  operatorType: string
  operatorId: number | null
  operatorName: string | null
  module: string
  action: string
  description: string
  ip: string | null
  userAgent: string | null
  status: number
  errorMsg: string | null
  createdAt: string
}

export function getAdminLogs(params: {
  page?: number
  size?: number
  keyword?: string
  module?: string
  action?: string
  operatorType?: string
  startDate?: string
  endDate?: string
  status?: number
}) {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.size) q.set('size', String(params.size))
  if (params.keyword) q.set('keyword', params.keyword)
  if (params.module) q.set('module', params.module)
  if (params.action) q.set('action', params.action)
  if (params.operatorType) q.set('operatorType', params.operatorType)
  if (params.startDate) q.set('startDate', params.startDate)
  if (params.endDate) q.set('endDate', params.endDate)
  if (params.status !== undefined) q.set('status', String(params.status))
  const qs = q.toString()
  return request<{ total: number; page: number; size: number; items: AdminLogItem[] }>(
    `/admin/logs${qs ? '?' + qs : ''}`
  )
}

export function clearAdminLogs(days: number = 90) {
  return request<{ deletedCount: number }>('/admin/logs/clear', 'POST', { days })
}

// ── 智惠采买 (Receipts & Price Comparison) ──
export interface AdminReceiptItem {
  id: number
  receiptId: number
  familyId: number
  name: string
  standardName: string
  spec: string | null
  quantity: string
  unitPrice: string | null
  discountType: string | null
  actualPrice: string
  unitCost: string | null
  storeName: string
  purchaseDate: string
  remark: string | null
  isSyncedToPantry: number
  createdAt: string
}

export interface AdminReceiptRow {
  id: number
  familyId: number
  familyName: string
  userId: number
  userName: string
  storeName: string
  purchaseDate: string
  totalAmount: string
  imageUrl: string | null
  remark: string | null
  itemCount: number
  createdAt: string
  items?: AdminReceiptItem[]
}

export function getAdminReceipts(params: {
  page?: number
  size?: number
  familyId?: number
  keyword?: string
  startDate?: string
  endDate?: string
}) {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.size) q.set('size', String(params.size))
  if (params.familyId) q.set('familyId', String(params.familyId))
  if (params.keyword) q.set('keyword', params.keyword)
  if (params.startDate) q.set('startDate', params.startDate)
  if (params.endDate) q.set('endDate', params.endDate)
  const qs = q.toString()
  return request<{ total: number; page: number; size: number; items: AdminReceiptRow[] }>(
    `/admin/receipts${qs ? '?' + qs : ''}`
  )
}

export function getAdminReceiptDetail(id: number) {
  return request<AdminReceiptRow>(`/admin/receipts/${id}`)
}

export function deleteAdminReceipt(id: number) {
  return request<{ deletedId: number }>(`/admin/receipts/${id}`, 'DELETE')
}

export function getAdminReceiptItems(params: { page?: number; size?: number; keyword?: string }) {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.size) q.set('size', String(params.size))
  if (params.keyword) q.set('keyword', params.keyword)
  const qs = q.toString()
  return request<{ total: number; page: number; size: number; items: AdminReceiptItem[] }>(
    `/admin/receipt-items${qs ? '?' + qs : ''}`
  )
}

// ── 灵感厨房 (Pantry & Recipes) ──
export interface AdminPantryRow {
  id: number
  familyId: number
  familyName: string
  userId: number
  userName: string
  receiptItemId: number | null
  name: string
  category: string
  quantity: string
  unit: string
  purchaseDate: string
  shelfLifeDays: number
  expireDate: string
  storageType: string
  status: number
  remark: string | null
  daysLeft: number
  urgency: 'expired' | 'urgent' | 'warning' | 'fresh'
  createdAt: string
}

export function getAdminPantry(params: {
  page?: number
  size?: number
  familyId?: number
  category?: string
  status?: number
  keyword?: string
}) {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.size) q.set('size', String(params.size))
  if (params.familyId) q.set('familyId', String(params.familyId))
  if (params.category) q.set('category', params.category)
  if (params.status !== undefined) q.set('status', String(params.status))
  if (params.keyword) q.set('keyword', params.keyword)
  const qs = q.toString()
  return request<{ total: number; page: number; size: number; items: AdminPantryRow[] }>(
    `/admin/pantry${qs ? '?' + qs : ''}`
  )
}

export function deleteAdminPantryItem(id: number) {
  return request<{ deletedId: number }>(`/admin/pantry/${id}`, 'DELETE')
}

export interface AdminRecipeRow {
  id: number
  familyId: number
  familyName: string
  creatorId: number
  creatorName: string
  title: string
  coverImage: string | null
  cookingTime: string | null
  difficulty: string | null
  tags: string[]
  ingredients: Array<{ name: string; amount: string; isExpiring?: boolean }>
  steps: Array<{ step: number; title?: string; desc: string }>
  tips: string | null
  source: string
  createdAt: string
}

export function getAdminRecipes(params: {
  page?: number
  size?: number
  familyId?: number
  source?: string
  keyword?: string
}) {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.size) q.set('size', String(params.size))
  if (params.familyId) q.set('familyId', String(params.familyId))
  if (params.source) q.set('source', params.source)
  if (params.keyword) q.set('keyword', params.keyword)
  const qs = q.toString()
  return request<{ total: number; page: number; size: number; items: AdminRecipeRow[] }>(
    `/admin/recipes${qs ? '?' + qs : ''}`
  )
}

export function deleteAdminRecipe(id: number) {
  return request<{ deletedId: number }>(`/admin/recipes/${id}`, 'DELETE')
}

export function resetDatabase(password: string) {
  return request<{ success: boolean; message: string }>('/admin/system/reset-db', 'POST', { password })
}
