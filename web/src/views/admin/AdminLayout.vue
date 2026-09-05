<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'

const route = useRoute()
const router = useRouter()
const auth = useAdminAuthStore()

const menus = [
  { path: '/', label: '仪表盘', icon: '📊' },
  { path: '/users', label: '用户管理', icon: '👥' },
  { path: '/accounting', label: '记账管理', icon: '💰' },
  { path: '/events', label: '事件管理', icon: '🎉' },
  { path: '/notes', label: '笔记管理', icon: '📒' },
  { path: '/purchases', label: '采购管理', icon: '🛒' },
  { path: '/dates', label: '日期管理', icon: '📅' },
  { path: '/messages', label: '留言板', icon: '💬' },
  { path: '/assets', label: '资产管理', icon: '🏠' },
  { path: '/files', label: '证件库', icon: '📁' },
  { path: '/biographies', label: '人生传记', icon: '📖' },
  { path: '/rewards', label: '积分管理', icon: '⭐' },
  { path: '/vehicles', label: '车辆管理', icon: '🚗' },
  { path: '/health', label: '健康管理', icon: '❤️' },
  { path: '/secrets', label: '保险箱', icon: '🔐' },
  { path: '/entities', label: '实体管理', icon: '🏷️' },
  { path: '/todos', label: '待办管理', icon: '📋' },
  { path: '/families', label: '家庭管理', icon: '👨‍👩‍👧‍👦' },
  { path: '/llm', label: '大模型配置', icon: '🤖' },
  { path: '/data-transfer', label: '数据导入导出', icon: '⇄' },
  { path: '/push', label: '消息推送', icon: '📣' },
]

const activePath = computed(() => route.path)

function go(path: string) {
  router.push(path)
}

async function handleLogout() {
  await ElMessageBox.confirm('确定退出登录吗？', '提示', { type: 'warning' })
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <div class="flex h-screen bg-slate-100">
    <aside class="w-52 bg-slate-800 text-slate-200 flex flex-col shrink-0">
      <div class="h-14 flex items-center justify-center font-bold text-white border-b border-slate-700">觅途家 · 管理后台</div>
      <nav class="flex-1 overflow-y-auto py-2">
        <div
          v-for="m in menus"
          :key="m.path"
          class="px-4 py-2.5 cursor-pointer text-sm flex items-center gap-2 transition"
          :class="activePath === m.path ? 'bg-slate-700 text-white' : 'hover:bg-slate-700/50'"
          @click="go(m.path)"
        >
          <span>{{ m.icon }}</span>
          <span>{{ m.label }}</span>
        </div>
      </nav>
    </aside>

    <div class="flex-1 flex flex-col min-w-0">
      <header class="h-14 bg-white border-b flex items-center justify-between px-4">
        <span class="text-sm text-slate-500">{{ route.meta.title || '管理后台' }}</span>
        <div class="flex items-center gap-3">
          <span class="text-sm text-slate-600">{{ auth.admin?.nickname || auth.admin?.username }}</span>
          <el-button size="small" @click="handleLogout">退出</el-button>
        </div>
      </header>
      <main class="flex-1 overflow-auto p-4">
        <router-view />
      </main>
    </div>
  </div>
</template>
