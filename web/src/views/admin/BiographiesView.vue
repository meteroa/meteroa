<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminBiographyRow[]>([])
const selectedRows = ref<adminApi.AdminBiographyRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', familyId: undefined as number | undefined })
const families = ref<adminApi.AdminFamilyRow[]>([])

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getBiographies({ ...query })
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

function onReset() {
  query.keyword = ''
  query.familyId = undefined
  onSearch()
}

function onPage(p: number) {
  query.page = p
  load()
}

function handleSelectionChange(selection: adminApi.AdminBiographyRow[]) {
  selectedRows.value = selection
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ familyId: undefined as number | undefined, title: '', content: '', periodStart: '', periodEnd: '' })

function openCreate() {
  editingId.value = null
  Object.assign(form, { familyId: undefined, title: '', content: '', periodStart: '', periodEnd: '' })
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminBiographyRow) {
  editingId.value = row.id
  Object.assign(form, { familyId: row.familyId, title: row.title, content: row.content || '', periodStart: row.periodStart || '', periodEnd: row.periodEnd || '' })
  dialogVisible.value = true
}

async function save() {
  if (!form.familyId || !form.title) {
    ElMessage.warning('请填写家庭与标题')
    return
  }
  const payload = { title: form.title, content: form.content, periodStart: form.periodStart, periodEnd: form.periodEnd }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) res = await adminApi.updateBiography(editingId.value, payload)
    else res = await adminApi.createBiography({ familyId: form.familyId, ...payload })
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

async function handleDelete(row: adminApi.AdminBiographyRow) {
  try {
    await ElMessageBox.confirm(`确定删除章节「${row.title}」吗？`, '删除确认', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteBiography(row.id)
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

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const count = selectedRows.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 个传记章节吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedRows.value.map(r => r.id)
    const res = await adminApi.deleteBiography(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条记录`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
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
      <!-- 统一单行工具栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="flex flex-wrap items-center gap-2.5">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-48"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-input
            v-model="query.keyword"
            placeholder="搜索章节标题..."
            clearable
            class="w-60"
            @keyup.enter="onSearch"
          />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="onReset">重置</el-button>
        </div>

        <div class="flex items-center gap-2">
          <el-button
            v-if="selectedRows.length > 0"
            type="danger"
            plain
            @click="handleBatchDelete"
          >
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openCreate">
            + 新增章节
          </el-button>
        </div>
      </div>

      <el-table
        :data="rows"
        v-loading="loading"
        border
        stripe
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="48" align="center" />
        <el-table-column prop="title" label="章节" min-width="160" show-overflow-tooltip />
        <el-table-column prop="content" label="内容" min-width="220" show-overflow-tooltip />
        <el-table-column prop="periodStart" label="起始" width="110" />
        <el-table-column prop="periodEnd" label="结束" width="110" />
        <el-table-column prop="entityName" label="人物" width="120" />
        <el-table-column prop="familyName" label="家庭" width="130" />
        <el-table-column label="操作" width="130" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          :page-size="query.size"
          :current-page="query.page"
          @size-change="(sz: number) => { query.size = sz; query.page = 1; load() }"
          @current-change="onPage"
        />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑章节' : '新增章节'" width="500">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full" placeholder="请选择所属家庭">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="章节标题">
          <el-input v-model="form.title" placeholder="如：童年时光" />
        </el-form-item>
        <el-form-item label="内容">
          <el-input v-model="form.content" type="textarea" :rows="4" placeholder="请记录传记正文内容..." />
        </el-form-item>
        <el-form-item label="起始时间">
          <el-input v-model="form.periodStart" placeholder="如：1990" />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-input v-model="form.periodEnd" placeholder="如：1995" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
