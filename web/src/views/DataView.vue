<script setup lang="ts">
import { ref } from 'vue'
import { exportJSON, exportCSV } from '@/api/data'

const scope = ref('all')
const yearMonth = ref('')
const exporting = ref(false)

const scopeOptions = [
  { value: 'all', label: '全部数据' },
  { value: 'accounting', label: '记账数据' },
  { value: 'assets', label: '资产数据' },
  { value: 'todos', label: '待办数据' },
]

async function handleExportJSON() {
  exporting.value = true
  try {
    const res = await exportJSON(scope.value, yearMonth.value || undefined)
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
    downloadBlob(blob, `familyhub-export-${scope.value}.json`)
  } catch {
    alert('导出失败，请重试')
  } finally {
    exporting.value = false
  }
}

async function handleExportCSV() {
  exporting.value = true
  try {
    const res = await exportCSV(scope.value, yearMonth.value || undefined)
    const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8' })
    downloadBlob(blob, `familyhub-export-${scope.value}.csv`)
  } catch {
    alert('导出失败，请重试')
  } finally {
    exporting.value = false
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="space-y-5">
    <h1 class="text-lg font-bold text-text-primary">数据</h1>

    <div class="bg-bg-card rounded-xl p-5 border border-line space-y-4">
      <div>
        <label class="block text-sm text-text-secondary mb-1">导出范围</label>
        <select
          v-model="scope"
          class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary"
        >
          <option v-for="opt in scopeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>

      <div>
        <label class="block text-sm text-text-secondary mb-1">月份筛选（可选）</label>
        <input
          v-model="yearMonth"
          type="month"
          class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary"
        />
      </div>

      <div class="flex gap-3">
        <button
          :disabled="exporting"
          class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark disabled:opacity-50 transition-colors"
          @click="handleExportJSON"
        >
          {{ exporting ? '导出中...' : '导出 JSON' }}
        </button>
        <button
          :disabled="exporting || scope === 'all'"
          class="h-9 px-4 bg-bg-page border border-line text-text-primary rounded-lg text-sm hover:bg-gray-100 disabled:opacity-50 transition-colors"
          @click="handleExportCSV"
        >
          导出 CSV
        </button>
      </div>

      <p class="text-xs text-text-muted">CSV 导出仅支持单项数据范围（不支持"全部数据"）</p>
    </div>
  </div>
</template>