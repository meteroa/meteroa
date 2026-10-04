<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as adminApi from '@/api/admin'

const rows = ref<adminApi.AdminInboxRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, size: 20 })

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getAdminInbox({ ...query })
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

function onPage(p: number) {
  query.page = p
  load()
}

const dialogVisible = ref(false)
const replying = ref(false)
const current = ref<adminApi.AdminInboxRow | null>(null)
const replyText = ref('')

function openReply(row: adminApi.AdminInboxRow) {
  current.value = row
  replyText.value = ''
  dialogVisible.value = true
}

async function submitReply() {
  if (!current.value) return
  const text = replyText.value.trim()
  if (!text) {
    ElMessage.warning('请输入回复内容')
    return
  }
  replying.value = true
  try {
    const res = await adminApi.replyInboxMessage(current.value.id, text)
    if (res.code === 200) {
      ElMessage.success('已回复，用户将在 APP「私信」中收到')
      dialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '回复失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    replying.value = false
  }
}

function fmt(t: string) {
  return t ? t.replace('T', ' ').slice(0, 19) : ''
}

onMounted(load)
</script>

<template>
  <div>
    <el-card>
      <div class="flex items-center justify-between mb-4">
        <div class="text-base font-semibold">成员发给管理员的私信</div>
        <el-button @click="load">刷新</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="senderName" label="发送人" width="110" />
        <el-table-column prop="senderPhone" label="手机号" width="130" />
        <el-table-column prop="familyName" label="家庭" width="120" />
        <el-table-column prop="content" label="内容" min-width="240" show-overflow-tooltip />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.isRead === 1 ? 'info' : 'warning'">{{ row.isRead === 1 ? '已处理' : '待回复' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="时间" min-width="160">
          <template #default="{ row }">{{ fmt(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openReply(row)">回复</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="flex justify-end mt-4">
        <el-pagination layout="total, prev, pager, next" :total="total" :page-size="query.size" :current-page="query.page" @current-change="onPage" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" title="回复私信" width="480">
      <div v-if="current" class="mb-3 text-sm text-slate-500">
        <div>发送人：{{ current.senderName }}（{{ current.senderPhone }}）</div>
        <div class="mt-1">原文：{{ current.content }}</div>
      </div>
      <el-input v-model="replyText" type="textarea" :rows="4" placeholder="输入回复内容" />
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="replying" @click="submitReply">发送回复</el-button>
      </template>
    </el-dialog>
  </div>
</template>
