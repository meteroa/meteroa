<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminDateRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '' })
const families = ref<adminApi.AdminFamilyRow[]>([])
const dateTypes = [
  { label: '生日', value: 'birthday' }, { label: '节日', value: 'festival' },
  { label: '纪念日', value: 'anniversary' }, { label: '自定义', value: 'custom' },
]
const typeLabel = (v: string) => dateTypes.find(t => t.value === v)?.label || v

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getDates({ ...query })
    if (res.code === 200 && res.data) { rows.value = res.data.items || []; total.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { loading.value = false }
}
async function loadFamilies() {
  const f = await adminApi.getFamilies({ page: 1, size: 200 })
  if (f.code === 200) families.value = f.data?.items || []
}
function onSearch() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ familyId: undefined as number | undefined, title: '', date: '', dateType: 'custom', repeatYearly: true, remindDays: 7, notes: '' })
function openCreate() { editingId.value = null; Object.assign(form, { familyId: undefined, title: '', date: '', dateType: 'custom', repeatYearly: true, remindDays: 7, notes: '' }); dialogVisible.value = true }
function openEdit(row: adminApi.AdminDateRow) { editingId.value = row.id; Object.assign(form, { familyId: row.familyId, title: row.title, date: row.date, dateType: row.dateType, repeatYearly: row.repeatYearly === 1, remindDays: row.remindDays, notes: row.notes || '' }); dialogVisible.value = true }
async function save() {
  if (!form.familyId || !form.title || !form.date) { ElMessage.warning('请填写家庭、标题、日期'); return }
  const payload = { title: form.title, date: form.date, dateType: form.dateType, repeatYearly: form.repeatYearly ? 1 : 0, remindDays: form.remindDays, notes: form.notes }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) res = await adminApi.updateDate(editingId.value, payload)
    else res = await adminApi.createDate({ familyId: form.familyId, ...payload })
    if (res.code === 200) { ElMessage.success('已保存'); dialogVisible.value = false; load() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function handleDelete(row: adminApi.AdminDateRow) {
  await ElMessageBox.confirm(`确定删除日期「${row.title}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteDate(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
onMounted(() => { load(); loadFamilies() })
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索日期标题" clearable class="w-52" @keyup.enter="onSearch" />
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增日期</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="date" label="日期" width="110" />
        <el-table-column prop="title" label="标题" min-width="140" />
        <el-table-column label="类型" width="90">
          <template #default="{ row }">{{ typeLabel(row.dateType) }}</template>
        </el-table-column>
        <el-table-column label="每年重复" width="90">
          <template #default="{ row }">{{ row.repeatYearly === 1 ? '是' : '否' }}</template>
        </el-table-column>
        <el-table-column prop="remindDays" label="提醒天数" width="90" />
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑日期' : '新增日期'" width="460">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.dateType" class="w-full">
            <el-option v-for="t in dateTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="每年重复"><el-switch v-model="form.repeatYearly" /></el-form-item>
        <el-form-item label="提醒天数"><el-input-number v-model="form.remindDays" :min="0" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.notes" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
