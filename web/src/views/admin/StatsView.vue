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

function readChartTheme() {
  const cs = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  return {
    textPrimary: v('--mt-text-primary', '#14211c'),
    textSecondary: v('--mt-text-secondary', '#465851'),
    textTertiary: v('--mt-text-tertiary', '#5f716a'),
    tooltipBg: v('--mt-chart-tooltip-bg', 'rgba(20, 33, 28, 0.94)'),
    tooltipText: v('--mt-chart-tooltip-text', '#f7faf8'),
    axisLine: v('--mt-chart-axis-line', 'rgba(20, 33, 28, 0.12)'),
    splitLine: v('--mt-chart-split-line', 'rgba(20, 33, 28, 0.06)'),
    pieBorder: v('--mt-chart-pie-border', '#fcfefd'),
    brand: v('--mt-brand-primary', '#059669'),
    income: v('--mt-income', '#059669'),
    expense: v('--mt-expense', '#dc2626'),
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
  { label: '注册用户', value: overview.value.userCount, sub: '用户账号', path: '/users' },
  { label: '家庭空间', value: overview.value.familyCount, sub: '协作家庭', path: '/families' },
  { label: '记账流水', value: overview.value.recordCount, sub: '收支笔数', path: '/accounting' },
  { label: '累计待办', value: overview.value.todoCount, sub: '家庭事项', path: '/todos' },
  { label: '关联实体', value: overview.value.entityCount, sub: '车/房/人/物', path: '/entities' },
])

const quickLinks = [
  { label: '资产与 AI 评估', icon: 'sparkle', path: '/assets', desc: '盘点台账并调用 AI 评估' },
  { label: '车辆管理', icon: 'car', path: '/vehicles', desc: '油电双车能耗与年度费用' },
  { label: '记账管理', icon: 'wallet', path: '/accounting', desc: '家庭收支流水与分类维护' },
  { label: '用户管理', icon: 'users', path: '/users', desc: '成员状态与账号维护' },
  { label: '大模型配置', icon: 'bolt', path: '/llm', desc: '模型密钥与连通性测试' },
  { label: '数据导入导出', icon: 'transfer', path: '/data-transfer', desc: '家庭全量备份与恢复' },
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
  const palette = [ct.brand, ct.ev, ct.ice, ct.info, ct.expense, ct.textTertiary]

  if (trendChart) {
    trendChart.setOption({
      animationDuration: 420,
      animationEasing: 'cubicOut',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(5, 150, 105, 0.06)' } },
        backgroundColor: ct.tooltipBg,
        borderWidth: 0,
        borderRadius: 8,
        padding: [8, 12],
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      legend: {
        data: ['支出', '收入'],
        top: 0,
        right: 4,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: ct.textSecondary, fontSize: 12 },
      },
      grid: { left: 48, right: 12, top: 36, bottom: 24 },
      xAxis: {
        type: 'category',
        data: trend.value.months,
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisTick: { show: false },
        axisLabel: { color: ct.textTertiary, fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
        axisLabel: { color: ct.textTertiary, fontSize: 12 },
      },
      series: [
        {
          name: '支出',
          type: 'bar',
          barMaxWidth: 20,
          barGap: '24%',
          data: trend.value.expense,
          itemStyle: { color: ct.expense, borderRadius: [4, 4, 0, 0] },
        },
        {
          name: '收入',
          type: 'bar',
          barMaxWidth: 20,
          data: trend.value.income,
          itemStyle: { color: ct.income, borderRadius: [4, 4, 0, 0] },
        },
      ],
    })
  }

  if (catChart) {
    catChart.setOption({
      color: palette,
      animationDuration: 420,
      tooltip: {
        trigger: 'item',
        formatter: '{b}: ¥{c} ({d}%)',
        backgroundColor: ct.tooltipBg,
        borderWidth: 0,
        borderRadius: 8,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['52%', '76%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: ct.pieBorder, borderWidth: 2 },
          label: { show: true, formatter: '{b} {d}%', fontSize: 12, color: ct.textSecondary },
          data: currentCats().map(c => ({ name: c.name, value: c.amount })),
        },
      ],
    })
  }

  if (entityChart) {
    entityChart.setOption({
      color: palette,
      animationDuration: 420,
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} 个 ({d}%)',
        backgroundColor: ct.tooltipBg,
        borderWidth: 0,
        borderRadius: 8,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['52%', '76%'],
          center: ['50%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: ct.pieBorder, borderWidth: 2 },
          label: { show: true, formatter: '{b} {c}', fontSize: 12, color: ct.textSecondary },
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
  <div class="space-y-4">
    <!-- 极简一体式指标带（无装饰图标块，细线分隔，等宽数字） -->
    <section class="mt-card kpi-strip" aria-label="核心运行指标">
      <button
        v-for="card in kpiCards"
        :key="card.label"
        type="button"
        class="kpi-cell mt-pressable text-left"
        @click="router.push(card.path)"
      >
        <span class="kpi-label">{{ card.label }}</span>
        <span class="kpi-value mt-num">{{ card.value.toLocaleString('zh-CN') }}</span>
        <span class="kpi-sub">{{ card.sub }}</span>
      </button>
    </section>

    <!-- 中间双列图表区域 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section class="mt-card p-5">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-[15px] font-semibold" style="color: var(--mt-text-primary);">近 6 月收支趋势</h2>
            <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">全平台家庭收支月度汇总</p>
          </div>
        </div>
        <div id="trendChart" class="h-64 w-full" />
      </section>

      <section class="mt-card p-5">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-[15px] font-semibold" style="color: var(--mt-text-primary);">收支分类占比</h2>
            <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">按消费与收入类别统计</p>
          </div>
          <el-radio-group v-model="catType" size="small" @change="onCatTypeChange">
            <el-radio-button :value="2">支出</el-radio-button>
            <el-radio-button :value="1">收入</el-radio-button>
          </el-radio-group>
        </div>
        <div id="catChart" class="h-64 w-full" />
      </section>
    </div>

    <!-- 底部：实体分布与常用入口 -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <section class="mt-card p-5 lg:col-span-1">
        <div class="mb-4">
          <h2 class="text-[15px] font-semibold" style="color: var(--mt-text-primary);">实体类型分布</h2>
          <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">已登记关联实体构成</p>
        </div>
        <div id="entityChart" class="h-56 w-full" />
      </section>

      <section class="mt-card p-5 lg:col-span-2 flex flex-col justify-between">
        <div>
          <h2 class="text-[15px] font-semibold" style="color: var(--mt-text-primary);">高频管理入口</h2>
          <p class="text-[12px] mt-0.5" style="color: var(--mt-text-tertiary);">快速进入核心运维与资产评估模块</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 my-4">
          <button
            v-for="link in quickLinks"
            :key="link.path"
            type="button"
            class="quick-tile mt-pressable text-left"
            @click="router.push(link.path)"
          >
            <div class="flex items-center justify-between gap-2 w-full">
              <div class="flex items-center gap-2 min-w-0">
                <MtIcon :name="link.icon" :size="16" class="quick-tile-icon shrink-0" />
                <span class="text-[13.5px] font-semibold whitespace-nowrap truncate" style="color: var(--mt-text-primary);">{{ link.label }}</span>
              </div>
              <MtIcon name="arrowRight" :size="14" class="quick-tile-arrow shrink-0" />
            </div>
            <span class="text-[12px] mt-2 block truncate" style="color: var(--mt-text-tertiary);">{{ link.desc }}</span>
          </button>
        </div>

        <div class="pt-3 border-t flex items-center justify-between text-[12px]" style="border-color: var(--mt-border-subtle); color: var(--mt-text-tertiary);">
          <span>觅途家 Meteroa 后台控制台</span>
          <span class="mt-num">v1.2.0</span>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.kpi-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  overflow: hidden;
}

@media (max-width: 1023px) {
  .kpi-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px;
  border: 0;
  border-right: 1px solid var(--mt-border-subtle);
  background: transparent;
  cursor: pointer;
  white-space: nowrap;
}

.kpi-cell:last-child {
  border-right: 0;
}

.kpi-cell:hover {
  background: var(--mt-bg-surface-hover);
}

.kpi-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--mt-text-secondary);
}

.kpi-value {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--mt-text-primary);
}

.kpi-sub {
  font-size: 12px;
  color: var(--mt-text-tertiary);
}

.quick-tile {
  padding: 16px;
  border-radius: var(--mt-radius-md);
  border: 1px solid var(--mt-border-subtle);
  background: var(--mt-bg-surface-hover);
  display: flex;
  flex-direction: column;
  white-space: nowrap;
  cursor: pointer;
}

.quick-tile:hover {
  background: var(--mt-bg-surface);
  border-color: var(--mt-brand-border);
}

.quick-tile-icon {
  color: var(--mt-jade-700);
}

.quick-tile-arrow {
  color: var(--mt-text-tertiary);
  transition: transform var(--mt-dur-fast) var(--mt-ease-out), color var(--mt-dur-fast) var(--mt-ease-out);
}

.quick-tile:hover .quick-tile-arrow {
  transform: translateX(2px);
  color: var(--mt-brand-primary);
}
</style>
