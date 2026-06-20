<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useFamilyStore } from '@/stores/family'
import { useToast } from '@/composables/toast'
import {
  getEntities,
  getEntity,
  getEntitySummary,
  createEntity,
  updateEntity,
  deleteEntity,
} from '@/api/entity'
import type { Entity, EntityDetail, EntitySummary, EntityType } from '@/api/types'
import { ENTITY_TYPE_LABELS, ENTITY_TYPE_ICONS } from '@/api/types'

const family = useFamilyStore()
const toast = useToast()

const entities = ref<Entity[]>([])
const selectedId = ref<number | null>(null)
const detail = ref<EntityDetail | null>(null)
const summary = ref<EntitySummary | null>(null)
const loading = ref(false)
const detailLoading = ref(false)
const typeFilter = ref<EntityType | ''>('')

const showCreateModal = ref(false)
const showEditModal = ref(false)
const showDeleteConfirm = ref(false)
const saving = ref(false)

const form = ref({
  type: 'person' as EntityType,
  name: '',
  icon: '',
  parentId: null as number | null,
  ownerId: null as number | null,
})

const editForm = ref({
  type: '' as EntityType,
  name: '',
  icon: '',
  parentId: null as number | null,
  ownerId: null as number | null,
})

const typeOptions: { value: EntityType | ''; label: string }[] = [
  { value: '', label: '全部' },
  ...Object.entries(ENTITY_TYPE_LABELS).map(([k, v]) => ({
    value: k as EntityType,
    label: ENTITY_TYPE_ICONS[k as EntityType] + ' ' + v,
  })),
]

const memberOptions = computed(() =>
  family.members.map((m: any) => ({ value: m.userId, label: m.nickname || `用户${m.userId}` }))
)

async function loadEntities() {
  loading.value = true
  try {
    const res = await getEntities(typeFilter.value || undefined)
    if (res.data?.code === 200) {
      entities.value = (res.data as any).data || []
    }
  } catch {
    toast.error('加载实体列表失败')
  } finally {
    loading.value = false
  }
}

async function loadDetail(id: number) {
  detailLoading.value = true
  try {
    const [detailRes, summaryRes] = await Promise.all([
      getEntity(id),
      getEntitySummary(id),
    ])
    if (detailRes.data?.code === 200) {
      detail.value = (detailRes.data as any).data
    }
    if (summaryRes.data?.code === 200) {
      summary.value = (summaryRes.data as any).data
    }
  } catch {
    toast.error('加载实体详情失败')
  } finally {
    detailLoading.value = false
  }
}

function selectEntity(id: number) {
  selectedId.value = id
  loadDetail(id)
}

watch(typeFilter, () => {
  selectedId.value = null
  detail.value = null
  summary.value = null
  loadEntities()
})

onMounted(() => {
  loadEntities()
  if (family.members.length === 0) family.fetchMembers()
})

async function handleCreate() {
  if (!form.value.name.trim()) {
    toast.error('请输入实体名称')
    return
  }
  saving.value = true
  try {
    const data: Record<string, unknown> = {
      type: form.value.type,
      name: form.value.name.trim(),
    }
    if (form.value.icon) data.icon = form.value.icon
    if (form.value.parentId) data.parentId = form.value.parentId
    if (form.value.ownerId) data.ownerId = form.value.ownerId

    const res = await createEntity(data as any)
    if ((res.data as any).code === 200) {
      toast.success('创建成功')
      showCreateModal.value = false
      form.value = { type: 'person', name: '', icon: '', parentId: null, ownerId: null }
      loadEntities()
    } else {
      toast.error((res.data as any).msg || '创建失败')
    }
  } catch {
    toast.error('创建失败')
  } finally {
    saving.value = false
  }
}

function openEdit() {
  if (!detail.value) return
  editForm.value = {
    type: detail.value.type,
    name: detail.value.name,
    icon: detail.value.icon,
    parentId: detail.value.parentId,
    ownerId: detail.value.ownerId,
  }
  showEditModal.value = true
}

async function handleEdit() {
  if (!editForm.value.name.trim() || !selectedId.value) return
  saving.value = true
  try {
    const data: Record<string, unknown> = {
      name: editForm.value.name.trim(),
    }
    if (editForm.value.icon) data.icon = editForm.value.icon
    data.parentId = editForm.value.parentId
    data.ownerId = editForm.value.ownerId

    const res = await updateEntity(selectedId.value, data)
    if ((res.data as any).code === 200) {
      toast.success('更新成功')
      showEditModal.value = false
      loadEntities()
      loadDetail(selectedId.value)
    } else {
      toast.error((res.data as any).msg || '更新失败')
    }
  } catch {
    toast.error('更新失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  if (!selectedId.value) return
  saving.value = true
  try {
    const res = await deleteEntity(selectedId.value)
    if ((res.data as any).code === 200) {
      toast.success('删除成功')
      showDeleteConfirm.value = false
      selectedId.value = null
      detail.value = null
      summary.value = null
      loadEntities()
    } else {
      toast.error((res.data as any).msg || '删除失败')
    }
  } catch {
    toast.error('删除失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete() {
  showDeleteConfirm.value = true
}

function formatAmount(amount: number) {
  return amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
</script>

<template>
  <div class="min-h-screen bg-[#f6f7f8] p-4 md:p-6">
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-bold text-[#000]">实体管理</h1>
      <button
        class="bg-[#1fbe6b] text-white px-4 py-2 rounded-lg hover:bg-[#1fbe6b]/90 transition flex items-center gap-2"
        @click="showCreateModal = true"
      >
        <span class="text-lg leading-none">+</span>
        <span>新建实体</span>
      </button>
    </div>

    <!-- Type filter tabs -->
    <div class="flex flex-wrap gap-2 mb-6">
      <button
        v-for="opt in typeOptions"
        :key="opt.value"
        class="rounded-full px-4 py-1.5 text-sm font-medium transition"
        :class="typeFilter === opt.value
          ? 'bg-[#1fbe6b] text-white'
          : 'bg-gray-100 text-[#5f6368] hover:bg-gray-200'"
        @click="typeFilter = opt.value"
      >
        {{ opt.label }}
      </button>
    </div>

    <!-- Content: list + detail -->
    <div class="flex flex-col lg:flex-row gap-6">
      <!-- Entity list -->
      <div class="flex-1 min-w-0">
        <div v-if="loading" class="text-center py-12 text-[#8f9499]">加载中...</div>
        <div v-else-if="entities.length === 0" class="text-center py-12 text-[#8f9499]">暂无实体</div>
        <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            v-for="e in entities"
            :key="e.id"
            class="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition cursor-pointer border"
            :class="selectedId === e.id ? 'border-[#1fbe6b]' : 'border-gray-100'"
            @click="selectEntity(e.id)"
          >
            <div class="flex items-center gap-3">
              <span class="text-2xl">{{ ENTITY_TYPE_ICONS[e.type] || '📋' }}</span>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <span class="font-medium text-[#000] truncate">{{ e.name }}</span>
                  <span class="text-xs px-1.5 py-0.5 rounded bg-[#1fbe6b]/10 text-[#1fbe6b]">
                    {{ ENTITY_TYPE_LABELS[e.type] || e.type }}
                  </span>
                </div>
                <div v-if="e.ownerName" class="text-xs text-[#8f9499] mt-0.5">
                  负责人: {{ e.ownerName }}
                </div>
              </div>
            </div>
            <div class="flex gap-4 mt-2 text-xs text-[#8f9499]">
              <span v-if="e.childrenCount">子实体 {{ e.childrenCount }}</span>
              <span v-if="e.recordsCount">记账 {{ e.recordsCount }}</span>
              <span v-if="e.todosCount">待办 {{ e.todosCount }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Detail panel -->
      <div v-if="detail" class="lg:w-[400px] flex-shrink-0">
        <div v-if="detailLoading" class="text-center py-12 text-[#8f9499]">加载中...</div>
        <div v-else class="bg-white rounded-2xl p-6 shadow-sm">
          <!-- Breadcrumb -->
          <div v-if="detail.ancestors?.length" class="flex items-center gap-1 text-xs text-[#8f9499] mb-3 flex-wrap">
            <span
              v-for="(a, i) in detail.ancestors"
              :key="a.id"
              class="flex items-center gap-1 cursor-pointer hover:text-[#1fbe6b]"
              @click="selectEntity(a.id)"
            >
              <span>{{ a.icon }}</span>
              <span>{{ a.name }}</span>
              <span v-if="i < detail.ancestors.length - 1" class="text-gray-300">/</span>
            </span>
          </div>

          <!-- Entity header -->
          <div class="flex items-start gap-4 mb-4">
            <span class="text-4xl">{{ ENTITY_TYPE_ICONS[detail.type] || '📋' }}</span>
            <div class="flex-1 min-w-0">
              <h2 class="text-xl font-bold text-[#000]">{{ detail.name }}</h2>
              <div class="flex items-center gap-2 mt-1">
                <span class="text-xs px-2 py-0.5 rounded bg-[#1fbe6b]/10 text-[#1fbe6b]">
                  {{ ENTITY_TYPE_LABELS[detail.type] || detail.type }}
                </span>
                <span v-if="detail.ownerName" class="text-sm text-[#5f6368]">@{{ detail.ownerName }}</span>
              </div>
            </div>
            <div class="flex gap-1">
              <button class="text-[#5f6368] hover:bg-gray-100 rounded-lg px-2 py-1 text-sm" @click="openEdit">编辑</button>
              <button class="text-[#ea5b5b] hover:bg-red-50 rounded-lg px-2 py-1 text-sm" @click="confirmDelete">删除</button>
            </div>
          </div>

          <!-- Children -->
          <div v-if="detail.children?.length" class="mb-4">
            <h3 class="text-sm font-medium text-[#5f6368] mb-2">子实体</h3>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="child in detail.children"
                :key="child.id"
                class="text-sm bg-gray-50 rounded-lg px-3 py-1.5 hover:bg-[#1fbe6b]/10 transition flex items-center gap-1"
                @click="selectEntity(child.id)"
              >
                <span>{{ child.icon }}</span>
                <span>{{ child.name }}</span>
              </button>
            </div>
          </div>

          <!-- Relations -->
          <div v-if="detail.relations?.length" class="mb-4">
            <h3 class="text-sm font-medium text-[#5f6368] mb-2">关联关系</h3>
            <div class="space-y-1.5">
              <div
                v-for="rel in detail.relations"
                :key="rel.id"
                class="flex items-center gap-2 text-sm"
              >
                <span class="text-[#8f9499]">{{ rel.direction === 'outgoing' ? '→' : '←' }}</span>
                <span class="px-1.5 py-0.5 rounded bg-gray-100 text-[#5f6368] text-xs">{{ rel.relationType }}</span>
                <button
                  class="text-[#1fbe6b] hover:underline"
                  @click="selectEntity(rel.entity.id)"
                >
                  {{ rel.entity.icon }} {{ rel.entity.name }}
                </button>
                <span v-if="rel.label" class="text-[#8f9499] text-xs">({{ rel.label }})</span>
              </div>
            </div>
          </div>

          <!-- Summary -->
          <div v-if="summary" class="border-t border-gray-100 pt-4">
            <h3 class="text-sm font-medium text-[#5f6368] mb-3">数据概览</h3>
            <div class="grid grid-cols-2 gap-3">
              <div class="bg-[#f6f7f8] rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-[#000]">{{ formatAmount(summary.expense.totalExpense) }}</div>
                <div class="text-xs text-[#8f9499]">总支出</div>
              </div>
              <div class="bg-[#f6f7f8] rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-[#1fbe6b]">{{ formatAmount(summary.expense.totalIncome) }}</div>
                <div class="text-xs text-[#8f9499]">总收入</div>
              </div>
              <div class="bg-[#f6f7f8] rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-[#000]">{{ summary.todo.total }}</div>
                <div class="text-xs text-[#8f9499]">总待办</div>
              </div>
              <div class="bg-[#f6f7f8] rounded-lg p-3 text-center">
                <div class="text-lg font-bold text-[#1fbe6b]">{{ summary.todo.completed }}</div>
                <div class="text-xs text-[#8f9499]">已完成</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty detail state -->
      <div v-else class="hidden lg:block lg:w-[400px]">
        <div class="bg-white rounded-2xl p-12 text-center">
          <div class="text-5xl mb-4">📋</div>
          <div class="text-[#8f9499]">点击左侧实体查看详情</div>
        </div>
      </div>
    </div>

    <!-- Mobile FAB -->
    <button
      class="lg:hidden fixed right-4 bottom-6 w-14 h-14 bg-[#1fbe6b] text-white rounded-full shadow-lg flex items-center justify-center text-2xl hover:bg-[#1fbe6b]/90 transition z-40"
      @click="showCreateModal = true"
    >
      +
    </button>

    <!-- Create modal -->
    <Teleport to="body">
      <div v-if="showCreateModal" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50" @click.self="showCreateModal = false">
        <div class="bg-white rounded-2xl p-6 shadow-xl max-w-lg w-full mx-4">
          <h2 class="text-lg font-bold text-[#000] mb-4">新建实体</h2>

          <div class="space-y-4">
            <div>
              <label class="block text-sm text-[#5f6368] mb-1">类型 *</label>
              <select v-model="form.type" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]">
                <option v-for="(label, key) in ENTITY_TYPE_LABELS" :key="key" :value="key">
                  {{ ENTITY_TYPE_ICONS[key as EntityType] }} {{ label }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">名称 *</label>
              <input v-model="form.name" type="text" placeholder="输入实体名称" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]" />
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">图标（可选）</label>
              <input v-model="form.icon" type="text" placeholder="如 car, home" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]" />
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">上级实体（可选）</label>
              <select v-model="form.parentId" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]">
                <option :value="null">无</option>
                <option v-for="e in entities" :key="e.id" :value="e.id">{{ ENTITY_TYPE_ICONS[e.type] }} {{ e.name }}</option>
              </select>
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">负责人（可选）</label>
              <select v-model="form.ownerId" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]">
                <option :value="null">无</option>
                <option v-for="m in memberOptions" :key="m.value" :value="m.value">{{ m.label }}</option>
              </select>
            </div>
          </div>

          <div class="flex justify-end gap-3 mt-6">
            <button class="text-[#5f6368] px-4 py-2 rounded-lg hover:bg-gray-100 transition" @click="showCreateModal = false">取消</button>
            <button class="bg-[#1fbe6b] text-white px-4 py-2 rounded-lg hover:bg-[#1fbe6b]/90 transition" :disabled="saving" @click="handleCreate">
              {{ saving ? '创建中...' : '创建' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Edit modal -->
    <Teleport to="body">
      <div v-if="showEditModal" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50" @click.self="showEditModal = false">
        <div class="bg-white rounded-2xl p-6 shadow-xl max-w-lg w-full mx-4">
          <h2 class="text-lg font-bold text-[#000] mb-4">编辑实体</h2>

          <div class="space-y-4">
            <div>
              <label class="block text-sm text-[#5f6368] mb-1">名称 *</label>
              <input v-model="editForm.name" type="text" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]" />
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">图标</label>
              <input v-model="editForm.icon" type="text" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]" />
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">上级实体</label>
              <select v-model="editForm.parentId" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]">
                <option :value="null">无</option>
                <option v-for="e in entities.filter(ent => ent.id !== selectedId)" :key="e.id" :value="e.id">{{ ENTITY_TYPE_ICONS[e.type] }} {{ e.name }}</option>
              </select>
            </div>

            <div>
              <label class="block text-sm text-[#5f6368] mb-1">负责人</label>
              <select v-model="editForm.ownerId" class="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1fbe6b]/20 focus:border-[#1fbe6b]">
                <option :value="null">无</option>
                <option v-for="m in memberOptions" :key="m.value" :value="m.value">{{ m.label }}</option>
              </select>
            </div>
          </div>

          <div class="flex justify-end gap-3 mt-6">
            <button class="text-[#5f6368] px-4 py-2 rounded-lg hover:bg-gray-100 transition" @click="showEditModal = false">取消</button>
            <button class="bg-[#1fbe6b] text-white px-4 py-2 rounded-lg hover:bg-[#1fbe6b]/90 transition" :disabled="saving" @click="handleEdit">
              {{ saving ? '保存中...' : '保存' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete confirm -->
    <Teleport to="body">
      <div v-if="showDeleteConfirm" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50" @click.self="showDeleteConfirm = false">
        <div class="bg-white rounded-2xl p-6 shadow-xl max-w-sm w-full mx-4">
          <h3 class="text-lg font-bold text-[#000] mb-2">确认删除</h3>
          <p class="text-[#5f6368] mb-6">删除此实体将同时归档其所有子实体，此操作不可恢复。确定要删除吗？</p>
          <div class="flex justify-end gap-3">
            <button class="text-[#5f6368] px-4 py-2 rounded-lg hover:bg-gray-100 transition" @click="showDeleteConfirm = false">取消</button>
            <button class="bg-[#ea5b5b] text-white px-4 py-2 rounded-lg hover:bg-[#ea5b5b]/90 transition" :disabled="saving" @click="handleDelete">
              {{ saving ? '删除中...' : '确认删除' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>