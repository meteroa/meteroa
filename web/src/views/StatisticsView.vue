<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, shallowRef } from 'vue'
import { getMonthlyStats, getYearlyStats } from '@/api/accounting'
import type { MonthlyStats, YearlyStats } from '@/api/types'
import dayjs from 'dayjs'

const selectedYear = ref(dayjs().year())
const selectedMonth = ref(dayjs().format('YYYY-MM'))
const monthlyStats = ref<MonthlyStats | null>(null)
const yearlyStats = ref<YearlyStats | null>(null)
const loading = ref(false)
const viewMode = ref<'month' | 'year'>('month')

const trendChartEl = shallowRef<HTMLDivElement>()
const pieChartEl = shallowRef<HTMLDivElement>()
type EchartsInstance = ReturnType<(typeof import('echarts'))['init']>
let trendChart: EchartsInstance | null = null
let pieChart: EchartsInstance | null = null
let echartsLib: typeof import('echarts') | null = null

async function loadEcharts() {
  if (!echartsLib) {
    echartsLib = await import('echarts') as any
  }
  return echartsLib!
}

async function fetchMonthlyStats() {
  loading.value = true
  try {
    const res = await getMonthlyStats(selectedMonth.value)
    if (res.code === 200 && res.data) {
      monthlyStats.value = res.data
      await renderPieChart(res.data)
    }
  } finally {
    loading.value = false
  }
}

async function fetchYearlyStats() {
  loading.value = true
  try {
    const res = await getYearlyStats(selectedYear.value)
    if (res.code === 200 && res.data) {
      yearlyStats.value = res.data
      await renderTrendChart(res.data)
    }
  } finally {
    loading.value = false
  }
}

async function renderTrendChart(data: YearlyStats) {
  if (!trendChartEl.value) return
  const echarts = await loadEcharts()
  if (!trendChart) trendChart = echarts.init(trendChartEl.value)
  trendChart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['收入', '支出'], bottom: 0 },
    grid: { left: 50, right: 20, top: 20, bottom: 40 },
    xAxis: { type: 'category', data: data.monthlyTrend.map(m => m.month) },
    yAxis: { type: 'value', axisLabel: { formatter: '¥{value}' } },
    series: [
      { name: '收入', type: 'bar', data: data.monthlyTrend.map(m => m.income), itemStyle: { color: '#1fbe6b' } },
      { name: '支出', type: 'bar', data: data.monthlyTrend.map(m => m.expense), itemStyle: { color: '#ea5b5b' } },
    ],
  })
}

async function renderPieChart(data: MonthlyStats) {
  if (!pieChartEl.value) return
  const echarts = await loadEcharts()
  if (!pieChart) pieChart = echarts.init(pieChartEl.value)
  const expenseData = data.byCategory
    .filter(c => c.type === 0)
    .map(c => ({ name: c.categoryName, value: c.amount }))
  pieChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['50%', '50%'],
      data: expenseData.length ? expenseData : [{ name: '暂无数据', value: 0 }],
      label: { show: true, formatter: '{b}\n{d}%' },
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.2)' } },
    }],
  })
}

function handleResize() {
  trendChart?.resize()
  pieChart?.resize()
}

onMounted(() => {
  fetchMonthlyStats()
  fetchYearlyStats()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  trendChart?.dispose()
  pieChart?.dispose()
})

watch(viewMode, () => {
  if (viewMode.value === 'month') fetchMonthlyStats()
  else fetchYearlyStats()
})

watch(selectedMonth, fetchMonthlyStats)
watch(selectedYear, fetchYearlyStats)
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between">
      <h1 class="text-lg font-bold text-text-primary">统计</h1>
      <div class="flex gap-1 bg-gray-100 rounded-lg p-0.5">
        <button
          class="px-3 py-1 text-xs rounded-md transition-colors"
          :class="viewMode === 'month' ? 'bg-bg-card text-primary shadow-sm' : 'text-text-muted'"
          @click="viewMode = 'month'"
        >
          月度
        </button>
        <button
          class="px-3 py-1 text-xs rounded-md transition-colors"
          :class="viewMode === 'year' ? 'bg-bg-card text-primary shadow-sm' : 'text-text-muted'"
          @click="viewMode = 'year'"
        >
          年度
        </button>
      </div>
    </div>

    <!-- Month selector -->
    <div v-if="viewMode === 'month'" class="flex items-center gap-3">
      <button class="text-sm text-text-secondary hover:text-text-primary" @click="selectedMonth = dayjs(selectedMonth).subtract(1, 'month').format('YYYY-MM')">‹</button>
      <span class="text-sm font-medium text-text-primary">{{ selectedMonth }}</span>
      <button class="text-sm text-text-secondary hover:text-text-primary" @click="selectedMonth = dayjs(selectedMonth).add(1, 'month').format('YYYY-MM')">›</button>
    </div>

    <!-- Year selector -->
    <div v-else class="flex items-center gap-3">
      <button class="text-sm text-text-secondary hover:text-text-primary" @click="selectedYear--">‹</button>
      <span class="text-sm font-medium text-text-primary">{{ selectedYear }}</span>
      <button class="text-sm text-text-secondary hover:text-text-primary" @click="selectedYear++">›</button>
    </div>

    <!-- Summary cards -->
    <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>
    <template v-else>
      <div v-if="viewMode === 'month' && monthlyStats" class="grid grid-cols-3 gap-3">
        <div class="bg-bg-card rounded-xl p-4 border border-line text-center">
          <div class="text-xs text-text-muted">收入</div>
          <div class="text-lg font-bold text-primary">¥{{ monthlyStats.income?.toFixed(2) }}</div>
        </div>
        <div class="bg-bg-card rounded-xl p-4 border border-line text-center">
          <div class="text-xs text-text-muted">支出</div>
          <div class="text-lg font-bold text-danger">¥{{ monthlyStats.expense?.toFixed(2) }}</div>
        </div>
        <div class="bg-bg-card rounded-xl p-4 border border-line text-center">
          <div class="text-xs text-text-muted">结余</div>
          <div class="text-lg font-bold" :class="monthlyStats.balance >= 0 ? 'text-primary' : 'text-danger'">¥{{ monthlyStats.balance?.toFixed(2) }}</div>
        </div>
      </div>

      <div v-if="viewMode === 'year' && yearlyStats" class="grid grid-cols-3 gap-3">
        <div class="bg-bg-card rounded-xl p-4 border border-line text-center">
          <div class="text-xs text-text-muted">收入</div>
          <div class="text-lg font-bold text-primary">¥{{ yearlyStats.income?.toFixed(2) }}</div>
        </div>
        <div class="bg-bg-card rounded-xl p-4 border border-line text-center">
          <div class="text-xs text-text-muted">支出</div>
          <div class="text-lg font-bold text-danger">¥{{ yearlyStats.expense?.toFixed(2) }}</div>
        </div>
        <div class="bg-bg-card rounded-xl p-4 border border-line text-center">
          <div class="text-xs text-text-muted">结余</div>
          <div class="text-lg font-bold" :class="yearlyStats.balance >= 0 ? 'text-primary' : 'text-danger'">¥{{ yearlyStats.balance?.toFixed(2) }}</div>
        </div>
      </div>
    </template>

    <!-- Yearly trend chart -->
    <div v-if="viewMode === 'year'" class="bg-bg-card rounded-xl p-4 border border-line">
      <div class="text-sm font-medium text-text-primary mb-3">月度趋势</div>
      <div ref="trendChartEl" class="h-64"></div>
    </div>

    <!-- Monthly pie chart -->
    <div v-if="viewMode === 'month'" class="bg-bg-card rounded-xl p-4 border border-line">
      <div class="text-sm font-medium text-text-primary mb-3">支出分类</div>
      <div ref="pieChartEl" class="h-64"></div>
    </div>
  </div>
</template>