<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'
import BrandLogo from '@/components/BrandLogo.vue'

const route = useRoute()
const router = useRouter()
const auth = useAdminAuthStore()

interface MenuItem {
  path: string
  label: string
  icon: string
}

interface MenuGroup {
  title: string
  items: MenuItem[]
}

const menuGroups: MenuGroup[] = [
  {
    title: '数据概览',
    items: [
      { path: '/', label: '仪表盘', icon: '📊' },
    ],
  },
  {
    title: '家庭与成员',
    items: [
      { path: '/users', label: '用户管理', icon: '👥' },
      { path: '/families', label: '家庭管理', icon: '👨‍👩‍👧‍👦' },
      { path: '/entities', label: '实体管理', icon: '🏷️' },
    ],
  },
  {
    title: '日常协同',
    items: [
      { path: '/accounting', label: '记账管理', icon: '💰' },
      { path: '/gift-ledger', label: '人情礼薄', icon: '🧧' },
      { path: '/receipts', label: '智惠采买', icon: '🧾' },
      { path: '/kitchen', label: '灵感厨房', icon: '🍳' },
      { path: '/todos', label: '待办管理', icon: '📋' },
      { path: '/events', label: '事件管理', icon: '🎉' },
      { path: '/notes', label: '笔记管理', icon: '📒' },
      { path: '/purchases', label: '采购管理', icon: '🛒' },
      { path: '/dates', label: '日期管理', icon: '📅' },
      { path: '/messages', label: '留言板', icon: '💬' },
      { path: '/inbox', label: '私信收件箱', icon: '📨' },
    ],
  },
  {
    title: '资产与车辆',
    items: [
      { path: '/vehicles', label: '车辆管理', icon: '🚗' },
      { path: '/assets', label: '资产管理', icon: '🏠' },
      { path: '/files', label: '证件库', icon: '📁' },
      { path: '/secrets', label: '保险箱', icon: '🔐' },
    ],
  },
  {
    title: '健康与成长',
    items: [
      { path: '/health', label: '健康管理', icon: '❤️' },
      { path: '/rewards', label: '积分管理', icon: '⭐' },
      { path: '/biographies', label: '人生传记', icon: '📖' },
    ],
  },
  {
    title: '系统与工具',
    items: [
      { path: '/logs', label: '操作日志', icon: '📜' },
      { path: '/llm', label: '大模型配置', icon: '🤖' },
      { path: '/vector', label: '向量数据库', icon: '⚡' },
      { path: '/data-transfer', label: '数据导入导出', icon: '⇄' },
      { path: '/push', label: '消息推送', icon: '📣' },
    ],
  },
]

const activePath = computed(() => route.path)
const currentGroup = computed(() => {
  for (const g of menuGroups) {
    if (g.items.some(i => i.path === route.path)) return g.title
  }
  return '管理后台'
})

const isCollapsed = ref(false)
const refreshKey = ref(0)

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value
}

function refreshPage() {
  refreshKey.value++
  ElMessage.success('页面已刷新')
}

function go(path: string) {
  router.push(path)
}

async function handleLogout() {
  await ElMessageBox.confirm('确定退出登录管理员账号吗？', '安全退出', {
    type: 'warning',
    confirmButtonText: '确定退出',
    cancelButtonText: '取消',
  })
  auth.logout()
  router.push('/login')
  ElMessage.info('已安全退出')
}
</script>

<template>
  <div class="flex h-screen bg-[#f8fafc] text-slate-800 font-sans antialiased overflow-hidden">
    <!-- 侧边栏 -->
    <aside
      class="bg-white text-slate-700 flex flex-col shrink-0 transition-all duration-300 select-none z-20 border-r border-slate-200/80 shadow-xs"
      :class="isCollapsed ? 'w-16' : 'w-60'"
    >
      <!-- Logo 品牌区 -->
      <div class="h-16 flex items-center px-4 border-b border-slate-100 bg-white justify-between">
        <div class="flex items-center gap-2.5 overflow-hidden">
          <BrandLogo :size="32" />
          <div v-show="!isCollapsed" class="whitespace-nowrap transition-opacity duration-200">
            <span class="font-bold text-slate-800 tracking-wide text-sm">觅途家</span>
            <span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 font-semibold border border-emerald-200/60">ADMIN</span>
          </div>
        </div>
      </div>

      <!-- 菜单导航区 -->
      <nav class="flex-1 overflow-y-auto py-3 px-2.5 space-y-4 custom-scrollbar">
        <div v-for="(group, gIdx) in menuGroups" :key="gIdx" class="space-y-1">
          <!-- 分组标题（折叠时不显示文本） -->
          <div
            v-show="!isCollapsed"
            class="px-3 py-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase"
          >
            {{ group.title }}
          </div>
          <div v-show="isCollapsed" class="h-px bg-slate-100 my-1 mx-2" />

          <!-- 分组菜单项 -->
          <div
            v-for="item in group.items"
            :key="item.path"
            :title="isCollapsed ? item.label : ''"
            class="group relative flex items-center gap-2.5 px-3 py-2 rounded-xl cursor-pointer text-xs font-medium transition-all duration-150"
            :class="activePath === item.path
              ? 'bg-gradient-to-r from-[#07c160] to-[#059669] text-white font-semibold shadow-sm shadow-emerald-500/25'
              : 'text-slate-600 hover:text-[#07c160] hover:bg-emerald-50/70'"
            @click="go(item.path)"
          >
            <span class="text-sm shrink-0 transition-transform duration-150 group-hover:scale-110">{{ item.icon }}</span>
            <span v-show="!isCollapsed" class="whitespace-nowrap truncate">{{ item.label }}</span>
            <!-- Active 小指示圆点 -->
            <span
              v-if="activePath === item.path && !isCollapsed"
              class="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse"
            />
          </div>
        </div>
      </nav>

      <!-- 底部折叠切换 -->
      <div class="p-2 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
        <button
          class="w-full py-1.5 px-2 rounded-lg flex items-center justify-center gap-2 text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
          @click="toggleCollapse"
        >
          <span>{{ isCollapsed ? '👉' : '👈' }}</span>
          <span v-show="!isCollapsed" class="font-medium">收起侧栏</span>
        </button>
      </div>
    </aside>

    <!-- 右侧主体内容区 -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- 现代化 Header 顶栏 -->
      <header class="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between shrink-0 shadow-sm z-10">
        <!-- 面包屑与当前位置 -->
        <div class="flex items-center gap-3">
          <div class="flex items-center text-xs text-slate-400 space-x-1.5">
            <span>管理后台</span>
            <span>/</span>
            <span class="text-slate-500 font-medium">{{ currentGroup }}</span>
            <span>/</span>
            <span class="text-[#07c160] font-semibold">{{ route.meta.title || '当前页' }}</span>
          </div>
        </div>

        <!-- 顶部操作区 -->
        <div class="flex items-center gap-3.5">
          <!-- 系统状态指示灯 -->
          <div class="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium border border-emerald-200/60">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>服务正常运行</span>
          </div>

          <!-- 刷新按钮 -->
          <button
            title="刷新当前数据"
            class="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition border border-slate-200/60"
            @click="refreshPage"
          >
            🔄
          </button>

          <!-- 管理员信息与操作 -->
          <div class="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-[#07c160] to-emerald-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">
              {{ (auth.admin?.nickname || auth.admin?.username || 'A').slice(0, 1).toUpperCase() }}
            </div>
            <div class="hidden md:flex flex-col text-left leading-tight">
              <span class="text-xs font-semibold text-slate-800">{{ auth.admin?.nickname || auth.admin?.username }}</span>
              <span class="text-[10px] text-slate-400">系统管理员</span>
            </div>
            <el-button size="small" type="danger" plain class="ml-2" @click="handleLogout">
              退出
            </el-button>
          </div>
        </div>
      </header>

      <!-- 页面核心区域 -->
      <main class="flex-1 overflow-auto p-5 bg-[#f8fafc] custom-scrollbar">
        <div class="max-w-7xl mx-auto">
          <router-view :key="refreshKey" />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.3);
  border-radius: 9999px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(148, 163, 184, 0.5);
}
</style>
