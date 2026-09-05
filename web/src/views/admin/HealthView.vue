<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref('metrics')
const metricTypes = [
  { label: '体重', value: 'weight' }, { label: '血压', value: 'blood_pressure' },
  { label: '血糖', value: 'blood_sugar' }, { label: '心率', value: 'heart_rate' }, { label: '身高', value: 'height' },
]
const typeLabel = (v: string) => metricTypes.find(t => t.value === v)?.label || v

// ── 指标 ──
const metrics = ref<adminApi.AdminHealthMetricRow[]>([])
const metricsTotal = ref(0)
const metricsLoading = ref(false)
const mQuery = reactive({ page: 1, size: 20, metricType: '' })
async function loadMetrics() {
  metricsLoading.value = true
  try {
    const res = await adminApi.getHealthMetrics({ ...mQuery })
    if (res.code === 200 && res.data) { metrics.value = res.data.items || []; metricsTotal.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { metricsLoading.value = false }
}
async function deleteMetric(row: adminApi.AdminHealthMetricRow) {
  await ElMessageBox.confirm(`确定删除 ${row.recordDate} 的${typeLabel(row.metricType)}记录吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteHealthMetric(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadMetrics() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// ── 档案 ──
const profiles = ref<adminApi.AdminHealthProfileRow[]>([])
const profilesLoading = ref(false)
async function loadProfiles() {
  profilesLoading.value = true
  try {
    const res = await adminApi.getHealthProfiles()
    if (res.code === 200) profiles.value = res.data || []
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { profilesLoading.value = false }
}
async function deleteProfile(row: adminApi.AdminHealthProfileRow) {
  await ElMessageBox.confirm(`确定删除「${row.entityName}」的健康档案吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteHealthProfile(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadProfiles() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// ── 用药 ──
const meds = ref<adminApi.AdminMedicationRow[]>([])
const medsLoading = ref(false)
async function loadMeds() {
  medsLoading.value = true
  try {
    const res = await adminApi.getMedications()
    if (res.code === 200) meds.value = res.data || []
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { medsLoading.value = false }
}
async function deleteMed(row: adminApi.AdminMedicationRow) {
  await ElMessageBox.confirm(`确定删除「${row.name}」的用药提醒吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteMedication(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadMeds() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

onMounted(() => { loadMetrics(); loadProfiles(); loadMeds() })

// ── 新增/编辑 ──
const families = ref<adminApi.AdminFamilyRow[]>([])
const persons = ref<adminApi.AdminEntityRow[]>([])
async function loadPersons(familyId?: number) {
  if (!familyId) { persons.value = []; return }
  try {
    const res = await adminApi.getEntities({ familyId, type: 'person', size: 200 })
    if (res.code === 200) persons.value = res.data?.items || []
  } catch { persons.value = [] }
}

const metricDialog = ref(false)
const metricEditing = ref<number | null>(null)
const metricForm = reactive({ familyId: undefined as number | undefined, entityId: undefined as number | undefined, metricType: 'weight', value: '', unit: '', recordDate: '', remark: '' })
function openMetricCreate() {
  metricEditing.value = null
  Object.assign(metricForm, { familyId: undefined, entityId: undefined, metricType: 'weight', value: '', unit: '', recordDate: '', remark: '' })
  persons.value = []
  metricDialog.value = true
}
function openMetricEdit(row: adminApi.AdminHealthMetricRow) {
  metricEditing.value = row.id
  Object.assign(metricForm, { familyId: row.familyId, entityId: row.entityId, metricType: row.metricType, value: row.value, unit: row.unit, recordDate: row.recordDate, remark: row.remark || '' })
  loadPersons(row.familyId)
  metricDialog.value = true
}
async function saveMetric() {
  if (!metricForm.familyId || !metricForm.entityId || !metricForm.value) { ElMessage.warning('请填写家庭、成员与数值'); return }
  try {
    let res: { code: number; msg?: string }
    if (metricEditing.value) res = await adminApi.updateHealthMetric(metricEditing.value, { value: metricForm.value, unit: metricForm.unit, recordDate: metricForm.recordDate, remark: metricForm.remark })
    else res = await adminApi.createHealthMetric({ familyId: metricForm.familyId, entityId: metricForm.entityId, metricType: metricForm.metricType, value: metricForm.value, unit: metricForm.unit, recordDate: metricForm.recordDate, remark: metricForm.remark })
    if (res.code === 200) { ElMessage.success('已保存'); metricDialog.value = false; loadMetrics() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}

const profileDialog = ref(false)
const profileForm = reactive({ entityId: 0, entityName: '', bloodType: '', allergies: '', chronicConditions: '', medicationInfo: '' })
function openProfileEdit(row: adminApi.AdminHealthProfileRow) {
  Object.assign(profileForm, { entityId: row.entityId, entityName: row.entityName, bloodType: row.bloodType || '', allergies: row.allergies || '', chronicConditions: row.chronicConditions || '', medicationInfo: row.medicationInfo || '' })
  profileDialog.value = true
}
async function saveProfile() {
  try {
    const res = await adminApi.updateHealthProfile(profileForm.entityId, { bloodType: profileForm.bloodType, allergies: profileForm.allergies, chronicConditions: profileForm.chronicConditions, medicationInfo: profileForm.medicationInfo })
    if (res.code === 200) { ElMessage.success('已保存'); profileDialog.value = false; loadProfiles() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}

const medDialog = ref(false)
const medEditing = ref<number | null>(null)
const medForm = reactive({ familyId: undefined as number | undefined, entityId: undefined as number | undefined, name: '', dosage: '', startDate: '', endDate: '', note: '' })
function openMedCreate() {
  medEditing.value = null
  Object.assign(medForm, { familyId: undefined, entityId: undefined, name: '', dosage: '', startDate: '', endDate: '', note: '' })
  persons.value = []
  medDialog.value = true
}
function openMedEdit(row: adminApi.AdminMedicationRow) {
  medEditing.value = row.id
  Object.assign(medForm, { familyId: row.familyId, entityId: row.entityId, name: row.name, dosage: row.dosage || '', startDate: row.startDate || '', endDate: row.endDate || '', note: row.note || '' })
  loadPersons(row.familyId)
  medDialog.value = true
}
async function saveMed() {
  if (!medForm.familyId || !medForm.entityId || !medForm.name) { ElMessage.warning('请填写家庭、成员与药品'); return }
  try {
    let res: { code: number; msg?: string }
    if (medEditing.value) res = await adminApi.updateMedication(medEditing.value, { name: medForm.name, dosage: medForm.dosage, startDate: medForm.startDate, endDate: medForm.endDate, note: medForm.note })
    else res = await adminApi.createMedication({ familyId: medForm.familyId, entityId: medForm.entityId, name: medForm.name, dosage: medForm.dosage, startDate: medForm.startDate, endDate: medForm.endDate, note: medForm.note })
    if (res.code === 200) { ElMessage.success('已保存'); medDialog.value = false; loadMeds() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}

adminApi.getFamilies({ page: 1, size: 200 }).then((f: { code: number; data?: { items?: adminApi.AdminFamilyRow[] } }) => { if (f.code === 200) families.value = f.data?.items || [] })
</script>

<template>
  <div>
    <el-tabs v-model="activeTab">
      <el-tab-pane label="健康指标" name="metrics">
        <el-card>
          <div class="flex flex-wrap gap-3 mb-4 items-center">
            <el-select v-model="mQuery.metricType" placeholder="指标类型" clearable class="w-32" @change="loadMetrics">
              <el-option v-for="t in metricTypes" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
            <el-button type="primary" @click="loadMetrics">刷新</el-button>
          </div>
          <el-table :data="metrics" v-loading="metricsLoading" border stripe>
            <el-table-column prop="entityName" label="成员" width="100" />
            <el-table-column label="指标" width="90">
              <template #default="{ row }">{{ typeLabel(row.metricType) }}</template>
            </el-table-column>
            <el-table-column label="数值" width="120">
              <template #default="{ row }">{{ row.value }} {{ row.unit }}</template>
            </el-table-column>
            <el-table-column prop="recordDate" label="日期" width="110" />
            <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openMetricEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteMetric(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="metricsTotal" :page-size="mQuery.size" :current-page="mQuery.page" @current-change="(p) => { mQuery.page = p; loadMetrics() }" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="健康档案" name="profiles">
        <el-card>
          <el-table :data="profiles" v-loading="profilesLoading" border stripe>
            <el-table-column prop="entityName" label="成员" width="100" />
            <el-table-column prop="bloodType" label="血型" width="80" />
            <el-table-column prop="allergies" label="过敏史" min-width="140" show-overflow-tooltip />
            <el-table-column prop="chronicConditions" label="慢病" min-width="140" show-overflow-tooltip />
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openProfileEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteProfile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="用药提醒" name="meds">
        <el-card>
          <div class="mb-4"><el-button type="success" @click="openMedCreate">新增用药</el-button></div>
          <el-table :data="meds" v-loading="medsLoading" border stripe>
            <el-table-column prop="name" label="药品" min-width="120" />
            <el-table-column prop="entityName" label="成员" width="100" />
            <el-table-column prop="dosage" label="剂量" width="90" />
            <el-table-column label="周期" min-width="180">
              <template #default="{ row }">{{ row.startDate || '-' }} ~ {{ row.endDate || '-' }}</template>
            </el-table-column>
            <el-table-column prop="familyName" label="家庭" width="110" />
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

    <el-dialog v-model="metricDialog" :title="metricEditing ? '编辑指标' : '新增指标'" width="460">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="metricForm.familyId" class="w-full" @change="loadPersons(metricForm.familyId)">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="成员">
          <el-select v-model="metricForm.entityId" class="w-full" placeholder="选择成员">
            <el-option v-for="p in persons" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="指标类型">
          <el-select v-model="metricForm.metricType" class="w-full">
            <el-option v-for="t in metricTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="数值"><el-input v-model="metricForm.value" /></el-form-item>
        <el-form-item label="单位"><el-input v-model="metricForm.unit" /></el-form-item>
        <el-form-item label="日期"><el-date-picker v-model="metricForm.recordDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="metricForm.remark" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="metricDialog = false">取消</el-button><el-button type="primary" @click="saveMetric">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="profileDialog" :title="`编辑「${profileForm.entityName}」健康档案`" width="460">
      <el-form label-width="80px">
        <el-form-item label="血型"><el-input v-model="profileForm.bloodType" placeholder="A / B / AB / O" /></el-form-item>
        <el-form-item label="过敏史"><el-input v-model="profileForm.allergies" /></el-form-item>
        <el-form-item label="慢性疾病"><el-input v-model="profileForm.chronicConditions" /></el-form-item>
        <el-form-item label="长期用药"><el-input v-model="profileForm.medicationInfo" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="profileDialog = false">取消</el-button><el-button type="primary" @click="saveProfile">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="medDialog" :title="medEditing ? '编辑用药' : '新增用药'" width="460">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="medForm.familyId" class="w-full" @change="loadPersons(medForm.familyId)">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="成员">
          <el-select v-model="medForm.entityId" class="w-full" placeholder="选择成员">
            <el-option v-for="p in persons" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="药品名称"><el-input v-model="medForm.name" /></el-form-item>
        <el-form-item label="剂量"><el-input v-model="medForm.dosage" /></el-form-item>
        <el-form-item label="开始"><el-date-picker v-model="medForm.startDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="结束"><el-date-picker v-model="medForm.endDate" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="medForm.note" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="medDialog = false">取消</el-button><el-button type="primary" @click="saveMed">保存</el-button></template>
    </el-dialog>
  </div>
</template>
