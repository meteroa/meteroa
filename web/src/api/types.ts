export interface ApiResponse<T> {
  code: number
  msg: string
  data: T | null
}

export interface User {
  id: number
  phone: string
  nickname: string
  avatar: string | null
  status: number
  currentFamilyId: number | null
}

export interface FamilyGroup {
  id: number
  name: string
  ownerId: number
  inviteCode: string
  members?: FamilyMember[]
}

export interface FamilyMember {
  id: number
  userId: number
  role: number
  joinedAt: string
  user?: { id: number; nickname: string; avatar: string | null }
}

export interface AccountingCategory {
  id: number
  familyId: number | null
  parentId: number | null
  name: string
  type: number
  icon: string
  sort: number
  children?: AccountingCategory[]
}

export interface AccountingRecord {
  id: number
  familyId: number
  userId: number
  type: number
  categoryId: number
  amount: string
  remark: string | null
  recordDate: string
  pics: string | null
  entityId: number | null
  createdAt: string
  category?: { id: number; name: string; type: number; icon: string }
  entity?: { id: number; name: string; type: string }
  user?: { id: number; nickname: string }
}

export interface MonthlyStats {
  income: number
  expense: number
  balance: number
  byCategory: CategoryStat[]
}

export interface CategoryStat {
  categoryId: number
  categoryName: string
  amount: number
  type: number
  count: number
}

export interface YearlyStats {
  income: number
  expense: number
  balance: number
  monthlyTrend: { month: string; income: number; expense: number }[]
}

export interface TimelineEvent {
  id: number
  type: string
  title: string
  content: string | null
  date: string
  userId: number
  entityId: number | null
  metadata: Record<string, unknown>
  createdAt: string
}

export interface FamilyAsset {
  id: number
  name: string
  assetType: string
  assetTypeLabel: string
  value: string
  purchaseDate: string | null
  location: string | null
  description: string | null
  status: number
  creator?: { id: number; nickname: string }
}

export interface AssetChange {
  id: number
  assetId: number
  changeType: string
  oldValue: unknown
  newValue: unknown
  remark: string | null
  operator: { id: number; nickname: string; avatar: string | null }
  createdAt: string
}

export interface FamilyTodo {
  id: number
  familyId: number
  creatorId: number
  assigneeId: number | null
  title: string
  description: string | null
  dueDate: string | null
  status: number
  priority: number
  reminderTime: string | null
  entityId: number | null
  createdAt: string
  updatedAt: string
  creator?: { id: number; nickname: string }
  assignee?: { id: number; nickname: string }
}

export interface VehicleEntity {
  id: number
  type: string
  name: string
  icon: string
  status: number
  vehicleDetail?: {
    id: number
    brand: string
    series: string
    plate: string
    currentMileage: number
    fuelType: string
    defaultPrice: string
    vin: string | null
    purchaseAmount: string | null
    insuranceExpiry: string | null
    inspectionExpiry: string | null
  }
}

export interface FuelRecord {
  id: number
  fuelDate: string
  fuelTime: string
  mileage: number
  unitPrice: string
  volume: string
  actualAmount: string
  consumption: string | null
  isFullTank: number
  fuelWarning: number
  station: string | null
  fuelLabel: string | null
}

export interface Notification {
  id: number
  title: string
  content: string
  type: string
  isRead: number
  createdAt: string
}

export interface VehicleListItem {
  id: number
  type: string
  name: string
  icon: string
  status: number
  vehicleDetail: {
    id: number
    brand: string
    series: string
    plate: string
    currentMileage: number
    fuelType: string
    defaultPrice: string
    vin: string | null
    purchaseAmount: string | null
    insuranceExpiry: string | null
    inspectionExpiry: string | null
  }
}

export interface VehicleExpense {
  id: number
  entityId: number
  expenseType: string
  expenseDate: string
  amount: string
  remark: string | null
  pics: string | null
  createdAt: string
}

export interface VehicleLog {
  id: number
  entityId: number
  logType: string
  logDate: string
  description: string
  remark: string | null
  pics: string | null
  createdAt: string
}

export interface FuelRecord {
  id: number
  entityId: number
  fuelDate: string
  fuelTime: string
  mileage: number
  unitPrice: string
  volume: string
  actualAmount: string
  consumption: string | null
  isFullTank: number
  fuelWarning: number
  station: string | null
  fuelLabel: string | null
  createdAt: string
}

export interface VehicleCostBreakdown {
  fuel: number
  expense: number
  log: number
  total: number
}

export interface VehicleCostTrend {
  month: string
  fuel: number
  expense: number
  total: number
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  size: number
}

// ============================================================
// Entity System
// ============================================================

export type EntityType = 'person' | 'vehicle' | 'house' | 'pet' | 'account' | 'device'

export interface Entity {
  id: number
  type: EntityType
  name: string
  icon: string
  parentId: number | null
  ownerId: number | null
  ownerName: string | null
  meta: Record<string, unknown> | null
  vehicleDetail?: VehicleDetail | null
  childrenCount: number
  recordsCount: number
  todosCount: number
}

export interface VehicleDetail {
  id: number
  entityId: number
  brand: string
  series: string
  modelYear: string
  model: string
  plate: string
  purchaseDate: string | null
  currentMileage: number
  fuelType: string
  defaultPrice: string
  vin: string | null
  purchaseAmount: string | null
  insuranceExpiry: string | null
  inspectionExpiry: string | null
}

export interface EntityTreeNode {
  id: number
  type: EntityType
  name: string
  icon: string
  parentId: number | null
  ownerId: number | null
  ownerName?: string | null
  children?: EntityTreeNode[]
}

export interface EntityDetail extends Entity {
  ancestors: { id: number; type: string; name: string; icon: string }[]
  children: { id: number; type: string; name: string; icon: string; ownerId: number | null; ownerName: string | null }[]
  relations: EntityRelation[]
}

export interface EntityRelation {
  id: number
  direction: 'outgoing' | 'incoming'
  relationType: string
  label: string | null
  entity: { id: number; type: string; name: string; icon: string }
  meta: Record<string, unknown> | null
}

export interface EntityExpenseSummary {
  totalExpense: number
  totalIncome: number
  byCategory: { categoryId: number; categoryName: string; amount: number; type: number }[]
  byMonth: { month: string; expense: number; income: number }[]
}

export interface EntityTodoSummary {
  total: number
  completed: number
  pending: number
  byPriority: { priority: number; count: number }[]
}

export interface EntitySummary {
  entity: { id: number; type: string; name: string }
  expense: EntityExpenseSummary
  todo: EntityTodoSummary
}

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  person: '成员',
  vehicle: '车辆',
  house: '房产',
  pet: '宠物',
  account: '账户',
  device: '设备',
}

export const ENTITY_TYPE_ICONS: Record<EntityType, string> = {
  person: '👤',
  vehicle: '🚗',
  house: '🏠',
  pet: '🐾',
  account: '💰',
  device: '📱',
}