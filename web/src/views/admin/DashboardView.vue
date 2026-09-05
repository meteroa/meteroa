<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAdminAuthStore } from '@/stores/adminAuth'
import * as adminApi from '@/api/admin'

const auth = useAdminAuthStore()
const userTotal = ref(0)

onMounted(async () => {
  const res = await adminApi.getUsers({ page: 1, size: 1 })
  if (res.code === 200) userTotal.value = res.data?.total || 0
})
</script>

<template>
  <div>
    <el-card class="mb-4">
      <div class="text-lg font-semibold">欢迎，{{ auth.admin?.nickname || auth.admin?.username }}</div>
      <div class="text-sm text-slate-500 mt-1">觅途家家庭数据管理后台 · 系统运行中</div>
    </el-card>
    <div class="grid grid-cols-3 gap-4">
      <el-card>
        <div class="text-slate-400 text-sm">注册用户</div>
        <div class="text-3xl font-bold mt-2">{{ userTotal }}</div>
      </el-card>
      <el-card>
        <div class="text-slate-400 text-sm">更多统计</div>
        <div class="text-sm mt-4 text-slate-400">统计模块开发中</div>
      </el-card>
      <el-card>
        <div class="text-slate-400 text-sm">消息推送</div>
        <div class="text-sm mt-4 text-slate-400">推送模块开发中</div>
      </el-card>
    </div>
  </div>
</template>
