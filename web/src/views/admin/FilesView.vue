<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminFileRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '', category: '' })
const categoryLabels: Record<string, string> = { id_card: '证件', contract: '合同', insurance: '保险', education: '教育', health: '健康', other: '其他' }

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getFiles({ ...query })
    if (res.code === 200 && res.data) { rows.value = res.data.items || []; total.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { loading.value = false }
}
function onSearch() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ id: 0, name: '', category: 'other', remark: '', expiryDate: '', isPrivate: 0 })
function openEdit(row: adminApi.AdminFileRow) { editingId.value = row.id; Object.assign(form, { id: row.id, name: row.name, category: row.category, remark: row.remark || '', expiryDate: row.expiryDate || '', isPrivate: row.isPrivate }); dialogVisible.value = true }
async function save() {
  if (!form.name.trim()) { ElMessage.warning('请输入名称'); return }
  try {
    const res = await adminApi.updateFile(editingId.value!, { name: form.name, category: form.category, remark: form.remark, expiryDate: form.expiryDate, isPrivate: form.isPrivate })
    if (res.code === 200) { ElMessage.success('已保存'); dialogVisible.value = false; load() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function handleDelete(row: adminApi.AdminFileRow) {
  await ElMessageBox.confirm(`确定删除文件「${row.name}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteFile(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
onMounted(load)
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索文件名称" clearable class="w-52" @keyup.enter="onSearch" />
        <el-select v-model="query.category" placeholder="分类" clearable class="w-32" @change="onSearch">
          <el-option v-for="(l, k) in categoryLabels" :key="k" :label="l" :value="k" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="name" label="名称" min-width="140" />
        <el-table-column label="分类" width="80">
          <template #default="{ row }">{{ categoryLabels[row.category] || row.category }}</template>
        </el-table-column>
        <el-table-column prop="fileUrl" label="路径" min-width="160" show-overflow-tooltip />
        <el-table-column prop="expiryDate" label="到期" width="110" />
        <el-table-column label="私密" width="70">
          <template #default="{ row }">{{ row.isPrivate === 1 ? '🔒' : '公开' }}</template>
        </el-table-column>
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

    <el-dialog v-model="dialogVisible" title="编辑文件" width="460">
      <el-form label-width="90px">
        <el-form-item label="名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.category" class="w-full">
            <el-option v-for="(l, k) in categoryLabels" :key="k" :label="l" :value="k" />
          </el-select>
        </el-form-item>
        <el-form-item label="到期日期"><el-date-picker v-model="form.expiryDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" /></el-form-item>
        <el-form-item label="公开给家庭">
          <el-switch :model-value="form.isPrivate === 0" @change="(v: boolean) => form.isPrivate = v ? 0 : 1" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
