<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { getAssets, getAssetChanges, createAsset } from '@/api/family'
import { request } from '@/api/client'
import { useToast } from '@/composables/toast'
import type { FamilyAsset, AssetChange } from '@/api/types'

const toast = useToast()

const assets = ref<FamilyAsset[]>([])
const loading = ref(false)
const showAddForm = ref(false)
const showEditForm = ref(false)
const editingAsset = ref<FamilyAsset | null>(null)
const changes = ref<AssetChange[]>([])
const viewingAssetId = ref<number | null>(null)

const newAsset = ref({ name: '', assetType: 'other', value: '', location: '', description: '' })
const editAsset = ref({ name: '', assetType: 'other', value: '', location: '', description: '' })

const assetTypeLabels: Record<string, string> = {
  property: '房产', vehicle: '车辆', deposit: '存款', investment: '投资', insurance: '保险', other: '其他',
}

async function fetchAssets() {
  loading.value = true
  try {
    const res = await getAssets()
    if (res.code === 200 && res.data) {
      assets.value = res.data
    }
  } finally {
    loading.value = false
  }
}

async function fetchChanges(assetId: number) {
  viewingAssetId.value = assetId
  const res = await getAssetChanges(assetId)
  if (res.code === 200 && res.data) {
    changes.value = res.data
  }
}

async function handleAddAsset() {
  if (!newAsset.value.name || !newAsset.value.value) return
  const res = await createAsset({
    name: newAsset.value.name,
    assetType: newAsset.value.assetType,
    value: newAsset.value.value,
    location: newAsset.value.location || null,
    description: newAsset.value.description || null,
  })
  if (res.code === 200) {
    showAddForm.value = false
    newAsset.value = { name: '', assetType: 'other', value: '', location: '', description: '' }
    toast.success('资产添加成功')
    await fetchAssets()
  }
}

function startEdit(asset: FamilyAsset) {
  editingAsset.value = asset
  editAsset.value = {
    name: asset.name,
    assetType: asset.assetType,
    value: asset.value,
    location: asset.location || '',
    description: asset.description || '',
  }
  showEditForm.value = true
}

async function handleEditAsset() {
  if (!editingAsset.value || !editAsset.value.name) return
  const res = await request<{ id: number }>(`/family/assets/${editingAsset.value.id}`, 'PUT', {
    name: editAsset.value.name,
    assetType: editAsset.value.assetType,
    value: editAsset.value.value,
    location: editAsset.value.location || null,
    description: editAsset.value.description || null,
  })
  if (res.code === 200) {
    showEditForm.value = false
    editingAsset.value = null
    toast.success('资产更新成功')
    await fetchAssets()
  }
}

async function handleDelete(id: number) {
  if (!confirm('确定删除此资产？')) return
  const res = await request<null>(`/family/assets/${id}`, 'DELETE')
  if (res.code === 200) {
    toast.success('资产已删除')
    await fetchAssets()
  }
}

function closeChanges() {
  viewingAssetId.value = null
  changes.value = []
}

const changeTypeLabels: Record<string, string> = {
  value_change: '价值变更', type_change: '类型变更', location_change: '位置变更', date_change: '日期变更',
}

onMounted(fetchAssets)
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h1 class="text-lg font-bold text-text-primary">资产</h1>
      <button
        class="h-8 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark transition-colors"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 新增' }}
      </button>
    </div>

    <!-- Add form -->
    <div v-if="showAddForm" class="bg-bg-card rounded-xl p-5 border border-line space-y-3">
      <input v-model="newAsset.name" type="text" placeholder="资产名称 *" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <select v-model="newAsset.assetType" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary">
        <option v-for="(label, key) in assetTypeLabels" :key="key" :value="key">{{ label }}</option>
      </select>
      <input v-model="newAsset.value" type="number" step="0.01" placeholder="价值 *" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <input v-model="newAsset.location" type="text" placeholder="位置（可选）" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <input v-model="newAsset.description" type="text" placeholder="描述（可选）" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
      <button class="h-9 px-4 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleAddAsset">保存</button>
    </div>

    <!-- Edit form -->
    <div v-if="showEditForm" class="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" @click.self="showEditForm = false">
      <div class="bg-bg-card rounded-xl p-5 w-full max-w-md border border-line space-y-3">
        <h2 class="text-sm font-bold text-text-primary">编辑资产</h2>
        <input v-model="editAsset.name" type="text" placeholder="资产名称" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <select v-model="editAsset.assetType" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary">
          <option v-for="(label, key) in assetTypeLabels" :key="key" :value="key">{{ label }}</option>
        </select>
        <input v-model="editAsset.value" type="number" step="0.01" placeholder="价值" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <input v-model="editAsset.location" type="text" placeholder="位置" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <input v-model="editAsset.description" type="text" placeholder="描述" class="w-full h-9 px-3 rounded-lg border border-line bg-bg-page text-sm outline-none focus:border-primary" />
        <div class="flex gap-2">
          <button class="flex-1 h-9 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark" @click="handleEditAsset">保存</button>
          <button class="flex-1 h-9 bg-gray-100 text-text-secondary rounded-lg text-sm hover:bg-gray-200" @click="showEditForm = false">取消</button>
        </div>
      </div>
    </div>

    <!-- Asset list -->
    <div v-if="loading" class="text-sm text-text-muted py-8 text-center">加载中...</div>
    <div v-else-if="assets.length === 0" class="text-sm text-text-muted py-8 text-center">暂无资产</div>
    <div v-else class="space-y-2">
      <div
        v-for="asset in assets"
        :key="asset.id"
        class="bg-bg-card rounded-xl px-4 py-3 border border-line"
      >
        <div class="flex items-center justify-between">
          <div class="min-w-0">
            <div class="text-sm text-text-primary font-medium">{{ asset.name }}</div>
            <div class="text-xs text-text-muted mt-0.5">
              {{ assetTypeLabels[asset.assetType] || asset.assetTypeLabel }}
              <span v-if="asset.location"> · {{ asset.location }}</span>
            </div>
          </div>
          <span class="text-sm font-bold text-text-primary shrink-0">¥{{ Number(asset.value).toFixed(2) }}</span>
        </div>
        <div class="flex gap-2 mt-2">
          <button class="text-xs text-primary hover:underline" @click="fetchChanges(asset.id)">变更</button>
          <button class="text-xs text-info hover:underline" @click="startEdit(asset)">编辑</button>
          <button class="text-xs text-danger hover:underline" @click="handleDelete(asset.id)">删除</button>
        </div>
      </div>
    </div>

    <!-- Change history modal -->
    <div v-if="viewingAssetId !== null" class="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" @click.self="closeChanges">
      <div class="bg-bg-card rounded-xl p-5 w-full max-w-md max-h-[80vh] overflow-y-auto border border-line">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-sm font-bold text-text-primary">变更记录</h2>
          <button class="text-text-muted hover:text-text-primary text-lg" @click="closeChanges">✕</button>
        </div>
        <div v-if="changes.length === 0" class="text-sm text-text-muted text-center py-4">暂无变更记录</div>
        <div v-else class="space-y-3">
          <div v-for="change in changes" :key="change.id" class="border-b border-line pb-3 last:border-0">
            <div class="text-xs text-text-muted">{{ changeTypeLabels[change.changeType] || change.changeType }} · {{ change.operator?.nickname }}</div>
            <div class="text-sm text-text-primary mt-1">
              {{ String(change.oldValue) }} → {{ String(change.newValue) }}
            </div>
            <div v-if="change.remark" class="text-xs text-text-muted mt-0.5">{{ change.remark }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>