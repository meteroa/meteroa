<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminAssetRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', assetType: '' })
const families = ref<adminApi.AdminFamilyRow[]>([])
const assetTypes = [
  { label: '金融资产', value: 'financial' }, { label: '房产', value: 'real_estate' },
  { label: '实物', value: 'physical' }, { label: '其他', value: 'other' },
]
const typeLabel = (v: string) => assetTypes.find(t => t.value === v)?.label || v

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getAssets({ ...query })
    if (res.code === 200 && res.data) { rows.value = res.data.items || []; total.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { loading.value = false }
}
async function loadFamilies() {
  const f = await adminApi.getFamilies({ page: 1, size: 200 })
  if (f.code === 200) families.value = f.data?.items || []
}
function onSearch() { query.page = 1; load() }
function onTypeChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ familyId: undefined as number | undefined, name: '', assetType: 'other', value: '', cost: '', purchaseDate: '', location: '', description: '', status: 1 })
function openCreate() { editingId.value = null; Object.assign(form, { familyId: undefined, name: '', assetType: 'other', value: '', cost: '', purchaseDate: '', location: '', description: '', status: 1 }); dialogVisible.value = true }
function openEdit(row: adminApi.AdminAssetRow) { editingId.value = row.id; Object.assign(form, { familyId: row.familyId, name: row.name, assetType: row.assetType, value: row.value, cost: row.cost || '', purchaseDate: row.purchaseDate || '', location: row.location || '', description: row.description || '', status: row.status }); dialogVisible.value = true }
async function save() {
  if (!form.familyId || !form.name) { ElMessage.warning('请填写家庭与名称'); return }
  const payload = { name: form.name, assetType: form.assetType, value: form.value, cost: form.cost, purchaseDate: form.purchaseDate, location: form.location, description: form.description, status: form.status }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) res = await adminApi.updateAsset(editingId.value, payload)
    else res = await adminApi.createAsset({ familyId: form.familyId, ...payload })
    if (res.code === 200) { ElMessage.success('已保存'); dialogVisible.value = false; load() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function handleDelete(row: adminApi.AdminAssetRow) {
  await ElMessageBox.confirm(`确定归档资产「${row.name}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteAsset(row.id)
    if (res.code === 200) { ElMessage.success('已归档'); load() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
onMounted(() => { load(); loadFamilies() })
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索资产名称" clearable class="w-52" @keyup.enter="onSearch" />
        <el-select v-model="query.assetType" placeholder="类型" clearable class="w-32" @change="onTypeChange">
          <el-option v-for="t in assetTypes" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增资产</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="name" label="名称" min-width="140" />
        <el-table-column label="类型" width="90">
          <template #default="{ row }">{{ typeLabel(row.assetType) }}</template>
        </el-table-column>
        <el-table-column prop="value" label="价值" width="110" />
        <el-table-column prop="cost" label="成本" width="110" />
        <el-table-column prop="familyName" label="家庭" width="110" />
        <el-table-column label="状态" width="80">
          <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '正常' : '归档' }}</el-tag></template>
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑资产' : '新增资产'" width="480">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.assetType" class="w-full">
            <el-option v-for="t in assetTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="价值"><el-input v-model="form.value" placeholder="0" /></el-form-item>
        <el-form-item label="成本"><el-input v-model="form.cost" placeholder="可选" /></el-form-item>
        <el-form-item label="购入日期"><el-date-picker v-model="form.purchaseDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="存放位置"><el-input v-model="form.location" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="form.description" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
