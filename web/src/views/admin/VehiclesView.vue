<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref('vehicles')
const families = ref<adminApi.AdminFamilyRow[]>([])
const familyMembers = ref<adminApi.AdminUserRow[]>([])
const vehicles = ref<adminApi.AdminVehicleRow[]>([])

const expTypes = [
  { label: '保养', value: 'maintenance' }, { label: '保险', value: 'insurance' },
  { label: '税费', value: 'tax' }, { label: '停车', value: 'parking' },
  { label: '过路', value: 'toll' }, { label: '洗车', value: 'wash' }, { label: '其他', value: 'other' },
]
const logTypes = [
  { label: '里程', value: 'mileage_update' }, { label: '保养详情', value: 'maintenance_detail' },
  { label: '违章', value: 'violation' }, { label: '年检', value: 'inspection' }, { label: '自定义', value: 'custom' },
]
const fuelTypes = [
  '纯电动', '插电混动', '增程式', '92# 汽油', '95# 汽油', '98# 汽油', '0# 柴油', '其他',
]

const expTypeLabel = (v: string) => expTypes.find(t => t.value === v)?.label || v
const logTypeLabel = (v: string) => logTypes.find(t => t.value === v)?.label || v
const vehOptions = ref<{ id: number; name: string }[]>([])

function getImgUrl(url?: string | null) {
  if (!url) return ''
  if (url.startsWith('http') || url.startsWith('blob:')) return url
  const base = localStorage.getItem('admin_api_base') || (import.meta.env.VITE_API_BASE_URL as string) || ''
  const origin = base.replace(/\/api\/?$/, '')
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
}

// ── 车辆 ──
const vehiclesTotal = ref(0)
const vehiclesLoading = ref(false)
const vQuery = reactive({
  page: 1,
  size: 20,
  keyword: '',
  familyId: undefined as number | undefined,
  status: undefined as number | undefined,
})

function resetVQuery() {
  vQuery.page = 1
  vQuery.keyword = ''
  vQuery.familyId = undefined
  vQuery.status = undefined
  loadVehicles()
}

const vDialog = ref(false)
const vEditing = ref<number | null>(null)
const vActiveSection = ref('basic')
const uploadLoading = ref(false)

const vForm = reactive({
  familyId: undefined as number | undefined,
  ownerId: undefined as number | undefined,
  name: '',
  plate: '',
  brand: '',
  series: '',
  modelYear: '',
  model: '',
  currentMileage: 0,
  fuelType: '92# 汽油',
  defaultPrice: '',
  purchaseDate: '',
  purchaseAmount: '',
  value: '',
  cost: '',
  vin: '',
  insuranceExpiry: '',
  inspectionExpiry: '',
  pics: '',
  status: 1,
})

const vImageList = computed({
  get: () => (vForm.pics ? vForm.pics.split(',').filter(Boolean) : []),
  set: (val: string[]) => {
    vForm.pics = val.join(',')
  },
})

async function loadVehicles() {
  vehiclesLoading.value = true
  try {
    const res = await adminApi.getVehicles({ ...vQuery })
    if (res.code === 200 && res.data) {
      vehicles.value = res.data.items || []
      vehiclesTotal.value = res.data.total || 0
      vehOptions.value = (res.data.items || []).map(v => ({ id: v.id, name: v.name }))
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    vehiclesLoading.value = false
  }
}

function onFamilyChange(fId?: number) {
  vForm.ownerId = undefined
  loadFamilyMembers(fId)
}

async function loadFamilyMembers(fId?: number) {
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

function openVCreate() {
  vEditing.value = null
  vActiveSection.value = 'basic'
  Object.assign(vForm, {
    familyId: families.value[0]?.id,
    ownerId: undefined,
    name: '',
    plate: '',
    brand: '',
    series: '',
    modelYear: '',
    model: '',
    currentMileage: 0,
    fuelType: '92# 汽油',
    defaultPrice: '',
    purchaseDate: '',
    purchaseAmount: '',
    value: '',
    cost: '',
    vin: '',
    insuranceExpiry: '',
    inspectionExpiry: '',
    pics: '',
    status: 1,
  })
  if (vForm.familyId) loadFamilyMembers(vForm.familyId)
  vDialog.value = true
}

function openVEdit(row: adminApi.AdminVehicleRow) {
  vEditing.value = row.id
  vActiveSection.value = 'basic'
  Object.assign(vForm, {
    familyId: row.familyId,
    ownerId: row.ownerId || undefined,
    name: row.name,
    plate: row.plate || '',
    brand: row.brand || '',
    series: row.series || '',
    modelYear: row.modelYear || '',
    model: row.model || '',
    currentMileage: row.currentMileage || 0,
    fuelType: row.fuelType || '92# 汽油',
    defaultPrice: row.defaultPrice || '',
    purchaseDate: row.purchaseDate || '',
    purchaseAmount: row.purchaseAmount || '',
    value: row.value || '',
    cost: row.cost || '',
    vin: row.vin || '',
    insuranceExpiry: row.insuranceExpiry || '',
    inspectionExpiry: row.inspectionExpiry || '',
    pics: row.pics || (row.icon && row.icon !== 'car' && row.icon !== 'default' ? row.icon : ''),
    status: row.status,
  })
  loadFamilyMembers(row.familyId)
  vDialog.value = true
}

async function handleVehicleFileUpload(e: Event) {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return
  const file = target.files[0]
  uploadLoading.value = true
  try {
    const res = await adminApi.uploadAdminFile(file)
    if (res.code === 200 && res.data?.url) {
      const list = [...vImageList.value, res.data.url]
      vImageList.value = list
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

function removeVehicleImage(idx: number) {
  const list = [...vImageList.value]
  list.splice(idx, 1)
  vImageList.value = list
}

async function saveVehicle() {
  if (!vForm.familyId) {
    ElMessage.warning('请选择所属家庭')
    return
  }
  const effectiveName = vForm.name.trim() || vForm.plate.trim() || `${vForm.brand} ${vForm.series}`.trim() || '新车辆'
  const payload = {
    ...vForm,
    familyId: vForm.familyId!,
    name: effectiveName,
  }
  try {
    let res: { code: number; msg?: string }
    if (vEditing.value) {
      res = await adminApi.updateVehicle(vEditing.value, payload)
    } else {
      res = await adminApi.createVehicle(payload)
    }
    if (res.code === 200) {
      ElMessage.success('保存成功')
      vDialog.value = false
      loadVehicles()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleArchiveVehicle(row: adminApi.AdminVehicleRow) {
  try {
    await ElMessageBox.confirm(`确定归档车辆「${row.name}」吗？归档后前端车辆列表将隐藏此车，历史加油、费用与日志数据完整保留。`, '归档确认', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteVehicle(row.id, { hard: false })
    if (res.code === 200) {
      ElMessage.success('已归档')
      loadVehicles()
    } else ElMessage.error(res.msg || '操作失败')
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

async function handleRestoreVehicle(row: adminApi.AdminVehicleRow) {
  try {
    const res = await adminApi.restoreVehicle(row.id)
    if (res.code === 200) {
      ElMessage.success('已恢复为正常在用状态')
      loadVehicles()
    } else ElMessage.error(res.msg || '恢复失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleHardDeleteVehicle(row: adminApi.AdminVehicleRow) {
  try {
    await ElMessageBox.confirm(
      `警告：确定彻底删除车辆「${row.name}」吗？\n该操作将永久物理清除该车辆及其名下所有加油记录、费用账单、行车日志、同步删除关联的固定资产，并安全清理专属外观照片，不可撤销！`,
      '彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteVehicle(row.id, { hard: true })
    if (res.code === 200) {
      ElMessage.success('已彻底删除该车辆及全套关联业务数据')
      loadVehicles()
    } else ElMessage.error(res.msg || '操作失败')
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('网络错误')
  }
}

const selectedVehicles = ref<adminApi.AdminVehicleRow[]>([])
function handleVehicleSelection(val: adminApi.AdminVehicleRow[]) {
  selectedVehicles.value = val
}

async function handleBatchDeleteVehicles() {
  if (!selectedVehicles.value.length) return
  const ids = selectedVehicles.value.map(v => v.id)
  try {
    await ElMessageBox.confirm(
      `确定批量彻底删除选中的 ${ids.length} 辆车吗？\n将永久清除车辆、级联记录并清理专属磁盘照片，不可恢复！`,
      '批量彻底删除确认',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
    const res = await adminApi.batchDeleteVehicles(ids, true)
    if (res.code === 200 && res.data) {
      // 后端返回: { hardDeleted, count }
      ElMessage.success(`已批量彻底删除 ${res.data.count} 辆车，专属磁盘照片已同步清理`)
      selectedVehicles.value = []
      loadVehicles()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error('操作异常')
  }
}

// ── 加油 ──
const fuel = ref<adminApi.AdminFuelRow[]>([])
const selectedFuel = ref<adminApi.AdminFuelRow[]>([])
const fuelTotal = ref(0)
const fuelLoading = ref(false)
const fuelQuery = reactive({ page: 1, size: 20, vehicleId: undefined as number | undefined, keyword: '' })
const fuelDialog = ref(false)
const fuelEditingId = ref<number | null>(null)
const fuelForm = reactive({
  vehicleId: undefined as number | undefined,
  fuelDate: '',
  mileage: undefined as number | undefined,
  unitPrice: '',
  volume: '',
  actualAmount: '',
  station: '',
  remark: '',
})

function handleFuelSelectionChange(selection: adminApi.AdminFuelRow[]) {
  selectedFuel.value = selection
}

function onFuelReset() {
  fuelQuery.vehicleId = undefined
  fuelQuery.keyword = ''
  fuelQuery.page = 1
  loadFuel()
}

async function handleBatchDeleteFuel() {
  if (!selectedFuel.value.length) return
  const count = selectedFuel.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 条加油记录吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedFuel.value.map(f => f.id)
    const res = await adminApi.deleteFuel(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条记录`)
      selectedFuel.value = []
      loadFuel()
    } else ElMessage.error(res.msg || '批量删除失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function loadFuel() {
  fuelLoading.value = true
  try {
    const res = await adminApi.getFuel({ ...fuelQuery })
    if (res.code === 200 && res.data) {
      fuel.value = res.data.items || []
      fuelTotal.value = res.data.total || 0
    } else ElMessage.error(res.msg || '加载失败')
  } catch {
    ElMessage.error('网络错误')
  } finally {
    fuelLoading.value = false
  }
}

function openFuelCreate() {
  fuelEditingId.value = null
  Object.assign(fuelForm, {
    vehicleId: vehOptions.value[0]?.id,
    fuelDate: new Date().toISOString().slice(0, 10),
    mileage: undefined,
    unitPrice: '',
    volume: '',
    actualAmount: '',
    station: '',
    remark: '',
  })
  fuelDialog.value = true
}

function openFuelEdit(row: adminApi.AdminFuelRow) {
  fuelEditingId.value = row.id
  Object.assign(fuelForm, {
    vehicleId: row.entityId,
    fuelDate: row.fuelDate,
    mileage: row.mileage || undefined,
    unitPrice: row.unitPrice || '',
    volume: row.volume || '',
    actualAmount: row.actualAmount || '',
    station: row.station || '',
    remark: row.remark || '',
  })
  fuelDialog.value = true
}

async function saveFuel() {
  if (!fuelForm.vehicleId || !fuelForm.fuelDate) {
    ElMessage.warning('请填写车辆与日期')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (fuelEditingId.value) {
      res = await adminApi.updateFuel(fuelEditingId.value, fuelForm)
    } else {
      res = await adminApi.createFuel({ ...fuelForm } as any)
    }
    if (res.code === 200) {
      ElMessage.success('保存成功')
      fuelDialog.value = false
      loadFuel()
    } else ElMessage.error(res.msg || '保存失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function deleteFuel(row: adminApi.AdminFuelRow) {
  try {
    await ElMessageBox.confirm(`确定删除 ${row.fuelDate} 的加油记录吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteFuel(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadFuel()
    } else ElMessage.error(res.msg || '操作失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

// ── 费用 ──
const expenses = ref<adminApi.AdminVehicleExpenseRow[]>([])
const selectedExpenses = ref<adminApi.AdminVehicleExpenseRow[]>([])
const expensesTotal = ref(0)
const expensesLoading = ref(false)
const expQuery = reactive({ page: 1, size: 20, vehicleId: undefined as number | undefined, expenseType: '', keyword: '' })
const expDialog = ref(false)
const expEditing = ref<number | null>(null)
const expForm = reactive({
  vehicleId: undefined as number | undefined,
  expenseType: 'other',
  expenseDate: '',
  amount: '',
  title: '',
  description: '',
  mileage: undefined as number | undefined,
})

function handleExpSelectionChange(selection: adminApi.AdminVehicleExpenseRow[]) {
  selectedExpenses.value = selection
}

function onExpReset() {
  expQuery.vehicleId = undefined
  expQuery.expenseType = ''
  expQuery.keyword = ''
  expQuery.page = 1
  loadExpenses()
}

async function handleBatchDeleteExpenses() {
  if (!selectedExpenses.value.length) return
  const count = selectedExpenses.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 条车辆费用吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedExpenses.value.map(e => e.id)
    const res = await adminApi.deleteVehicleExpense(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条费用记录`)
      selectedExpenses.value = []
      loadExpenses()
    } else ElMessage.error(res.msg || '批量删除失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function loadExpenses() {
  expensesLoading.value = true
  try {
    const res = await adminApi.getVehicleExpenses({ ...expQuery })
    if (res.code === 200 && res.data) {
      expenses.value = res.data.items || []
      expensesTotal.value = res.data.total || 0
    } else ElMessage.error(res.msg || '加载失败')
  } catch {
    ElMessage.error('网络错误')
  } finally {
    expensesLoading.value = false
  }
}

function openExpCreate() {
  expEditing.value = null
  Object.assign(expForm, {
    vehicleId: vehOptions.value[0]?.id,
    expenseType: 'other',
    expenseDate: new Date().toISOString().slice(0, 10),
    amount: '',
    title: '',
    description: '',
    mileage: undefined,
  })
  expDialog.value = true
}

function openExpEdit(row: adminApi.AdminVehicleExpenseRow) {
  expEditing.value = row.id
  Object.assign(expForm, {
    vehicleId: row.entityId,
    expenseType: row.expenseType,
    expenseDate: row.expenseDate,
    amount: row.amount,
    title: row.title,
    description: row.description || '',
    mileage: row.mileage || undefined,
  })
  expDialog.value = true
}

async function saveExpense() {
  if (!expForm.vehicleId || !expForm.amount) {
    ElMessage.warning('请填写车辆与金额')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (expEditing.value) {
      res = await adminApi.updateVehicleExpense(expEditing.value, expForm)
    } else {
      res = await adminApi.createVehicleExpense(expForm as any)
    }
    if (res.code === 200) {
      ElMessage.success('已保存')
      expDialog.value = false
      loadExpenses()
    } else ElMessage.error(res.msg || '保存失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function deleteExpense(row: adminApi.AdminVehicleExpenseRow) {
  try {
    await ElMessageBox.confirm(`确定删除费用「${row.title || row.expenseType}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteVehicleExpense(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadExpenses()
    } else ElMessage.error(res.msg || '操作失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

// ── 日志 ──
const logs = ref<adminApi.AdminVehicleLogRow[]>([])
const selectedLogs = ref<adminApi.AdminVehicleLogRow[]>([])
const logsTotal = ref(0)
const logsLoading = ref(false)
const logQuery = reactive({ page: 1, size: 20, vehicleId: undefined as number | undefined, logType: '', keyword: '' })
const logDialog = ref(false)
const logEditing = ref<number | null>(null)
const logForm = reactive({
  vehicleId: undefined as number | undefined,
  logType: 'custom',
  logDate: '',
  title: '',
  content: '',
  mileage: undefined as number | undefined,
})

function handleLogSelectionChange(selection: adminApi.AdminVehicleLogRow[]) {
  selectedLogs.value = selection
}

function onLogReset() {
  logQuery.vehicleId = undefined
  logQuery.logType = ''
  logQuery.keyword = ''
  logQuery.page = 1
  loadLogs()
}

async function handleBatchDeleteLogs() {
  if (!selectedLogs.value.length) return
  const count = selectedLogs.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 条车辆日志吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedLogs.value.map(l => l.id)
    const res = await adminApi.deleteVehicleLog(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条日志记录`)
      selectedLogs.value = []
      loadLogs()
    } else ElMessage.error(res.msg || '批量删除失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function loadLogs() {
  logsLoading.value = true
  try {
    const res = await adminApi.getVehicleLogs({ ...logQuery })
    if (res.code === 200 && res.data) {
      logs.value = res.data.items || []
      logsTotal.value = res.data.total || 0
    } else ElMessage.error(res.msg || '加载失败')
  } catch {
    ElMessage.error('网络错误')
  } finally {
    logsLoading.value = false
  }
}

function openLogCreate() {
  logEditing.value = null
  Object.assign(logForm, {
    vehicleId: vehOptions.value[0]?.id,
    logType: 'custom',
    logDate: new Date().toISOString().slice(0, 10),
    title: '',
    content: '',
    mileage: undefined,
  })
  logDialog.value = true
}

function openLogEdit(row: adminApi.AdminVehicleLogRow) {
  logEditing.value = row.id
  Object.assign(logForm, {
    vehicleId: row.entityId,
    logType: row.logType,
    logDate: row.logDate,
    title: row.title,
    content: row.content || '',
    mileage: row.mileage || undefined,
  })
  logDialog.value = true
}

async function saveLog() {
  if (!logForm.vehicleId || !logForm.title) {
    ElMessage.warning('请填写车辆与标题')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (logEditing.value) {
      res = await adminApi.updateVehicleLog(logEditing.value, logForm)
    } else {
      res = await adminApi.createVehicleLog(logForm as any)
    }
    if (res.code === 200) {
      ElMessage.success('已保存')
      logDialog.value = false
      loadLogs()
    } else ElMessage.error(res.msg || '保存失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

async function deleteLog(row: adminApi.AdminVehicleLogRow) {
  try {
    await ElMessageBox.confirm(`确定删除日志「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteVehicleLog(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadLogs()
    } else ElMessage.error(res.msg || '操作失败')
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(() => {
  loadVehicles()
  loadFuel()
  loadExpenses()
  loadLogs()
  adminApi.getFamilies({ page: 1, size: 200 }).then(f => {
    if (f.code === 200) families.value = f.data?.items || []
  })
})
</script>

<template>
  <div class="space-y-4">
    <el-tabs v-model="activeTab" class="bg-white rounded-xl shadow-sm border border-slate-200/80 p-4">
      <!-- ── 车辆档案 ── -->
      <el-tab-pane label="车辆档案" name="vehicles">
        <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
          <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
            <el-select
              v-model="vQuery.familyId"
              placeholder="全部家庭"
              clearable
              class="w-48"
              @change="loadVehicles"
            >
              <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
            </el-select>
            <el-select
              v-model="vQuery.status"
              placeholder="全部状态"
              clearable
              class="w-36"
              @change="loadVehicles"
            >
              <el-option label="正常" :value="1" />
              <el-option label="已归档" :value="0" />
            </el-select>
            <el-input
              v-model="vQuery.keyword"
              placeholder="搜索车牌/品牌/车型"
              clearable
              class="w-60"
              @keyup.enter="loadVehicles"
            />
            <el-button type="primary" @click="loadVehicles">查询</el-button>
            <el-button @click="resetVQuery">重置</el-button>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <el-button v-if="selectedVehicles.length > 0" type="danger" plain @click="handleBatchDeleteVehicles">
              批量彻底删除 ({{ selectedVehicles.length }})
            </el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openVCreate">
              + 新增车辆
            </el-button>
          </div>
        </div>

        <el-table :data="vehicles" v-loading="vehiclesLoading" border stripe @selection-change="handleVehicleSelection">
          <el-table-column type="selection" width="45" align="center" />
          <!-- 车辆图片 / 图标预览 -->
          <el-table-column label="外观照片" width="90" align="center">
            <template #default="{ row }">
              <el-image
                v-if="row.pics || (row.icon && row.icon !== 'car' && row.icon !== 'default')"
                :src="getImgUrl((row.pics ? row.pics.split(',')[0] : row.icon))"
                fit="cover"
                class="w-12 h-12 rounded-lg border border-slate-200 shadow-sm"
                :preview-src-list="row.pics ? row.pics.split(',').map(getImgUrl) : [getImgUrl(row.icon)]"
                preview-teleported
              />
              <div v-else class="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-xl mx-auto border border-slate-200 text-slate-400">
                🚗
              </div>
            </template>
          </el-table-column>

          <!-- 车辆标识 / 车牌 -->
          <el-table-column label="车辆标识" min-width="160">
            <template #default="{ row }">
              <div class="font-bold text-slate-800 text-sm">{{ row.name }}</div>
              <div class="flex items-center gap-1.5 mt-0.5">
                <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-xs border border-slate-200">
                  {{ row.plate || '未上牌' }}
                </span>
                <span v-if="row.brand || row.series" class="text-xs text-slate-500">
                  {{ [row.brand, row.series].filter(Boolean).join(' · ') }}
                </span>
              </div>
            </template>
          </el-table-column>

          <!-- 能源类型 -->
          <el-table-column label="能源类型" width="110" align="center">
            <template #default="{ row }">
              <el-tag
                :type="row.fuelType?.includes('电') ? 'success' : 'warning'"
                size="small"
                effect="light"
              >
                {{ row.fuelType || '92# 汽油' }}
              </el-tag>
            </template>
          </el-table-column>

          <!-- 里程与估值 -->
          <el-table-column label="当前里程" width="110" align="right">
            <template #default="{ row }">
              <span class="font-mono text-slate-700">{{ Number(row.currentMileage || 0).toLocaleString() }}</span>
              <span class="text-xs text-slate-400 ml-1">km</span>
            </template>
          </el-table-column>
          <el-table-column label="当前估值" width="110" align="right">
            <template #default="{ row }">
              <span class="font-semibold text-emerald-600">
                {{ row.value ? `¥${Number(row.value).toLocaleString()}` : '--' }}
              </span>
            </template>
          </el-table-column>

          <!-- 本年度总费用（油电 + 其他维保费用） -->
          <el-table-column label="本年总费用" width="160" align="right">
            <template #default="{ row }">
              <div class="leading-tight">
                <div class="mt-num font-bold text-amber-600 text-[13.5px]">
                  ¥{{ Number(row.yearTotalCost || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
                </div>
                <div class="mt-num text-[11px] text-slate-400 mt-0.5">
                  油电 ¥{{ Number(row.yearFuelAmount || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) }}
                  <span v-if="Number(row.yearExpenseAmount || 0) > 0"> · 杂费 ¥{{ Number(row.yearExpenseAmount).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) }}</span>
                </div>
              </div>
            </template>
          </el-table-column>

          <!-- 所属家庭 -->
          <el-table-column prop="familyName" label="所属家庭" width="120" show-overflow-tooltip />

          <!-- 状态 -->
          <el-table-column label="状态" width="80" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
                {{ row.status === 1 ? '正常' : '归档' }}
              </el-tag>
            </template>
          </el-table-column>

          <!-- 操作 -->
          <el-table-column label="操作" width="190" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openVEdit(row)">编辑全貌</el-button>
              <el-button v-if="row.status === 1" link type="warning" @click="handleArchiveVehicle(row)">归档</el-button>
              <el-button v-else link type="success" @click="handleRestoreVehicle(row)">恢复</el-button>
              <el-button link type="danger" @click="handleHardDeleteVehicle(row)">彻底删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="flex justify-end mt-4">
          <el-pagination
            v-model:current-page="vQuery.page"
            v-model:page-size="vQuery.size"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            :total="vehiclesTotal"
            @size-change="(sz: number) => { vQuery.size = sz; vQuery.page = 1; loadVehicles() }"
            @current-change="(p: number) => { vQuery.page = p; loadVehicles() }"
          />
        </div>
      </el-tab-pane>

      <!-- ── 加油充能记录 ── -->
      <el-tab-pane label="加油/充能记录" name="fuel">
        <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
          <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
            <el-select
              v-model="fuelQuery.vehicleId"
              placeholder="选择车辆"
              clearable
              class="w-48"
              @change="loadFuel"
            >
              <el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" />
            </el-select>
            <el-input
              v-model="fuelQuery.keyword"
              placeholder="搜索油站/备注"
              clearable
              class="w-56"
              @keyup.enter="loadFuel"
            />
            <el-button type="primary" @click="loadFuel">查询</el-button>
            <el-button @click="onFuelReset">重置</el-button>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <el-button v-if="selectedFuel.length > 0" type="danger" plain @click="handleBatchDeleteFuel">
              批量删除 ({{ selectedFuel.length }})
            </el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openFuelCreate">
              + 新增加油记录
            </el-button>
          </div>
        </div>
        <el-table :data="fuel" v-loading="fuelLoading" border stripe @selection-change="handleFuelSelectionChange">
          <el-table-column type="selection" width="45" align="center" />
          <el-table-column prop="fuelDate" label="日期" width="110" />
          <el-table-column prop="vehicleName" label="车辆" width="130" />
          <el-table-column prop="mileage" label="当前里程" width="100" align="right">
            <template #default="{ row }">{{ row.mileage ? `${row.mileage} km` : '--' }}</template>
          </el-table-column>
          <el-table-column prop="volume" label="加油量/度数" width="110" align="right">
            <template #default="{ row }">{{ row.volume ? `${row.volume} L/度` : '--' }}</template>
          </el-table-column>
          <el-table-column prop="unitPrice" label="单价" width="90" align="right">
            <template #default="{ row }">{{ row.unitPrice ? `¥${row.unitPrice}` : '--' }}</template>
          </el-table-column>
          <el-table-column label="实付金额" width="110" align="right">
            <template #default="{ row }">
              <span class="font-semibold text-emerald-600">¥{{ Number(row.actualAmount).toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="station" label="油站/充电站" min-width="120" show-overflow-tooltip />
          <el-table-column prop="remark" label="备注" min-width="120" show-overflow-tooltip />
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openFuelEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteFuel(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="flex justify-end mt-4">
          <el-pagination
            v-model:current-page="fuelQuery.page"
            v-model:page-size="fuelQuery.size"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            :total="fuelTotal"
            @size-change="(sz: number) => { fuelQuery.size = sz; fuelQuery.page = 1; loadFuel() }"
            @current-change="(p: number) => { fuelQuery.page = p; loadFuel() }"
          />
        </div>
      </el-tab-pane>

      <!-- ── 车辆费用 ── -->
      <el-tab-pane label="车辆费用" name="expenses">
        <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
          <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
            <el-select
              v-model="expQuery.vehicleId"
              placeholder="选择车辆"
              clearable
              class="w-48"
              @change="loadExpenses"
            >
              <el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" />
            </el-select>
            <el-select
              v-model="expQuery.expenseType"
              placeholder="费用类型"
              clearable
              class="w-36"
              @change="loadExpenses"
            >
              <el-option label="保养维修" value="maintenance" />
              <el-option label="保险费用" value="insurance" />
              <el-option label="车船年审" value="tax" />
              <el-option label="停车过路" value="toll" />
              <el-option label="违章罚款" value="fine" />
              <el-option label="美容洗车" value="wash" />
              <el-option label="改装配件" value="parts" />
              <el-option label="其他费用" value="other" />
            </el-select>
            <el-input
              v-model="expQuery.keyword"
              placeholder="搜索费用项目/说明"
              clearable
              class="w-56"
              @keyup.enter="loadExpenses"
            />
            <el-button type="primary" @click="loadExpenses">查询</el-button>
            <el-button @click="onExpReset">重置</el-button>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <el-button v-if="selectedExpenses.length > 0" type="danger" plain @click="handleBatchDeleteExpenses">
              批量删除 ({{ selectedExpenses.length }})
            </el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openExpCreate">
              + 新增费用
            </el-button>
          </div>
        </div>
        <el-table :data="expenses" v-loading="expensesLoading" border stripe @selection-change="handleExpSelectionChange">
          <el-table-column type="selection" width="45" align="center" />
          <el-table-column prop="expenseDate" label="日期" width="110" />
          <el-table-column prop="vehicleName" label="车辆" width="130" />
          <el-table-column label="费用类型" width="90">
            <template #default="{ row }">
              <el-tag size="small" type="info">{{ expTypeLabel(row.expenseType) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="费用项目" min-width="130" />
          <el-table-column label="金额" width="110" align="right">
            <template #default="{ row }">
              <span class="font-semibold text-amber-600">¥{{ Number(row.amount).toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="说明" min-width="140" show-overflow-tooltip />
          <el-table-column prop="familyName" label="家庭" width="110" />
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openExpEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteExpense(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="flex justify-end mt-4">
          <el-pagination
            v-model:current-page="expQuery.page"
            v-model:page-size="expQuery.size"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            :total="expensesTotal"
            @size-change="(sz: number) => { expQuery.size = sz; expQuery.page = 1; loadExpenses() }"
            @current-change="(p: number) => { expQuery.page = p; loadExpenses() }"
          />
        </div>
      </el-tab-pane>

      <!-- ── 车辆日志 ── -->
      <el-tab-pane label="车辆日志" name="logs">
        <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
          <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
            <el-select
              v-model="logQuery.vehicleId"
              placeholder="选择车辆"
              clearable
              class="w-48"
              @change="loadLogs"
            >
              <el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" />
            </el-select>
            <el-select
              v-model="logQuery.logType"
              placeholder="日志类型"
              clearable
              class="w-36"
              @change="loadLogs"
            >
              <el-option label="日常备忘" value="custom" />
              <el-option label="维修记录" value="repair" />
              <el-option label="年检记录" value="inspection" />
              <el-option label="违章事故" value="violation" />
            </el-select>
            <el-input
              v-model="logQuery.keyword"
              placeholder="搜索标题/内容"
              clearable
              class="w-56"
              @keyup.enter="loadLogs"
            />
            <el-button type="primary" @click="loadLogs">查询</el-button>
            <el-button @click="onLogReset">重置</el-button>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <el-button v-if="selectedLogs.length > 0" type="danger" plain @click="handleBatchDeleteLogs">
              批量删除 ({{ selectedLogs.length }})
            </el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openLogCreate">
              + 新增日志
            </el-button>
          </div>
        </div>
        <el-table :data="logs" v-loading="logsLoading" border stripe @selection-change="handleLogSelectionChange">
          <el-table-column type="selection" width="45" align="center" />
          <el-table-column prop="logDate" label="日期" width="110" />
          <el-table-column prop="vehicleName" label="车辆" width="130" />
          <el-table-column label="类型" width="90">
            <template #default="{ row }">
              <el-tag size="small">{{ logTypeLabel(row.logType) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="标题" min-width="130" />
          <el-table-column prop="content" label="内容" min-width="160" show-overflow-tooltip />
          <el-table-column prop="mileage" label="记录里程" width="100" align="right">
            <template #default="{ row }">{{ row.mileage ? `${row.mileage} km` : '--' }}</template>
          </el-table-column>
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openLogEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteLog(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="flex justify-end mt-4">
          <el-pagination
            v-model:current-page="logQuery.page"
            v-model:page-size="logQuery.size"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            :total="logsTotal"
            @size-change="(sz: number) => { logQuery.size = sz; logQuery.page = 1; loadLogs() }"
            @current-change="(p: number) => { logQuery.page = p; loadLogs() }"
          />
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- ═══ 车辆全属性编辑/新增对话框 ═══ -->
    <el-dialog
      v-model="vDialog"
      :title="vEditing ? '编辑车辆信息' : '新增车辆及资产档案'"
      width="680px"
      class="rounded-xl"
    >
      <!-- 分组 Tab 切换 -->
      <div class="flex border-b border-slate-200 mb-5 pb-1 gap-2 text-xs">
        <button
          class="px-3 py-1.5 rounded-lg font-medium transition"
          :class="vActiveSection === 'basic' ? 'bg-[#059669] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'"
          @click="vActiveSection = 'basic'"
        >
          1. 基础与型号
        </button>
        <button
          class="px-3 py-1.5 rounded-lg font-medium transition"
          :class="vActiveSection === 'energy' ? 'bg-[#059669] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'"
          @click="vActiveSection = 'energy'"
        >
          2. 能耗与运行
        </button>
        <button
          class="px-3 py-1.5 rounded-lg font-medium transition"
          :class="vActiveSection === 'asset' ? 'bg-[#059669] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'"
          @click="vActiveSection = 'asset'"
        >
          3. 资产估值与合规
        </button>
        <button
          class="px-3 py-1.5 rounded-lg font-medium transition"
          :class="vActiveSection === 'pics' ? 'bg-[#059669] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'"
          @click="vActiveSection = 'pics'"
        >
          4. 车辆外观照片
        </button>
      </div>

      <el-form label-width="110px" label-position="right">
        <!-- 第 1 节：基础标识 -->
        <div v-show="vActiveSection === 'basic'" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="所属家庭" required>
              <el-select v-model="vForm.familyId" class="w-full" @change="onFamilyChange">
                <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="主要车主">
              <el-select v-model="vForm.ownerId" placeholder="可选（指定成员）" clearable class="w-full">
                <el-option v-for="m in familyMembers" :key="m.id" :label="m.nickname || m.phone" :value="m.id" />
              </el-select>
            </el-form-item>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="车牌号">
              <el-input v-model="vForm.plate" placeholder="如：京A88888" />
            </el-form-item>
            <el-form-item label="品牌">
              <el-input v-model="vForm.brand" placeholder="如：特斯拉 / 比亚迪" />
            </el-form-item>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="车系 / 型号">
              <el-input v-model="vForm.series" placeholder="如：Model Y / 汉 EV" />
            </el-form-item>
            <el-form-item label="年款 / 配置">
              <el-input v-model="vForm.modelYear" placeholder="如：2024 款长续航" />
            </el-form-item>
          </div>
          <el-form-item label="车辆识别码(VIN)">
            <el-input v-model="vForm.vin" placeholder="17 位车辆车架号（行驶证）" />
          </el-form-item>
        </div>

        <!-- 第 2 节：能耗与运行 -->
        <div v-show="vActiveSection === 'energy'" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="能源/燃油类型">
              <el-select v-model="vForm.fuelType" filterable allow-create class="w-full">
                <el-option v-for="f in fuelTypes" :key="f" :label="f" :value="f" />
              </el-select>
            </el-form-item>
            <el-form-item label="当前里程(km)">
              <el-input-number v-model="vForm.currentMileage" :min="0" class="!w-full" />
            </el-form-item>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="默认单价">
              <el-input v-model="vForm.defaultPrice" placeholder="元/升 或 元/度（可选）" />
            </el-form-item>
            <el-form-item label="运行状态">
              <el-select v-model="vForm.status" class="w-full">
                <el-option label="正常在用" :value="1" />
                <el-option label="已归档/已出售" :value="0" />
              </el-select>
            </el-form-item>
          </div>
        </div>

        <!-- 第 3 节：资产估值与合规 -->
        <div v-show="vActiveSection === 'asset'" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="购入成本(元)">
              <el-input v-model="vForm.cost" placeholder="初始购入价格" />
            </el-form-item>
            <el-form-item label="当前估值(元)">
              <el-input v-model="vForm.value" placeholder="当前车辆资产估值" />
            </el-form-item>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <el-form-item label="购车日期">
              <el-date-picker v-model="vForm.purchaseDate" type="date" value-format="YYYY-MM-DD" class="!w-full" />
            </el-form-item>
            <el-form-item label="保险到期日">
              <el-date-picker v-model="vForm.insuranceExpiry" type="date" value-format="YYYY-MM-DD" class="!w-full" />
            </el-form-item>
          </div>
          <el-form-item label="年检到期日">
            <el-date-picker v-model="vForm.inspectionExpiry" type="date" value-format="YYYY-MM-DD" class="!w-full" />
          </el-form-item>
        </div>

        <!-- 第 4 节：外观照片 -->
        <div v-show="vActiveSection === 'pics'" class="space-y-3">
          <div class="text-xs text-slate-500 mb-2">可上传车辆照片或填入图片网络地址，首张图片将自动作为车辆头像</div>
          <div class="flex flex-wrap gap-3 items-center">
            <div
              v-for="(img, idx) in vImageList"
              :key="idx"
              class="relative w-24 h-24 rounded-xl border border-slate-200 overflow-hidden group shadow-sm"
            >
              <el-image :src="getImgUrl(img)" fit="cover" class="w-full h-full" />
              <button
                type="button"
                class="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center shadow opacity-80 hover:opacity-100"
                @click="removeVehicleImage(idx)"
              >
                ✕
              </button>
            </div>

            <!-- 上传按钮 -->
            <label
              class="w-24 h-24 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#059669] flex flex-col items-center justify-center cursor-pointer transition text-slate-400 hover:text-[#059669]"
              :class="{ 'opacity-50 pointer-events-none': uploadLoading }"
            >
              <span class="text-2xl">{{ uploadLoading ? '⏳' : '+' }}</span>
              <span class="text-[11px] mt-1">{{ uploadLoading ? '上传中' : '上传照片' }}</span>
              <input type="file" accept="image/*" class="hidden" @change="handleVehicleFileUpload" />
            </label>
          </div>
          <el-form-item label="照片 URL 逗号分隔" class="mt-4">
            <el-input v-model="vForm.pics" placeholder="/uploads/images/... 或完整 URL" />
          </el-form-item>
        </div>
      </el-form>

      <template #footer>
        <div class="flex justify-between items-center">
          <span class="text-xs text-slate-400">已对齐 H5 车辆及实物资产联动</span>
          <div class="space-x-2">
            <el-button @click="vDialog = false">取消</el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="saveVehicle">
              保存车辆
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- ═══ 加油记录弹窗 ═══ -->
    <el-dialog v-model="fuelDialog" :title="fuelEditingId ? '编辑加油记录' : '新增加油记录'" width="440px" class="rounded-xl">
      <el-form label-width="90px">
        <el-form-item label="所属车辆" required>
          <el-select v-model="fuelForm.vehicleId" class="w-full">
            <el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="加油日期" required>
          <el-date-picker v-model="fuelForm.fuelDate" type="date" value-format="YYYY-MM-DD" class="!w-full" />
        </el-form-item>
        <el-form-item label="当前里程">
          <el-input-number v-model="fuelForm.mileage" :min="0" class="!w-full" />
        </el-form-item>
        <div class="grid grid-cols-2 gap-2">
          <el-form-item label="单价(元)">
            <el-input v-model="fuelForm.unitPrice" />
          </el-form-item>
          <el-form-item label="加油量(L)">
            <el-input v-model="fuelForm.volume" />
          </el-form-item>
        </div>
        <el-form-item label="实付金额" required>
          <el-input v-model="fuelForm.actualAmount" placeholder="¥ 实际支付金额" />
        </el-form-item>
        <el-form-item label="油站 / 充电站">
          <el-input v-model="fuelForm.station" placeholder="如：中石化XX路加油站" />
        </el-form-item>
        <el-form-item label="备注说明">
          <el-input v-model="fuelForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="fuelDialog = false">取消</el-button>
        <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="saveFuel">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- ═══ 费用记录弹窗 ═══ -->
    <el-dialog v-model="expDialog" :title="expEditing ? '编辑费用' : '新增费用'" width="460px" class="rounded-xl">
      <el-form label-width="90px">
        <el-form-item label="所属车辆" required>
          <el-select v-model="expForm.vehicleId" class="w-full">
            <el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="费用类型" required>
          <el-select v-model="expForm.expenseType" class="w-full">
            <el-option v-for="t in expTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="产生日期" required>
          <el-date-picker v-model="expForm.expenseDate" type="date" value-format="YYYY-MM-DD" class="!w-full" />
        </el-form-item>
        <el-form-item label="费用金额" required>
          <el-input v-model="expForm.amount" placeholder="¥ 支出金额" />
        </el-form-item>
        <el-form-item label="费用项目">
          <el-input v-model="expForm.title" placeholder="如：4S店定期大保养" />
        </el-form-item>
        <el-form-item label="说明详情">
          <el-input v-model="expForm.description" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="当时里程">
          <el-input-number v-model="expForm.mileage" :min="0" class="!w-full" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="expDialog = false">取消</el-button>
        <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="saveExpense">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- ═══ 日志记录弹窗 ═══ -->
    <el-dialog v-model="logDialog" :title="logEditing ? '编辑日志' : '新增日志'" width="460px" class="rounded-xl">
      <el-form label-width="90px">
        <el-form-item label="所属车辆" required>
          <el-select v-model="logForm.vehicleId" class="w-full">
            <el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="日志类型" required>
          <el-select v-model="logForm.logType" class="w-full">
            <el-option v-for="t in logTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="记录日期" required>
          <el-date-picker v-model="logForm.logDate" type="date" value-format="YYYY-MM-DD" class="!w-full" />
        </el-form-item>
        <el-form-item label="日志标题" required>
          <el-input v-model="logForm.title" placeholder="如：2026年度车辆年审完成" />
        </el-form-item>
        <el-form-item label="日志详情">
          <el-input v-model="logForm.content" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="当时里程">
          <el-input-number v-model="logForm.mileage" :min="0" class="!w-full" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="logDialog = false">取消</el-button>
        <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="saveLog">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>
