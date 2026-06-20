<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useFamilyStore } from '@/stores/family'
import { getMonthlyStats } from '@/api/accounting'
import { getAssetStats } from '@/api/family'
import { getTimeline } from '@/api/events'
import type { MonthlyStats, TimelineEvent } from '@/api/types'
import dayjs from 'dayjs'

const router = useRouter()
const auth = useAuthStore()
const family = useFamilyStore()

const monthlyStats = ref<MonthlyStats | null>(null)
const assetStats = ref<{ totalValue: number; totalCount: number } | null>(null)
const recentEvents = ref<TimelineEvent[]>([])
const loading = ref(true)
const noFamily = ref(false)

onMounted(async () => {
  try {
    // Fetch user info if not loaded
    if (!auth.user) {
      await auth.fetchUserInfo()
    }

    // Check family
    if (!auth.user?.currentFamilyId) {
      noFamily.value = true
      loading.value = false
      return
    }

    await family.fetchCurrentFamily()

    const now = new Date()
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    const [statsRes, assetRes, timelineRes] = await Promise.allSettled([
      getMonthlyStats(yearMonth),
      getAssetStats(),
      getTimeline({ page: 1, size: 5 }),
    ])

    if (statsRes.status === 'fulfilled' && statsRes.value.code === 200 && statsRes.value.data) {
      monthlyStats.value = statsRes.value.data
    }
    if (assetRes.status === 'fulfilled' && assetRes.value.code === 200 && assetRes.value.data) {
      assetStats.value = assetRes.value.data
    }
    if (timelineRes.status === 'fulfilled' && timelineRes.value.code === 200 && timelineRes.value.data) {
      recentEvents.value = ((timelineRes.value.data as any).items || timelineRes.value.data as any || [])
    }
  } finally {
    loading.value = false
  }
})

const typeLabels: Record<string, string> = {
  consumption: '消费', task: '待办', log: '日志', asset_change: '资产变更',
}
const typeIcons: Record<string, string> = {
  consumption: '💰', task: '✅', log: '📝', asset_change: '💎',
}
</script>

<template>
  <div class="space-y-5">
    <!-- Greeting -->
    <div>
      <h1 class="text-xl font-bold text-text-primary">
        {{ auth.user?.nickname ? `${auth.user.nickname}，你好` : '你好' }}
      </h1>
      <p class="text-sm text-text-muted mt-1">
        {{ family.currentFamily?.name || '尚未加入家庭' }}
      </p>
    </div>

    <!-- No family state -->
    <div v-if="noFamily" class="bg-bg-card rounded-xl p-8 border border-line text-center">
      <div class="text-3xl mb-3">👨‍👩‍👧‍👦</div>
      <div class="text-base text-text-primary font-medium mb-2">还没有家庭</div>
      <div class="text-sm text-text-muted mb-4">创建或加入一个家庭后，就可以开始使用全家功能</div>
      <router-link
        :to="{ name: 'family' }"
        class="inline-block h-9 px-6 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark leading-9"
      >
        前往家庭管理
      </router-link>
    </div>

    <template v-else>
      <!-- Loading -->
      <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>

      <template v-else>
        <!-- Stats cards -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="bg-bg-card rounded-xl p-5 border border-line">
            <div class="text-xs text-text-muted mb-1">本月收入</div>
            <div class="text-2xl font-bold text-primary">
              ¥{{ monthlyStats?.income?.toFixed(2) ?? '0.00' }}
            </div>
          </div>
          <div class="bg-bg-card rounded-xl p-5 border border-line">
            <div class="text-xs text-text-muted mb-1">本月支出</div>
            <div class="text-2xl font-bold text-danger">
              ¥{{ monthlyStats?.expense?.toFixed(2) ?? '0.00' }}
            </div>
          </div>
          <div class="bg-bg-card rounded-xl p-5 border border-line">
            <div class="text-xs text-text-muted mb-1">本月结余</div>
            <div class="text-2xl font-bold" :class="(monthlyStats?.balance ?? 0) >= 0 ? 'text-primary' : 'text-danger'">
              ¥{{ monthlyStats?.balance?.toFixed(2) ?? '0.00' }}
            </div>
          </div>
        </div>

        <!-- Asset overview -->
        <div v-if="assetStats" class="bg-bg-card rounded-xl p-5 border border-line">
          <div class="text-xs text-text-muted mb-1">家庭资产</div>
          <div class="text-xl font-bold text-text-primary">
            ¥{{ (assetStats.totalValue ?? 0).toFixed(2) }}
            <span class="text-sm font-normal text-text-muted ml-2">共 {{ assetStats.totalCount ?? 0 }} 项</span>
          </div>
        </div>

        <!-- Recent events -->
        <div v-if="recentEvents.length > 0" class="bg-bg-card rounded-xl p-5 border border-line">
          <div class="flex items-center justify-between mb-3">
            <div class="text-sm font-bold text-text-primary">最近动态</div>
            <router-link :to="{ name: 'timeline' }" class="text-xs text-primary hover:underline">查看全部</router-link>
          </div>
          <div class="space-y-3">
            <div v-for="event in recentEvents" :key="event.id" class="flex items-center gap-3">
              <span class="text-base">{{ typeIcons[event.type] || '📋' }}</span>
              <div class="min-w-0 flex-1">
                <div class="text-sm text-text-primary truncate">{{ event.title }}</div>
                <div class="text-xs text-text-muted">{{ dayjs(event.date).format('MM-DD') }}</div>
              </div>
              <span class="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary shrink-0">
                {{ typeLabels[event.type] || event.type }}
              </span>
            </div>
          </div>
        </div>

        <!-- Quick links -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <router-link
            v-for="item in [
              { name: 'accounting', label: '记账', icon: '💰' },
              { name: 'statistics', label: '统计', icon: '📊' },
              { name: 'todos', label: '待办', icon: '✅' },
              { name: 'timeline', label: '动态', icon: '📜' },
            ]"
            :key="item.name"
            :to="{ name: item.name }"
            class="bg-bg-card rounded-xl p-4 border border-line hover:border-primary/30 transition-colors text-center"
          >
            <div class="text-2xl mb-1">{{ item.icon }}</div>
            <div class="text-sm text-text-secondary">{{ item.label }}</div>
          </router-link>
        </div>
      </template>
    </template>
  </div>
</template>