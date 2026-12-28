<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminEventRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', logType: '', familyId: undefined as number | undefined })

const typeOptions = [
  { label: '里程碑', value: 'milestone' },
  { label: '生活事件', value: 'event' },
  { label: '记忆', value: 'memory' },
  { label: '一般', value: 'general' },
]

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getEvents({ ...query })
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
function onTypeChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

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
const form = reactive({ familyId: undefined as number | undefined, title: '', content: '', logDate: '', logType: 'event', userId: undefined as number | undefined })
function openCreate() {
  editingId.value = null
  Object.assign(form, { familyId: undefined, title: '', content: '', logDate: '', logType: 'event', userId: undefined })
  dialogVisible.value = true
}
function openEdit(row: adminApi.AdminEventRow) {
  editingId.value = row.id
  Object.assign(form, { familyId: row.familyId, title: row.title, content: row.content || '', logDate: row.logDate, logType: row.logType, userId: row.userId })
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
      res = await adminApi.updateEvent(editingId.value, { title: form.title, content: form.content, logDate: form.logDate, logType: form.logType })
    } else {
      res = await adminApi.createEvent({ familyId: form.familyId, title: form.title, content: form.content, logDate: form.logDate, logType: form.logType, userId: form.userId })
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

async function handleDelete(row: adminApi.AdminEventRow) {
  try {
    await ElMessageBox.confirm(`确定删除事件「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteEvent(row.id)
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

onMounted(load)
loadSelectors()
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索事件标题" clearable class="w-60" @keyup.enter="onSearch" />
        <el-select v-model="query.logType" placeholder="类型" clearable class="w-36" @change="onTypeChange">
          <el-option v-for="t in typeOptions" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增事件</el-button>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="logDate" label="日期" width="110" />
        <el-table-column prop="title" label="标题" min-width="160" show-overflow-tooltip />
        <el-table-column prop="content" label="内容" min-width="180" show-overflow-tooltip />
        <el-table-column label="类型" width="90">
          <template #default="{ row }">{{ typeOptions.find(t => t.value === row.logType)?.label || row.logType }}</template>
        </el-table-column>
        <el-table-column prop="creatorName" label="发起人" width="90" />
        <el-table-column prop="familyName" label="家庭" width="110" />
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑事件' : '新增事件'" width="480">
      <el-form label-width="90px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="内容"><el-input v-model="form.content" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="form.logDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.logType" class="w-full">
            <el-option v-for="t in typeOptions" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!editingId" label="发起人">
          <el-select v-model="form.userId" clearable class="w-full" placeholder="默认家庭创建人">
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
