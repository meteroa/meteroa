<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts'
import * as adminApi from '@/api/admin'

const overview = ref({ userCount: 0, familyCount: 0, recordCount: 0, todoCount: 0, entityCount: 0 })
const trend = ref<adminApi.AdminTrend>({ months: [], income: [], expense: [] })
const expCats = ref<adminApi.AdminCategoryStat[]>([])
const incCats = ref<adminApi.AdminCategoryStat[]>([])
const entityTypes = ref<adminApi.AdminEntityTypeStat[]>([])
const catType = ref(2)

let trendChart: echarts.ECharts | null = null
let catChart: echarts.ECharts | null = null
let entityChart: echarts.ECharts | null = null

const entityLabels: Record<string, string> = { person: '成员', vehicle: '车辆', house: '房屋', pet: '宠物', device: '设备', account: '账户', other: '其他' }

async function load() {
  const [o, t, ec, ic, et] = await Promise.all([
    adminApi.getStatsOverview(),
    adminApi.getAccountingTrend(6),
    adminApi.getAccountingCategories(2),
    adminApi.getAccountingCategories(1),
    adminApi.getEntityTypes(),
  ])
  if (o.code === 200) overview.value = o.data
  if (t.code === 200) trend.value = t.data
  if (ec.code === 200) expCats.value = ec.data?.items || []
  if (ic.code === 200) incCats.value = ic.data?.items || []
  if (et.code === 200) entityTypes.value = et.data || []
  renderCharts()
}

function currentCats() {
  return catType.value === 2 ? expCats.value : incCats.value
}

function renderCharts() {
  if (trendChart) {
    trendChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['支出', '收入'] },
      grid: { left: 60, right: 20, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: trend.value.months },
      yAxis: { type: 'value' },
      series: [
        { name: '支出', type: 'bar', data: trend.value.expense, itemStyle: { color: '#f56c6c' } },
        { name: '收入', type: 'bar', data: trend.value.income, itemStyle: { color: '#67c23a' } },
      ],
    })
  }
  if (catChart) {
    catChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
      title: { text: catType.value === 2 ? '支出分类占比' : '收入分类占比', left: 'center', textStyle: { fontSize: 14 } },
      series: [{ type: 'pie', radius: '60%', data: currentCats().map(c => ({ name: c.name, value: c.amount })) }],
    })
  }
  if (entityChart) {
    entityChart.setOption({
      tooltip: { trigger: 'item' },
      title: { text: '实体类型分布', left: 'center', textStyle: { fontSize: 14 } },
      series: [{ type: 'pie', radius: '60%', data: entityTypes.value.map(e => ({ name: entityLabels[e.type] || e.type, value: e.count })) }],
    })
  }
}

function onCatTypeChange() {
  if (catChart) {
    catChart.setOption({
      title: { text: catType.value === 2 ? '支出分类占比' : '收入分类占比' },
      series: [{ data: currentCats().map(c => ({ name: c.name, value: c.amount })) }],
    })
  }
}

function initCharts() {
  trendChart = echarts.init(document.getElementById('trendChart')!)
  catChart = echarts.init(document.getElementById('catChart')!)
  entityChart = echarts.init(document.getElementById('entityChart')!)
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
  <div>
    <div class="grid grid-cols-5 gap-3 mb-4">
      <el-card><div class="text-slate-400 text-sm">注册用户</div><div class="text-2xl font-bold mt-1">{{ overview.userCount }}</div></el-card>
      <el-card><div class="text-slate-400 text-sm">家庭</div><div class="text-2xl font-bold mt-1">{{ overview.familyCount }}</div></el-card>
      <el-card><div class="text-slate-400 text-sm">记账记录</div><div class="text-2xl font-bold mt-1">{{ overview.recordCount }}</div></el-card>
      <el-card><div class="text-slate-400 text-sm">待办</div><div class="text-2xl font-bold mt-1">{{ overview.todoCount }}</div></el-card>
      <el-card><div class="text-slate-400 text-sm">实体</div><div class="text-2xl font-bold mt-1">{{ overview.entityCount }}</div></el-card>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <el-card>
        <div class="text-slate-500 text-sm mb-2">近 6 月收支趋势（全家庭）</div>
        <div id="trendChart" class="h-72" />
      </el-card>
      <el-card>
        <div class="flex justify-between items-center mb-2">
          <div class="text-slate-500 text-sm">分类占比</div>
          <el-radio-group v-model="catType" size="small" @change="onCatTypeChange">
            <el-radio-button :value="2">支出</el-radio-button>
            <el-radio-button :value="1">收入</el-radio-button>
          </el-radio-group>
        </div>
        <div id="catChart" class="h-72" />
      </el-card>
    </div>

    <el-card class="mt-4">
      <div id="entityChart" class="h-60" />
    </el-card>
  </div>
</template>
