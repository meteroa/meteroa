<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminNoteRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  familyId: undefined as number | undefined,
})
const families = ref<adminApi.AdminFamilyRow[]>([])

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getNotes({ ...query })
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

async function loadFamilies() {
  const f = await adminApi.getFamilies({ page: 1, size: 200 })
  if (f.code === 200) families.value = f.data?.items || []
}

function onSearch() {
  query.page = 1
  load()
}

function onPage(p: number) {
  query.page = p
  load()
}

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.familyId = undefined
  load()
}

const selectedRows = ref<adminApi.AdminNoteRow[]>([])
function handleSelectionChange(val: adminApi.AdminNoteRow[]) {
  selectedRows.value = val
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${ids.length} 条笔记吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
    const res = await adminApi.batchDeleteNotes(ids)
    if (res.code === 200) {
      ElMessage.success(`已批量删除 ${res.data?.count ?? ids.length} 条笔记`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('操作异常')
  }
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  familyId: undefined as number | undefined,
  title: '',
  content: '',
})

function openCreate() {
  editingId.value = null
  Object.assign(form, { familyId: undefined, title: '', content: '' })
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminNoteRow) {
  editingId.value = row.id
  Object.assign(form, { familyId: row.familyId, title: row.title, content: row.content || '' })
  dialogVisible.value = true
}

async function save() {
  if (!form.familyId || !form.title.trim()) {
    ElMessage.warning('请选择家庭并填写标题')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateNote(editingId.value, { title: form.title, content: form.content })
    } else {
      res = await adminApi.createNote({ familyId: form.familyId, title: form.title, content: form.content })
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

async function handleDelete(row: adminApi.AdminNoteRow) {
  try {
    await ElMessageBox.confirm(`确定删除笔记「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteNote(row.id)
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

onMounted(() => {
  load()
  loadFamilies()
})
</script>

<template>
  <div class="space-y-4">
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
        <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-44"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-input
            v-model="query.keyword"
            placeholder="搜索笔记标题/关键词"
            clearable
            class="w-60"
            @keyup.enter="onSearch"
          />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="success" @click="openCreate">+ 新增笔记</el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <el-table-column prop="title" label="笔记标题" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-semibold text-slate-800">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="笔记内容摘要" min-width="240" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-xs text-slate-600">{{ row.content || '无内容' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="creatorName" label="作者" width="110" />
        <el-table-column prop="familyName" label="所属家庭" width="130" />
        <el-table-column prop="createdAt" label="创建时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑笔记' : '新增家庭笔记'" width="480px">
      <el-form label-width="80px">
        <el-form-item label="所属家庭" required>
          <el-select v-model="form.familyId" placeholder="选择家庭" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name} (ID: ${f.id})`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="笔记标题" required>
          <el-input v-model="form.title" placeholder="如：家庭出行计划、装修备忘录" />
        </el-form-item>
        <el-form-item label="详细内容">
          <el-input v-model="form.content" type="textarea" :rows="5" placeholder="支持输入长文本备忘内容..." />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
