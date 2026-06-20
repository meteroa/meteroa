<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { getTimeline } from '@/api/events'
import type { TimelineEvent } from '@/api/types'
import dayjs from 'dayjs'

const events = ref<TimelineEvent[]>([])
const loading = ref(false)
const loadingMore = ref(false)
const page = ref(1)
const total = ref(0)
const activeType = ref<string | null>(null)

const typeOptions = [
  { value: null, label: '全部' },
  { value: 'consumption', label: '消费' },
  { value: 'task', label: '待办' },
  { value: 'log', label: '日志' },
  { value: 'asset_change', label: '资产变更' },
]

const typeLabels: Record<string, string> = {
  consumption: '消费', task: '待办', log: '日志', asset_change: '资产变更',
}
const typeIcons: Record<string, string> = {
  consumption: '💰', task: '✅', log: '📝', asset_change: '💎',
}

async function fetchTimeline(reset = true) {
  if (reset) {
    loading.value = true
    page.value = 1
    events.value = []
  } else {
    loadingMore.value = true
  }

  try {
    const params: Record<string, unknown> = { page: page.value, size: 20 }
    if (activeType.value) params.type = activeType.value
    const res = await getTimeline(params)
    if (res.code === 200 && res.data) {
      const items = (res.data as any).items || res.data as any || []
      if (reset) {
        events.value = items
      } else {
        events.value.push(...items)
      }
      total.value = (res.data as any).total || 0
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

function loadMore() {
  page.value++
  fetchTimeline(false)
}

function setType(type: string | null) {
  activeType.value = type
  fetchTimeline(true)
}

onMounted(() => fetchTimeline(true))
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-lg font-bold text-text-primary">动态</h1>

    <!-- Type filters -->
    <div class="flex gap-1 bg-gray-100 rounded-lg p-0.5 overflow-x-auto">
      <button
        v-for="opt in typeOptions"
        :key="String(opt.value)"
        class="px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap"
        :class="activeType === opt.value ? 'bg-bg-card text-primary shadow-sm' : 'text-text-muted'"
        @click="setType(opt.value)"
      >
        {{ opt.label }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>

    <!-- Empty -->
    <div v-else-if="events.length === 0" class="text-sm text-text-muted py-8 text-center">暂无动态</div>

    <!-- Timeline -->
    <div v-else class="relative">
      <!-- Timeline line -->
      <div class="absolute left-5 top-0 bottom-0 w-px bg-line"></div>

      <div class="space-y-4">
        <div
          v-for="event in events"
          :key="event.id"
          class="relative pl-12"
        >
          <!-- Icon dot -->
          <div class="absolute left-3 top-1 w-5 h-5 rounded-full bg-bg-card border-2 border-line flex items-center justify-center text-xs">
            {{ typeIcons[event.type] || '📋' }}
          </div>

          <div class="bg-bg-card rounded-xl p-4 border border-line">
            <div class="flex items-center justify-between">
              <span class="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">
                {{ typeLabels[event.type] || event.type }}
              </span>
              <span class="text-xs text-text-muted">{{ dayjs(event.date).format('MM-DD HH:mm') }}</span>
            </div>
            <div class="text-sm text-text-primary mt-2 font-medium">{{ event.title }}</div>
            <div v-if="event.content" class="text-xs text-text-secondary mt-1">{{ event.content }}</div>
          </div>
        </div>
      </div>

      <!-- Load more -->
      <div v-if="events.length < total" class="text-center mt-4">
        <button
          class="text-sm text-primary hover:underline disabled:opacity-50"
          :disabled="loadingMore"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中...' : '加载更多' }}
        </button>
      </div>
    </div>
  </div>
</template>