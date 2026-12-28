<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminEntityRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  type: '',
  familyId: undefined as number | undefined,
  status: undefined as number | undefined,
})

const typeOptions = ['person', 'vehicle', 'house', 'pet', 'device', 'account', 'other']
const typeLabels: Record<string, string> = {
  person: '家庭成员',
  vehicle: '家庭车辆',
  house: '房屋居所',
  pet: '宠物宝贝',
  device: '智能设备',
  account: '重要账户',
  other: '其他实体',
}

const typeColors: Record<string, string> = {
  person: 'primary',
  vehicle: 'warning',
  house: 'success',
  pet: 'danger',
  device: 'info',
  account: '',
  other: '',
}

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getEntities({ ...query })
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

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.type = ''
  query.familyId = undefined
  query.status = undefined
  load()
}

const selectedRows = ref<adminApi.AdminEntityRow[]>([])
function handleSelectionChange(val: adminApi.AdminEntityRow[]) {
  selectedRows.value = val
}

async function handleArchive(row: adminApi.AdminEntityRow) {
  try {
    await ElMessageBox.confirm(`确定归档实体「${row.name}」吗？归档后该实体在家庭端隐藏，但历史关联数据（如记账账单）会完整保留。`, '归档确认', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteEntity(row.id, { hard: false })
    if (res.code === 200) {
      ElMessage.success('已归档')
      load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

async function handleRestore(row: adminApi.AdminEntityRow) {
  try {
    const res = await adminApi.restoreEntity(row.id)
    if (res.code === 200) {
      ElMessage.success('已恢复为正常活跃状态')
      load()
    } else {
      ElMessage.error(res.msg || '恢复失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleHardDelete(row: adminApi.AdminEntityRow) {
  try {
    await ElMessageBox.confirm(
      `警告：确定彻底删除实体「${row.name}」吗？\n该操作将永久物理删除该实体，并级联清理关联的所有业务引用，不可撤销！`,
      '彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteEntity(row.id, { hard: true })
    if (res.code === 200) {
      ElMessage.success('已彻底删除')
      load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `确定批量彻底删除选中的 ${ids.length} 个实体吗？\n将永久清除所选实体并清理关联业务外键，不可恢复！`,
      '批量彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
    const res = await adminApi.batchDeleteEntities(ids, true)
    if (res.code === 200) {
      ElMessage.success(`已彻底删除 ${res.data?.count ?? ids.length} 个实体`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('操作异常')
  }
}

const families = ref<adminApi.AdminFamilyRow[]>([])
const allEntities = ref<adminApi.AdminEntityRow[]>([])

async function loadSelectors() {
  const [fRes, eRes] = await Promise.all([
    adminApi.getFamilies({ page: 1, size: 200 }),
    adminApi.getEntities({ page: 1, size: 200 }),
  ])
  if (fRes.code === 200) families.value = fRes.data?.items || []
  if (eRes.code === 200) allEntities.value = eRes.data?.items || []
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  familyId: undefined as number | undefined,
  type: 'person',
  name: '',
  icon: 'default',
  parentId: undefined as number | undefined,
})

const parentCandidates = computed(() => {
  return allEntities.value.filter(
    e => (!form.familyId || e.familyId === form.familyId) && e.id !== editingId.value
  )
})

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    familyId: families.value[0]?.id || undefined,
    type: 'person',
    name: '',
    icon: 'default',
    parentId: undefined,
  })
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminEntityRow) {
  editingId.value = row.id
  Object.assign(form, {
    familyId: row.familyId,
    type: row.type,
    name: row.name,
    icon: row.icon,
    parentId: (row as any).parentId || undefined,
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.familyId || !form.name.trim()) {
    ElMessage.warning('请填写家庭与实体名称')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateEntity(editingId.value, {
        type: form.type,
        name: form.name,
        icon: form.icon,
      })
    } else {
      res = await adminApi.createEntity({
        familyId: form.familyId,
        type: form.type,
        name: form.name,
        icon: form.icon,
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
        <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-36"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-select
            v-model="query.type"
            placeholder="全部类型"
            clearable
            class="w-32"
            @change="onTypeChange"
          >
            <el-option v-for="t in typeOptions" :key="t" :label="typeLabels[t] || t" :value="t" />
          </el-select>
          <el-select
            v-model="query.status"
            placeholder="全部状态"
            clearable
            class="w-28"
            @change="onSearch"
          >
            <el-option label="正常" :value="1" />
            <el-option label="已归档" :value="0" />
          </el-select>
          <el-input
            v-model="query.keyword"
            placeholder="搜索实体名称"
            clearable
            class="w-48"
            @keyup.enter="onSearch"
          />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量彻底删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="success" @click="openCreate">+ 新增实体</el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <el-table-column prop="id" label="ID" width="70" align="center" />
        <el-table-column prop="name" label="实体名称" min-width="150">
          <template #default="{ row }">
            <span class="font-medium text-slate-800">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="实体类型" width="120">
          <template #default="{ row }">
            <el-tag :type="(typeColors[row.type] as any) || ''" size="small">
              {{ typeLabels[row.type] || row.type }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="familyName" label="所属家庭" width="130" />
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '正常' : '已归档' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="150">
          <template #default="{ row }">
            <span class="text-xs text-slate-500">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 1" link type="warning" @click="handleArchive(row)">归档</el-button>
            <el-button v-else link type="success" @click="handleRestore(row)">恢复</el-button>
            <el-button link type="danger" @click="handleHardDelete(row)">彻底删除</el-button>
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑实体' : '新增实体'" width="460px">
      <el-form label-width="80px">
        <el-form-item label="家庭" required>
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型" required>
          <el-select v-model="form.type" class="w-full">
            <el-option v-for="t in typeOptions" :key="t" :label="typeLabels[t] || t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="名称" required>
          <el-input v-model="form.name" placeholder="输入实体名称，如：主卧、客厅电视、小白" />
        </el-form-item>
        <el-form-item label="父级实体">
          <el-select v-model="form.parentId" clearable placeholder="可选上级归属实体" class="w-full">
            <el-option
              v-for="cand in parentCandidates"
              :key="cand.id"
              :label="`${cand.name} (${typeLabels[cand.type] || cand.type})`"
              :value="cand.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="图标标识">
          <el-input v-model="form.icon" placeholder="default" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
