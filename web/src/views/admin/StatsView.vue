<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import * as adminApi from '@/api/admin'
import MtIcon from '@/components/MtIcon.vue'

const router = useRouter()

const overview = ref({ userCount: 0, familyCount: 0, recordCount: 0, todoCount: 0, entityCount: 0 })
const trend = ref<adminApi.AdminTrend>({ months: [], income: [], expense: [] })
const expCats = ref<adminApi.AdminCategoryStat[]>([])
const incCats = ref<adminApi.AdminCategoryStat[]>([])
const entityTypes = ref<adminApi.AdminEntityTypeStat[]>([])
const catType = ref(2)
const loading = ref(false)

let trendChart: echarts.ECharts | null = null
let catChart: echarts.ECharts | null = null
let entityChart: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null
let resizeTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 通过 CSSOM 动态读取当前主题下的语义色值，适配浅色/深色主题切换（UI-DATA-002）
 */
function readChartTheme() {
  const cs = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  return {
    textPrimary: v('--mt-text-primary', '#14211c'),
    textSecondary: v('--mt-text-secondary', '#465851'),
    textTertiary: v('--mt-text-tertiary', '#63756e'),
    tooltipBg: v('--mt-chart-tooltip-bg', 'rgba(20, 33, 28, 0.94)'),
    tooltipText: v('--mt-chart-tooltip-text', '#f7faf8'),
    axisLine: v('--mt-chart-axis-line', 'rgba(20, 33, 28, 0.12)'),
    splitLine: v('--mt-chart-split-line', 'rgba(20, 33, 28, 0.06)'),
    pieBorder: v('--mt-chart-pie-border', '#ffffff'),
    brand: v('--mt-brand-primary', '#059669'),
    income: v('--mt-income', '#059669'),
    expense: v('--mt-expense', '#e5484d'),
    ev: v('--mt-ev', '#0d9488'),
    ice: v('--mt-ice', '#d97706'),
    info: v('--mt-info', '#2563eb'),
  }
}

const entityLabels: Record<string, string> = {
  person: '成员',
  vehicle: '车辆',
  house: '房屋',
  pet: '宠物',
  device: '设备',
  account: '账户',
  other: '其他',
}

const kpiCards = computed(() => [
  {
    label: '系统注册用户',
    value: overview.value.userCount,
    tag: '账号状态完好',
    icon: 'users',
    tone: 'tone-ev',
    path: '/users',
  },
  {
    label: '已建家庭空间',
    value: overview.value.familyCount,
    tag: '共享协作空间',
    icon: 'home',
    tone: 'tone-jade',
    path: '/families',
  },
  {
    label: '记账流水总数',
    value: overview.value.recordCount,
    tag: '全平台收支',
    icon: 'wallet',
    tone: 'tone-jade',
    path: '/accounting',
  },
  {
    label: '累计待办事项',
    value: overview.value.todoCount,
    tag: '家庭协作任务',
    icon: 'checkSquare',
    tone: 'tone-ice',
    path: '/todos',
  },
  {
    label: '登记关联实体',
    value: overview.value.entityCount,
    tag: '人 / 车 / 房 / 物',
    icon: 'tag',
    tone: 'tone-slate',
    path: '/entities',
  },
])

const quickLinks = [
  { label: '记账管理', icon: 'wallet', path: '/accounting', desc: '收支流水与系统分类', tone: 'tone-jade' },
  { label: '车辆管理', icon: 'car', path: '/vehicles', desc: '油电双车能耗与维保', tone: 'tone-ev' },
  { label: '用户管理', icon: 'users', path: '/users', desc: '账号与成员状态控制', tone: 'tone-slate' },
  { label: '家庭管理', icon: 'home', path: '/families', desc: '家庭空间与成员架构', tone: 'tone-jade' },
  { label: '大模型配置', icon: 'sparkle', path: '/llm', desc: 'AI 密钥与模型参数', tone: 'tone-ice' },
  { label: '数据导入导出', icon: 'transfer', path: '/data-transfer', desc: '家庭数据备份与恢复', tone: 'tone-coral' },
]

async function load() {
  loading.value = true
  try {
    const [o, t, ec, ic, et] = await Promise.all([
      adminApi.getStatsOverview(),
      adminApi.getAccountingTrend(6),
      adminApi.getAccountingCategories(2),
      adminApi.getAccountingCategories(1),
      adminApi.getEntityTypes(),
    ])
    if (o.code === 200 && o.data) overview.value = o.data
    if (t.code === 200 && t.data) trend.value = t.data
    if (ec.code === 200) expCats.value = ec.data?.items || []
    if (ic.code === 200) incCats.value = ic.data?.items || []
    if (et.code === 200) entityTypes.value = et.data || []
    renderCharts()
  } catch (err) {
    console.error('Failed to load stats:', err)
  } finally {
    loading.value = false
  }
}

function currentCats() {
  return catType.value === 2 ? expCats.value : incCats.value
}

function renderCharts() {
  const ct = readChartTheme()
  const palette = [ct.brand, ct.ev, ct.ice, ct.info, ct.expense, '#7c3aed', ct.textTertiary]

  if (trendChart) {
    trendChart.setOption({
      animationDuration: 650,
      animationEasing: 'cubicOut',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(5, 150, 105, 0.08)' } },
        backgroundColor: ct.tooltipBg,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 10,
        padding: [10, 14],
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      legend: {
        data: ['支出', '收入'],
        top: 0,
        right: 8,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: ct.textSecondary, fontSize: 12 },
      },
      grid: { left: 48, right: 16, top: 38, bottom: 26 },
      xAxis: {
        type: 'category',
        data: trend.value.months,
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisTick: { show: false },
        axisLabel: { color: ct.textTertiary, fontSize: 11.5 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
        axisLabel: { color: ct.textTertiary, fontSize: 11.5 },
      },
      series: [
        {
          name: '支出',
          type: 'bar',
          barMaxWidth: 22,
          barGap: '24%',
          data: trend.value.expense,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#f26b70' },
              { offset: 1, color: ct.expense },
            ]),
            borderRadius: [6, 6, 0, 0],
          },
        },
        {
          name: '收入',
          type: 'bar',
          barMaxWidth: 22,
          data: trend.value.income,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#10b981' },
              { offset: 1, color: ct.income },
            ]),
            borderRadius: [6, 6, 0, 0],
          },
        },
      ],
    })
  }

  if (catChart) {
    catChart.setOption({
      color: palette,
      animationDuration: 650,
      tooltip: {
        trigger: 'item',
        formatter: '{b}: ¥{c} ({d}%)',
        backgroundColor: ct.tooltipBg,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 10,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 8, borderColor: ct.pieBorder, borderWidth: 3 },
          label: { show: true, formatter: '{b} {d}%', fontSize: 11.5, color: ct.textSecondary },
          data: currentCats().map(c => ({ name: c.name, value: c.amount })),
        },
      ],
    })
  }

  if (entityChart) {
    entityChart.setOption({
      color: palette,
      animationDuration: 650,
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} 个 ({d}%)',
        backgroundColor: ct.tooltipBg,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 10,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '50%'],
          itemStyle: { borderRadius: 8, borderColor: ct.pieBorder, borderWidth: 3 },
          label: { show: true, formatter: '{b} {c}', fontSize: 11.5, color: ct.textSecondary },
          data: entityTypes.value.map(e => ({
            name: entityLabels[e.type] || e.type,
            value: e.count,
          })),
        },
      ],
    })
  }
}

function onCatTypeChange() {
  if (catChart) {
    catChart.setOption({
      series: [{ data: currentCats().map(c => ({ name: c.name, value: c.amount })) }],
    })
  }
}

function scheduleChartResize() {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    trendChart?.resize()
    catChart?.resize()
    entityChart?.resize()
  }, 150)
}

function handleThemeChange() {
  renderCharts()
}

function initCharts() {
  const tEl = document.getElementById('trendChart')
  const cEl = document.getElementById('catChart')
  const eEl = document.getElementById('entityChart')
  if (tEl) trendChart = echarts.init(tEl)
  if (cEl) catChart = echarts.init(cEl)
  if (eEl) entityChart = echarts.init(eEl)

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => scheduleChartResize())
    if (tEl) resizeObserver.observe(tEl)
    if (cEl) resizeObserver.observe(cEl)
    if (eEl) resizeObserver.observe(eEl)
  }
}

onMounted(async () => {
  initCharts()
  await load()
  window.addEventListener('meteroa-theme-change', handleThemeChange)
})

onBeforeUnmount(() => {
  window.removeEventListener('meteroa-theme-change', handleThemeChange)
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeObserver?.disconnect()
  resizeObserver = null
  trendChart?.dispose()
  catChart?.dispose()
  entityChart?.dispose()
})
</script>

<template>
  <div class="space-y-5">
    <!-- 顶部 5 列指标卡片群（交错入场动画 + 悬停抬升 + 等宽数字） -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      <button
        v-for="(card, idx) in kpiCards"
        :key="card.label"
        type="button"
        class="kpi-card mt-card mt-card-interactive mt-pressable mt-stagger text-left cursor-pointer"
        :style="{ '--stagger-index': idx }"
        @click="router.push(card.path)"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-[13px] font-medium" style="color: var(--mt-text-secondary);">{{ card.label }}</span>
          <span class="kpi-icon-badge" :class="card.tone">
            <MtIcon :name="card.icon" :size="18" />
          </span>
        </div>
        <div class="mt-num text-[26px] font-extrabold tracking-tight leading-tight mt-2" style="color: var(--mt-text-primary);">
          {{ card.value.toLocaleString('zh-CN') }}
        </div>
        <div class="flex items-center justify-between mt-2.5 pt-2.5 border-t" style="border-color: var(--mt-border-subtle);">
          <span class="text-[11.5px] font-medium" style="color: var(--mt-text-tertiary);">{{ card.tag }}</span>
          <MtIcon name="arrowRight" :size="14" class="kpi-arrow" />
        </div>
      </button>
    </div>

    <!-- 中间双列图表区域 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="mt-card p-5 mt-stagger" style="--stagger-index: 5;">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h3 class="text-[15.5px] font-bold" style="color: var(--mt-text-primary);">近 6 月收支趋势</h3>
            <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">全平台家庭收支总额月度汇总对比</p>
          </div>
        </div>
        <div id="trendChart" class="h-64 w-full" />
      </div>

      <div class="mt-card p-5 mt-stagger" style="--stagger-index: 6;">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h3 class="text-[15.5px] font-bold" style="color: var(--mt-text-primary);">收支分类占比</h3>
            <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">支出与收入分类明细构成</p>
          </div>
          <el-radio-group v-model="catType" size="small" @change="onCatTypeChange">
            <el-radio-button :value="2">支出</el-radio-button>
            <el-radio-button :value="1">收入</el-radio-button>
          </el-radio-group>
        </div>
        <div id="catChart" class="h-64 w-full" />
      </div>
    </div>

    <!-- 底部：实体类型分布与 6 格常用功能导航 -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="mt-card p-5 lg:col-span-1 mt-stagger" style="--stagger-index: 7;">
        <div class="mb-3">
          <h3 class="text-[15.5px] font-bold" style="color: var(--mt-text-primary);">实体类型分布</h3>
          <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">家庭登记各类型实体占比</p>
        </div>
        <div id="entityChart" class="h-56 w-full" />
      </div>

      <div class="mt-card p-5 lg:col-span-2 flex flex-col justify-between mt-stagger" style="--stagger-index: 8;">
        <div>
          <h3 class="text-[15.5px] font-bold" style="color: var(--mt-text-primary);">常用功能导航</h3>
          <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">快捷进入管理员高频维护模块</p>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4">
          <button
            v-for="link in quickLinks"
            :key="link.path"
            type="button"
            class="quick-tile mt-pressable text-left cursor-pointer group"
            @click="router.push(link.path)"
          >
            <div class="flex items-center justify-between w-full">
              <span class="kpi-icon-badge" :class="link.tone">
                <MtIcon :name="link.icon" :size="18" />
              </span>
              <MtIcon name="arrowRight" :size="15" class="quick-tile-arrow" />
            </div>
            <div class="mt-2.5 min-w-0">
              <div class="text-[13.5px] font-bold truncate" style="color: var(--mt-text-primary);">{{ link.label }}</div>
              <div class="text-[11.5px] truncate mt-0.5" style="color: var(--mt-text-tertiary);">{{ link.desc }}</div>
            </div>
          </button>
        </div>
        <div class="pt-3 border-t flex items-center justify-between text-xs" style="border-color: var(--mt-border-subtle); color: var(--mt-text-tertiary);">
          <span>觅途家 FamilyHub 后台管理控制中心</span>
          <span class="mt-num">v1.2.0</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kpi-card {
  padding: 18px 18px 14px;
  display: flex;
  flex-direction: column;
}

.kpi-arrow {
  color: var(--mt-text-tertiary);
  transition: transform 180ms var(--mt-ease-out), color 180ms ease;
}

.kpi-card:hover .kpi-arrow {
  transform: translateX(3px);
  color: var(--mt-brand-primary);
}

.kpi-icon-badge {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tone-jade {
  background: var(--mt-income-soft);
  color: var(--mt-income-text);
}
.tone-coral {
  background: var(--mt-expense-soft);
  color: var(--mt-expense-text);
}
.tone-ev {
  background: var(--mt-ev-soft);
  color: var(--mt-ev-text);
}
.tone-ice {
  background: var(--mt-ice-soft);
  color: var(--mt-ice-text);
}
.tone-slate {
  background: var(--mt-bg-subtle);
  color: var(--mt-text-primary);
}

.quick-tile {
  padding: 14px 15px;
  border-radius: var(--mt-radius-md);
  border: 1px solid var(--mt-border-default);
  background: var(--mt-bg-surface-hover);
  display: flex;
  flex-direction: column;
  transition:
    transform var(--mt-dur-fast) var(--mt-ease-out),
    background-color var(--mt-dur-fast) ease,
    border-color var(--mt-dur-fast) ease,
    box-shadow var(--mt-dur-fast) var(--mt-ease-out);
}

.quick-tile:hover {
  background: var(--mt-bg-surface);
  border-color: var(--mt-brand-border);
  transform: translateY(-2px);
  box-shadow: var(--mt-shadow-sm);
}

.quick-tile-arrow {
  color: var(--mt-text-tertiary);
  transition: transform 180ms var(--mt-ease-out), color 180ms ease;
}

.quick-tile:hover .quick-tile-arrow {
  transform: translateX(3px);
  color: var(--mt-brand-primary);
}
</style>
