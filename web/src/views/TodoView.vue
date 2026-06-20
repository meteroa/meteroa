<script setup lang="ts">
import { ref, onMounted } from 'vue'
import * as todoApi from '@/api/todo'
import { useToast } from '@/composables/toast'
import EntityPicker from '@/components/EntityPicker.vue'
import type { FamilyTodo } from '@/api/types'
import dayjs from 'dayjs'

const toast = useToast()

const todos = ref<FamilyTodo[]>([])
const loading = ref(false)
const showAddForm = ref(false)
const activeFilter = ref<'all' | 'pending' | 'completed'>('all')

const newTodo = ref({ title: '', description: '', dueDate: '', priority: 2, entityId: null as number | null })

const statusLabels: Record<number, string> = { 0: '待处理', 1: '进行中', 2: '已完成', 3: '已取消' }
const statusColors: Record<number, string> = { 0: 'bg-warning/15 text-warning', 1: 'bg-info/15 text-info', 2: 'bg-primary/15 text-primary', 3: 'bg-gray-100 text-text-muted' }
const priorityLabels: Record<number, string> = { 1: '高', 2: '中', 3: '低' }
const priorityColors: Record<number, string> = { 1: 'bg-danger/15 text-danger', 2: 'bg-warning/15 text-warning', 3: 'bg-gray-100 text-text-muted' }

async function fetchTodos() {
  loading.value = true
  try {
    const res = await todoApi.getTodos()
    if (res.code === 200 && res.data) {
      todos.value = res.data
    }
  } finally {
    loading.value = false
  }
}

const filteredTodos = computed(() => {
  switch (activeFilter.value) {
    case 'pending': return todos.value.filter(t => t.status < 2)
    case 'completed': return todos.value.filter(t => t.status >= 2)
    default: return todos.value
  }
})

async function handleAddTodo() {
  if (!newTodo.value.title) return
  const res = await todoApi.createTodo({
    title: newTodo.value.title,
    description: newTodo.value.description || undefined,
    dueDate: newTodo.value.dueDate || undefined,
    priority: newTodo.value.priority,
    entityId: newTodo.value.entityId || undefined,
  })
  if (res.code === 200) {
    showAddForm.value = false
    newTodo.value = { title: '', description: '', dueDate: '', priority: 2, entityId: null }
    toast.success('待办已创建')
    await fetchTodos()
  }
}

async function toggleStatus(todo: FamilyTodo) {
  const nextStatus = todo.status === 2 ? 0 : 2
  const res = await todoApi.updateTodo(todo.id, { status: nextStatus })
  if (res.code === 200) {
    await fetchTodos()
  }
}

async function handleDelete(id: number) {
  if (!confirm('确定删除此待办？')) return
  const res = await todoApi.deleteTodo(id)
  if (res.code === 200) {
    toast.success('待办已删除')
    await fetchTodos()
  }
}

import { computed } from 'vue'

onMounted(fetchTodos)
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h1 class="text-lg font-bold text-text-primary">待办</h1>
      <button
        class="h-8 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark transition-colors"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 新增' }}
      </button>
    </div>

    <!-- Filter -->
    <div class="flex gap-1 bg-gray-100 rounded-lg p-0.5">
      <button
        v-for="filter in (['all', 'pending', 'completed'] as const)"
        :key="filter"
        class="px-3 py-1.5 text-xs rounded-md transition-colors"
        :class="activeFilter === filter ? 'bg-bg-card text-primary shadow-sm' : 'text-text-muted'"
        @click="activeFilter = filter"
      >
        {{ filter === 'all' ? '全部' : filter === 'pending' ? '进行中' : '已完成' }}
      </button>
    </div>

    <!-- Add form -->
    <div v-if="showAddForm" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
      <input v-model="newTodo.title" type="text" placeholder="待办标题 *" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <textarea v-model="newTodo.description" placeholder="描述（可选）" rows="2" class="w-full px-3 py-2 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary resize-none"></textarea>
      <div class="flex gap-3">
        <input v-model="newTodo.dueDate" type="date" class="flex-1 h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <select v-model="newTodo.priority" class="h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary">
          <option :value="1">高优先级</option>
          <option :value="2">中优先级</option>
          <option :value="3">低优先级</option>
        </select>
      </div>
      <EntityPicker v-model="newTodo.entityId" placeholder="归属实体（可选）" />
      <button class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleAddTodo">保存</button>
    </div>

    <!-- List -->
    <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>
    <div v-else-if="filteredTodos.length === 0" class="text-sm text-text-muted py-8 text-center">暂无待办事项</div>
    <div v-else class="space-y-2">
      <div
        v-for="todo in filteredTodos"
        :key="todo.id"
        class="bg-bg-card rounded-xl px-4 py-3 border border-line"
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2 min-w-0">
            <button
              class="w-5 h-5 rounded border-2 shrink-0 flex items-center justify-center transition-colors"
              :class="todo.status >= 2 ? 'bg-primary border-primary' : 'border-line hover:border-primary'"
              @click="toggleStatus(todo)"
            >
              <svg v-if="todo.status >= 2" class="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4L19 7"/></svg>
            </button>
            <span
              class="text-sm text-text-primary font-medium truncate"
              :class="todo.status >= 2 ? 'line-through text-text-muted' : ''"
            >
              {{ todo.title }}
            </span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-xs px-2 py-0.5 rounded" :class="priorityColors[todo.priority] || 'bg-gray-100 text-text-muted'">
              {{ priorityLabels[todo.priority] || '中' }}
            </span>
            <button class="text-xs text-text-muted hover:text-danger" @click="handleDelete(todo.id)">删除</button>
          </div>
        </div>
        <div v-if="todo.description" class="text-xs text-text-secondary mt-1 ml-7">{{ todo.description }}</div>
        <div class="text-xs text-text-muted mt-1 ml-7">
          <span v-if="todo.dueDate" class="mr-2">截止：{{ dayjs(todo.dueDate).format('MM-DD') }}</span>
          <span v-if="todo.assignee">{{ todo.assignee.nickname }}</span>
        </div>
      </div>
    </div>
  </div>
</template>