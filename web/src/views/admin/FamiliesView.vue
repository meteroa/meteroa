<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminFamilyRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '' })

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getFamilies({ ...query })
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
function onPage(p: number) { query.page = p; load() }
function resetQuery() {
  query.page = 1
  query.keyword = ''
  load()
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const nameForm = reactive({ name: '' })
function openCreate() {
  editingId.value = null
  nameForm.name = ''
  dialogVisible.value = true
}
function openEditName(row: adminApi.AdminFamilyRow) {
  editingId.value = row.id
  nameForm.name = row.name
  dialogVisible.value = true
}
async function saveName() {
  if (!nameForm.name.trim()) {
    ElMessage.warning('请输入家庭名称')
    return
  }
  try {
    let res: { code: number; msg?: string | null; data?: { id?: number; inviteCode?: string } | null }
    if (editingId.value) {
      res = await adminApi.updateFamily(editingId.value, { name: nameForm.name })
    } else {
      res = await adminApi.createFamily({ name: nameForm.name })
    }
    if (res.code === 200) {
      ElMessage.success(editingId.value ? '已修改' : `已创建，邀请码：${res.data?.inviteCode || ''}`)
      dialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}
async function handleDelete(row: adminApi.AdminFamilyRow) {
  try {
    await ElMessageBox.confirm(`确定解散家庭「${row.name}」吗？所有关联数据将被永久删除！`, '危险操作', { type: 'warning' })
  } catch {
    return
  }
  loading.value = true
  try {
    const res = await adminApi.deleteFamily(row.id)
    if (res.code === 200) {
      ElMessage.success('已解散')
      if (rows.value.length === 1 && query.page > 1) {
        query.page -= 1
      }
      await load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch (err: any) {
    const msg = err.response?.data?.msg || err.message || '网络错误'
    ElMessage.error(msg)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <el-card>
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
        <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
          <el-input v-model="query.keyword" placeholder="搜索家庭名称" clearable class="w-52" @keyup.enter="onSearch" />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <el-button type="success" @click="openCreate">+ 新增家庭</el-button>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="家庭名称" min-width="160" />
        <el-table-column label="成员数" width="90">
          <template #default="{ row }">{{ row.memberCount }}</template>
        </el-table-column>
        <el-table-column prop="ownerId" label="创建人ID" width="100" />
        <el-table-column prop="inviteCode" label="邀请码" width="120" />
        <el-table-column prop="createdAt" label="创建时间" min-width="150">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEditName(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">解散</el-button>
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '修改家庭名称' : '新增家庭'" width="400">
      <el-form label-width="80px">
        <el-form-item label="家庭名称"><el-input v-model="nameForm.name" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveName">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
