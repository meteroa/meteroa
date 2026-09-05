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

const priLabels: Record<number, string> = { 2: '紧急', 1: '高', 0: '中', '-1': '低' }

async function handleDelete(row: adminApi.AdminTodoRow) {
  await ElMessageBox.confirm(`确定删除待办「${row.title}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteTodo(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() }
    else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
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
const form = reactive({ familyId: undefined as number | undefined, title: '', description: '', dueDate: '', priority: 0, status: 0, assigneeId: undefined as number | undefined })
function openCreate() {
  editingId.value = null
  Object.assign(form, { familyId: undefined, title: '', description: '', dueDate: '', priority: 0, status: 0, assigneeId: undefined })
  dialogVisible.value = true
}
function openEdit(row: adminApi.AdminTodoRow) {
  editingId.value = row.id
  Object.assign(form, { familyId: row.familyId, title: row.title, description: '', dueDate: row.dueDate || '', priority: row.priority, status: row.status, assigneeId: undefined })
  dialogVisible.value = true
}
async function save() {
  if (!form.familyId || !form.title) {
    ElMessage.warning('请填写家庭与标题')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateTodo(editingId.value, { title: form.title, description: form.description, dueDate: form.dueDate, priority: form.priority, status: form.status, assigneeId: form.assigneeId })
    } else {
      res = await adminApi.createTodo({ familyId: form.familyId, title: form.title, description: form.description, dueDate: form.dueDate, priority: form.priority, status: form.status, assigneeId: form.assigneeId })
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

onMounted(load)
loadSelectors()
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索待办标题" clearable class="w-52" @keyup.enter="onSearch" />
        <el-select v-model="query.status" placeholder="状态" clearable class="w-28" @change="onStatusChange">
          <el-option label="待办" :value="0" />
          <el-option label="已完成" :value="1" />
        </el-select>
        <el-select v-model="query.sortField" class="w-32" @change="onSortChange">
          <el-option label="按创建时间" value="createdAt" />
          <el-option label="按截止日期" value="dueDate" />
        </el-select>
        <el-select v-model="query.sortOrder" class="w-24" @change="onSortChange">
          <el-option label="降序" value="desc" />
          <el-option label="升序" value="asc" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增待办</el-button>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="title" label="标题" min-width="180" show-overflow-tooltip />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'warning'">{{ row.status === 1 ? '已完成' : '待办' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="优先级" width="80">
          <template #default="{ row }">{{ priLabels[row.priority] || '中' }}</template>
        </el-table-column>
        <el-table-column prop="assigneeName" label="负责人" width="90" />
        <el-table-column prop="familyName" label="家庭" width="110" />
        <el-table-column prop="dueDate" label="截止" width="110" />
        <el-table-column prop="createdAt" label="创建时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination layout="total, prev, pager, next" :total="total" :page-size="query.size" :current-page="query.page" @current-change="onPage" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑待办' : '新增待办'" width="480">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="form.description" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="截止日期"><el-date-picker v-model="form.dueDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="优先级">
          <el-select v-model="form.priority" class="w-full">
            <el-option label="普通" :value="0" />
            <el-option label="高" :value="1" />
            <el-option label="紧急" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="0">待办</el-radio>
            <el-radio :value="1">已完成</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="负责人">
          <el-select v-model="form.assigneeId" clearable class="w-full" placeholder="不指定">
            <el-option v-for="u in users" :key="u.id" :label="`${u.nickname}（${u.phone}）`" :value="u.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
