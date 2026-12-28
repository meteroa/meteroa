<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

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
  { label: '金融资产', value: 'financial', emoji: '💰' },
  { label: '不动产', value: 'real_estate', emoji: '🏠' },
  { label: '实物资产', value: 'physical', emoji: '🚗' },
  { label: '其他资产', value: 'other', emoji: '📦' },
]

const typeLabel = (v: string) => assetTypes.find(t => t.value === v)?.label || v
const typeEmoji = (v: string) => assetTypes.find(t => t.value === v)?.emoji || '📦'

function getImgUrl(url?: string | null) {
  if (!url) return ''
  if (url.startsWith('http') || url.startsWith('blob:')) return url
  const base = localStorage.getItem('admin_api_base') || (import.meta.env.VITE_API_BASE_URL as string) || ''
  const origin = base.replace(/\/api\/?$/, '')
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
}

// 统计计算
const totalValue = computed(() => {
  return rows.value.reduce((sum, r) => sum + (parseFloat(r.value) || 0), 0)
})
const totalCost = computed(() => {
  return rows.value.reduce((sum, r) => sum + (parseFloat(r.cost || '0') || 0), 0)
})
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
    await ElMessageBox.confirm(`确定归档资产「${row.name}」吗？归档后前端看板将隐藏此项，但关联明细与历史数据仍将保留。`, '归档确认', { type: 'warning' })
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
      ElMessage.success('已恢复为正常活跃状态')
      load()
    } else ElMessage.error(res.msg || '恢复失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleHardDelete(row: adminApi.AdminAssetRow) {
  try {
    await ElMessageBox.confirm(
      `警告：确定彻底删除资产「${row.name}」吗？\n该操作将物理删除资产数据，并自动检测清理关联的专属附件与照片文件（若被其他业务共享则安全保留），不可恢复！`,
      '彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteAsset(row.id, { hard: true })
    if (res.code === 200) {
      ElMessage.success(res.data?.retainedFiles?.length ? `已彻底删除（${res.data.retainedFiles.length} 个文件因多处引用保留）` : '已彻底删除')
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
      `确定批量彻底删除选中的 ${ids.length} 个资产吗？\n系统将自动检测关联的照片与附件，仅在无其他引用时清理服务器磁盘空间。`,
      '批量彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
    const res = await adminApi.batchDeleteAssets(ids, true)
    if (res.code === 200 && res.data) {
      // 后端返回: { hardDeleted, count }
      ElMessage.success(`已批量彻底删除 ${res.data.count} 个资产，关联磁盘文件已同步清理`)
      selectedRows.value = []
      load()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('操作异常')
  }
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const uploadLoading = ref(false)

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
    ElMessage.warning('请填写家庭与名称')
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
    let res: { code: number; msg?: string }
    if (editingId.value) {
      res = await adminApi.updateAsset(editingId.value, payload)
    } else {
      res = await adminApi.createAsset({ familyId: form.familyId, ...payload })
    }
    if (res.code === 200) {
      ElMessage.success('保存成功')
      dialogVisible.value = false
      load()
    } else ElMessage.error(res.msg || '保存失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(() => {
  load()
  loadFamilies()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 资产统计总览卡片（对齐 H5 资产大盘） -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl font-bold">
          💎
        </div>
        <div>
          <div class="text-xs text-slate-400">当前筛选资产总估值</div>
          <div class="text-xl font-black text-slate-800 font-mono">¥{{ totalValue.toLocaleString() }}</div>
        </div>
      </div>
      <div class="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-2xl font-bold">
          🏷️
        </div>
        <div>
          <div class="text-xs text-slate-400">初始购入总成本</div>
          <div class="text-xl font-black text-slate-800 font-mono">¥{{ totalCost.toLocaleString() }}</div>
        </div>
      </div>
      <div class="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl font-bold">
          📈
        </div>
        <div>
          <div class="text-xs text-slate-400">资产浮盈 / 净差额</div>
          <div class="text-xl font-black font-mono" :class="totalValue - totalCost >= 0 ? 'text-emerald-600' : 'text-red-500'">
            {{ totalValue - totalCost >= 0 ? '+' : '' }}¥{{ (totalValue - totalCost).toLocaleString() }}
          </div>
        </div>
      </div>
      <div class="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-2xl font-bold">
          📦
        </div>
        <div>
          <div class="text-xs text-slate-400">资产数量及类别</div>
          <div class="text-xs text-slate-600 mt-1 flex gap-2">
            <span>💰{{ countByType['financial'] || 0 }}</span>
            <span>🏠{{ countByType['real_estate'] || 0 }}</span>
            <span>🚗{{ countByType['physical'] || 0 }}</span>
            <span>📦{{ countByType['other'] || 0 }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 表格与操作区 -->
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
        <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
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
            <el-option v-for="t in assetTypes" :key="t.value" :label="`${t.emoji} ${t.label}`" :value="t.value" />
          </el-select>
          <el-select v-model="query.status" placeholder="全部状态" clearable class="w-28" @change="onSearch">
            <el-option label="正常" :value="1" />
            <el-option label="已归档" :value="0" />
          </el-select>
          <el-input v-model="query.keyword" placeholder="搜索资产名称/位置" clearable class="w-48" @keyup.enter="onSearch" />
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <el-button v-if="selectedRows.length > 0" type="danger" plain @click="handleBatchDelete">
            批量彻底删除 ({{ selectedRows.length }})
          </el-button>
          <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openCreate">
            + 新增资产
          </el-button>
        </div>
      </div>

      <el-table :data="rows" v-loading="loading" border stripe @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="45" align="center" />
        <!-- 资产照片缩略图 -->
        <el-table-column label="照片" width="80" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.pics"
              :src="getImgUrl(row.pics.split(',')[0])"
              fit="cover"
              class="w-10 h-10 rounded-lg border border-slate-200"
              :preview-src-list="row.pics.split(',').map(getImgUrl)"
              preview-teleported
            />
            <span v-else class="text-xl">{{ typeEmoji(row.assetType) }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="name" label="资产名称" min-width="150" />
        <el-table-column label="类型" width="110">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ typeEmoji(row.assetType) }} {{ typeLabel(row.assetType) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="当前估值" width="120" align="right">
          <template #default="{ row }">
            <span class="font-semibold text-emerald-600 font-mono">¥{{ Number(row.value).toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column label="购入成本" width="110" align="right">
          <template #default="{ row }">
            <span class="font-mono text-slate-500">{{ row.cost ? `¥${Number(row.cost).toLocaleString()}` : '--' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="purchaseDate" label="购入日期" width="110" />
        <el-table-column prop="location" label="存放位置" min-width="120" show-overflow-tooltip />
        <el-table-column prop="familyName" label="家庭" width="110" />
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '正常' : '归档' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 1" link type="warning" @click="handleArchive(row)">归档</el-button>
            <el-button v-else link type="success" @click="handleRestore(row)">恢复</el-button>
            <el-button link type="danger" @click="handleHardDelete(row)">彻底删除</el-button>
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

    <!-- 资产编辑/新增对话框 -->
    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑资产详情' : '新增家庭资产'" width="560px" class="rounded-xl">
      <el-form label-width="90px">
        <div class="grid grid-cols-2 gap-2">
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
          <el-input v-model="form.name" placeholder="如：三室两厅住宅 / 定期理财" />
        </el-form-item>

        <div class="grid grid-cols-2 gap-2">
          <el-form-item label="资产类型" required>
            <el-select v-model="form.assetType" class="w-full">
              <el-option v-for="t in assetTypes" :key="t.value" :label="`${t.emoji} ${t.label}`" :value="t.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="购入日期">
            <el-date-picker v-model="form.purchaseDate" type="date" value-format="YYYY-MM-DD" class="!w-full" />
          </el-form-item>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <el-form-item label="当前估值" required>
            <el-input v-model="form.value" placeholder="¥ 资产价值" />
          </el-form-item>
          <el-form-item label="购入成本">
            <el-input v-model="form.cost" placeholder="¥ 初始成本" />
          </el-form-item>
        </div>

        <el-form-item label="存放位置">
          <el-input v-model="form.location" placeholder="如：主卧保险柜 / XX银行 / 车位" />
        </el-form-item>

        <el-form-item label="备注说明">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="资产补充说明信息" />
        </el-form-item>

        <!-- 资产图片上传 -->
        <el-form-item label="资产图片">
          <div class="flex flex-wrap gap-2 items-center">
            <div
              v-for="(img, idx) in imageList"
              :key="idx"
              class="relative w-16 h-16 rounded-lg border border-slate-200 overflow-hidden shadow-sm"
            >
              <el-image :src="getImgUrl(img)" fit="cover" class="w-full h-full" />
              <button
                type="button"
                class="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center shadow"
                @click="removeAssetImage(idx)"
              >
                ✕
              </button>
            </div>
            <label
              class="w-16 h-16 rounded-lg border-2 border-dashed border-slate-300 hover:border-[#059669] flex flex-col items-center justify-center cursor-pointer transition text-slate-400 hover:text-[#059669]"
              :class="{ 'opacity-50 pointer-events-none': uploadLoading }"
            >
              <span class="text-xl">{{ uploadLoading ? '⏳' : '+' }}</span>
              <span class="text-[9px] mt-0.5">上传</span>
              <input type="file" accept="image/*" class="hidden" @change="handleAssetFileUpload" />
            </label>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="save">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>
