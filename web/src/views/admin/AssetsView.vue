<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'
import MtIcon from '@/components/MtIcon.vue'

const rows = ref<adminApi.AdminAssetRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  assetType: '',
  familyId: undefined as number | undefined,
  status: undefined as number | undefined,
})
const families = ref<adminApi.AdminFamilyRow[]>([])
const familyMembers = ref<adminApi.AdminUserRow[]>([])

const assetTypes = [
  { label: '金融资产', value: 'financial', icon: 'wallet' },
  { label: '不动产', value: 'real_estate', icon: 'home' },
  { label: '实物资产', value: 'physical', icon: 'car' },
  { label: '其他资产', value: 'other', icon: 'box' },
]

const typeLabel = (v: string) => assetTypes.find(t => t.value === v)?.label || v
const typeIcon = (v: string) => assetTypes.find(t => t.value === v)?.icon || 'box'

function getImgUrl(url?: string | null) {
  if (!url) return ''
  if (url.startsWith('http') || url.startsWith('blob:')) return url
  const base = localStorage.getItem('admin_api_base') || (import.meta.env.VITE_API_BASE_URL as string) || ''
  const origin = base.replace(/\/api\/?$/, '')
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
}

const totalValue = computed(() =>
  rows.value.reduce((sum, r) => sum + (parseFloat(r.value) || 0), 0)
)
const totalCost = computed(() =>
  rows.value.reduce((sum, r) => sum + (parseFloat(r.cost || '0') || 0), 0)
)
const netDiff = computed(() => totalValue.value - totalCost.value)
const countByType = computed(() => {
  const map: Record<string, number> = {}
  for (const r of rows.value) {
    map[r.assetType] = (map[r.assetType] || 0) + 1
  }
  return map
})

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getAssets({ ...query })
    if (res.code === 200 && res.data) {
      rows.value = res.data.items || []
      total.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

async function loadFamilies() {
  try {
    const f = await adminApi.getFamilies({ page: 1, size: 200 })
    if (f.code === 200) families.value = f.data?.items || []
  } catch {
    /* ignore */
  }
}

async function loadMembers(fId?: number) {
  if (!fId) {
    familyMembers.value = []
    return
  }
  try {
    const res = await adminApi.getUsers({ size: 100 })
    if (res.code === 200) {
      familyMembers.value = (res.data?.items || []).filter(u => u.currentFamilyId === fId)
    }
  } catch {
    /* ignore */
  }
}

function onSearch() { query.page = 1; load() }
function onTypeChange() { query.page = 1; load() }
function onPage(p: number) { query.page = p; load() }

function resetQuery() {
  query.page = 1
  query.keyword = ''
  query.assetType = ''
  query.familyId = undefined
  query.status = undefined
  load()
}

const selectedRows = ref<adminApi.AdminAssetRow[]>([])
function handleSelectionChange(val: adminApi.AdminAssetRow[]) {
  selectedRows.value = val
}

async function handleArchive(row: adminApi.AdminAssetRow) {
  try {
    await ElMessageBox.confirm(`确定归档资产「${row.name}」吗？归档后前端看板将隐藏此项，历史明细仍会保留。`, '归档确认', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAsset(row.id, { hard: false })
    if (res.code === 200) {
      ElMessage.success('已归档')
      load()
    } else ElMessage.error(res.msg || '操作失败')
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

async function handleRestore(row: adminApi.AdminAssetRow) {
  try {
    const res = await adminApi.restoreAsset(row.id)
    if (res.code === 200) {
      ElMessage.success('已恢复为正常状态')
      load()
    } else ElMessage.error(res.msg || '恢复失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleHardDelete(row: adminApi.AdminAssetRow) {
  try {
    await ElMessageBox.confirm(
      `确定彻底删除资产「${row.name}」吗？物理删除后不可恢复，关联的专属照片也将自动清理。`,
      '彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAsset(row.id, { hard: true })
    if (res.code === 200) {
      ElMessage.success(res.data?.retainedFiles?.length ? `已彻底删除（${res.data.retainedFiles.length} 个共享文件已保留）` : '已彻底删除')
      load()
    } else ElMessage.error(res.msg || '操作失败')
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `确定批量彻底删除选中的 ${ids.length} 个资产吗？操作不可恢复。`,
      '批量彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    const res = await adminApi.batchDeleteAssets(ids, true)
    if (res.code === 200 && res.data) {
      ElMessage.success(`已批量删除 ${res.data.count} 个资产`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch {
    ElMessage.error('操作异常')
  }
}

// ── 新增 / 编辑弹窗 ──
const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const uploadLoading = ref(false)
const formEstimating = ref(false)
const formEstimateNote = ref('')

const form = reactive({
  familyId: undefined as number | undefined,
  ownerId: undefined as number | undefined,
  name: '',
  assetType: 'financial',
  value: '',
  cost: '',
  purchaseDate: '',
  location: '',
  description: '',
  pics: '',
  status: 1,
})

const imageList = computed({
  get: () => (form.pics ? form.pics.split(',').filter(Boolean) : []),
  set: (val: string[]) => { form.pics = val.join(',') },
})

function openCreate() {
  editingId.value = null
  formEstimateNote.value = ''
  Object.assign(form, {
    familyId: families.value[0]?.id,
    ownerId: undefined,
    name: '',
    assetType: 'financial',
    value: '',
    cost: '',
    purchaseDate: '',
    location: '',
    description: '',
    pics: '',
    status: 1,
  })
  if (form.familyId) loadMembers(form.familyId)
  dialogVisible.value = true
}

function openEdit(row: adminApi.AdminAssetRow) {
  editingId.value = row.id
  formEstimateNote.value = ''
  Object.assign(form, {
    familyId: row.familyId,
    ownerId: row.ownerId || undefined,
    name: row.name,
    assetType: row.assetType,
    value: row.value,
    cost: row.cost || '',
    purchaseDate: row.purchaseDate || '',
    location: row.location || '',
    description: row.description || '',
    pics: row.pics || '',
    status: row.status,
  })
  loadMembers(row.familyId)
  dialogVisible.value = true
}

async function estimateInForm() {
  if (!form.name.trim()) {
    ElMessage.warning('请先填写资产名称')
    return
  }
  formEstimating.value = true
  formEstimateNote.value = ''
  try {
    const res = await adminApi.aiEstimateAsset({
      id: editingId.value || undefined,
      familyId: form.familyId,
      name: form.name,
      assetType: form.assetType,
      value: form.value,
      cost: form.cost,
      purchaseDate: form.purchaseDate,
      location: form.location,
      description: form.description,
    })
    if (res.code === 200 && res.data) {
      form.value = String(res.data.estimatedValue)
      const tag = res.data.source === 'ai' ? `AI (${res.data.model})` : res.data.model
      formEstimateNote.value = `${tag}：${res.data.reasoning}`
      ElMessage.success(`已填入参考估值 ¥${res.data.estimatedValue.toLocaleString()}`)
    } else {
      ElMessage.error(res.msg || '估值失败')
    }
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.msg || err?.message || 'AI 估值请求失败')
  } finally {
    formEstimating.value = false
  }
}

async function handleAssetFileUpload(e: Event) {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return
  uploadLoading.value = true
  try {
    const res = await adminApi.uploadAdminFile(target.files[0])
    if (res.code === 200 && res.data?.url) {
      imageList.value = [...imageList.value, res.data.url]
      ElMessage.success('图片上传成功')
    } else {
      ElMessage.error(res.msg || '上传失败')
    }
  } catch {
    ElMessage.error('上传网络异常')
  } finally {
    uploadLoading.value = false
    target.value = ''
  }
}

function removeAssetImage(idx: number) {
  const list = [...imageList.value]
  list.splice(idx, 1)
  imageList.value = list
}

async function save() {
  if (!form.familyId || !form.name) {
    ElMessage.warning('请填写所属家庭与资产名称')
    return
  }
  const payload = {
    name: form.name,
    assetType: form.assetType,
    value: form.value,
    cost: form.cost,
    purchaseDate: form.purchaseDate,
    location: form.location,
    description: form.description,
    pics: form.pics,
    ownerId: form.ownerId,
    status: form.status,
  }
  try {
    const res = editingId.value
      ? await adminApi.updateAsset(editingId.value, payload)
      : await adminApi.createAsset({ familyId: form.familyId, ...payload })
    if (res.code === 200) {
      ElMessage.success('保存成功')
      dialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

// ── 单项资产 AI 快捷估值弹窗 ──
const singleEstVisible = ref(false)
const singleEstLoading = ref(false)
const singleEstApplying = ref(false)
const singleEstTarget = ref<adminApi.AdminAssetRow | null>(null)
const singleEstResult = ref<adminApi.AdminAssetAiEstimateResult | null>(null)

async function openSingleEstimate(row: adminApi.AdminAssetRow) {
  singleEstTarget.value = row
  singleEstResult.value = null
  singleEstVisible.value = true
  singleEstLoading.value = true
  try {
    const res = await adminApi.aiEstimateAsset({ id: row.id })
    if (res.code === 200 && res.data) {
      singleEstResult.value = res.data
    } else {
      ElMessage.error(res.msg || '估值失败')
    }
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.msg || err?.message || 'AI 估值请求失败')
  } finally {
    singleEstLoading.value = false
  }
}

async function applySingleEstimate() {
  if (!singleEstTarget.value || !singleEstResult.value) return
  singleEstApplying.value = true
  try {
    const res = await adminApi.applyAssetValuations([
      {
        id: singleEstTarget.value.id,
        value: singleEstResult.value.estimatedValue,
        reason: singleEstResult.value.reasoning,
      },
    ])
    if (res.code === 200) {
      ElMessage.success('已更新资产当前估值并记录变动历史')
      singleEstVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '更新失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    singleEstApplying.value = false
  }
}

// ── 资产组合 AI 综合评估抽屉 ──
const aiDrawerVisible = ref(false)
const aiEvaluating = ref(false)
const aiApplying = ref(false)
const aiReport = ref<adminApi.AdminAssetAiEvaluateResult | null>(null)
const checkedReviewIds = ref<number[]>([])

const totalDelta = computed(() => {
  if (!aiReport.value) return 0
  return aiReport.value.estimatedTotalValue - aiReport.value.currentTotalValue
})

async function runPortfolioEvaluation() {
  aiDrawerVisible.value = true
  aiEvaluating.value = true
  try {
    const res = await adminApi.aiEvaluateAssets({
      familyId: query.familyId,
      status: query.status !== undefined ? query.status : 1,
    })
    if (res.code === 200 && res.data) {
      aiReport.value = res.data
      checkedReviewIds.value = res.data.assetReviews
        .filter(r => Math.abs(r.delta) > 0)
        .map(r => r.id)
    } else {
      ElMessage.error(res.msg || 'AI 评估失败')
    }
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.msg || err?.message || 'AI 评估请求失败')
  } finally {
    aiEvaluating.value = false
  }
}

function toggleReviewCheck(id: number, checked: boolean) {
  if (checked) {
    if (!checkedReviewIds.value.includes(id)) checkedReviewIds.value = [...checkedReviewIds.value, id]
  } else {
    checkedReviewIds.value = checkedReviewIds.value.filter(x => x !== id)
  }
}

async function applyCheckedValuations() {
  if (!aiReport.value || checkedReviewIds.value.length === 0) return
  const picked = aiReport.value.assetReviews.filter(r => checkedReviewIds.value.includes(r.id))
  if (picked.length === 0) return

  aiApplying.value = true
  try {
    const res = await adminApi.applyAssetValuations(
      picked.map(item => ({
        id: item.id,
        value: item.suggestedValue,
        reason: item.reason,
      }))
    )
    if (res.code === 200 && res.data) {
      ElMessage.success(
        res.data.updatedCount > 0
          ? `已同步更新 ${res.data.updatedCount} 项资产估值`
          : '所选资产估值已与建议值一致，无需变更'
      )
      await load()
      if (res.data.updatedCount > 0) {
        await runPortfolioEvaluation()
      }
    } else {
      ElMessage.error(res.msg || '批量应用失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    aiApplying.value = false
  }
}

function verdictTone(verdict: string) {
  if (verdict === '偏高估') return 'warning'
  if (verdict === '略低估') return 'success'
  return 'info'
}

onMounted(() => {
  load()
  loadFamilies()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 顶部极简资产指标带（无 emoji 图标块，细线分隔，等宽数字） -->
    <section class="mt-card asset-kpi-strip" aria-label="资产总览指标">
      <div class="asset-kpi-cell">
        <span class="asset-kpi-label">当前筛选总估值</span>
        <span class="asset-kpi-val mt-num">¥{{ totalValue.toLocaleString('zh-CN') }}</span>
        <span class="asset-kpi-sub">本页共 {{ rows.length }} 项资产</span>
      </div>
      <div class="asset-kpi-cell">
        <span class="asset-kpi-label">初始购入总成本</span>
        <span class="asset-kpi-val mt-num">¥{{ totalCost.toLocaleString('zh-CN') }}</span>
        <span class="asset-kpi-sub">含已登记购置原值</span>
      </div>
      <div class="asset-kpi-cell">
        <span class="asset-kpi-label">账面净差额</span>
        <span class="asset-kpi-val mt-num" :class="netDiff >= 0 ? 'val-positive' : 'val-negative'">
          {{ netDiff >= 0 ? '+' : '' }}¥{{ netDiff.toLocaleString('zh-CN') }}
        </span>
        <span class="asset-kpi-sub">估值与成本差额</span>
      </div>
      <div class="asset-kpi-cell">
        <span class="asset-kpi-label">分类分布</span>
        <div class="asset-type-breakdown mt-num">
          <span>金融 {{ countByType['financial'] || 0 }}</span>
          <span>不动产 {{ countByType['real_estate'] || 0 }}</span>
          <span>实物 {{ countByType['physical'] || 0 }}</span>
          <span>其他 {{ countByType['other'] || 0 }}</span>
        </div>
        <span class="asset-kpi-sub">可按上方条件筛选统计</span>
      </div>
    </section>

    <!-- 表格与操作区 -->
    <el-card>
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <el-select
            v-model="query.familyId"
            placeholder="全部家庭"
            clearable
            class="w-36"
            @change="onSearch"
          >
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-select v-model="query.assetType" placeholder="全部类型" clearable class="w-32" @change="onTypeChange">
            <el-option v-for="t in assetTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
          <el-select v-model="query.status" placeholder="全部状态" clearable class="w-28" @change="onSearch">
            <el-option label="正常" :value="1" />
            <el-option label="已归档" :value="0" />
          </el-select>
          <el-input v-model="query.keyword" placeholder="搜索资产名称或存放位置" clearable class="w-48" @keyup.enter="onSearch" />
          <el-button @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量删除 ({{ selectedRows.length }})
          </el-button>
          <el-button class="ai-eval-btn" @click="runPortfolioEvaluation">
            <MtIcon name="sparkle" :size="15" class="mr-1.5" />
            <span>AI 评估当前资产</span>
          </el-button>
          <el-button type="primary" @click="openCreate">
            新增资产
          </el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="44" align="center" />
        <el-table-column label="外观" width="76" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.pics"
              :src="getImgUrl(row.pics.split(',')[0])"
              fit="cover"
              class="asset-thumb"
              :preview-src-list="row.pics.split(',').map(getImgUrl)"
              preview-teleported
            />
            <span v-else class="asset-thumb-fallback">
              <MtIcon :name="typeIcon(row.assetType)" :size="17" />
            </span>
          </template>
        </el-table-column>

        <el-table-column prop="name" label="资产名称" min-width="148" />
        <el-table-column label="类型" width="112">
          <template #default="{ row }">
            <span class="asset-type-chip">
              <MtIcon :name="typeIcon(row.assetType)" :size="13" />
              <span>{{ typeLabel(row.assetType) }}</span>
            </span>
          </template>
        </el-table-column>
        <el-table-column label="当前估值" width="124" align="right">
          <template #default="{ row }">
            <span class="font-semibold mt-num val-positive">¥{{ Number(row.value).toLocaleString('zh-CN') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="购入成本" width="116" align="right">
          <template #default="{ row }">
            <span class="mt-num asset-cost-text">{{ row.cost ? `¥${Number(row.cost).toLocaleString('zh-CN')}` : '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="purchaseDate" label="购入日期" width="112" />
        <el-table-column prop="location" label="存放位置" min-width="120" show-overflow-tooltip />
        <el-table-column prop="familyName" label="家庭" width="108" />
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '正常' : '归档' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="224" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openSingleEstimate(row)">AI 估值</el-button>
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 1" link type="warning" @click="handleArchive(row)">归档</el-button>
            <el-button v-else link type="success" @click="handleRestore(row)">恢复</el-button>
            <el-button link type="danger" @click="handleHardDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.size"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="(sz: number) => { query.size = sz; query.page = 1; load() }"
          @current-change="onPage"
        />
      </div>
    </el-card>

    <!-- 资产新增 / 编辑对话框 -->
    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑资产详情' : '新增家庭资产'" width="560px">
      <el-form label-width="90px">
        <div class="grid grid-cols-2 gap-3">
          <el-form-item label="所属家庭" required>
            <el-select v-model="form.familyId" class="w-full" @change="loadMembers(form.familyId)">
              <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="所属成员">
            <el-select v-model="form.ownerId" placeholder="全家共有或指定人" clearable class="w-full">
              <el-option v-for="m in familyMembers" :key="m.id" :label="m.nickname || m.phone" :value="m.id" />
            </el-select>
          </el-form-item>
        </div>

        <el-form-item label="资产名称" required>
          <el-input v-model="form.name" placeholder="如：三室两厅住宅 / 定期理财 / 车牌号" />
        </el-form-item>

        <div class="grid grid-cols-2 gap-3">
          <el-form-item label="资产类型" required>
            <el-select v-model="form.assetType" class="w-full">
              <el-option v-for="t in assetTypes" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="购入日期">
            <el-date-picker v-model="form.purchaseDate" type="date" value-format="YYYY-MM-DD" class="!w-full" />
          </el-form-item>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <el-form-item label="当前估值" required>
            <div class="flex items-center gap-2 w-full">
              <el-input v-model="form.value" placeholder="当前价值（元）" />
              <el-button :loading="formEstimating" class="shrink-0" @click="estimateInForm">
                AI 估价
              </el-button>
            </div>
          </el-form-item>
          <el-form-item label="购入成本">
            <el-input v-model="form.cost" placeholder="初始成本（元）" />
          </el-form-item>
        </div>

        <div v-if="formEstimateNote" class="estimate-inline-note mb-4">
          <MtIcon name="sparkle" :size="14" class="shrink-0 mt-0.5" />
          <span>{{ formEstimateNote }}</span>
        </div>

        <el-form-item label="存放位置">
          <el-input v-model="form.location" placeholder="如：主卧保险柜 / 银行账户 / 地下车位" />
        </el-form-item>

        <el-form-item label="备注说明">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="资产补充说明信息" />
        </el-form-item>

        <el-form-item label="资产图片">
          <div class="flex flex-wrap gap-2 items-center">
            <div v-for="(img, idx) in imageList" :key="idx" class="asset-upload-item">
              <el-image :src="getImgUrl(img)" fit="cover" class="w-full h-full" />
              <button
                type="button"
                class="asset-upload-remove"
                aria-label="移除图片"
                @click="removeAssetImage(idx)"
              >
                <MtIcon name="x" :size="11" />
              </button>
            </div>
            <label
              class="asset-upload-dropzone"
              :class="{ 'is-disabled': uploadLoading }"
            >
              <MtIcon name="upload" :size="16" />
              <span class="text-[11px] mt-1">{{ uploadLoading ? '上传中' : '上传图片' }}</span>
              <input type="file" accept="image/*" class="hidden" @change="handleAssetFileUpload" />
            </label>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="flex items-center justify-end gap-2">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" @click="save">保存</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 单项资产 AI 估值弹窗 -->
    <el-dialog v-model="singleEstVisible" title="单资产 AI 估值" width="480px">
      <div v-if="singleEstLoading" class="py-8 text-center asset-muted-text">
        正在分析市场行情与折旧曲线…
      </div>
      <div v-else-if="singleEstTarget && singleEstResult" class="space-y-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-[15px] font-semibold" style="color: var(--mt-text-primary);">{{ singleEstTarget.name }}</div>
            <div v-if="singleEstResult.matchedVehicle" class="text-[12px] mt-0.5 asset-muted-text">
              已自动匹配车辆档案：{{ singleEstResult.matchedVehicle }}
            </div>
          </div>
          <el-tag size="small" :type="singleEstResult.source === 'ai' ? 'success' : 'info'">
            {{ singleEstResult.source === 'ai' ? singleEstResult.model : '本地基准模型' }}
          </el-tag>
        </div>

        <div class="single-est-compare">
          <div>
            <div class="text-[12px] asset-muted-text">当前账面估值</div>
            <div class="text-[20px] font-bold mt-num mt-1" style="color: var(--mt-text-primary);">
              ¥{{ Number(singleEstTarget.value || 0).toLocaleString('zh-CN') }}
            </div>
          </div>
          <MtIcon name="arrowRight" :size="18" class="asset-muted-text shrink-0" />
          <div>
            <div class="text-[12px] asset-muted-text">AI 建议估值</div>
            <div class="text-[20px] font-bold mt-num mt-1 val-positive">
              ¥{{ singleEstResult.estimatedValue.toLocaleString('zh-CN') }}
            </div>
          </div>
          <div class="ml-auto text-right">
            <div class="text-[12px] asset-muted-text">折旧参考</div>
            <div class="text-[13px] font-semibold mt-1" style="color: var(--mt-text-secondary);">
              {{ singleEstResult.depreciationRate || '—' }}
            </div>
          </div>
        </div>

        <div class="estimate-inline-note">
          <MtIcon name="sparkle" :size="14" class="shrink-0 mt-0.5" />
          <span>{{ singleEstResult.reasoning }}</span>
        </div>
      </div>

      <template #footer>
        <div class="flex items-center justify-end gap-2">
          <el-button @click="singleEstVisible = false">关闭</el-button>
          <el-button
            v-if="singleEstResult"
            type="primary"
            :loading="singleEstApplying"
            @click="applySingleEstimate"
          >
            应用此估值
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 资产组合 AI 综合评估抽屉 -->
    <el-drawer
      v-model="aiDrawerVisible"
      title="AI 资产综合评估报告"
      size="680px"
      destroy-on-close
    >
      <div v-if="aiEvaluating" class="py-16 text-center space-y-3">
        <div class="text-[14px] font-medium" style="color: var(--mt-text-primary);">正在汇总家庭资产、车辆里程与近半年收支数据进行 AI 评估…</div>
        <div class="text-[12px] asset-muted-text">大模型推理通常需要 5 到 20 秒，若未配置密钥将自动切换本地量化模型</div>
      </div>

      <div v-else-if="aiReport" class="space-y-5">
        <!-- 报告元信息与重跑按钮 -->
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <el-tag size="small" :type="aiReport.source === 'ai' ? 'success' : 'info'">
              {{ aiReport.source === 'ai' ? `大模型：${aiReport.model}` : '本地量化基准模型' }}
            </el-tag>
            <span class="text-[12px] asset-muted-text">{{ aiReport.scopeLabel }}</span>
          </div>
          <el-button size="small" @click="runPortfolioEvaluation">
            <MtIcon name="refresh" :size="14" class="mr-1" />
            <span>重新评估</span>
          </el-button>
        </div>

        <!-- 顶部健康度与总估值对比 -->
        <div v-if="!aiReport.empty" class="eval-hero-grid">
          <div class="eval-score-box">
            <span class="text-[12px] asset-muted-text">资产健康评分</span>
            <div class="flex items-baseline gap-2 mt-1">
              <span class="text-[32px] font-bold leading-none mt-num val-positive">{{ aiReport.healthScore }}</span>
              <span class="text-[12px] asset-muted-text">/ 100</span>
            </div>
            <el-tag size="small" class="mt-2" :type="aiReport.healthScore >= 70 ? 'success' : 'warning'">
              {{ aiReport.healthLevel }}
            </el-tag>
          </div>

          <div class="eval-totals-box">
            <div class="grid grid-cols-3 gap-3">
              <div>
                <div class="text-[12px] asset-muted-text">账面总估值</div>
                <div class="text-[17px] font-bold mt-num mt-1" style="color: var(--mt-text-primary);">
                  ¥{{ aiReport.currentTotalValue.toLocaleString('zh-CN') }}
                </div>
              </div>
              <div>
                <div class="text-[12px] asset-muted-text">AI 重估总值</div>
                <div class="text-[17px] font-bold mt-num mt-1 val-positive">
                  ¥{{ aiReport.estimatedTotalValue.toLocaleString('zh-CN') }}
                </div>
              </div>
              <div>
                <div class="text-[12px] asset-muted-text">重估差额</div>
                <div class="text-[17px] font-bold mt-num mt-1" :class="totalDelta >= 0 ? 'val-positive' : 'val-negative'">
                  {{ totalDelta >= 0 ? '+' : '' }}¥{{ totalDelta.toLocaleString('zh-CN') }}
                </div>
              </div>
            </div>
            <p class="text-[13px] leading-relaxed mt-3" style="color: var(--mt-text-secondary);">
              {{ aiReport.summary }}
            </p>
          </div>
        </div>

        <div v-else class="py-8 text-center text-[13.5px] asset-muted-text">
          {{ aiReport.summary }}
        </div>

        <!-- 四维健康指标 -->
        <div v-if="aiReport.dimensions.length > 0" class="space-y-3">
          <h3 class="text-[14px] font-semibold" style="color: var(--mt-text-primary);">四维结构诊断</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div v-for="dim in aiReport.dimensions" :key="dim.key" class="eval-dim-item">
              <div class="flex items-center justify-between text-[13px]">
                <span class="font-medium" style="color: var(--mt-text-primary);">{{ dim.label }}</span>
                <span class="mt-num font-semibold val-positive">{{ dim.score }} 分</span>
              </div>
              <div class="eval-bar-track mt-2">
                <div class="eval-bar-fill" :style="{ width: `${Math.max(4, Math.min(100, dim.score))}%` }" />
              </div>
              <div class="text-[12px] mt-2 asset-muted-text">{{ dim.comment }}</div>
            </div>
          </div>
        </div>

        <!-- 逐项重估建议（支持勾选批量同步更新） -->
        <div v-if="aiReport.assetReviews.length > 0" class="space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <h3 class="text-[14px] font-semibold" style="color: var(--mt-text-primary);">逐项资产重估建议</h3>
            <el-button
              type="primary"
              size="small"
              :disabled="checkedReviewIds.length === 0"
              :loading="aiApplying"
              @click="applyCheckedValuations"
            >
              应用所选估值 ({{ checkedReviewIds.length }})
            </el-button>
          </div>

          <div class="space-y-2">
            <div v-for="item in aiReport.assetReviews" :key="item.id" class="eval-review-row">
              <div class="flex items-start gap-3">
                <el-checkbox
                  :model-value="checkedReviewIds.includes(item.id)"
                  @change="(v: boolean | string | number) => toggleReviewCheck(item.id, Boolean(v))"
                />
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="text-[13.5px] font-semibold truncate" style="color: var(--mt-text-primary);">{{ item.name }}</span>
                      <el-tag size="small" :type="verdictTone(item.verdict)">{{ item.verdict }}</el-tag>
                    </div>
                    <div class="flex items-center gap-2 text-[13px] mt-num shrink-0">
                      <span class="asset-muted-text">¥{{ item.currentValue.toLocaleString('zh-CN') }}</span>
                      <MtIcon name="arrowRight" :size="13" class="asset-muted-text" />
                      <span class="font-semibold val-positive">¥{{ item.suggestedValue.toLocaleString('zh-CN') }}</span>
                      <span class="text-[12px]" :class="item.delta >= 0 ? 'val-positive' : 'val-negative'">
                        ({{ item.delta >= 0 ? '+' : '' }}{{ item.delta.toLocaleString('zh-CN') }})
                      </span>
                    </div>
                  </div>
                  <div v-if="item.matchedVehicle" class="text-[11.5px] mt-1 asset-muted-text">
                    关联车辆：{{ item.matchedVehicle }}
                  </div>
                  <div class="text-[12.5px] mt-1 leading-relaxed" style="color: var(--mt-text-secondary);">
                    {{ item.reason }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 风险提示与优化建议 -->
        <div v-if="aiReport.risks.length || aiReport.suggestions.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="eval-list-panel">
            <div class="flex items-center gap-2 text-[13.5px] font-semibold mb-2" style="color: var(--mt-ice-text);">
              <MtIcon name="alertCircle" :size="15" />
              <span>关注与风险</span>
            </div>
            <ul class="space-y-2 text-[12.5px] leading-relaxed" style="color: var(--mt-text-secondary);">
              <li v-for="(r, idx) in aiReport.risks" :key="idx">{{ r }}</li>
            </ul>
          </div>
          <div class="eval-list-panel">
            <div class="flex items-center gap-2 text-[13.5px] font-semibold mb-2" style="color: var(--mt-income-text);">
              <MtIcon name="checkCircle" :size="15" />
              <span>配置与优化建议</span>
            </div>
            <ul class="space-y-2 text-[12.5px] leading-relaxed" style="color: var(--mt-text-secondary);">
              <li v-for="(s, idx) in aiReport.suggestions" :key="idx">{{ s }}</li>
            </ul>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.asset-kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  overflow: hidden;
}

@media (max-width: 1023px) {
  .asset-kpi-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.asset-kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px;
  border-right: 1px solid var(--mt-border-subtle);
}

.asset-kpi-cell:last-child {
  border-right: 0;
}

.asset-kpi-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--mt-text-secondary);
}

.asset-kpi-val {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--mt-text-primary);
}

.asset-kpi-sub {
  font-size: 12px;
  color: var(--mt-text-tertiary);
}

.asset-type-breakdown {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--mt-text-primary);
}

.val-positive {
  color: var(--mt-income-text);
}

.val-negative {
  color: var(--mt-expense-text);
}

.asset-cost-text,
.asset-muted-text {
  color: var(--mt-text-tertiary);
}

.ai-eval-btn {
  border-color: var(--mt-brand-border);
  background: var(--mt-jade-50);
  color: var(--mt-jade-700);
}
.ai-eval-btn:hover {
  border-color: var(--mt-brand-primary);
  background: var(--mt-jade-100);
  color: var(--mt-jade-800);
}

.asset-thumb {
  width: 40px;
  height: 40px;
  border-radius: var(--mt-radius-sm);
  border: 1px solid var(--mt-border-subtle);
}

.asset-thumb-fallback {
  width: 40px;
  height: 40px;
  border-radius: var(--mt-radius-sm);
  background: var(--mt-bg-surface-hover);
  border: 1px solid var(--mt-border-subtle);
  color: var(--mt-text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.asset-type-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--mt-radius-xs);
  background: var(--mt-bg-surface-hover);
  color: var(--mt-text-secondary);
  font-size: 12px;
  font-weight: 500;
}

.estimate-inline-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  border-radius: var(--mt-radius-sm);
  background: var(--mt-jade-50);
  border: 1px solid var(--mt-brand-border);
  color: var(--mt-text-secondary);
  font-size: 12.5px;
  line-height: 1.5;
}

.asset-upload-item {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: var(--mt-radius-sm);
  border: 1px solid var(--mt-border-default);
  overflow: hidden;
}

.asset-upload-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 18px;
  height: 18px;
  border-radius: var(--mt-radius-full);
  border: 0;
  background: var(--mt-expense-hover);
  color: var(--mt-text-inverse);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.asset-upload-dropzone {
  width: 64px;
  height: 64px;
  border-radius: var(--mt-radius-sm);
  border: 1px dashed var(--mt-border-strong);
  color: var(--mt-text-tertiary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color var(--mt-dur-fast) var(--mt-ease-out), color var(--mt-dur-fast) var(--mt-ease-out);
}
.asset-upload-dropzone:hover {
  border-color: var(--mt-brand-primary);
  color: var(--mt-jade-700);
}
.asset-upload-dropzone.is-disabled {
  opacity: 0.55;
  pointer-events: none;
}

.single-est-compare {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  border-radius: var(--mt-radius-md);
  background: var(--mt-bg-surface-hover);
  border: 1px solid var(--mt-border-subtle);
}

.eval-hero-grid {
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  border-radius: var(--mt-radius-md);
  background: var(--mt-bg-surface-hover);
  border: 1px solid var(--mt-border-subtle);
}

@media (max-width: 639px) {
  .eval-hero-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.eval-score-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding-right: 16px;
  border-right: 1px solid var(--mt-border-subtle);
}

.eval-totals-box {
  min-width: 0;
}

.eval-dim-item {
  padding: 12px 16px;
  border-radius: var(--mt-radius-md);
  background: var(--mt-bg-surface);
  border: 1px solid var(--mt-border-subtle);
}

.eval-bar-track {
  height: 6px;
  border-radius: var(--mt-radius-full);
  background: var(--mt-bg-subtle);
  overflow: hidden;
}

.eval-bar-fill {
  height: 100%;
  border-radius: var(--mt-radius-full);
  background: var(--mt-brand-primary);
}

.eval-review-row {
  padding: 12px 16px;
  border-radius: var(--mt-radius-md);
  background: var(--mt-bg-surface);
  border: 1px solid var(--mt-border-subtle);
}

.eval-list-panel {
  padding: 16px;
  border-radius: var(--mt-radius-md);
  background: var(--mt-bg-surface-hover);
  border: 1px solid var(--mt-border-subtle);
}
</style>
