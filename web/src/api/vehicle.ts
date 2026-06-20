import { request } from './client'
import type { ApiResponse, VehicleListItem, FuelRecord, VehicleExpense, VehicleLog, VehicleCostBreakdown, VehicleCostTrend } from './types'

// --- Vehicles ---

export function getVehicles() {
  return request<VehicleListItem[]>('/vehicles')
}

export function getVehicle(id: number) {
  return request<VehicleListItem>(`/vehicles/${id}`)
}

export function createVehicle(data: { name: string; brand?: string; series?: string; plate?: string; fuelType?: string; defaultPrice?: string }) {
  return request<{ id: number }>('/vehicles', 'POST', data)
}

export function updateVehicle(id: number, data: Record<string, unknown>) {
  return request<{ id: number }>(`/vehicles/${id}`, 'PUT', data)
}

// --- Fuel Records ---

export function getFuelRecords(vehicleId: number, year?: number, page = 1, size = 50) {
  const params: Record<string, unknown> = { page, size }
  if (year) params.year = year
  return request<{ items: FuelRecord[]; total: number }>(`/vehicles/${vehicleId}/fuel`, 'GET', params)
}

export function createFuelRecord(vehicleId: number, data: Record<string, unknown>) {
  return request<{ id: number }>(`/vehicles/${vehicleId}/fuel`, 'POST', data)
}

export function getFuelStats(vehicleId: number, year?: number) {
  const params = year ? { year } : undefined
  return request<Record<string, unknown>>(`/vehicles/${vehicleId}/fuel/stats`, 'GET', params)
}

// --- Vehicle Expenses ---

export function getVehicleExpenses(vehicleId: number, expenseType?: string, year?: number, page = 1, size = 20) {
  const params: Record<string, unknown> = { page, size }
  if (expenseType) params.expenseType = expenseType
  if (year) params.year = year
  return request<{ items: VehicleExpense[]; total: number }>(`/vehicles/${vehicleId}/expenses`, 'GET', params)
}

export function createVehicleExpense(vehicleId: number, data: Record<string, unknown>) {
  return request<{ id: number }>(`/vehicles/${vehicleId}/expenses`, 'POST', data)
}

export function deleteVehicleExpense(vehicleId: number, expenseId: number) {
  return request<null>(`/vehicles/${vehicleId}/expenses/${expenseId}`, 'DELETE')
}

// --- Vehicle Logs ---

export function getVehicleLogs(vehicleId: number, logType?: string, year?: number, page = 1, size = 20) {
  const params: Record<string, unknown> = { page, size }
  if (logType) params.logType = logType
  if (year) params.year = year
  return request<{ items: VehicleLog[]; total: number }>(`/vehicles/${vehicleId}/logs`, 'GET', params)
}

// --- Vehicle Reports ---

export function getVehicleLifecycle(vehicleId: number) {
  return request<Record<string, unknown>>(`/vehicles/${vehicleId}/lifecycle`)
}

export function getVehicleCostBreakdown(vehicleId: number, year?: number) {
  const params = year ? { year } : undefined
  return request<VehicleCostBreakdown>(`/vehicles/${vehicleId}/cost-breakdown`, 'GET', params)
}

export function getVehicleCostTrend(vehicleId: number, year?: number) {
  const params = year ? { year } : undefined
  return request<VehicleCostTrend[]>(`/vehicles/${vehicleId}/cost-trend`, 'GET', params)
}