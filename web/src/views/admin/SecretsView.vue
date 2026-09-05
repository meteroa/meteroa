<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminSecretRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20, keyword: '' })
const categoryLabels: Record<string, string> = { website: '网站', bank: '银行', wifi: 'WiFi', id_card: '证件', other: '其他' }

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getSecrets({ ...query })
    if (res.code === 200 && res.data) { rows.value = res.data.items || []; total.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { loading.value = false }
}
function onSearch() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }
async function handleDelete(row: adminApi.AdminSecretRow) {
  await ElMessageBox.confirm(`确定删除保险箱条目「${row.title}」吗？无法恢复！`, '危险操作', { type: 'warning' })
  try {
    const res = await adminApi.deleteSecret(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); load() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
onMounted(load)
</script>

<template>
  <div>
    <el-card>
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input v-model="query.keyword" placeholder="搜索条目名称" clearable class="w-52" @keyup.enter="onSearch" />
        <el-button type="primary" @click="onSearch">查询</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="title" label="名称" min-width="140" />
        <el-table-column label="分类" width="90">
          <template #default="{ row }">{{ categoryLabels[row.category] || row.category }}</template>
        </el-table-column>
        <el-table-column prop="username" label="账号" min-width="120" />
        <el-table-column prop="creatorName" label="创建人" width="100" />
        <el-table-column prop="familyName" label="家庭" width="110" />
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="flex justify-end mt-4">
        <el-pagination layout="total, prev, pager, next" :total="total" :page-size="query.size" :current-page="query.page" @current-change="onPage" />
      </div>
      <div class="text-xs text-slate-400 mt-2">内容为 AES 加密存储，仅本人可在手机端解密查看；管理端不展示明文</div>
    </el-card>
  </div>
</template>
