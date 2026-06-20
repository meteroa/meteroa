<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { getRecords, getCategories, createRecord, updateRecord, deleteRecord } from '@/api/accounting'
import { useToast } from '@/composables/toast'
import EntityPicker from '@/components/EntityPicker.vue'
import type { AccountingRecord, AccountingCategory } from '@/api/types'
import dayjs from 'dayjs'

const toast = useToast()

const records = ref<AccountingRecord[]>([])
const categories = ref<AccountingCategory[]>([])
const loading = ref(false)
const selectedMonth = ref(dayjs().format('YYYY-MM'))
const page = ref(1)
const total = ref(0)
const pageSize = 20
const totalPages = computed(() => Math.ceil(total.value / pageSize))

// Add record form
const showAddForm = ref(false)
const newRecord = ref({ type: 0, categoryId: 0, amount: '', remark: '', recordDate: dayjs().format('YYYY-MM-DD'), entityId: null as number | null })

// Edit record form
const showEditForm = ref(false)
const editingRecord = ref<AccountingRecord | null>(null)
const editRecord = ref({ type: 0, categoryId: 0, amount: '', remark: '', recordDate: '', entityId: null as number | null })

async function fetchRecords() {
  loading.value = true
  try {
    const res = await getRecords(selectedMonth.value, page.value, pageSize)
    if (res.code === 200 && res.data) {
      const data = res.data as any
      records.value = data.items || data
      total.value = data.total || 0
    }
  } finally {
    loading.value = false
  }
}

async function fetchCategories() {
  const res = await getCategories()
  if (res.code === 200 && res.data) {
    categories.value = res.data
  }
}

// Group records by date
const groupedRecords = computed(() => {
  const groups: Record<string, AccountingRecord[]> = {}
  for (const r of records.value) {
    const date = r.recordDate
    if (!groups[date]) groups[date] = []
    groups[date].push(r)
  }
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a))
})

async function handleAddRecord() {
  if (!newRecord.value.categoryId || !newRecord.value.amount) return
  const res = await createRecord({
    type: newRecord.value.type,
    categoryId: newRecord.value.categoryId,
    amount: newRecord.value.amount,
    remark: newRecord.value.remark || null,
    recordDate: newRecord.value.recordDate,
    entityId: newRecord.value.entityId || undefined,
  })
  if (res.code === 200) {
    showAddForm.value = false
    newRecord.value = { type: 0, categoryId: 0, amount: '', remark: '', recordDate: dayjs().format('YYYY-MM-DD'), entityId: null }
    toast.success('记录已添加')
    await fetchRecords()
  }
}

function startEdit(record: AccountingRecord) {
  editingRecord.value = record
  editRecord.value = {
    type: record.type,
    categoryId: record.categoryId,
    amount: String(record.amount),
    remark: record.remark || '',
    recordDate: record.recordDate,
    entityId: record.entityId || null,
  }
  showEditForm.value = true
}

async function handleEditRecord() {
  if (!editingRecord.value) return
  const res = await updateRecord(editingRecord.value.id, {
    type: editRecord.value.type,
    categoryId: editRecord.value.categoryId,
    amount: editRecord.value.amount,
    remark: editRecord.value.remark || null,
    recordDate: editRecord.value.recordDate,
    entityId: editRecord.value.entityId || undefined,
  })
  if (res.code === 200) {
    showEditForm.value = false
    editingRecord.value = null
    toast.success('记录已更新')
    await fetchRecords()
  }
}

async function handleDelete(id: number) {
  if (!confirm('确定删除此记录？')) return
  const res = await deleteRecord(id)
  if (res.code === 200) {
    toast.success('记录已删除')
    await fetchRecords()
  }
}

function prevMonth() {
  selectedMonth.value = dayjs(selectedMonth.value).subtract(1, 'month').format('YYYY-MM')
  page.value = 1
  fetchRecords()
}

function nextMonth() {
  selectedMonth.value = dayjs(selectedMonth.value).add(1, 'month').format('YYYY-MM')
  page.value = 1
  fetchRecords()
}

function goToPage(p: number) {
  if (p < 1 || p > totalPages.value) return
  page.value = p
  fetchRecords()
}

onMounted(() => {
  fetchRecords()
  fetchCategories()
})
</script>

<template>
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h1 class="text-lg font-bold text-text-primary">记账</h1>
      <button
        class="h-8 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark transition-colors"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 新增' }}
      </button>
    </div>

    <!-- Month selector + pagination -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <button class="text-sm text-text-secondary hover:text-text-primary" @click="prevMonth">‹</button>
        <span class="text-sm font-medium text-text-primary">{{ selectedMonth }}</span>
        <button class="text-sm text-text-secondary hover:text-text-primary" @click="nextMonth">›</button>
      </div>
      <div v-if="totalPages > 1" class="flex items-center gap-2">
        <button class="text-xs text-text-secondary hover:text-text-primary disabled:opacity-30" :disabled="page <= 1" @click="goToPage(page - 1)">上一页</button>
        <span class="text-xs text-text-muted">{{ page }} / {{ totalPages }}</span>
        <button class="text-xs text-text-secondary hover:text-text-primary disabled:opacity-30" :disabled="page >= totalPages" @click="goToPage(page + 1)">下一页</button>
      </div>
    </div>

    <!-- Add form -->
    <div v-if="showAddForm" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
      <div class="flex gap-2">
        <button
          class="px-3 py-1 rounded text-sm"
          :class="newRecord.type === 0 ? 'bg-primary text-white' : 'bg-gray-100 text-text-secondary'"
          @click="newRecord.type = 0"
        >
          支出
        </button>
        <button
          class="px-3 py-1 rounded text-sm"
          :class="newRecord.type === 1 ? 'bg-primary text-white' : 'bg-gray-100 text-text-secondary'"
          @click="newRecord.type = 1"
        >
          收入
        </button>
      </div>
      <select
        v-model="newRecord.categoryId"
        class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary"
      >
        <option :value="0" disabled>选择分类</option>
        <option v-for="cat in categories.filter(c => c.type === newRecord.type)" :key="cat.id" :value="cat.id">
          {{ cat.name }}
        </option>
      </select>
      <input
        v-model="newRecord.amount"
        type="number"
        step="0.01"
        placeholder="金额"
        class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary"
      />
      <input
        v-model="newRecord.recordDate"
        type="date"
        class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary"
      />
      <input
        v-model="newRecord.remark"
        type="text"
        placeholder="备注（可选）"
        class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary"
      />
      <EntityPicker v-model="newRecord.entityId" placeholder="归属实体（可选）" />
      <button
        class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark transition-colors"
        @click="handleAddRecord"
      >
        保存
      </button>
    </div>

    <!-- Edit form modal -->
    <div v-if="showEditForm" class="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" @click.self="showEditForm = false">
      <div class="bg-bg-card rounded-xl p-5 w-full max-w-md border border-line space-y-3">
        <h2 class="text-sm font-bold text-text-primary">编辑记录</h2>
        <div class="flex gap-2">
          <button
            class="px-3 py-1 rounded text-sm"
            :class="editRecord.type === 0 ? 'bg-primary text-white' : 'bg-gray-100 text-text-secondary'"
            @click="editRecord.type = 0"
          >支出</button>
          <button
            class="px-3 py-1 rounded text-sm"
            :class="editRecord.type === 1 ? 'bg-primary text-white' : 'bg-gray-100 text-text-secondary'"
            @click="editRecord.type = 1"
          >收入</button>
        </div>
        <select v-model="editRecord.categoryId" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary">
          <option :value="0" disabled>选择分类</option>
          <option v-for="cat in categories.filter(c => c.type === editRecord.type)" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
        </select>
        <input v-model="editRecord.amount" type="number" step="0.01" placeholder="金额" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <input v-model="editRecord.recordDate" type="date" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <input v-model="editRecord.remark" type="text" placeholder="备注" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <EntityPicker v-model="editRecord.entityId" placeholder="归属实体（可选）" />
        <div class="flex gap-2">
          <button class="flex-1 h-9 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleEditRecord">保存</button>
          <button class="flex-1 h-9 bg-gray-100 text-text-secondary rounded-lg text-sm hover:bg-gray-200" @click="showEditForm = false">取消</button>
        </div>
      </div>
    </div>

    <!-- Records list grouped by date -->
    <div v-if="loading && records.length === 0" class="text-sm text-text-muted py-8 text-center">加载中...</div>
    <div v-else-if="records.length === 0" class="text-sm text-text-muted py-8 text-center">暂无记录</div>
    <div v-else class="space-y-4">
      <div v-for="[date, recs] in groupedRecords" :key="date">
        <div class="text-xs text-text-muted mb-1">{{ dayjs(date).format('MM月DD日') }}</div>
        <div class="space-y-1">
          <div
            v-for="record in recs"
            :key="record.id"
            class="bg-bg-card rounded-xl px-4 py-3 border border-line flex items-center justify-between"
          >
            <div class="min-w-0">
              <div class="text-sm text-text-primary font-medium">{{ record.category?.name || '未分类' }}</div>
              <div v-if="record.remark" class="text-xs text-text-muted mt-0.5 truncate">{{ record.remark }}</div>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <span
                class="text-sm font-bold"
                :class="record.type === 1 ? 'text-primary' : 'text-danger'"
              >
                {{ record.type === 1 ? '+' : '-' }}¥{{ Number(record.amount).toFixed(2) }}
              </span>
              <button class="text-xs text-text-muted hover:text-info" @click="startEdit(record)">编辑</button>
              <button class="text-xs text-text-muted hover:text-danger" @click="handleDelete(record.id)">删除</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>