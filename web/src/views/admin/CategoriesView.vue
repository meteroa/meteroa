<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminAccountingCategory[]>([])
const loading = ref(false)
const parentOptions = ref<adminApi.AdminAccountingCategory[]>([])

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getCategories()
    if (res.code === 200) {
      rows.value = res.data || []
      parentOptions.value = (res.data || []).filter(c => c.parentId === null)
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ name: '', type: 2, icon: 'wallet', sort: 0, parentId: null as number | null })

function openAdd() {
  editingId.value = null
  Object.assign(form, { name: '', type: 2, icon: 'wallet', sort: 0, parentId: null })
  dialogVisible.value = true
}
function openEdit(row: adminApi.AdminAccountingCategory) {
  editingId.value = row.id
  Object.assign(form, { name: row.name, type: row.type, icon: row.icon, sort: row.sort, parentId: row.parentId })
  dialogVisible.value = true
}

async function save() {
  if (!form.name.trim()) {
    ElMessage.warning('请输入分类名')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateAccountingCategory(editingId.value, { name: form.name, icon: form.icon, sort: form.sort, type: form.type })
    } else {
      res = await adminApi.createAccountingCategory({ name: form.name, type: form.type, icon: form.icon, sort: form.sort, parentId: form.parentId || undefined })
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

async function handleDelete(row: adminApi.AdminAccountingCategory) {
  try {
    await ElMessageBox.confirm(`确定删除分类「${row.name}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAccountingCategory(row.id)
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

function parentName(id: number | null) {
  if (!id) return '—'
  return parentOptions.value.find(c => c.id === id)?.name || ''
}

onMounted(load)
</script>

<template>
  <div>
    <el-card>
      <div class="flex justify-between items-center mb-4">
        <div class="text-slate-500 text-sm">记账分类管理（系统分类，全家庭通用）</div>
        <el-button type="primary" @click="openAdd">新增分类</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="name" label="分类名" min-width="140" />
        <el-table-column label="类型" width="80">
          <template #default="{ row }">
            <el-tag :type="row.type === 1 ? 'success' : 'danger'">{{ row.type === 1 ? '收入' : '支出' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="icon" label="图标" width="80" />
        <el-table-column label="父级" width="120">
          <template #default="{ row }">{{ parentName(row.parentId) }}</template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="70" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑分类' : '新增分类'" width="420">
      <el-form label-width="80px">
        <el-form-item label="分类名"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="form.type">
            <el-radio :value="2">支出</el-radio>
            <el-radio :value="1">收入</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="图标"><el-input v-model="form.icon" placeholder="wallet / food / car 等" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.sort" :min="0" /></el-form-item>
        <el-form-item label="父级">
          <el-select v-model="form.parentId" clearable placeholder="无（一级分类）">
            <el-option v-for="c in parentOptions" :key="c.id" :label="c.name" :value="c.id" />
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
