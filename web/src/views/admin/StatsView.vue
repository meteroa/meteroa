<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import * as adminApi from '@/api/admin'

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

const entityLabels: Record<string, string> = {
  person: '成员',
  vehicle: '车辆',
  house: '房屋',
  pet: '宠物',
  device: '设备',
  account: '账户',
  other: '其他',
}

const quickLinks = [
  { label: '记账管理', icon: '💰', path: '/accounting', desc: '收支流水与系统分类' },
  { label: '用户管理', icon: '👥', path: '/users', desc: '账号与成员状态控制' },
  { label: '家庭管理', icon: '👨‍👩‍👧‍👦', path: '/families', desc: '家庭空间与成员架构' },
  { label: '大模型配置', icon: '🤖', path: '/llm', desc: 'AI 密钥与模型参数' },
  { label: '数据导入导出', icon: '⇄', path: '/data-transfer', desc: '家庭数据备份与恢复' },
  { label: '消息推送', icon: '📣', path: '/push', desc: '全局/定向系统通知' },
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
  if (trendChart) {
    trendChart.setOption({
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: '#334155',
        textStyle: { color: '#f8fafc', fontSize: 12 },
      },
      legend: {
        data: ['支出', '收入'],
        top: 0,
        right: 10,
        icon: 'circle',
        textStyle: { color: '#64748b', fontSize: 12 },
      },
      grid: { left: 45, right: 15, top: 35, bottom: 25 },
      xAxis: {
        type: 'category',
        data: trend.value.months,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#64748b', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 11 },
      },
      series: [
        {
          name: '支出',
          type: 'bar',
          barMaxWidth: 20,
          data: trend.value.expense,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#fb7185' },
              { offset: 1, color: '#f43f5e' },
            ]),
            borderRadius: [4, 4, 0, 0],
          },
        },
        {
          name: '收入',
          type: 'bar',
          barMaxWidth: 20,
          data: trend.value.income,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#34d399' },
              { offset: 1, color: '#10b981' },
            ]),
            borderRadius: [4, 4, 0, 0],
          },
        },
      ],
    })
  }

  if (catChart) {
    catChart.setOption({
      tooltip: {
        trigger: 'item',
        formatter: '{b}: ¥{c} ({d}%)',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: '#334155',
        textStyle: { color: '#f8fafc', fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['45%', '72%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: true, formatter: '{b} {d}%', fontSize: 11 },
          data: currentCats().map(c => ({ name: c.name, value: c.amount })),
        },
      ],
    })
  }

  if (entityChart) {
    entityChart.setOption({
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} 个 ({d}%)',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: '#334155',
        textStyle: { color: '#f8fafc', fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['45%', '72%'],
          center: ['50%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: true, formatter: '{b} {c}', fontSize: 11 },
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

function initCharts() {
  const tEl = document.getElementById('trendChart')
  const cEl = document.getElementById('catChart')
  const eEl = document.getElementById('entityChart')
  if (tEl) trendChart = echarts.init(tEl)
  if (cEl) catChart = echarts.init(cEl)
  if (eEl) entityChart = echarts.init(eEl)
}

function onResize() {
  trendChart?.resize()
  catChart?.resize()
  entityChart?.resize()
}

onMounted(async () => {
  initCharts()
  await load()
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  trendChart?.dispose()
  catChart?.dispose()
  entityChart?.dispose()
})
</script>

<template>
  <div class="space-y-5">
    <!-- 顶部欢迎与指标卡片群 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
      <!-- 用户卡片 -->
      <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between hover:shadow-md transition">
        <div>
          <div class="text-xs font-medium text-slate-400">系统注册用户</div>
          <div class="text-2xl font-black text-slate-800 mt-1">{{ overview.userCount }}</div>
          <div class="text-[11px] text-blue-600 font-medium mt-1">账号状态完好</div>
        </div>
        <div class="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl shadow-inner">
          👥
        </div>
      </div>

      <!-- 家庭卡片 -->
      <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between hover:shadow-md transition">
        <div>
          <div class="text-xs font-medium text-slate-400">已建家庭空间</div>
          <div class="text-2xl font-black text-slate-800 mt-1">{{ overview.familyCount }}</div>
          <div class="text-[11px] text-indigo-600 font-medium mt-1">共享协作空间</div>
        </div>
        <div class="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-inner">
          👨‍👩‍👧‍👦
        </div>
      </div>

      <!-- 记账卡片 -->
      <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between hover:shadow-md transition">
        <div>
          <div class="text-xs font-medium text-slate-400">记账流水总数</div>
          <div class="text-2xl font-black text-slate-800 mt-1">{{ overview.recordCount }}</div>
          <div class="text-[11px] text-emerald-600 font-medium mt-1">收支流水记录</div>
        </div>
        <div class="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl shadow-inner">
          💰
        </div>
      </div>

      <!-- 待办卡片 -->
      <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between hover:shadow-md transition">
        <div>
          <div class="text-xs font-medium text-slate-400">累计待办事项</div>
          <div class="text-2xl font-black text-slate-800 mt-1">{{ overview.todoCount }}</div>
          <div class="text-[11px] text-amber-600 font-medium mt-1">家庭协作任务</div>
        </div>
        <div class="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl shadow-inner">
          📋
        </div>
      </div>

      <!-- 实体卡片 -->
      <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between hover:shadow-md transition">
        <div>
          <div class="text-xs font-medium text-slate-400">登记关联实体</div>
          <div class="text-2xl font-black text-slate-800 mt-1">{{ overview.entityCount }}</div>
          <div class="text-[11px] text-purple-600 font-medium mt-1">车辆/房屋/成员等</div>
        </div>
        <div class="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl shadow-inner">
          🏷️
        </div>
      </div>
    </div>

    <!-- 中间图表区域 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- 近 6 月收支趋势 -->
      <div class="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h3 class="text-sm font-bold text-slate-800">近 6 月收支趋势</h3>
            <p class="text-[11px] text-slate-400 mt-0.5">全平台家庭收支总额月度汇总对比</p>
          </div>
        </div>
        <div id="trendChart" class="h-64 w-full" />
      </div>

      <!-- 收支分类占比 -->
      <div class="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h3 class="text-sm font-bold text-slate-800">收支分类占比</h3>
            <p class="text-[11px] text-slate-400 mt-0.5">支出与收入分类明细构成</p>
          </div>
          <el-radio-group v-model="catType" size="small" @change="onCatTypeChange">
            <el-radio-button :value="2">支出</el-radio-button>
            <el-radio-button :value="1">收入</el-radio-button>
          </el-radio-group>
        </div>
        <div id="catChart" class="h-64 w-full" />
      </div>
    </div>

    <!-- 底部：实体类型分布与快捷入口 -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <!-- 实体类型分布 -->
      <div class="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm lg:col-span-1">
        <div class="mb-3">
          <h3 class="text-sm font-bold text-slate-800">实体类型分布</h3>
          <p class="text-[11px] text-slate-400 mt-0.5">家庭登记各类型实体占比</p>
        </div>
        <div id="entityChart" class="h-56 w-full" />
      </div>

      <!-- 常用管理功能快捷导航 -->
      <div class="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm lg:col-span-2 flex flex-col justify-between">
        <div>
          <h3 class="text-sm font-bold text-slate-800">常用功能导航</h3>
          <p class="text-[11px] text-slate-400 mt-0.5">快捷进入管理员高频维护模块</p>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 my-3">
          <div
            v-for="link in quickLinks"
            :key="link.path"
            class="p-3 rounded-lg border border-slate-100 bg-slate-50/60 hover:bg-blue-50/60 hover:border-blue-200 cursor-pointer transition flex items-start gap-2.5 group"
            @click="router.push(link.path)"
          >
            <span class="text-xl shrink-0">{{ link.icon }}</span>
            <div class="overflow-hidden">
              <div class="text-xs font-bold text-slate-700 group-hover:text-blue-600 transition">{{ link.label }}</div>
              <div class="text-[10px] text-slate-400 truncate mt-0.5">{{ link.desc }}</div>
            </div>
          </div>
        </div>
        <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
          <span>觅途家 FamilyHub 后台管理控制中心</span>
          <span>版本: 1.0.0</span>
        </div>
      </div>
    </div>
  </div>
</template>
