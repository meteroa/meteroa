<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import * as vehicleApi from '@/api/vehicle'
import type { VehicleListItem, FuelRecord, VehicleExpense } from '@/api/types'
import dayjs from 'dayjs'

const vehicles = ref<VehicleListItem[]>([])
const selectedVehicle = ref<VehicleListItem | null>(null)
const fuelRecords = ref<FuelRecord[]>([])
const expenses = ref<VehicleExpense[]>([])
const fuelStats = ref<any>(null)
const fuelTrend = computed<{ consumption: string | number | null; date: string }[]>(() => fuelStats.value?.trend || [])
const loading = ref(false)
const activeTab = ref<'info' | 'fuel' | 'expenses'>('info')

const trendMin = computed(() => {
  const trend = fuelStats.value?.trend || []
  if (trend.length === 0) return 0
  const min = Math.min(...trend.map((t: any) => Number(t.consumption) || 0))
  return Math.floor(min * 0.85 * 10) / 10
})

const trendRange = computed(() => {
  const trend = fuelStats.value?.trend || []
  if (trend.length === 0) return 1
  const max = Math.max(...trend.map((t: any) => Number(t.consumption) || 0))
  const range = Math.ceil(max * 1.15 * 10) / 10 - trendMin.value
  return range > 0 ? range : 1
})

async function fetchVehicles() {
  loading.value = true
  try {
    const res = await vehicleApi.getVehicles()
    if (res.code === 200 && res.data) {
      vehicles.value = res.data
      if (!selectedVehicle.value && res.data.length > 0) {
        selectVehicle(res.data[0])
      }
    }
  } finally {
    loading.value = false
  }
}

async function selectVehicle(v: VehicleListItem) {
  selectedVehicle.value = v
  activeTab.value = 'info'
  await loadVehicleData(v.id)
}

async function loadVehicleData(vehicleId: number) {
  const [fuelRes, expenseRes] = await Promise.allSettled([
    vehicleApi.getFuelRecords(vehicleId),
    vehicleApi.getVehicleExpenses(vehicleId),
  ])
  if (fuelRes.status === 'fulfilled' && fuelRes.value.code === 200 && fuelRes.value.data) {
    fuelRecords.value = (fuelRes.value.data as any).items || fuelRes.value.data as any || []
  }
  if (expenseRes.status === 'fulfilled' && expenseRes.value.code === 200 && expenseRes.value.data) {
    expenses.value = (expenseRes.value.data as any).items || expenseRes.value.data as any || []
  }
  // Load fuel stats for trend chart
  try {
    const statsRes = await vehicleApi.getFuelStats(vehicleId)
    if (statsRes.code === 200 && statsRes.data) {
      fuelStats.value = statsRes.data
    }
  } catch { /* ignore */ }
}

// Add vehicle
const showAddForm = ref(false)
const newVehicle = ref({ name: '', brand: '', series: '', plate: '', fuelType: '92#', defaultPrice: '' })

async function handleAddVehicle() {
  if (!newVehicle.value.name) return
  const res = await vehicleApi.createVehicle(newVehicle.value)
  if (res.code === 200) {
    showAddForm.value = false
    newVehicle.value = { name: '', brand: '', series: '', plate: '', fuelType: '92#', defaultPrice: '' }
    await fetchVehicles()
  }
}

// Delete expense
async function handleDeleteExpense(entityId: number, expenseId: number) {
  if (!confirm('确定删除此费用记录？')) return
  const res = await vehicleApi.deleteVehicleExpense(entityId, expenseId)
  if (res.code === 200 && selectedVehicle.value) {
    await loadVehicleData(selectedVehicle.value.id)
  }
}

const fuelTypeLabels: Record<string, string> = {
  '92#': '92#', '95#': '95#', '98#': '98#', 'diesel': '柴油', 'electric': '电动', 'hybrid': '混动',
}

const expenseTypeLabels: Record<string, string> = {
  insurance: '保险', maintenance: '保养', repair: '维修', toll: '过路费', parking: '停车', other: '其他',
}

onMounted(fetchVehicles)
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h1 class="text-lg font-bold text-text-primary">车辆</h1>
      <button
        class="h-8 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark transition-colors"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 新增车辆' }}
      </button>
    </div>

    <!-- Add vehicle form -->
    <div v-if="showAddForm" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
      <input v-model="newVehicle.name" type="text" placeholder="车辆名称 *" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <input v-model="newVehicle.brand" type="text" placeholder="品牌" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <input v-model="newVehicle.series" type="text" placeholder="车系" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <input v-model="newVehicle.plate" type="text" placeholder="车牌号" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <select v-model="newVehicle.fuelType" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary">
        <option v-for="(label, key) in fuelTypeLabels" :key="key" :value="key">{{ label }}</option>
      </select>
      <input v-model="newVehicle.defaultPrice" type="number" step="0.01" placeholder="默认油价（元/升）" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <button class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleAddVehicle">保存</button>
    </div>

    <!-- Vehicle list -->
    <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>
    <div v-else-if="vehicles.length === 0" class="text-sm text-text-muted py-8 text-center">暂无车辆</div>
    <div v-else class="flex gap-2 overflow-x-auto pb-2">
      <button
        v-for="v in vehicles"
        :key="v.id"
        class="shrink-0 px-4 py-2 rounded-lg text-sm border transition-colors"
        :class="selectedVehicle?.id === v.id ? 'bg-primary/10 border-primary text-primary' : 'bg-bg-card border-line text-text-secondary hover:border-primary/30'"
        @click="selectVehicle(v)"
      >
        🚗 {{ v.name }}
      </button>
    </div>

    <!-- Vehicle detail -->
    <template v-if="selectedVehicle">
      <!-- Tabs -->
      <div class="flex gap-1 bg-gray-100 rounded-lg p-0.5">
        <button
          v-for="tab in (['info', 'fuel', 'expenses'] as const)"
          :key="tab"
          class="px-3 py-1.5 text-xs rounded-md transition-colors"
          :class="activeTab === tab ? 'bg-bg-card text-primary shadow-sm' : 'text-text-muted'"
          @click="activeTab = tab"
        >
          {{ tab === 'info' ? '信息' : tab === 'fuel' ? '加油' : '费用' }}
        </button>
      </div>

      <!-- Info tab -->
      <div v-if="activeTab === 'info' && selectedVehicle.vehicleDetail" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div><span class="text-text-muted">品牌：</span><span class="text-text-primary">{{ selectedVehicle.vehicleDetail.brand }}</span></div>
          <div><span class="text-text-muted">车系：</span><span class="text-text-primary">{{ selectedVehicle.vehicleDetail.series }}</span></div>
          <div><span class="text-text-muted">车牌：</span><span class="text-text-primary">{{ selectedVehicle.vehicleDetail.plate }}</span></div>
          <div><span class="text-text-muted">里程：</span><span class="text-text-primary">{{ selectedVehicle.vehicleDetail.currentMileage?.toLocaleString() || '0' }} km</span></div>
          <div><span class="text-text-muted">油品：</span><span class="text-text-primary">{{ fuelTypeLabels[selectedVehicle.vehicleDetail.fuelType] || selectedVehicle.vehicleDetail.fuelType }}</span></div>
          <div v-if="selectedVehicle.vehicleDetail.purchaseAmount"><span class="text-text-muted">购入价：</span><span class="text-text-primary">¥{{ Number(selectedVehicle.vehicleDetail.purchaseAmount).toLocaleString() }}</span></div>
        </div>
      </div>

      <!-- Fuel tab -->
      <div v-if="activeTab === 'fuel'" class="space-y-3">
        <!-- Fuel trend chart -->
        <div v-if="fuelStats?.trend?.length" class="bg-white rounded-xl p-4 border border-gray-100">
          <div class="text-sm font-medium text-gray-900 mb-3">油耗趋势</div>
          <div class="relative h-40">
            <svg class="w-full h-full" :viewBox="`0 0 ${Math.max(fuelStats.trend.length - 1, 1) * 80 + 40} 160`">
              <!-- Grid line -->
              <line x1="30" y1="80" :x2="Math.max(fuelStats.trend.length - 1, 1) * 80 + 30" y2="80" stroke="#f0f0f0" stroke-width="1" stroke-dasharray="4" />
              <!-- Trend line -->
              <polyline
                :points="fuelStats.trend.map((t: any, i: number) => `${i * 80 + 30},${130 - ((Number(t.consumption) - trendMin) / trendRange) * 100}`).join(' ')"
                fill="none"
                stroke="#1fbe6b"
                stroke-width="2.5"
                stroke-linejoin="round"
              />
              <!-- Data points -->
              <circle
                v-for="(t, i) in fuelTrend"
                :key="i"
                :cx="i * 80 + 30"
                :cy="130 - ((Number(t.consumption) - trendMin) / trendRange) * 100"
                :r="Number(t.consumption) > 12 ? 5 : 4"
                :fill="Number(t.consumption) > 12 ? '#ea5b5b' : '#1fbe6b'"
              />
              <!-- X labels -->
              <text
                v-for="(t, i) in fuelTrend"
                :key="'x'+i"
                :x="i * 80 + 30"
                y="155"
                text-anchor="middle"
                font-size="10"
                fill="#8f9499"
              >{{ t.date?.substring(5) || '' }}</text>
            </svg>
          </div>
        </div>
        <div v-if="fuelRecords.length === 0" class="text-sm text-text-muted py-4 text-center">暂无加油记录</div>
        <div v-for="record in fuelRecords" :key="record.id" class="bg-bg-card rounded-xl px-4 py-3 border border-line">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-sm text-text-primary font-medium">{{ record.fuelDate }}</div>
              <div class="text-xs text-text-muted mt-0.5">
                {{ record.volume }}L · ¥{{ record.actualAmount }} · {{ record.mileage.toLocaleString() }}km
                <span v-if="record.consumption"> · {{ record.consumption }}L/100km</span>
                  <span v-if="record.consumption && Number(record.consumption) > 12" class="ml-1 px-1.5 py-0.5 text-xs bg-danger/15 text-danger rounded">异常</span>
              </div>
            </div>
            <span class="text-sm font-bold text-danger">-¥{{ record.actualAmount }}</span>
          </div>
        </div>
      </div>

      <!-- Expenses tab -->
      <div v-if="activeTab === 'expenses'" class="space-y-2">
        <div v-if="expenses.length === 0" class="text-sm text-text-muted py-4 text-center">暂无费用记录</div>
        <div v-for="expense in expenses" :key="expense.id" class="bg-bg-card rounded-xl px-4 py-3 border border-line flex items-center justify-between">
          <div>
            <div class="text-sm text-text-primary font-medium">{{ expenseTypeLabels[expense.expenseType] || expense.expenseType }}</div>
            <div class="text-xs text-text-muted mt-0.5">{{ expense.expenseDate }}{{ expense.remark ? ' · ' + expense.remark : '' }}</div>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-sm font-bold text-danger">-¥{{ Number(expense.amount).toFixed(2) }}</span>
            <button class="text-xs text-text-muted hover:text-danger" @click="handleDeleteExpense(selectedVehicle!.id, expense.id)">删除</button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>