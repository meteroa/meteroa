<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useFamilyStore } from '@/stores/family'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const family = useFamilyStore()

const sidebarOpen = ref(true)
const mobileMenuOpen = ref(false)
const showFamilyDropdown = ref(false)

const navItems = [
  { name: 'dashboard', label: '首页', icon: '🏠' },
  { name: 'accounting', label: '记账', icon: '💰' },
  { name: 'statistics', label: '统计', icon: '📊' },
  { name: 'family', label: '家庭', icon: '👨‍👩‍👧‍👦' },
  { name: 'assets', label: '资产', icon: '💎' },
  { name: 'vehicles', label: '车辆', icon: '🚗' },
  { name: 'todos', label: '待办', icon: '✅' },
  { name: 'entities', label: '实体', icon: '📋' },
  { name: 'timeline', label: '动态', icon: '📜' },
  { name: 'data', label: '数据', icon: '📦' },
]

function handleLogout() {
  auth.logout()
  router.push('/login')
}

function toggleSidebar() {
  if (window.innerWidth < 768) {
    mobileMenuOpen.value = !mobileMenuOpen.value
  } else {
    sidebarOpen.value = !sidebarOpen.value
  }
}

function closeMobileMenu() {
  mobileMenuOpen.value = false
}

async function switchFamily(familyId: number) {
  await family.switchFamily(familyId)
  showFamilyDropdown.value = false
  closeMobileMenu()
}

function handleResize() {
  if (window.innerWidth < 768) {
    sidebarOpen.value = true
    mobileMenuOpen.value = false
  }
}

onMounted(async () => {
  window.addEventListener('resize', handleResize)
  handleResize()
  if (auth.isLoggedIn) {
    await Promise.allSettled([
      family.fetchCurrentFamily(),
      family.fetchFamilies(),
    ])
  }
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <div class="flex h-screen bg-bg-page">
    <!-- Desktop sidebar -->
    <aside
      class="hidden md:flex flex-col bg-bg-card border-r border-line transition-all duration-200 shrink-0"
      :class="sidebarOpen ? 'w-56' : 'w-16'"
    >
      <!-- Logo -->
      <div class="h-14 flex items-center px-4 border-b border-line gap-2">
        <span class="text-primary text-xl font-bold">F</span>
        <span v-if="sidebarOpen" class="text-text-primary font-bold text-base">FamilyHub</span>
      </div>

      <!-- Nav -->
      <nav class="flex-1 py-2 overflow-y-auto">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="flex items-center gap-3 px-4 h-10 text-sm transition-colors"
          :class="[
            route.name === item.name
              ? 'text-primary bg-primary/8 font-medium'
              : 'text-text-secondary hover:text-text-primary hover:bg-gray-100'
          ]"
        >
          <span class="text-base w-6 text-center">{{ item.icon }}</span>
          <span v-if="sidebarOpen">{{ item.label }}</span>
        </router-link>
      </nav>

      <!-- Family selector -->
      <div v-if="sidebarOpen" class="px-4 py-3 border-t border-line relative">
        <button
          class="w-full text-left text-sm text-text-secondary hover:text-text-primary transition-colors"
          @click="showFamilyDropdown = !showFamilyDropdown"
        >
          <div class="text-xs text-text-muted mb-0.5">当前家庭</div>
          <div class="font-medium text-text-primary truncate">{{ family.currentFamily?.name || '未选择' }}</div>
        </button>
        <div
          v-if="showFamilyDropdown && family.families.length > 1"
          class="absolute left-0 right-0 bottom-full mb-1 bg-bg-card border border-line rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto"
        >
          <button
            v-for="f in family.families"
            :key="f.id"
            class="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 transition-colors"
            :class="f.id === family.currentFamily?.id ? 'text-primary' : 'text-text-secondary'"
            @click="switchFamily(f.id)"
          >
            {{ f.name }}
          </button>
        </div>
      </div>
    </aside>

    <!-- Mobile sidebar overlay -->
    <Teleport to="body">
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-0 bg-black/40 z-40 md:hidden"
        @click="closeMobileMenu"
      />
      <div
        class="fixed left-0 top-0 bottom-0 w-64 bg-bg-card border-r border-line z-50 transform transition-transform duration-200 md:hidden"
        :class="mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'"
      >
        <!-- Logo -->
        <div class="h-14 flex items-center px-4 border-b border-line gap-2">
          <span class="text-primary text-xl font-bold">F</span>
          <span class="text-text-primary font-bold text-base">FamilyHub</span>
        </div>

        <!-- Nav -->
        <nav class="flex-1 py-2 overflow-y-auto">
          <router-link
            v-for="item in navItems"
            :key="item.name"
            :to="{ name: item.name }"
            class="flex items-center gap-3 px-4 h-10 text-sm transition-colors"
            :class="[
              route.name === item.name
                ? 'text-primary bg-primary/8 font-medium'
                : 'text-text-secondary hover:text-text-primary hover:bg-gray-100'
            ]"
            @click="closeMobileMenu"
          >
            <span class="text-base w-6 text-center">{{ item.icon }}</span>
            <span>{{ item.label }}</span>
          </router-link>
        </nav>

        <!-- Family -->
        <div v-if="family.currentFamily" class="px-4 py-3 border-t border-line">
          <div class="text-xs text-text-muted mb-0.5">当前家庭</div>
          <div class="font-medium text-text-primary truncate text-sm">{{ family.currentFamily.name }}</div>
        </div>
      </div>
    </Teleport>

    <!-- Main area -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Header -->
      <header class="h-14 bg-bg-card border-b border-line flex items-center justify-between px-5 shrink-0">
        <button
          class="text-text-secondary hover:text-text-primary text-lg"
          @click="toggleSidebar"
        >
          ☰
        </button>
        <div class="flex items-center gap-3">
          <span class="text-sm text-text-secondary">{{ auth.user?.nickname }}</span>
          <button
            class="text-xs text-text-muted hover:text-danger transition-colors"
            @click="handleLogout"
          >
            退出
          </button>
        </div>
      </header>

      <!-- Content -->
      <main class="flex-1 overflow-y-auto p-5">
        <router-view v-slot="{ Component }">
          <Transition name="fade" mode="out-in">
            <component :is="Component" />
          </Transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active {
  transition: opacity 0.15s ease;
}
.fade-leave-active {
  transition: opacity 0.1s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>