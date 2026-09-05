<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminEntityRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', type: '' })

const typeOptions = ['person', 'vehicle', 'house', 'pet', 'device', 'account', 'other']
const typeLabels: Record<string, string> = { person: '成员', vehicle: '车辆', house: '房屋', pet: '宠物', device: '设备', account: '账户', other: '其他' }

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

async function handleDelete(row: adminApi.AdminEntityRow) {
  await ElMessageBox.confirm(`确定归档实体「${row.name}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteEntity(row.id)
    if (res.code === 200) { ElMessage.success('已归档'); load() }
    else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

const families = ref<adminApi.AdminFamilyRow[]>([])
async function loadSelectors() {
  const f = await adminApi.getFamilies({ page: 1, size: 200 })
  if (f.code === 200) families.value = f.data?.items || []
}
const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ familyId: undefined as number | undefined, type: 'person', name: '', icon: 'default' })
function openCreate() {
  editingId.value = null
  Object.assign(form, { familyId: undefined, type: 'person', name: '', icon: 'default' })
  dialogVisible.value = true
}
function openEdit(row: adminApi.AdminEntityRow) {
  editingId.value = row.id
  Object.assign(form, { familyId: row.familyId, type: row.type, name: row.name, icon: row.icon })
  dialogVisible.value = true
}
async function save() {
  if (!form.familyId || !form.name) {
    ElMessage.warning('请填写家庭与名称')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateEntity(editingId.value, { type: form.type, name: form.name, icon: form.icon })
    } else {
      res = await adminApi.createEntity({ familyId: form.familyId, type: form.type, name: form.name, icon: form.icon })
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
        <el-input v-model="query.keyword" placeholder="搜索实体名称" clearable class="w-52" @keyup.enter="onSearch" />
        <el-select v-model="query.type" placeholder="类型" clearable class="w-32" @change="onTypeChange">
          <el-option v-for="t in typeOptions" :key="t" :label="typeLabels[t] || t" :value="t" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增实体</el-button>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="名称" min-width="140" />
        <el-table-column label="类型" width="100">
          <template #default="{ row }">{{ typeLabels[row.type] || row.type }}</template>
        </el-table-column>
        <el-table-column prop="familyName" label="家庭" width="120" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '正常' : '归档' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" :disabled="row.status === 0" @click="handleDelete(row)">归档</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination layout="total, prev, pager, next" :total="total" :page-size="query.size" :current-page="query.page" @current-change="onPage" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑实体' : '新增实体'" width="440">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.type" class="w-full">
            <el-option v-for="t in typeOptions" :key="t" :label="typeLabels[t] || t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="图标"><el-input v-model="form.icon" placeholder="default" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
