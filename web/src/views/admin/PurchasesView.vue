<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminPurchaseRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', status: undefined as number | undefined })
const families = ref<adminApi.AdminFamilyRow[]>([])

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getPurchases({ ...query })
    if (res.code === 200 && res.data) { rows.value = res.data.items || []; total.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { loading.value = false }
}
async function loadFamilies() {
  const f = await adminApi.getFamilies({ page: 1, size: 200 })
  if (f.code === 200) families.value = f.data?.items || []
}
function onSearch() { query.page = 1; load() }
function onStatusChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ familyId: undefined as number | undefined, title: '', items: '', totalAmount: '', status: 0 })
function openCreate() { editingId.value = null; Object.assign(form, { familyId: undefined, title: '', items: '', totalAmount: '', status: 0 }); dialogVisible.value = true }
function openEdit(row: adminApi.AdminPurchaseRow) { editingId.value = row.id; Object.assign(form, { familyId: row.familyId, title: row.title, items: row.items || '', totalAmount: row.totalAmount || '', status: row.status }); dialogVisible.value = true }
async function save() {
  if (!form.familyId || !form.title) { ElMessage.warning('请填写家庭与标题'); return }
  try {
    let res: { code: number; msg?: string }
    const payload = { title: form.title, items: form.items, totalAmount: form.totalAmount, status: form.status }
    if (editingId.value) res = await adminApi.updatePurchase(editingId.value, payload)
    else res = await adminApi.createPurchase({ familyId: form.familyId, ...payload })
    if (res.code === 200) { ElMessage.success('已保存'); dialogVisible.value = false; load() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function handleDelete(row: adminApi.AdminPurchaseRow) {
  try {
    await ElMessageBox.confirm(`确定删除采购计划「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deletePurchase(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
onMounted(() => { load(); loadFamilies() })
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索采购标题" clearable class="w-60" @keyup.enter="onSearch" />
        <el-select v-model="query.status" placeholder="状态" clearable class="w-36" @change="onStatusChange">
          <el-option label="待办" :value="0" />
          <el-option label="已完成" :value="1" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增采购</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="title" label="标题" min-width="150" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'warning'">{{ row.status === 1 ? '已完成' : '待办' }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="items" label="明细(JSON)" min-width="160" show-overflow-tooltip />
        <el-table-column prop="totalAmount" label="总金额" width="100" />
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑采购' : '新增采购'" width="480">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="明细(JSON)"><el-input v-model="form.items" type="textarea" :rows="3" placeholder='[{"name":"牛奶","quantity":2,"estimatedPrice":10,"isDone":false}]' /></el-form-item>
        <el-form-item label="总金额"><el-input v-model="form.totalAmount" placeholder="0.00" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="0">待办</el-radio>
            <el-radio :value="1">已完成</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
