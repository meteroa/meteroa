<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'
import CategoriesView from './CategoriesView.vue'

const activeTab = ref('records')
const rows = ref<adminApi.AdminAccountingRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  type: undefined as number | undefined,
  familyId: undefined as number | undefined,
  startDate: '',
  endDate: '',
  sortField: 'recordDate',
  sortOrder: 'desc',
})

// ── 统计信息 ──
const pageIncome = computed(() => {
  return rows.value
    .filter(r => r.type === 1)
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
})

const pageExpense = computed(() => {
  return rows.value
    .filter(r => r.type === 2)
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
})

const pageBalance = computed(() => {
  return pageIncome.value - pageExpense.value
})

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getAccountingRecords({ ...query })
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
function onSortChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.type = undefined
  query.familyId = undefined
  query.startDate = ''
  query.endDate = ''
  query.sortField = 'recordDate'
  query.sortOrder = 'desc'
  load()
}

const selectedRows = ref<adminApi.AdminAccountingRow[]>([])
function handleSelectionChange(val: adminApi.AdminAccountingRow[]) {
  selectedRows.value = val
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${ids.length} 笔记账记录吗？若账单包含关联的凭证图片，无其他引用时将自动清理物理文件。`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
    const res = await adminApi.batchDeleteAccounting(ids)
    if (res.code === 200) {
      ElMessage.success(`已批量删除 ${res.data?.deletedCount ?? ids.length} 笔记账`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel') ElMessage.error('操作异常')
  }
}

async function handleDelete(row: adminApi.AdminAccountingRow) {
  await ElMessageBox.confirm(`确定删除该笔记账（¥${row.amount} · ${row.categoryName}）吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteAccountingRecord(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() }
    else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// 新增/编辑
const families = ref<adminApi.AdminFamilyRow[]>([])
const users = ref<adminApi.AdminUserRow[]>([])
const cats = ref<adminApi.AdminAccountingCategory[]>([])
async function loadSelectors() {
  const [f, u, c] = await Promise.all([
    adminApi.getFamilies({ page: 1, size: 200 }),
    adminApi.getUsers({ page: 1, size: 200 }),
    adminApi.getCategories(),
  ])
  if (f.code === 200) families.value = f.data?.items || []
  if (u.code === 200) users.value = u.data?.items || []
  if (c.code === 200) cats.value = c.data || []
}
const catOptions = computed(() => cats.value.filter(c => c.type === form.type))
const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  familyId: undefined as number | undefined,
  type: 2,
  categoryId: undefined as number | undefined,
  amount: '',
  remark: '',
  recordDate: '',
  userId: undefined as number | undefined,
<<<<<<< HEAD
  pics: '',
  entityId: undefined as number | undefined,
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
})

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    familyId: families.value[0]?.id || undefined,
    type: 2,
    categoryId: undefined,
    amount: '',
    remark: '',
    recordDate: new Date().toISOString().slice(0, 10),
    userId: undefined,
<<<<<<< HEAD
    pics: '',
    entityId: undefined,
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  })
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminAccountingRow) {
  editingId.value = row.id
  Object.assign(form, {
    familyId: row.familyId,
    type: row.type,
    categoryId: row.categoryId,
    amount: row.amount,
    remark: row.remark || '',
    recordDate: row.recordDate,
    userId: row.userId,
<<<<<<< HEAD
    pics: row.pics || '',
    entityId: row.entityId || undefined,
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.familyId || !form.amount || !form.categoryId) {
    ElMessage.warning('请填写家庭、分类、金额')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateAccountingRecord(editingId.value, {
        type: form.type,
        categoryId: form.categoryId,
        amount: form.amount,
        remark: form.remark,
        recordDate: form.recordDate,
<<<<<<< HEAD
        pics: form.pics || undefined,
        entityId: form.entityId || undefined,
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
      })
    } else {
      res = await adminApi.createAccountingRecord({
        familyId: form.familyId,
        type: form.type,
        categoryId: form.categoryId,
        amount: form.amount,
        remark: form.remark,
        recordDate: form.recordDate,
        userId: form.userId,
<<<<<<< HEAD
        pics: form.pics || undefined,
        entityId: form.entityId || undefined,
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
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
  <div>
    <el-tabs v-model="activeTab">
      <el-tab-pane label="记账记录" name="records">
        <!-- 统计面板 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div class="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <div class="text-xs font-medium text-slate-400 mb-1">当页总收入</div>
              <div class="text-xl font-bold text-emerald-600">
                +¥{{ pageIncome.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg">
              收
            </div>
          </div>

          <div class="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <div class="text-xs font-medium text-slate-400 mb-1">当页总支出</div>
              <div class="text-xl font-bold text-rose-500">
                -¥{{ pageExpense.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center font-bold text-lg">
              支
            </div>
          </div>

          <div class="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <div class="text-xs font-medium text-slate-400 mb-1">当页净结余</div>
              <div
                class="text-xl font-bold"
                :class="pageBalance >= 0 ? 'text-emerald-700' : 'text-rose-600'"
              >
                {{ pageBalance >= 0 ? '+' : '' }}¥{{ pageBalance.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-lg">
              余
            </div>
          </div>

          <div class="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <div class="text-xs font-medium text-slate-400 mb-1">检索总笔数</div>
              <div class="text-xl font-bold text-slate-800">
                {{ total }} <span class="text-xs font-normal text-slate-500">笔记录</span>
              </div>
            </div>
            <div class="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg">
              账
            </div>
          </div>
        </div>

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
              <el-input
                v-model="query.keyword"
                placeholder="搜索备注"
                clearable
                class="w-48"
                @keyup.enter="onSearch"
              />
              <el-select
                v-model="query.type"
                placeholder="收支"
                clearable
                class="w-28"
                @change="onTypeChange"
              >
                <el-option label="支出" :value="2" />
                <el-option label="收入" :value="1" />
              </el-select>
              <el-date-picker
                v-model="query.startDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="开始日期"
                class="!w-36"
                @change="onSearch"
              />
              <el-date-picker
                v-model="query.endDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="结束日期"
                class="!w-36"
                @change="onSearch"
              />
              <el-select v-model="query.sortField" class="w-36" @change="onSortChange">
                <el-option label="按日期排序" value="recordDate" />
                <el-option label="按金额排序" value="amount" />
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
              <el-button type="success" @click="openCreate">+ 新增记账</el-button>
            </div>
          </div>

          <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
            <el-table-column type="selection" width="45" align="center" />
            <el-table-column prop="recordDate" label="日期" width="110" />
            <el-table-column label="类型" width="75" align="center">
              <template #default="{ row }">
                <el-tag :type="row.type === 1 ? 'success' : 'danger'" size="small">
                  {{ row.type === 1 ? '收入' : '支出' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="categoryName" label="分类" width="110">
              <template #default="{ row }">
                <span class="font-medium text-slate-700">{{ row.categoryName }}</span>
              </template>
            </el-table-column>
            <el-table-column label="金额" width="140">
              <template #default="{ row }">
                <span
                  class="font-semibold font-mono"
                  :class="row.type === 1 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  {{ row.type === 1 ? '+' : '-' }}¥{{ Number(row.amount).toFixed(2) }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="备注说明" min-width="180" show-overflow-tooltip />
            <el-table-column prop="creatorName" label="记账人" width="100" />
            <el-table-column prop="familyName" label="所属家庭" width="120" />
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
      </el-tab-pane>

      <el-tab-pane label="分类管理" name="categories">
        <CategoriesView />
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑记账' : '新增记账'" width="480px">
      <el-form label-width="80px">
        <el-form-item label="家庭" required>
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型" required>
          <el-radio-group v-model="form.type">
            <el-radio :value="2">支出</el-radio>
            <el-radio :value="1">收入</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="分类" required>
          <el-select v-model="form.categoryId" class="w-full">
            <el-option v-for="c in catOptions" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="金额" required>
          <el-input v-model="form.amount" placeholder="0.00" />
        </el-form-item>
        <el-form-item label="日期" required>
          <el-date-picker v-model="form.recordDate" type="date" value-format="YYYY-MM-DD" class="w-full" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="账目具体用途说明" />
        </el-form-item>
        <el-form-item v-if="!editingId" label="记账人">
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
