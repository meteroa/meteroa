<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useAdminAuthStore } from '@/stores/adminAuth'
import * as adminApi from '@/api/admin'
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

// 修改管理员密码对话框状态
const pwdDialogVisible = ref(false)
const pwdSubmitting = ref(false)
const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

function openChangePassword() {
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
  pwdDialogVisible.value = true
}

async function submitChangePassword() {
  if (!pwdForm.oldPassword || !pwdForm.newPassword) {
    ElMessage.warning('请填写当前密码与新密码')
    return
  }
  if (pwdForm.newPassword.length < 6 || pwdForm.newPassword.length > 64) {
    ElMessage.warning('新密码长度需为 6 到 64 位')
    return
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    ElMessage.warning('两次输入的新密码不一致')
    return
  }
  if (pwdForm.oldPassword === pwdForm.newPassword) {
    ElMessage.warning('新密码不能与当前密码相同')
    return
  }

  pwdSubmitting.value = true
  try {
    const res = await adminApi.changeAdminPassword({
      oldPassword: pwdForm.oldPassword,
      newPassword: pwdForm.newPassword,
    })
    if (res.code === 200) {
      pwdDialogVisible.value = false
      ElMessage.success('管理员密码已更新，请使用新密码重新登录')
      auth.logout()
      router.push('/login')
    } else {
      ElMessage.error(res.msg || '密码修改失败')
    }
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.msg || err?.message || '修改失败，请检查原密码')
  } finally {
    pwdSubmitting.value = false
  }
}

function handleAccountCommand(command: string) {
  if (command === 'password') {
    openChangePassword()
  } else if (command === 'logout') {
    handleLogout()
  }
}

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
  setTimeout(() => {
    isRefreshing.value = false
  }, 420)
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
    <!-- 侧边栏（克制线框 + 玉绿激活态，可折叠） -->
    <aside
      class="admin-sidebar flex flex-col shrink-0 select-none z-20"
      :class="isCollapsed ? 'w-[72px]' : 'w-[240px]'"
    >
      <!-- Logo 品牌区 -->
      <div
        class="h-16 flex items-center border-b px-4 shrink-0"
        :class="isCollapsed ? 'justify-center px-2' : 'justify-between'"
        style="border-color: var(--mt-border-subtle);"
      >
        <button
          type="button"
          class="brand-home-btn flex items-center gap-3 overflow-hidden text-left"
          aria-label="返回管理后台首页"
          @click="go('/')"
        >
          <BrandLogo :size="32" />
          <div v-show="!isCollapsed" class="whitespace-nowrap min-w-0">
            <div class="flex items-center gap-2">
              <span class="font-bold text-[15px]" style="color: var(--mt-text-primary);">觅途家</span>
              <span class="admin-pill">控制台</span>
            </div>
            <div class="text-[12px] leading-tight mt-0.5" style="color: var(--mt-text-tertiary);">Meteroa 管理端</div>
          </div>
        </button>
      </div>

      <!-- 菜单导航区 -->
      <nav class="flex-1 overflow-y-auto py-3 px-2 space-y-4 custom-scrollbar" aria-label="后台导航">
        <div v-for="(group, gIdx) in menuGroups" :key="gIdx" class="space-y-1">
          <div
            v-show="!isCollapsed"
            class="px-3 pb-1 pt-1 text-[12px] font-medium"
            style="color: var(--mt-text-tertiary);"
          >
            {{ group.title }}
          </div>
          <div
            v-show="isCollapsed && gIdx > 0"
            class="h-px my-2 mx-3"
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
            <MtIcon :name="item.icon" :size="17" class="shrink-0" />
            <span v-show="!isCollapsed" class="whitespace-nowrap truncate">{{ item.label }}</span>
          </button>
        </div>
      </nav>

      <!-- 底部折叠切换 -->
      <div class="p-3 border-t" style="border-color: var(--mt-border-subtle);">
        <button
          type="button"
          class="collapse-btn mt-pressable w-full py-2 px-3 rounded-[8px] flex items-center justify-center gap-2 text-[12.5px] font-medium"
          :aria-label="isCollapsed ? '展开侧边栏' : '收起侧边栏'"
          :aria-expanded="!isCollapsed"
          @click="toggleCollapse"
        >
          <MtIcon :name="isCollapsed ? 'arrowRight' : 'sidebar'" :size="15" />
          <span v-show="!isCollapsed" class="whitespace-nowrap">收起侧边栏</span>
        </button>
      </div>
    </aside>

    <!-- 右侧主体内容区 -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- 简洁单行顶栏 -->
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
            <MtIcon name="sidebar" :size="16" />
          </button>
          <div class="flex items-center text-[13px] gap-2 truncate" style="color: var(--mt-text-tertiary);">
            <span class="hidden sm:inline">{{ currentGroup }}</span>
            <span class="hidden sm:inline opacity-40">/</span>
            <span class="font-semibold truncate" style="color: var(--mt-text-primary);">{{ route.meta.title || '仪表盘' }}</span>
          </div>
        </div>

        <!-- 右侧：主题、刷新、管理员账户菜单（含修改密码与退出） -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            :title="isDark ? '切换到浅色主题' : '切换到深色主题'"
            :aria-label="isDark ? '切换到浅色主题' : '切换到深色主题'"
            class="topbar-icon-btn mt-pressable"
            @click="toggleTheme"
          >
            <MtIcon :name="isDark ? 'sun' : 'moon'" :size="16" />
          </button>

          <button
            type="button"
            title="刷新当前页面数据"
            aria-label="刷新当前页面数据"
            class="topbar-icon-btn mt-pressable"
            @click="refreshPage"
          >
            <MtIcon name="refresh" :size="16" :class="{ 'spin-once': isRefreshing }" />
          </button>

          <div class="h-5 w-px mx-1" style="background: var(--mt-border-default);" />

          <el-dropdown trigger="click" placement="bottom-end" @command="handleAccountCommand">
            <button type="button" class="account-trigger mt-pressable" aria-label="管理员账号菜单">
              <span class="admin-avatar">
                {{ (auth.admin?.nickname || auth.admin?.username || 'A').slice(0, 1).toUpperCase() }}
              </span>
              <span class="hidden md:inline text-[13px] font-medium whitespace-nowrap" style="color: var(--mt-text-primary);">
                {{ auth.admin?.nickname || auth.admin?.username || '管理员' }}
              </span>
              <MtIcon name="chevronDown" :size="14" class="account-chevron hidden md:inline-block" />
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="password">
                  <div class="flex items-center gap-2">
                    <MtIcon name="key" :size="15" />
                    <span>修改管理员密码</span>
                  </div>
                </el-dropdown-item>
                <el-dropdown-item divided command="logout">
                  <div class="flex items-center gap-2 dropdown-danger">
                    <MtIcon name="logout" :size="15" />
                    <span>退出登录</span>
                  </div>
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <!-- 页面核心区域 -->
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

    <!-- 修改管理员密码弹窗 -->
    <el-dialog
      v-model="pwdDialogVisible"
      title="修改管理员密码"
      width="440px"
      destroy-on-close
    >
      <el-form label-position="top" @keyup.enter="submitChangePassword">
        <el-form-item label="当前管理员账号">
          <el-input :model-value="auth.admin?.username || 'admin'" disabled />
        </el-form-item>
        <el-form-item label="当前密码" required>
          <el-input
            v-model="pwdForm.oldPassword"
            type="password"
            show-password
            autocomplete="current-password"
            placeholder="请输入当前登录密码"
          />
        </el-form-item>
        <el-form-item label="新密码" required>
          <el-input
            v-model="pwdForm.newPassword"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="至少 6 位，建议字母与数字组合"
          />
        </el-form-item>
        <el-form-item label="确认新密码" required>
          <el-input
            v-model="pwdForm.confirmPassword"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="请再次输入新密码"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="flex items-center justify-end gap-2">
          <el-button @click="pwdDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="pwdSubmitting" @click="submitChangePassword">
            确认修改
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.admin-layout {
  background: var(--mt-bg-canvas);
  color: var(--mt-text-primary);
}

.admin-sidebar {
  background: var(--mt-bg-surface);
  color: var(--mt-text-primary);
  border-right: 1px solid var(--mt-border-default);
}

.brand-home-btn {
  background: transparent;
  border: 0;
  padding: 0;
  cursor: pointer;
}

.admin-pill {
  font-size: 11px;
  font-weight: 500;
  padding: 0 8px;
  line-height: 20px;
  border-radius: var(--mt-radius-xs);
  background: var(--mt-jade-50);
  color: var(--mt-jade-700);
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  border-radius: var(--mt-radius-sm);
  font-size: 13px;
  font-weight: 500;
  color: var(--mt-text-secondary);
  cursor: pointer;
  border: 1px solid transparent;
  background: transparent;
  white-space: nowrap;
}

.nav-item::before {
  content: "";
  position: absolute;
  left: 0;
  top: 50%;
  width: 3px;
  height: 16px;
  border-radius: 0 4px 4px 0;
  background: var(--mt-brand-primary);
  transform: translateY(-50%) scaleY(0);
  opacity: 0;
  transition: transform var(--mt-dur-fast) var(--mt-ease-out), opacity var(--mt-dur-fast) var(--mt-ease-out);
}

.nav-item:hover:not(.is-active) {
  background: var(--mt-bg-surface-hover);
  color: var(--mt-text-primary);
}

.nav-item.is-active {
  background: var(--mt-jade-50);
  color: var(--mt-jade-700);
  font-weight: 600;
}

.nav-item.is-active::before {
  transform: translateY(-50%) scaleY(1);
  opacity: 1;
}

.collapse-btn {
  color: var(--mt-text-secondary);
  border: 1px solid var(--mt-border-default);
  background: var(--mt-bg-surface);
  cursor: pointer;
}
.collapse-btn:hover {
  color: var(--mt-text-primary);
  border-color: var(--mt-border-strong);
  background: var(--mt-bg-surface-hover);
}

.admin-topbar {
  background: var(--mt-bg-surface-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--mt-border-subtle);
}

.topbar-icon-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--mt-radius-sm);
  border: 1px solid var(--mt-border-default);
  background: var(--mt-bg-surface);
  color: var(--mt-text-secondary);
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

.account-trigger {
  height: 36px;
  padding: 0 8px 0 4px;
  border-radius: var(--mt-radius-sm);
  border: 1px solid var(--mt-border-default);
  background: var(--mt-bg-surface);
  color: var(--mt-text-primary);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  cursor: pointer;
}
.account-trigger:hover {
  border-color: var(--mt-brand-border);
  background: var(--mt-bg-surface-hover);
}

.account-chevron {
  color: var(--mt-text-tertiary);
}

.admin-avatar {
  width: 28px;
  height: 28px;
  border-radius: var(--mt-radius-xs);
  background: var(--mt-brand-primary);
  color: var(--mt-accent-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  font-weight: 700;
}

.dropdown-danger {
  color: var(--mt-expense-text);
}

.spin-once {
  animation: mt-spin 420ms var(--mt-ease-out);
}

.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: var(--mt-scrollbar-thumb);
  border-radius: var(--mt-radius-full);
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: var(--mt-scrollbar-hover);
}
</style>
