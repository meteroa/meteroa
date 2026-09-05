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
  startDate: '',
  endDate: '',
  sortField: 'recordDate',
  sortOrder: 'desc',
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
const form = reactive({ familyId: undefined as number | undefined, type: 2, categoryId: undefined as number | undefined, amount: '', remark: '', recordDate: '', userId: undefined as number | undefined })
function openCreate() {
  editingId.value = null
  Object.assign(form, { familyId: undefined, type: 2, categoryId: undefined, amount: '', remark: '', recordDate: '', userId: undefined })
  dialogVisible.value = true
}
function openEdit(row: adminApi.AdminAccountingRow) {
  editingId.value = row.id
  Object.assign(form, { familyId: row.familyId, type: row.type, categoryId: row.categoryId, amount: row.amount, remark: row.remark || '', recordDate: row.recordDate, userId: row.userId })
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
      res = await adminApi.updateAccountingRecord(editingId.value, { type: form.type, categoryId: form.categoryId, amount: form.amount, remark: form.remark, recordDate: form.recordDate })
    } else {
      res = await adminApi.createAccountingRecord({ familyId: form.familyId, type: form.type, categoryId: form.categoryId, amount: form.amount, remark: form.remark, recordDate: form.recordDate, userId: form.userId })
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
    <el-tabs v-model="activeTab">
      <el-tab-pane label="记账记录" name="records">
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索备注" clearable class="w-44" @keyup.enter="onSearch" />
        <el-select v-model="query.type" placeholder="收支" clearable class="w-24" @change="onTypeChange">
          <el-option label="支出" :value="2" />
          <el-option label="收入" :value="1" />
        </el-select>
        <el-date-picker v-model="query.startDate" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" class="w-36" @change="onSearch" />
        <el-date-picker v-model="query.endDate" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" class="w-36" @change="onSearch" />
        <el-select v-model="query.sortField" class="w-32" @change="onSortChange">
          <el-option label="按日期排序" value="recordDate" />
          <el-option label="按金额排序" value="amount" />
        </el-select>
        <el-select v-model="query.sortOrder" class="w-24" @change="onSortChange">
          <el-option label="降序" value="desc" />
          <el-option label="升序" value="asc" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增记账</el-button>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="recordDate" label="日期" width="110" />
        <el-table-column label="类型" width="70">
          <template #default="{ row }">
            <el-tag :type="row.type === 1 ? 'success' : 'danger'">{{ row.type === 1 ? '收入' : '支出' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="categoryName" label="分类" width="100" />
        <el-table-column label="金额" width="130">
          <template #default="{ row }">
            <span :class="row.type === 1 ? 'text-green-600' : 'text-red-600'">
              {{ row.type === 1 ? '+' : '-' }}¥{{ Number(row.amount).toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
        <el-table-column prop="creatorName" label="记账人" width="100" />
        <el-table-column prop="familyName" label="家庭" width="120" />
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
      </el-tab-pane>
      <el-tab-pane label="分类管理" name="categories">
        <CategoriesView />
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑记账' : '新增记账'" width="480">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="form.type">
            <el-radio :value="2">支出</el-radio>
            <el-radio :value="1">收入</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.categoryId" class="w-full">
            <el-option v-for="c in catOptions" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="金额"><el-input v-model="form.amount" placeholder="0.00" /></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="form.recordDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" /></el-form-item>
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
