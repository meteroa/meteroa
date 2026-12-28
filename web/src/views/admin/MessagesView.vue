<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminMessageRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '' })
const families = ref<adminApi.AdminFamilyRow[]>([])
const typeLabels: Record<string, string> = { message: '留言', announcement: '公告', mood: '心情', photo: '照片' }

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getMessages({ ...query })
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
const form = reactive({ familyId: undefined as number | undefined, content: '', type: 'message' })
function openCreate() { editingId.value = null; Object.assign(form, { familyId: undefined, content: '', type: 'message' }); dialogVisible.value = true }
function openEdit(row: adminApi.AdminMessageRow) { editingId.value = row.id; Object.assign(form, { familyId: row.familyId, content: row.content, type: row.type }); dialogVisible.value = true }
async function save() {
  if (!form.familyId || !form.content) { ElMessage.warning('请填写家庭与内容'); return }
  try {
    let res: { code: number; msg?: string }
    if (editingId.value) res = await adminApi.updateMessage(editingId.value, { content: form.content, type: form.type })
    else res = await adminApi.createMessage({ familyId: form.familyId, content: form.content, type: form.type })
    if (res.code === 200) { ElMessage.success('已保存'); dialogVisible.value = false; load() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function handleDelete(row: adminApi.AdminMessageRow) {
  try {
    await ElMessageBox.confirm(`确定删除该留言吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteMessage(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
onMounted(() => { load(); loadFamilies() })
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索留言内容" clearable class="w-52" @keyup.enter="onSearch" />
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="success" @click="openCreate">新增留言</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column label="类型" width="80">
          <template #default="{ row }">{{ typeLabels[row.type] || row.type }}</template>
        </el-table-column>
        <el-table-column prop="content" label="内容" min-width="240" show-overflow-tooltip />
        <el-table-column prop="creatorName" label="发布人" width="100" />
        <el-table-column prop="familyName" label="家庭" width="110" />
        <el-table-column prop="createdAt" label="时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑留言' : '新增留言'" width="460">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="form.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.type" class="w-full">
            <el-option label="留言" value="message" />
            <el-option label="公告" value="announcement" />
            <el-option label="心情" value="mood" />
            <el-option label="照片" value="photo" />
          </el-select>
        </el-form-item>
        <el-form-item label="内容"><el-input v-model="form.content" type="textarea" :rows="4" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
