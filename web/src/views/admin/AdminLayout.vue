<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'
import BrandLogo from '@/components/BrandLogo.vue'
import MtIcon from '@/components/MtIcon.vue'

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
      { path: '/', label: '仪表盘', icon: 'dashboard' },
    ],
  },
  {
    title: '家庭与成员',
    items: [
      { path: '/users', label: '用户管理', icon: 'users' },
      { path: '/families', label: '家庭管理', icon: 'home' },
      { path: '/entities', label: '实体管理', icon: 'tag' },
    ],
  },
  {
    title: '日常协同',
    items: [
      { path: '/accounting', label: '记账管理', icon: 'wallet' },
      { path: '/gift-ledger', label: '人情礼薄', icon: 'gift' },
      { path: '/receipts', label: '智惠采买', icon: 'receipt' },
      { path: '/kitchen', label: '灵感厨房', icon: 'kitchen' },
      { path: '/todos', label: '待办管理', icon: 'checkSquare' },
      { path: '/events', label: '事件管理', icon: 'calendar' },
      { path: '/notes', label: '笔记管理', icon: 'note' },
      { path: '/purchases', label: '采购管理', icon: 'cart' },
      { path: '/dates', label: '日期管理', icon: 'clock' },
      { path: '/messages', label: '留言板', icon: 'message' },
      { path: '/inbox', label: '私信收件箱', icon: 'inbox' },
    ],
  },
  {
    title: '资产与车辆',
    items: [
      { path: '/vehicles', label: '车辆管理', icon: 'car' },
      { path: '/assets', label: '资产管理', icon: 'layers' },
      { path: '/files', label: '证件库', icon: 'folder' },
      { path: '/secrets', label: '保险箱', icon: 'lock' },
    ],
  },
  {
    title: '健康与成长',
    items: [
      { path: '/health', label: '健康管理', icon: 'heart' },
      { path: '/rewards', label: '积分管理', icon: 'star' },
      { path: '/biographies', label: '人生传记', icon: 'book' },
    ],
  },
  {
    title: '系统与工具',
    items: [
      { path: '/logs', label: '操作日志', icon: 'terminal' },
      { path: '/llm', label: '大模型配置', icon: 'sparkle' },
      { path: '/vector', label: '向量数据库', icon: 'bolt' },
      { path: '/data-transfer', label: '数据导入导出', icon: 'transfer' },
      { path: '/push', label: '消息推送', icon: 'bell' },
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
const isRefreshing = ref(false)
const isDark = ref(
  typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
)

function toggleTheme() {
  const next = isDark.value ? 'light' : 'dark'
  isDark.value = next === 'dark'
  document.documentElement.setAttribute('data-theme', next)
  document.documentElement.style.colorScheme = next
  try {
    localStorage.setItem('meteroa_theme', next)
  } catch {
    /* ignore storage errors */
  }
  window.dispatchEvent(new CustomEvent('meteroa-theme-change', { detail: { theme: next } }))
}

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value
}

function refreshPage() {
  isRefreshing.value = true
  refreshKey.value++
  ElMessage.success('页面数据已刷新')
  setTimeout(() => {
    isRefreshing.value = false
  }, 500)
}

function go(path: string) {
  router.push(path)
}

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确定退出登录管理员账号吗？', '安全退出', {
      type: 'warning',
      confirmButtonText: '确定退出',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  auth.logout()
  router.push('/login')
  ElMessage.info('已安全退出')
}
</script>

<template>
  <div class="admin-layout flex h-screen overflow-hidden antialiased">
    <!-- 侧边栏（森屿玉绿 × 暖雾纯白质感，保留 6 大分组可折叠布局） -->
    <aside
      class="admin-sidebar flex flex-col shrink-0 select-none z-20"
      :class="isCollapsed ? 'w-[74px]' : 'w-[248px]'"
    >
      <!-- Logo 品牌区 -->
      <div
        class="h-16 flex items-center border-b px-4 shrink-0"
        :class="isCollapsed ? 'justify-center px-2' : 'justify-between'"
        style="border-color: var(--mt-border-subtle);"
      >
        <div class="flex items-center gap-3 overflow-hidden">
          <div class="brand-badge-wrap">
            <BrandLogo :size="34" />
          </div>
          <div v-show="!isCollapsed" class="whitespace-nowrap min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="font-bold tracking-tight text-[15px]" style="color: var(--mt-text-primary);">觅途家</span>
              <span class="admin-pill">ADMIN</span>
            </div>
            <div class="text-[11px] leading-tight mt-0.5" style="color: var(--mt-text-tertiary);">Meteroa 控制中心</div>
          </div>
        </div>
      </div>

      <!-- 菜单导航区 -->
      <nav class="flex-1 overflow-y-auto py-3 px-2.5 space-y-4 custom-scrollbar">
        <div v-for="(group, gIdx) in menuGroups" :key="gIdx" class="space-y-0.5">
          <div
            v-show="!isCollapsed"
            class="px-3 pb-1.5 pt-0.5 text-[11px] font-semibold tracking-wider uppercase"
            style="color: var(--mt-text-tertiary);"
          >
            {{ group.title }}
          </div>
          <div
            v-show="isCollapsed && gIdx > 0"
            class="h-px my-2 mx-2.5"
            style="background: var(--mt-border-subtle);"
          />

          <button
            v-for="item in group.items"
            :key="item.path"
            type="button"
            :title="isCollapsed ? item.label : ''"
            class="nav-item mt-pressable w-full"
            :class="[
              activePath === item.path ? 'is-active' : '',
              isCollapsed ? 'justify-center px-0' : 'px-3'
            ]"
            @click="go(item.path)"
          >
            <MtIcon
              :name="item.icon"
              :size="18"
              class="nav-item-icon shrink-0"
            />
            <span v-show="!isCollapsed" class="whitespace-nowrap truncate">{{ item.label }}</span>
            <span
              v-if="activePath === item.path && !isCollapsed"
              class="nav-active-dot ml-auto"
            />
          </button>
        </div>
      </nav>

      <!-- 底部折叠切换 -->
      <div class="p-2.5 border-t" style="border-color: var(--mt-border-subtle); background: var(--mt-bg-surface-hover);">
        <button
          type="button"
          class="collapse-btn mt-pressable w-full py-2 px-2.5 rounded-[10px] flex items-center justify-center gap-2 text-xs font-medium"
          :aria-label="isCollapsed ? '展开侧边栏' : '收起侧边栏'"
          :aria-expanded="!isCollapsed"
          @click="toggleCollapse"
        >
          <MtIcon :name="isCollapsed ? 'arrowRight' : 'sidebar'" :size="16" />
          <span v-show="!isCollapsed">收起侧边栏</span>
        </button>
      </div>
    </aside>

    <!-- 右侧主体内容区 -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- 微透毛玻璃 Header 顶栏 -->
      <header class="admin-topbar h-16 px-6 flex items-center justify-between shrink-0 z-10">
        <!-- 左侧：快捷折叠 + 面包屑 -->
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            title="切换侧边栏"
            aria-label="切换侧边栏"
            :aria-expanded="!isCollapsed"
            class="topbar-icon-btn mt-pressable"
            @click="toggleCollapse"
          >
            <MtIcon name="sidebar" :size="17" />
          </button>
          <div class="flex items-center text-[13px] space-x-2 truncate" style="color: var(--mt-text-tertiary);">
            <span class="hidden sm:inline">管理后台</span>
            <span class="hidden sm:inline opacity-50">/</span>
            <span class="font-medium" style="color: var(--mt-text-secondary);">{{ currentGroup }}</span>
            <span class="opacity-50">/</span>
            <span class="font-semibold truncate" style="color: var(--mt-jade-700);">{{ route.meta.title || '当前页' }}</span>
          </div>
        </div>

        <!-- 顶部操作区 -->
        <div class="flex items-center gap-3">
          <!-- 实时运行状态胶囊 -->
          <div class="status-pill hidden sm:inline-flex">
            <span class="status-dot" />
            <span>服务正常运行</span>
          </div>

          <!-- 深浅主题切换 -->
          <button
            type="button"
            :title="isDark ? '切换到浅色主题' : '切换到深色主题'"
            :aria-label="isDark ? '切换到浅色主题' : '切换到深色主题'"
            class="topbar-icon-btn mt-pressable"
            @click="toggleTheme"
          >
            <MtIcon :name="isDark ? 'sun' : 'moon'" :size="16" />
          </button>

          <!-- 刷新按钮 -->
          <button
            type="button"
            title="刷新当前数据"
            aria-label="刷新当前数据"
            class="topbar-icon-btn mt-pressable"
            @click="refreshPage"
          >
            <MtIcon name="refresh" :size="16" :class="{ 'spin-once': isRefreshing }" />
          </button>

          <!-- 管理员信息与退出 -->
          <div class="flex items-center gap-2.5 pl-3 border-l" style="border-color: var(--mt-border-default);">
            <div class="admin-avatar">
              {{ (auth.admin?.nickname || auth.admin?.username || 'A').slice(0, 1).toUpperCase() }}
            </div>
            <div class="hidden md:flex flex-col text-left leading-tight">
              <span class="text-[13px] font-semibold" style="color: var(--mt-text-primary);">{{ auth.admin?.nickname || auth.admin?.username }}</span>
              <span class="text-[11px]" style="color: var(--mt-text-tertiary);">系统管理员</span>
            </div>
            <button
              type="button"
              class="logout-chip mt-pressable ml-1"
              @click="handleLogout"
            >
              <MtIcon name="logout" :size="15" />
              <span class="hidden sm:inline">退出</span>
            </button>
          </div>
        </div>
      </header>

      <!-- 页面核心区域（含路由过渡动画） -->
      <main class="flex-1 overflow-auto p-6 custom-scrollbar" style="background: var(--mt-bg-canvas);">
        <div class="max-w-[1440px] mx-auto">
          <router-view v-slot="{ Component }">
            <Transition name="mt-page" mode="out-in">
              <component :is="Component" :key="`${route.fullPath}-${refreshKey}`" />
            </Transition>
          </router-view>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-layout {
  background: var(--mt-bg-canvas);
  color: var(--mt-text-primary);
}

.admin-sidebar {
  background: var(--mt-bg-surface);
  border-right: 1px solid var(--mt-border-default);
  box-shadow: 2px 0 12px -4px rgba(16, 30, 24, 0.04);
  transition: width 260ms var(--mt-ease-in-out);
}

.admin-pill {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  padding: 1px 6px;
  border-radius: var(--mt-radius-full);
  background: var(--mt-jade-50);
  color: var(--mt-jade-700);
  border: 1px solid var(--mt-brand-border);
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 38px;
  border-radius: var(--mt-radius-sm);
  font-size: 13px;
  font-weight: 500;
  color: var(--mt-text-secondary);
  cursor: pointer;
  border: 1px solid transparent;
  background: transparent;
}

.nav-item::before {
  content: "";
  position: absolute;
  left: 0;
  top: 50%;
  width: 3px;
  height: 18px;
  border-radius: 0 4px 4px 0;
  background: var(--mt-brand-primary);
  transform: translateY(-50%) scaleY(0);
  opacity: 0;
  transition: transform 220ms var(--mt-ease-out), opacity 180ms ease;
}

.nav-item:hover:not(.is-active) {
  background: var(--mt-bg-surface-hover);
  color: var(--mt-text-primary);
}

.nav-item:hover .nav-item-icon {
  transform: scale(1.08);
}

.nav-item-icon {
  transition: transform 180ms var(--mt-ease-out);
}

.nav-item.is-active {
  background: var(--mt-jade-50);
  border-color: var(--mt-brand-border);
  color: var(--mt-jade-700);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(5, 150, 105, 0.08);
}

.nav-item.is-active::before {
  transform: translateY(-50%) scaleY(1);
  opacity: 1;
}

.nav-active-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--mt-jade-500);
  animation: mt-pulse-dot 2.2s ease-in-out infinite;
}

.collapse-btn {
  color: var(--mt-text-secondary);
  border: 1px solid var(--mt-border-subtle);
  background: var(--mt-bg-surface);
  box-shadow: var(--mt-shadow-xs);
  cursor: pointer;
}
.collapse-btn:hover {
  color: var(--mt-jade-700);
  border-color: var(--mt-brand-border);
  background: var(--mt-jade-50);
}

.admin-topbar {
  background: var(--mt-bg-surface-glass);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--mt-border-subtle);
  box-shadow: 0 1px 3px rgba(16, 30, 24, 0.03);
}

.topbar-icon-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--mt-radius-sm);
  border: 1px solid var(--mt-border-default);
  background: var(--mt-bg-surface);
  color: var(--mt-text-secondary);
  box-shadow: var(--mt-shadow-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.topbar-icon-btn:hover {
  color: var(--mt-jade-700);
  border-color: var(--mt-brand-border);
  background: var(--mt-jade-50);
}

.status-pill {
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: var(--mt-radius-full);
  background: var(--mt-jade-50);
  border: 1px solid var(--mt-brand-border);
  color: var(--mt-jade-800);
  font-size: 12px;
  font-weight: 600;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--mt-jade-500);
  animation: mt-pulse-dot 2.2s ease-in-out infinite;
}

.admin-avatar {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(145deg, var(--mt-jade-500), var(--mt-jade-700));
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  box-shadow: var(--mt-shadow-brand);
}

.logout-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  border-radius: var(--mt-radius-sm);
  font-size: 12.5px;
  font-weight: 600;
  background: var(--mt-expense-soft);
  color: var(--mt-expense-text);
  border: 1px solid rgba(229, 72, 77, 0.18);
  cursor: pointer;
}
.logout-chip:hover {
  background: #e5484d;
  color: #ffffff;
  border-color: #e5484d;
}

.spin-once {
  animation: mt-spin 500ms var(--mt-ease-out);
}

.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(20, 33, 28, 0.14);
  border-radius: 9999px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(20, 33, 28, 0.28);
}
</style>
