<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminDateRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  familyId: undefined as number | undefined,
})
const families = ref<adminApi.AdminFamilyRow[]>([])
const dateTypes = [
  { label: '生日', value: 'birthday', color: 'danger' },
  { label: '节日', value: 'festival', color: 'success' },
  { label: '纪念日', value: 'anniversary', color: 'warning' },
  { label: '自定义', value: 'custom', color: 'info' },
]
const typeLabel = (v: string) => dateTypes.find(t => t.value === v)?.label || v
const typeColor = (v: string) => dateTypes.find(t => t.value === v)?.color || ''

function getCountdown(dateStr: string, repeatYearly: number) {
  if (!dateStr) return { text: '-', type: 'info' }
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  
  if (repeatYearly === 1) {
    const parts = dateStr.split('-')
    const month = parseInt(parts[1], 10) - 1
    const day = parseInt(parts[2], 10)
    
    let target = new Date(now.getFullYear(), month, day)
    target.setHours(0, 0, 0, 0)
    if (target.getTime() < now.getTime()) {
      target = new Date(now.getFullYear() + 1, month, day)
    }
    const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays === 0) return { text: '🎉 就是今天！', type: 'danger' }
    if (diffDays <= 7) return { text: `还有 ${diffDays} 天`, type: 'warning' }
    return { text: `还有 ${diffDays} 天`, type: 'primary' }
  } else {
    const target = new Date(dateStr)
    target.setHours(0, 0, 0, 0)
    const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays === 0) return { text: '🎉 就是今天！', type: 'danger' }
    if (diffDays > 0) {
      if (diffDays <= 7) return { text: `还有 ${diffDays} 天`, type: 'warning' }
      return { text: `还有 ${diffDays} 天`, type: 'primary' }
    }
    return { text: `已过 ${Math.abs(diffDays)} 天`, type: 'info' }
  }
}

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getDates({ ...query })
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

function onSearch() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.familyId = undefined
  load()
}

const selectedRows = ref<adminApi.AdminDateRow[]>([])
function handleSelectionChange(val: adminApi.AdminDateRow[]) {
  selectedRows.value = val
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${ids.length} 个重要日期吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
    const res = await adminApi.batchDeleteDates(ids)
    if (res.code === 200) {
      ElMessage.success(`已批量删除 ${res.data?.count ?? ids.length} 个重要日期`)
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
  date: '',
  dateType: 'birthday',
  repeatYearly: true,
  remindDays: 7,
  notes: '',
})

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    familyId: families.value[0]?.id || undefined,
    title: '',
    date: new Date().toISOString().slice(0, 10),
    dateType: 'birthday',
    repeatYearly: true,
    remindDays: 7,
    notes: '',
  })
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminDateRow) {
  editingId.value = row.id
  Object.assign(form, {
    familyId: row.familyId,
    title: row.title,
    date: row.date,
    dateType: row.dateType,
    repeatYearly: row.repeatYearly === 1,
    remindDays: row.remindDays,
    notes: row.notes || '',
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.familyId || !form.title.trim() || !form.date) {
    ElMessage.warning('请填写家庭、标题与日期')
    return
  }
  const payload = {
    title: form.title,
    date: form.date,
    dateType: form.dateType,
    repeatYearly: form.repeatYearly ? 1 : 0,
    remindDays: form.remindDays,
    notes: form.notes,
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) res = await adminApi.updateDate(editingId.value, payload)
    else res = await adminApi.createDate({ familyId: form.familyId, ...payload })
    if (res.code === 200) {
      ElMessage.success('已保存纪念日')
      dialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleDelete(row: adminApi.AdminDateRow) {
  try {
    await ElMessageBox.confirm(`确定删除日期「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteDate(row.id)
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
            placeholder="搜索纪念日 / 生日标题"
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
          <el-button type="success" @click="openCreate">+ 新增重要日期</el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <el-table-column prop="date" label="公历日期" width="120" />
        <el-table-column prop="title" label="纪念事项" min-width="160">
          <template #default="{ row }">
            <span class="font-medium text-slate-800">{{ row.title }}</span>
            <div v-if="row.notes" class="text-xs text-slate-400 truncate max-w-xs">{{ row.notes }}</div>
          </template>
        </el-table-column>
        <el-table-column label="分类" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="(typeColor(row.dateType) as any)">{{ typeLabel(row.dateType) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="倒计时 / 预警" width="150">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="(getCountdown(row.date, row.repeatYearly).type as any)"
            >
              {{ getCountdown(row.date, row.repeatYearly).text }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="每年重复" width="95" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.repeatYearly === 1 ? 'success' : 'info'">
              {{ row.repeatYearly === 1 ? '每年重复' : '单次' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remindDays" label="提前提醒" width="95" align="center">
          <template #default="{ row }">
            <span class="text-xs font-mono text-slate-600">{{ row.remindDays }} 天</span>
          </template>
        </el-table-column>
        <el-table-column prop="familyName" label="所属家庭" width="130" />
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑重要日期' : '新增重要日期'" width="480px">
      <el-form label-width="85px">
        <el-form-item label="所属家庭" required>
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="事件标题" required>
          <el-input v-model="form.title" placeholder="如：妈妈生日、结婚纪念日、交车险" />
        </el-form-item>
        <el-form-item label="具体日期" required>
          <el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" class="w-full" />
        </el-form-item>
        <el-form-item label="类型分类" required>
          <el-select v-model="form.dateType" class="w-full">
            <el-option v-for="t in dateTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="每年重复">
          <el-switch v-model="form.repeatYearly" active-text="每年重复提醒" inactive-text="仅今年单次" />
        </el-form-item>
        <el-form-item label="提前提醒">
          <el-input-number v-model="form.remindDays" :min="0" :max="365" />
          <span class="text-xs text-slate-400 ml-2">天</span>
        </el-form-item>
        <el-form-item label="备注说明">
          <el-input v-model="form.notes" type="textarea" :rows="2" placeholder="礼物想法、庆祝安排等" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
