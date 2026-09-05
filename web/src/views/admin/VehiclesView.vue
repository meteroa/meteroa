<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref('vehicles')
const families = ref<adminApi.AdminFamilyRow[]>([])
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
const expTypeLabel = (v: string) => expTypes.find(t => t.value === v)?.label || v
const logTypeLabel = (v: string) => logTypes.find(t => t.value === v)?.label || v
const vehOptions = ref<{ id: number; name: string }[]>([])

// ── 车辆 ──
const vehiclesTotal = ref(0)
const vehiclesLoading = ref(false)
const vQuery = reactive({ page: 1, size: 20, keyword: '' })
const vDialog = ref(false)
const vEditing = ref<number | null>(null)
const vForm = reactive({ familyId: undefined as number | undefined, name: '', plate: '' })
async function loadVehicles() {
  vehiclesLoading.value = true
  try {
    const res = await adminApi.getVehicles({ ...vQuery })
    if (res.code === 200 && res.data) { vehicles.value = res.data.items || []; vehiclesTotal.value = res.data.total || 0; vehOptions.value = (res.data.items || []).map(v => ({ id: v.id, name: v.name })) }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { vehiclesLoading.value = false }
}
function openVCreate() { vEditing.value = null; Object.assign(vForm, { familyId: undefined, name: '', plate: '' }); vDialog.value = true }
function openVEdit(row: adminApi.AdminVehicleRow) { vEditing.value = row.id; Object.assign(vForm, { familyId: row.familyId, name: row.name, plate: row.plate }); vDialog.value = true }
async function saveVehicle() {
  if (!vForm.familyId || !vForm.name) { ElMessage.warning('请填写家庭与名称'); return }
  try {
    let res: { code: number; msg?: string }
    if (vEditing.value) res = await adminApi.updateVehicle(vEditing.value, { name: vForm.name, plate: vForm.plate })
    else res = await adminApi.createVehicle({ familyId: vForm.familyId, name: vForm.name, plate: vForm.plate })
    if (res.code === 200) { ElMessage.success('已保存'); vDialog.value = false; loadVehicles() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function deleteVehicle(row: adminApi.AdminVehicleRow) {
  await ElMessageBox.confirm(`确定归档车辆「${row.name}」吗？（数据保留）`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteVehicle(row.id)
    if (res.code === 200) { ElMessage.success('已归档'); loadVehicles() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// ── 加油 ──
const fuel = ref<adminApi.AdminFuelRow[]>([])
const fuelTotal = ref(0)
const fuelLoading = ref(false)
const fuelQuery = reactive({ page: 1, size: 20 })
const fuelDialog = ref(false)
const fuelForm = reactive({ vehicleId: undefined as number | undefined, fuelDate: '', mileage: undefined as number | undefined, unitPrice: '', volume: '', actualAmount: '', station: '', remark: '' })
async function loadFuel() {
  fuelLoading.value = true
  try {
    const res = await adminApi.getFuel({ ...fuelQuery })
    if (res.code === 200 && res.data) { fuel.value = res.data.items || []; fuelTotal.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { fuelLoading.value = false }
}
function openFuelCreate() { Object.assign(fuelForm, { vehicleId: undefined, fuelDate: '', mileage: undefined, unitPrice: '', volume: '', actualAmount: '', station: '', remark: '' }); fuelDialog.value = true }
async function saveFuel() {
  if (!fuelForm.vehicleId || !fuelForm.fuelDate) { ElMessage.warning('请填写车辆与日期'); return }
  try {
    const res = await adminApi.createFuel({ ...fuelForm } as any)
    if (res.code === 200) { ElMessage.success('已添加'); fuelDialog.value = false; loadFuel() } else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function deleteFuel(row: adminApi.AdminFuelRow) {
  await ElMessageBox.confirm(`确定删除 ${row.fuelDate} 的加油记录吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteFuel(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadFuel() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// ── 费用 ──
const expenses = ref<adminApi.AdminVehicleExpenseRow[]>([])
const expensesTotal = ref(0)
const expensesLoading = ref(false)
const expQuery = reactive({ page: 1, size: 20 })
const expDialog = ref(false)
const expEditing = ref<number | null>(null)
const expForm = reactive({ vehicleId: undefined as number | undefined, expenseType: 'other', expenseDate: '', amount: '', title: '', description: '', mileage: undefined as number | undefined })
async function loadExpenses() {
  expensesLoading.value = true
  try {
    const res = await adminApi.getVehicleExpenses({ ...expQuery })
    if (res.code === 200 && res.data) { expenses.value = res.data.items || []; expensesTotal.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { expensesLoading.value = false }
}
function openExpCreate() { expEditing.value = null; Object.assign(expForm, { vehicleId: undefined, expenseType: 'other', expenseDate: '', amount: '', title: '', description: '', mileage: undefined }); expDialog.value = true }
function openExpEdit(row: adminApi.AdminVehicleExpenseRow) { expEditing.value = row.id; Object.assign(expForm, { vehicleId: row.entityId, expenseType: row.expenseType, expenseDate: row.expenseDate, amount: row.amount, title: row.title, description: row.description || '', mileage: row.mileage || undefined }); expDialog.value = true }
async function saveExpense() {
  if (!expForm.vehicleId || !expForm.amount) { ElMessage.warning('请填写车辆与金额'); return }
  try {
    let res: { code: number; msg?: string }
    if (expEditing.value) res = await adminApi.updateVehicleExpense(expEditing.value, { expenseType: expForm.expenseType, expenseDate: expForm.expenseDate, amount: expForm.amount, title: expForm.title, description: expForm.description, mileage: expForm.mileage })
    else res = await adminApi.createVehicleExpense({ vehicleId: expForm.vehicleId, expenseType: expForm.expenseType, expenseDate: expForm.expenseDate, amount: expForm.amount, title: expForm.title, description: expForm.description, mileage: expForm.mileage })
    if (res.code === 200) { ElMessage.success('已保存'); expDialog.value = false; loadExpenses() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function deleteExpense(row: adminApi.AdminVehicleExpenseRow) {
  await ElMessageBox.confirm(`确定删除费用「${row.title || row.expenseType}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteVehicleExpense(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadExpenses() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// ── 日志 ──
const logs = ref<adminApi.AdminVehicleLogRow[]>([])
const logsTotal = ref(0)
const logsLoading = ref(false)
const logQuery = reactive({ page: 1, size: 20 })
const logDialog = ref(false)
const logEditing = ref<number | null>(null)
const logForm = reactive({ vehicleId: undefined as number | undefined, logType: 'custom', logDate: '', title: '', content: '', mileage: undefined as number | undefined })
async function loadLogs() {
  logsLoading.value = true
  try {
    const res = await adminApi.getVehicleLogs({ ...logQuery })
    if (res.code === 200 && res.data) { logs.value = res.data.items || []; logsTotal.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { logsLoading.value = false }
}
function openLogCreate() { logEditing.value = null; Object.assign(logForm, { vehicleId: undefined, logType: 'custom', logDate: '', title: '', content: '', mileage: undefined }); logDialog.value = true }
function openLogEdit(row: adminApi.AdminVehicleLogRow) { logEditing.value = row.id; Object.assign(logForm, { vehicleId: row.entityId, logType: row.logType, logDate: row.logDate, title: row.title, content: row.content || '', mileage: row.mileage || undefined }); logDialog.value = true }
async function saveLog() {
  if (!logForm.vehicleId || !logForm.title) { ElMessage.warning('请填写车辆与标题'); return }
  try {
    let res: { code: number; msg?: string }
    if (logEditing.value) res = await adminApi.updateVehicleLog(logEditing.value, { logType: logForm.logType, logDate: logForm.logDate, title: logForm.title, content: logForm.content, mileage: logForm.mileage })
    else res = await adminApi.createVehicleLog({ vehicleId: logForm.vehicleId, logType: logForm.logType, logDate: logForm.logDate, title: logForm.title, content: logForm.content, mileage: logForm.mileage })
    if (res.code === 200) { ElMessage.success('已保存'); logDialog.value = false; loadLogs() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function deleteLog(row: adminApi.AdminVehicleLogRow) {
  await ElMessageBox.confirm(`确定删除日志「${row.title}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteVehicleLog(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadLogs() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

function onPage(p: number, fn: () => void) { void p; fn() }

onMounted(() => {
  loadVehicles(); loadFuel(); loadExpenses(); loadLogs()
  adminApi.getFamilies({ page: 1, size: 200 }).then(f => { if (f.code === 200) families.value = f.data?.items || [] })
})
</script>

<template>
  <div>
    <el-tabs v-model="activeTab">
      <el-tab-pane label="车辆" name="vehicles">
        <el-card>
          <div class="flex flex-wrap gap-3 mb-4 items-center">
            <el-input v-model="vQuery.keyword" placeholder="搜索车辆名称" clearable class="w-52" @keyup.enter="loadVehicles" />
            <el-button type="primary" @click="loadVehicles">查询</el-button>
            <el-button type="success" @click="openVCreate">新增车辆</el-button>
          </div>
          <el-table :data="vehicles" v-loading="vehiclesLoading" border stripe>
            <el-table-column prop="name" label="车辆" min-width="130" />
            <el-table-column prop="plate" label="车牌" width="110" />
            <el-table-column prop="fuelCount" label="加油" width="70" />
            <el-table-column prop="expenseCount" label="费用" width="70" />
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="状态" width="80">
              <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '正常' : '归档' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openVEdit(row)">编辑</el-button>
                <el-button link type="danger" :disabled="row.status === 0" @click="deleteVehicle(row)">归档</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="vehiclesTotal" :page-size="vQuery.size" :current-page="vQuery.page" @current-change="(p) => { vQuery.page = p; loadVehicles() }" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="加油记录" name="fuel">
        <el-card>
          <div class="mb-4"><el-button type="success" @click="openFuelCreate">新增加油</el-button></div>
          <el-table :data="fuel" v-loading="fuelLoading" border stripe>
            <el-table-column prop="fuelDate" label="日期" width="110" />
            <el-table-column prop="vehicleName" label="车辆" width="110" />
            <el-table-column prop="mileage" label="里程" width="90" />
            <el-table-column prop="volume" label="升" width="80" />
            <el-table-column prop="unitPrice" label="单价" width="80" />
            <el-table-column label="实付" width="100"><template #default="{ row }">¥{{ Number(row.actualAmount).toLocaleString() }}</template></el-table-column>
            <el-table-column prop="station" label="油站" min-width="100" />
            <el-table-column label="操作" width="80" fixed="right">
              <template #default="{ row }"><el-button link type="danger" @click="deleteFuel(row)">删除</el-button></template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="fuelTotal" :page-size="fuelQuery.size" :current-page="fuelQuery.page" @current-change="(p) => { fuelQuery.page = p; loadFuel() }" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="车辆费用" name="expenses">
        <el-card>
          <div class="mb-4"><el-button type="success" @click="openExpCreate">新增费用</el-button></div>
          <el-table :data="expenses" v-loading="expensesLoading" border stripe>
            <el-table-column prop="expenseDate" label="日期" width="110" />
            <el-table-column prop="vehicleName" label="车辆" width="110" />
            <el-table-column label="类型" width="80"><template #default="{ row }">{{ expTypeLabel(row.expenseType) }}</template></el-table-column>
            <el-table-column prop="title" label="项目" min-width="120" />
            <el-table-column label="金额" width="100"><template #default="{ row }">¥{{ Number(row.amount).toLocaleString() }}</template></el-table-column>
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openExpEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteExpense(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="expensesTotal" :page-size="expQuery.size" :current-page="expQuery.page" @current-change="(p) => { expQuery.page = p; loadExpenses() }" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="车辆日志" name="logs">
        <el-card>
          <div class="mb-4"><el-button type="success" @click="openLogCreate">新增日志</el-button></div>
          <el-table :data="logs" v-loading="logsLoading" border stripe>
            <el-table-column prop="logDate" label="日期" width="110" />
            <el-table-column prop="vehicleName" label="车辆" width="110" />
            <el-table-column label="类型" width="90"><template #default="{ row }">{{ logTypeLabel(row.logType) }}</template></el-table-column>
            <el-table-column prop="title" label="标题" min-width="120" />
            <el-table-column prop="content" label="内容" min-width="160" show-overflow-tooltip />
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openLogEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteLog(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="logsTotal" :page-size="logQuery.size" :current-page="logQuery.page" @current-change="(p) => { logQuery.page = p; loadLogs() }" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="vDialog" :title="vEditing ? '编辑车辆' : '新增车辆'" width="420">
      <el-form label-width="80px">
        <el-form-item label="家庭"><el-select v-model="vForm.familyId" class="w-full"><el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" /></el-select></el-form-item>
        <el-form-item label="车辆名称"><el-input v-model="vForm.name" /></el-form-item>
        <el-form-item label="车牌"><el-input v-model="vForm.plate" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="vDialog = false">取消</el-button><el-button type="primary" @click="saveVehicle">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="fuelDialog" title="新增加油" width="440">
      <el-form label-width="80px">
        <el-form-item label="车辆"><el-select v-model="fuelForm.vehicleId" class="w-full"><el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" /></el-select></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="fuelForm.fuelDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="里程"><el-input-number v-model="fuelForm.mileage" :min="0" class="w-full" /></el-form-item>
        <el-form-item label="单价"><el-input v-model="fuelForm.unitPrice" /></el-form-item>
        <el-form-item label="升数"><el-input v-model="fuelForm.volume" /></el-form-item>
        <el-form-item label="实付"><el-input v-model="fuelForm.actualAmount" /></el-form-item>
        <el-form-item label="油站"><el-input v-model="fuelForm.station" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="fuelForm.remark" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="fuelDialog = false">取消</el-button><el-button type="primary" @click="saveFuel">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="expDialog" :title="expEditing ? '编辑费用' : '新增费用'" width="460">
      <el-form label-width="80px">
        <el-form-item label="车辆"><el-select v-model="expForm.vehicleId" class="w-full"><el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" /></el-select></el-form-item>
        <el-form-item label="类型"><el-select v-model="expForm.expenseType" class="w-full"><el-option v-for="t in expTypes" :key="t.value" :label="t.label" :value="t.value" /></el-select></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="expForm.expenseDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="金额"><el-input v-model="expForm.amount" /></el-form-item>
        <el-form-item label="项目"><el-input v-model="expForm.title" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="expForm.description" /></el-form-item>
        <el-form-item label="里程"><el-input-number v-model="expForm.mileage" :min="0" class="w-full" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="expDialog = false">取消</el-button><el-button type="primary" @click="saveExpense">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="logDialog" :title="logEditing ? '编辑日志' : '新增日志'" width="460">
      <el-form label-width="80px">
        <el-form-item label="车辆"><el-select v-model="logForm.vehicleId" class="w-full"><el-option v-for="v in vehOptions" :key="v.id" :label="v.name" :value="v.id" /></el-select></el-form-item>
        <el-form-item label="类型"><el-select v-model="logForm.logType" class="w-full"><el-option v-for="t in logTypes" :key="t.value" :label="t.label" :value="t.value" /></el-select></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="logForm.logDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="标题"><el-input v-model="logForm.title" /></el-form-item>
        <el-form-item label="内容"><el-input v-model="logForm.content" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="里程"><el-input-number v-model="logForm.mileage" :min="0" class="w-full" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="logDialog = false">取消</el-button><el-button type="primary" @click="saveLog">保存</el-button></template>
    </el-dialog>
  </div>
</template>
