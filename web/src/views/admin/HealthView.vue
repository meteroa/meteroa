<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref('metrics')
const metricTypes = [
  { label: '体重', value: 'weight', unit: 'kg' },
  { label: '血压', value: 'blood_pressure', unit: 'mmHg' },
  { label: '血糖', value: 'blood_sugar', unit: 'mmol/L' },
  { label: '心率', value: 'heart_rate', unit: 'bpm' },
  { label: '身高', value: 'height', unit: 'cm' },
  { label: '体温', value: 'temperature', unit: '℃' },
  { label: '睡眠', value: 'sleep', unit: '小时' },
  { label: '尿酸', value: 'uric_acid', unit: 'μmol/L' },
]
const typeLabel = (v: string) => metricTypes.find(t => t.value === v)?.label || v

// ── 指标 ──
const metrics = ref<adminApi.AdminHealthMetricRow[]>([])
const metricsTotal = ref(0)
const metricsLoading = ref(false)
const mQuery = reactive({
  page: 1,
  size: 20,
  metricType: '',
  familyId: undefined as number | undefined,
})

async function loadMetrics() {
  metricsLoading.value = true
  try {
    const res = await adminApi.getHealthMetrics({ ...mQuery })
    if (res.code === 200 && res.data) {
      metrics.value = res.data.items || []
      metricsTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    metricsLoading.value = false
  }
}

async function deleteMetric(row: adminApi.AdminHealthMetricRow) {
  await ElMessageBox.confirm(`确定删除 ${row.recordDate} 的${typeLabel(row.metricType)}记录吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteHealthMetric(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadMetrics()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

function resetMQuery() {
  mQuery.page = 1
  mQuery.metricType = ''
  mQuery.familyId = undefined
  loadMetrics()
}

const selectedMetrics = ref<adminApi.AdminHealthMetricRow[]>([])
function handleMetricSelection(val: adminApi.AdminHealthMetricRow[]) {
  selectedMetrics.value = val
}

async function handleBatchDeleteMetrics() {
  if (!selectedMetrics.value.length) return
  const ids = selectedMetrics.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${ids.length} 条健康指标记录吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
    const res = await adminApi.batchDeleteHealthMetrics(ids)
    if (res.code === 200) {
      ElMessage.success(`已批量删除 ${res.data?.deletedCount ?? ids.length} 条健康指标`)
      selectedMetrics.value = []
      loadMetrics()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (err: any) {
    if (err !== 'cancel') ElMessage.error('操作异常')
  }
}

// ── 档案 ──
const profiles = ref<adminApi.AdminHealthProfileRow[]>([])
const profilesLoading = ref(false)
const profileFamilyFilter = ref<number | undefined>(undefined)

const filteredProfiles = computed(() => {
  if (!profileFamilyFilter.value) return profiles.value
  return profiles.value.filter(p => (p as any).familyId === profileFamilyFilter.value)
})

async function loadProfiles() {
  profilesLoading.value = true
  try {
    const res = await adminApi.getHealthProfiles()
    if (res.code === 200) {
      profiles.value = res.data || []
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    profilesLoading.value = false
  }
}

async function deleteProfile(row: adminApi.AdminHealthProfileRow) {
  await ElMessageBox.confirm(`确定删除「${row.entityName}」的健康档案吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteHealthProfile(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadProfiles()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

// ── 用药 ──
const meds = ref<adminApi.AdminMedicationRow[]>([])
const medsLoading = ref(false)
const medFamilyFilter = ref<number | undefined>(undefined)

const filteredMeds = computed(() => {
  if (!medFamilyFilter.value) return meds.value
  return meds.value.filter(m => m.familyId === medFamilyFilter.value)
})

async function loadMeds() {
  medsLoading.value = true
  try {
    const res = await adminApi.getMedications()
    if (res.code === 200) {
      meds.value = res.data || []
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    medsLoading.value = false
  }
}

async function deleteMed(row: adminApi.AdminMedicationRow) {
  await ElMessageBox.confirm(`确定删除「${row.name}」的用药提醒吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteMedication(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadMeds()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(() => {
  loadMetrics()
  loadProfiles()
  loadMeds()
})

// ── 新增/编辑 ──
const families = ref<adminApi.AdminFamilyRow[]>([])
const persons = ref<adminApi.AdminEntityRow[]>([])

async function loadPersons(familyId?: number) {
  if (!familyId) {
    persons.value = []
    return
  }
  try {
    const res = await adminApi.getEntities({ familyId, type: 'person', size: 200 })
    if (res.code === 200) persons.value = res.data?.items || []
  } catch {
    persons.value = []
  }
}

const metricDialog = ref(false)
const metricEditing = ref<number | null>(null)
const metricForm = reactive({
  familyId: undefined as number | undefined,
  entityId: undefined as number | undefined,
  metricType: 'weight',
  value: '',
  unit: 'kg',
  recordDate: '',
  remark: '',
})

function onMetricTypeSelect(type: string) {
  const item = metricTypes.find(t => t.value === type)
  if (item && !metricForm.unit) {
    metricForm.unit = item.unit
  }
}

function openMetricCreate() {
  metricEditing.value = null
  const defFamily = families.value[0]?.id
  Object.assign(metricForm, {
    familyId: defFamily,
    entityId: undefined,
    metricType: 'weight',
    value: '',
    unit: 'kg',
    recordDate: new Date().toISOString().slice(0, 10),
    remark: '',
  })
  if (defFamily) loadPersons(defFamily)
  else persons.value = []
  metricDialog.value = true
}

function openMetricEdit(row: adminApi.AdminHealthMetricRow) {
  metricEditing.value = row.id
  Object.assign(metricForm, {
    familyId: row.familyId,
    entityId: row.entityId,
    metricType: row.metricType,
    value: row.value,
    unit: row.unit,
    recordDate: row.recordDate,
    remark: row.remark || '',
  })
  loadPersons(row.familyId)
  metricDialog.value = true
}

async function saveMetric() {
  if (!metricForm.familyId || !metricForm.entityId || !metricForm.value) {
    ElMessage.warning('请填写家庭、成员与数值')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (metricEditing.value) {
      res = await adminApi.updateHealthMetric(metricEditing.value, {
        value: metricForm.value,
        unit: metricForm.unit,
        recordDate: metricForm.recordDate,
        remark: metricForm.remark,
      })
    } else {
      res = await adminApi.createHealthMetric({
        familyId: metricForm.familyId,
        entityId: metricForm.entityId,
        metricType: metricForm.metricType,
        value: metricForm.value,
        unit: metricForm.unit,
        recordDate: metricForm.recordDate,
        remark: metricForm.remark,
      })
    }
    if (res.code === 200) {
      ElMessage.success('已保存')
      metricDialog.value = false
      loadMetrics()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

const profileDialog = ref(false)
const profileForm = reactive({
  entityId: 0,
  entityName: '',
  bloodType: '',
  allergies: '',
  chronicConditions: '',
  medicationInfo: '',
<<<<<<< HEAD
  notes: '',
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
})

function openProfileEdit(row: adminApi.AdminHealthProfileRow) {
  Object.assign(profileForm, {
    entityId: row.entityId,
    entityName: row.entityName,
    bloodType: row.bloodType || '',
    allergies: row.allergies || '',
    chronicConditions: row.chronicConditions || '',
    medicationInfo: row.medicationInfo || '',
<<<<<<< HEAD
    notes: row.notes || '',
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
  })
  profileDialog.value = true
}

async function saveProfile() {
  try {
    const res = await adminApi.updateHealthProfile(profileForm.entityId, {
      bloodType: profileForm.bloodType,
      allergies: profileForm.allergies,
      chronicConditions: profileForm.chronicConditions,
      medicationInfo: profileForm.medicationInfo,
<<<<<<< HEAD
      notes: profileForm.notes,
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
    })
    if (res.code === 200) {
      ElMessage.success('已保存')
      profileDialog.value = false
      loadProfiles()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

const medDialog = ref(false)
const medEditing = ref<number | null>(null)
const medForm = reactive({
  familyId: undefined as number | undefined,
  entityId: undefined as number | undefined,
  name: '',
  dosage: '',
  startDate: '',
  endDate: '',
  note: '',
})

function openMedCreate() {
  medEditing.value = null
  const defFamily = families.value[0]?.id
  Object.assign(medForm, {
    familyId: defFamily,
    entityId: undefined,
    name: '',
    dosage: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    note: '',
  })
  if (defFamily) loadPersons(defFamily)
  else persons.value = []
  medDialog.value = true
}

function openMedEdit(row: adminApi.AdminMedicationRow) {
  medEditing.value = row.id
  Object.assign(medForm, {
    familyId: row.familyId,
    entityId: row.entityId,
    name: row.name,
    dosage: row.dosage || '',
    startDate: row.startDate || '',
    endDate: row.endDate || '',
    note: row.note || '',
  })
  loadPersons(row.familyId)
  medDialog.value = true
}

async function saveMed() {
  if (!medForm.familyId || !medForm.entityId || !medForm.name.trim()) {
    ElMessage.warning('请填写家庭、成员与药品')
    return
  }
  try {
    let res: { code: number; msg?: string }
    if (medEditing.value) {
      res = await adminApi.updateMedication(medEditing.value, {
        name: medForm.name,
        dosage: medForm.dosage,
        startDate: medForm.startDate,
        endDate: medForm.endDate,
        note: medForm.note,
      })
    } else {
      res = await adminApi.createMedication({
        familyId: medForm.familyId,
        entityId: medForm.entityId,
        name: medForm.name,
        dosage: medForm.dosage,
        startDate: medForm.startDate,
        endDate: medForm.endDate,
        note: medForm.note,
      })
    }
    if (res.code === 200) {
      ElMessage.success('已保存')
      medDialog.value = false
      loadMeds()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

adminApi.getFamilies({ page: 1, size: 200 }).then((f: any) => {
  if (f.code === 200) families.value = f.data?.items || []
})
</script>

<template>
  <div class="space-y-4">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="健康指标" name="metrics">
        <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
          <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
            <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
              <el-select
                v-model="mQuery.familyId"
                placeholder="全部家庭"
                clearable
                class="w-44"
                @change="() => { mQuery.page = 1; loadMetrics() }"
              >
                <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
              </el-select>
              <el-select
                v-model="mQuery.metricType"
                placeholder="全部指标类型"
                clearable
                class="w-44"
                @change="() => { mQuery.page = 1; loadMetrics() }"
              >
                <el-option v-for="t in metricTypes" :key="t.value" :label="t.label" :value="t.value" />
              </el-select>
              <el-button type="primary" @click="() => { mQuery.page = 1; loadMetrics() }">查询</el-button>
              <el-button @click="resetMQuery">重置</el-button>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <el-button v-if="selectedMetrics.length > 0" type="danger" plain @click="handleBatchDeleteMetrics">
                批量删除 ({{ selectedMetrics.length }})
              </el-button>
              <el-button type="success" @click="openMetricCreate">+ 新增指标记录</el-button>
            </div>
          </div>

          <el-table :data="metrics" v-loading="metricsLoading" border stripe @selection-change="handleMetricSelection">
            <el-table-column type="selection" width="45" align="center" />
            <el-table-column prop="entityName" label="家庭成员" width="120" />
            <el-table-column label="指标类型" width="110">
              <template #default="{ row }">
                <el-tag size="small">{{ typeLabel(row.metricType) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="测量数值" width="140">
              <template #default="{ row }">
                <span class="font-semibold text-slate-800 font-mono text-sm">{{ row.value }}</span>
                <span class="text-xs text-slate-400 ml-1">{{ row.unit }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="recordDate" label="记录日期" width="120" />
            <el-table-column prop="remark" label="备注说明" min-width="160" show-overflow-tooltip />
            <el-table-column prop="familyName" label="所属家庭" width="130" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openMetricEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteMetric(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="flex justify-end mt-4">
            <el-pagination
              v-model:current-page="mQuery.page"
              v-model:page-size="mQuery.size"
              :page-sizes="[10, 20, 50, 100]"
              layout="total, sizes, prev, pager, next, jumper"
              :total="metricsTotal"
              @size-change="(sz: number) => { mQuery.size = sz; mQuery.page = 1; loadMetrics() }"
              @current-change="(p: number) => { mQuery.page = p; loadMetrics() }"
            />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="健康档案" name="profiles">
        <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
          <div class="flex flex-wrap gap-3 mb-4 items-center">
            <el-select
              v-model="profileFamilyFilter"
              placeholder="按家庭筛选"
              clearable
              class="w-44"
            >
              <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
            </el-select>
            <el-button type="primary" @click="loadProfiles">刷新列表</el-button>
          </div>

          <el-table :data="filteredProfiles" v-loading="profilesLoading" border stripe>
            <el-table-column prop="entityName" label="成员" width="110" />
            <el-table-column prop="bloodType" label="血型" width="90">
              <template #default="{ row }">
                <el-tag size="small" type="danger" v-if="row.bloodType">{{ row.bloodType }} 型</el-tag>
                <span v-else class="text-xs text-slate-400">-</span>
              </template>
            </el-table-column>
            <el-table-column prop="allergies" label="过敏史" min-width="160" show-overflow-tooltip />
            <el-table-column prop="chronicConditions" label="慢性疾病" min-width="160" show-overflow-tooltip />
            <el-table-column prop="medicationInfo" label="长期用药" min-width="160" show-overflow-tooltip />
            <el-table-column prop="familyName" label="家庭" width="120" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openProfileEdit(row)">编辑档案</el-button>
                <el-button link type="danger" @click="deleteProfile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="用药提醒" name="meds">
        <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
          <div class="flex flex-wrap gap-3 mb-4 items-center">
            <el-select
              v-model="medFamilyFilter"
              placeholder="按家庭筛选"
              clearable
              class="w-44"
            >
              <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
            </el-select>
            <el-button type="primary" @click="loadMeds">刷新</el-button>
            <el-button type="success" @click="openMedCreate">新增用药提醒</el-button>
          </div>

          <el-table :data="filteredMeds" v-loading="medsLoading" border stripe>
            <el-table-column prop="name" label="药品名称" min-width="140" />
            <el-table-column prop="entityName" label="服用成员" width="110" />
            <el-table-column prop="dosage" label="用药剂量" width="110" />
            <el-table-column label="服用周期" min-width="190">
              <template #default="{ row }">
                <span class="text-xs font-mono text-slate-600">{{ row.startDate || '未定' }} ~ {{ row.endDate || '长期' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="note" label="用药说明" min-width="150" show-overflow-tooltip />
            <el-table-column prop="familyName" label="所属家庭" width="120" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openMedEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteMed(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 指标对话框 -->
    <el-dialog v-model="metricDialog" :title="metricEditing ? '编辑指标' : '新增指标'" width="480px">
      <el-form label-width="80px">
        <el-form-item label="家庭" required>
          <el-select v-model="metricForm.familyId" class="w-full" @change="loadPersons(metricForm.familyId)">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="成员" required>
          <el-select v-model="metricForm.entityId" class="w-full" placeholder="选择成员">
            <el-option v-for="p in persons" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="指标类型" required>
          <el-select v-model="metricForm.metricType" class="w-full" @change="onMetricTypeSelect">
            <el-option v-for="t in metricTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <div class="grid grid-cols-2 gap-2">
          <el-form-item label="数值" required>
            <el-input v-model="metricForm.value" placeholder="如 65.5" />
          </el-form-item>
          <el-form-item label="单位" label-width="50px">
            <el-input v-model="metricForm.unit" placeholder="如 kg" />
          </el-form-item>
        </div>
        <el-form-item label="日期" required>
          <el-date-picker v-model="metricForm.recordDate" type="date" value-format="YYYY-MM-DD" class="w-full" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="metricForm.remark" placeholder="空腹/餐后/服药后等情况说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="metricDialog = false">取消</el-button>
        <el-button type="primary" @click="saveMetric">保存</el-button>
      </template>
    </el-dialog>

    <!-- 档案对话框 -->
    <el-dialog v-model="profileDialog" :title="`编辑「${profileForm.entityName}」健康档案`" width="480px">
      <el-form label-width="80px">
        <el-form-item label="血型">
          <el-select v-model="profileForm.bloodType" clearable placeholder="请选择血型" class="w-full">
            <el-option label="A 型" value="A" />
            <el-option label="B 型" value="B" />
            <el-option label="AB 型" value="AB" />
            <el-option label="O 型" value="O" />
            <el-option label="Rh 阳性/阴性/其他" value="Other" />
          </el-select>
        </el-form-item>
        <el-form-item label="过敏史">
          <el-input v-model="profileForm.allergies" type="textarea" :rows="2" placeholder="青霉素、花粉、海鲜等" />
        </el-form-item>
        <el-form-item label="慢性疾病">
          <el-input v-model="profileForm.chronicConditions" type="textarea" :rows="2" placeholder="高血压、糖尿病等" />
        </el-form-item>
        <el-form-item label="长期用药">
          <el-input v-model="profileForm.medicationInfo" type="textarea" :rows="2" placeholder="正在长期服用的处方药物" />
        </el-form-item>
<<<<<<< HEAD
        <el-form-item label="健康备忘">
          <el-input v-model="profileForm.notes" type="textarea" :rows="2" placeholder="补充健康备忘、生活习惯说明" />
        </el-form-item>
=======
>>>>>>> 9c435d8c0f29cb7499f7e18b3ad03ddd50921465
      </el-form>
      <template #footer>
        <el-button @click="profileDialog = false">取消</el-button>
        <el-button type="primary" @click="saveProfile">保存</el-button>
      </template>
    </el-dialog>

    <!-- 用药对话框 -->
    <el-dialog v-model="medDialog" :title="medEditing ? '编辑用药' : '新增用药'" width="480px">
      <el-form label-width="80px">
        <el-form-item label="家庭" required>
          <el-select v-model="medForm.familyId" class="w-full" @change="loadPersons(medForm.familyId)">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="成员" required>
          <el-select v-model="medForm.entityId" class="w-full" placeholder="选择成员">
            <el-option v-for="p in persons" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="药品名称" required>
          <el-input v-model="medForm.name" placeholder="如 阿莫西林胶囊" />
        </el-form-item>
        <el-form-item label="用药剂量">
          <el-input v-model="medForm.dosage" placeholder="如 每日3次，每次1粒，饭后温水服用" />
        </el-form-item>
        <el-form-item label="开始日期">
          <el-date-picker v-model="medForm.startDate" type="date" value-format="YYYY-MM-DD" class="w-full" />
        </el-form-item>
        <el-form-item label="结束日期">
          <el-date-picker v-model="medForm.endDate" type="date" value-format="YYYY-MM-DD" class="w-full" placeholder="留空为长期服用" />
        </el-form-item>
        <el-form-item label="用药说明">
          <el-input v-model="medForm.note" type="textarea" :rows="2" placeholder="注意事项及说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="medDialog = false">取消</el-button>
        <el-button type="primary" @click="saveMed">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
