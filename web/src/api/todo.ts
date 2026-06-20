import { request } from './client'
import type { ApiResponse, FamilyTodo } from './types'

export function getTodos(params?: { entityId?: number }) {
  return request<FamilyTodo[]>('/todos', 'GET', params)
}

export function createTodo(data: { title: string; description?: string; assigneeId?: number; dueDate?: string; entityId?: number; priority?: number; reminderTime?: string }) {
  return request<{ id: number }>('/todos', 'POST', data)
}

export function updateTodo(id: number, data: Record<string, unknown>) {
  return request<{ id: number }>(`/todos/${id}`, 'PUT', data)
}

export function deleteTodo(id: number) {
  return request<null>(`/todos/${id}`, 'DELETE')
}

export function getTodoCalendar(yearMonth: string) {
  return request<Record<string, FamilyTodo[]>>('/todos/calendar', 'GET', { yearMonth })
}

export function getTodoReminders() {
  return request<FamilyTodo[]>('/todos/reminders')
}

export function setTodoReminder(id: number, reminderTime: string) {
  return request<{ id: number; reminderTime: string }>(`/todos/${id}/reminder`, 'POST', { reminderTime })
}