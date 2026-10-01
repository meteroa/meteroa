<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as adminApi from '@/api/admin'

const families = ref<adminApi.AdminFamilyRow[]>([])
const users = ref<adminApi.AdminUserRow[]>([])
const sending = ref(false)

const form = reactive({ target: 'all', familyId: undefined as number | undefined, userId: undefined as number | undefined, title: '', content: '' })

const history = ref<adminApi.AdminNotification[]>([])
const histTotal = ref(0)
const histLoading = ref(false)

async function loadFamilies() {
  try {
    const res = await adminApi.getFamilies({ page: 1, size: 200 })
    if (res.code === 200) families.value = res.data?.items || []
  } catch { /* ignore */ }
}
async function loadUsers() {
  try {
    const res = await adminApi.getUsers({ page: 1, size: 200 })
    if (res.code === 200) users.value = res.data?.items || []
  } catch { /* ignore */ }
}

async function loadHistory(page = 1) {
  histLoading.value = true
  try {
    const res = await adminApi.getNotifications({ page, size: 20 })
    if (res.code === 200) {
      history.value = res.data?.items || []
      histTotal.value = res.data?.total || 0
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    histLoading.value = false
  }
}

async function send() {
  if (!form.title.trim()) {
    ElMessage.warning('请输入消息标题')
    return
  }
  if (form.target === 'family' && !form.familyId) {
    ElMessage.warning('请选择目标家庭')
    return
  }
  if (form.target === 'user' && !form.userId) {
    ElMessage.warning('请选择目标用户')
    return
  }
  sending.value = true
  try {
    const res = await adminApi.sendNotification({ ...form } as any)
    if (res.code === 200) {
      ElMessage.success(`已推送 ${res.data?.count || 0} 条`)
      form.title = ''
      form.content = ''
      loadHistory(1)
    } else {
      ElMessage.error(res.msg || '推送失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    sending.value = false
  }
}

function onHistoryPage(p: number) {
  loadHistory(p)
}

onMounted(() => {
  loadFamilies()
  loadUsers()
  loadHistory(1)
})
</script>

<template>
  <div>
    <el-card class="mb-4">
      <div class="text-base font-semibold mb-4">发送推送消息</div>
      <el-form label-width="90px" class="max-w-2xl">
        <el-form-item label="推送对象">
          <el-radio-group v-model="form.target">
            <el-radio value="all">全部用户</el-radio>
            <el-radio value="family">指定家庭</el-radio>
            <el-radio value="user">指定用户</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.target === 'family'" label="家庭">
          <el-select v-model="form.familyId" placeholder="选择家庭" class="w-64">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.target === 'user'" label="用户">
          <el-select v-model="form.userId" placeholder="选择用户" class="w-64" filterable>
            <el-option v-for="u in users" :key="u.id" :label="`${u.nickname}（${u.phone}）`" :value="u.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题"><el-input v-model="form.title" placeholder="如：系统维护通知" /></el-form-item>
        <el-form-item label="内容"><el-input v-model="form.content" type="textarea" :rows="3" placeholder="推送内容" /></el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="sending" @click="send">推送</el-button>
        </el-form-item>
      </el-form>
      <div class="text-xs text-slate-400">已关闭「消息推送」的用户不会被投递（响应中的 skipped 为其数量）。APP 首页每 30 秒轮询一次，收到新消息会更新「我的」角标并在系统消息页展示发送人、时间与全文。</div>
    </el-card>

    <el-card>
      <div class="text-base font-semibold mb-4">推送记录</div>
      <el-table :data="history" v-loading="histLoading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="title" label="标题" min-width="140" />
        <el-table-column prop="userNickname" label="接收人" width="110" />
        <el-table-column prop="content" label="内容" min-width="180" show-overflow-tooltip />
        <el-table-column label="已读" width="80">
          <template #default="{ row }">
            <el-tag :type="row.isRead === 1 ? 'info' : 'warning'">{{ row.isRead === 1 ? '已读' : '未读' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="时间" min-width="160">
          <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
        </el-table-column>
      </el-table>
      <div class="flex justify-end mt-4">
        <el-pagination layout="total, prev, pager, next" :total="histTotal" :page-size="20" @current-change="onHistoryPage" />
      </div>
    </el-card>
  </div>
</template>
