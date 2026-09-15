<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminTodoRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  familyId: undefined as number | undefined,
  status: undefined as number | undefined,
  sortField: 'createdAt',
  sortOrder: 'desc',
})

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getTodos({ ...query })
    if (res.code === 200 && res.data) {
      rows.value = res.data.items || []
      total.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

function onSearch() { query.page = 1; load() }
function onStatusChange() { query.page = 1; load() }
function onSortChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.familyId = undefined
  query.status = undefined
  query.sortField = 'createdAt'
  query.sortOrder = 'desc'
  load()
}

const selectedRows = ref<adminApi.AdminTodoRow[]>([])
function handleSelectionChange(val: adminApi.AdminTodoRow[]) {
  selectedRows.value = val
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${ids.length} 项待办吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
    const res = await adminApi.batchDeleteTodos(ids)
    if (res.code === 200) {
      ElMessage.success(`已批量删除 ${res.data?.deletedCount ?? ids.length} 项待办`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel') ElMessage.error('操作异常')
  }
}

const priLabels: Record<number, { label: string; type: 'danger' | 'warning' | 'info' | '' }> = {
  2: { label: '紧急', type: 'danger' },
  1: { label: '重要', type: 'warning' },
  0: { label: '普通', type: 'info' },
  '-1': { label: '低级', type: '' },
}

function getDueUrgency(dueDate?: string, status?: number) {
  if (!dueDate) return null
  if (status === 1) return { text: dueDate, type: 'info', isOverdue: false }
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const target = new Date(dueDate)
  target.setHours(0, 0, 0, 0)
  const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 0) {
    return { text: `已逾期 ${Math.abs(diff)} 天`, type: 'danger', isOverdue: true }
  } else if (diff === 0) {
    return { text: '今日截止', type: 'danger', isOverdue: true }
  } else if (diff <= 3) {
    return { text: `${diff} 天后截止`, type: 'warning', isOverdue: false }
  }
  return { text: dueDate, type: '', isOverdue: false }
}

async function handleDelete(row: adminApi.AdminTodoRow) {
  await ElMessageBox.confirm(`确定删除待办「${row.title}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteTodo(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

const families = ref<adminApi.AdminFamilyRow[]>([])
const users = ref<adminApi.AdminUserRow[]>([])
async function loadSelectors() {
  const [f, u] = await Promise.all([
    adminApi.getFamilies({ page: 1, size: 200 }),
    adminApi.getUsers({ page: 1, size: 200 }),
  ])
  if (f.code === 200) families.value = f.data?.items || []
  if (u.code === 200) users.value = u.data?.items || []
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  familyId: undefined as number | undefined,
  title: '',
  description: '',
  dueDate: '',
  priority: 0,
  status: 0,
  assigneeId: undefined as number | undefined,
})

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    familyId: families.value[0]?.id || undefined,
    title: '',
    description: '',
    dueDate: '',
    priority: 0,
    status: 0,
    assigneeId: undefined,
  })
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminTodoRow) {
  editingId.value = row.id
  Object.assign(form, {
    familyId: row.familyId,
    title: row.title,
<<<<<<< HEAD
    description: row.description || '',
    dueDate: row.dueDate || '',
    priority: row.priority,
    status: row.status,
    assigneeId: row.assigneeId ?? undefined,
=======
    description: '',
    dueDate: row.dueDate || '',
    priority: row.priority,
    status: row.status,
    assigneeId: undefined,
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.familyId || !form.title.trim()) {
    ElMessage.warning('请填写家庭与待办标题')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateTodo(editingId.value, {
        title: form.title,
        description: form.description,
        dueDate: form.dueDate,
        priority: form.priority,
        status: form.status,
        assigneeId: form.assigneeId,
      })
    } else {
      res = await adminApi.createTodo({
        familyId: form.familyId,
        title: form.title,
        description: form.description,
        dueDate: form.dueDate,
        priority: form.priority,
        status: form.status,
        assigneeId: form.assigneeId,
      })
    }
    if (res.code === 200) {
      ElMessage.success('已保存')
      dialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(() => {
  load()
  loadSelectors()
})
</script>

<template>
  <div class="space-y-4">
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
        <div class="flex items-center gap-2 flex-nowrap overflow-x-auto pb-1 shrink-0">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-44"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-select
            v-model="query.status"
            placeholder="全部状态"
            clearable
            class="w-36"
            @change="onStatusChange"
          >
            <el-option label="待办" :value="0" />
            <el-option label="已完成" :value="1" />
          </el-select>
          <el-input
            v-model="query.keyword"
            placeholder="搜索待办标题"
            clearable
            class="w-56"
            @keyup.enter="onSearch"
          />
          <el-select v-model="query.sortField" class="w-36" @change="onSortChange">
            <el-option label="按创建时间" value="createdAt" />
            <el-option label="按截止日期" value="dueDate" />
          </el-select>
          <el-select v-model="query.sortOrder" class="w-28" @change="onSortChange">
            <el-option label="降序" value="desc" />
            <el-option label="升序" value="asc" />
          </el-select>
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="success" @click="openCreate">+ 新增待办</el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <el-table-column prop="title" label="待办事项" min-width="180">
          <template #default="{ row }">
            <span :class="row.status === 1 ? 'line-through text-slate-400' : 'font-medium text-slate-800'">
              {{ row.title }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'warning'" size="small">
              {{ row.status === 1 ? '已完成' : '进行中' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="优先级" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="priLabels[row.priority]?.type as any || ''" size="small">
              {{ priLabels[row.priority]?.label || '普通' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="截止时间 / 预警" width="150">
          <template #default="{ row }">
            <template v-if="row.dueDate">
              <div class="flex items-center gap-1.5">
                <el-tag
                  size="small"
                  :type="getDueUrgency(row.dueDate, row.status)?.type as any || 'info'"
                >
                  {{ getDueUrgency(row.dueDate, row.status)?.text }}
                </el-tag>
              </div>
            </template>
            <span v-else class="text-xs text-slate-400">无截止日期</span>
          </template>
        </el-table-column>

        <el-table-column prop="assigneeName" label="负责人" width="100">
          <template #default="{ row }">
            <span class="text-slate-700">{{ row.assigneeName || '全员 / 待认领' }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="familyName" label="所属家庭" width="120" />

        <el-table-column prop="createdAt" label="创建时间" min-width="150">
          <template #default="{ row }">
            <span class="text-xs text-slate-500">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.size"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="(sz: number) => { query.size = sz; query.page = 1; load() }"
          @current-change="onPage"
        />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑待办' : '新增待办'" width="480px">
      <el-form label-width="80px">
        <el-form-item label="家庭" required>
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题" required>
          <el-input v-model="form.title" placeholder="输入待办任务标题" />
        </el-form-item>
        <el-form-item label="详细说明">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="可选详细说明" />
        </el-form-item>
        <el-form-item label="优先级">
          <el-select v-model="form.priority" class="w-full">
            <el-option label="紧急" :value="2" />
            <el-option label="重要" :value="1" />
            <el-option label="普通" :value="0" />
            <el-option label="低级" :value="-1" />
          </el-select>
        </el-form-item>
        <el-form-item label="截止日期">
          <el-date-picker v-model="form.dueDate" type="date" value-format="YYYY-MM-DD" class="w-full" placeholder="请选择截止日期" />
        </el-form-item>
        <el-form-item label="指派成员">
          <el-select v-model="form.assigneeId" clearable class="w-full" placeholder="留空为家庭全体成员">
            <el-option v-for="u in users" :key="u.id" :label="`${u.nickname} (${u.phone})`" :value="u.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editingId" label="完成状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="0">进行中</el-radio>
            <el-radio :value="1">已完成</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
