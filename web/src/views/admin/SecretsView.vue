<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminSecretRow[]>([])
const selectedRows = ref<adminApi.AdminSecretRow[]>([])
const families = ref<adminApi.AdminFamilyRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  familyId: undefined as number | undefined,
})

const categoryLabels: Record<string, string> = {
  website: '网站账号',
  bank: '银行资产',
  wifi: 'WiFi密码',
  id_card: '敏感证件',
  other: '其他机密',
}

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getSecrets({ ...query })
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

async function loadFamilies() {
  try {
    const res = await adminApi.getFamilies({ page: 1, size: 200 })
    if (res.code === 200) families.value = res.data?.items || []
  } catch {
    /* ignore */
  }
}

function onSearch() {
  query.page = 1
  load()
}

function onReset() {
  query.keyword = ''
  query.familyId = undefined
  onSearch()
}

function onPage(p: number) {
  query.page = p
  load()
}

function handleSelectionChange(selection: adminApi.AdminSecretRow[]) {
  selectedRows.value = selection
}

async function handleDelete(row: adminApi.AdminSecretRow) {
  try {
    await ElMessageBox.confirm(`确定删除保险箱条目「${row.title}」吗？一旦删除数据不可恢复！`, '危险敏感操作', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteSecret(row.id)
    if (res.code === 200) {
      ElMessage.success('已彻底删除该条目')
      load()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const count = selectedRows.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 个保险箱条目吗？该操作不可恢复！`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedRows.value.map(r => r.id)
    const res = await adminApi.deleteSecret(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条记录`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(() => {
  load()
  loadFamilies()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 安全防护提示 Banner -->
    <div class="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-800 text-xs flex items-center gap-2.5">
      <span class="text-base shrink-0">🔐</span>
      <div>
        <span class="font-bold">端到端加密保护说明：</span>
        保险箱密码与敏感密文在移动客户端经过 AES 本地加密后再存储，服务端与管理控制台仅可查看条目元数据（标题、分类、账号标识、所属人），无法解密任何密码原文，保障隐私绝对安全。
      </div>
    </div>

    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <!-- 统一单行工具栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="flex flex-wrap items-center gap-2.5">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-48"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-input
            v-model="query.keyword"
            placeholder="搜索保险箱条目名称..."
            clearable
            class="w-64"
            @keyup.enter="onSearch"
          />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="onReset">重置</el-button>
        </div>

        <div class="flex items-center gap-2">
          <el-button
            v-if="selectedRows.length > 0"
            type="danger"
            plain
            @click="handleBatchDelete"
          >
            批量删除 ({{ selectedRows.length }})
          </el-button>
        </div>
      </div>

      <el-table
        :data="rows"
        v-loading="loading"
        border
        stripe
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="48" align="center" />
        <el-table-column prop="title" label="条目名称" min-width="150">
          <template #default="{ row }">
            <span class="font-semibold text-slate-800">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column label="分类" width="120">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ categoryLabels[row.category] || row.category }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="username" label="关联账号 / 账户名" min-width="140" />
        <el-table-column prop="creatorName" label="所有者 / 创建人" width="120" />
        <el-table-column prop="familyName" label="所属家庭" width="140" />
        <el-table-column label="密文安全" width="110">
          <template #default>
            <span class="text-xs text-slate-400">•••••••• (加密)</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          :page-size="query.size"
          :current-page="query.page"
          @size-change="(sz: number) => { query.size = sz; query.page = 1; load() }"
          @current-change="onPage"
        />
      </div>
    </el-card>
  </div>
</template>
