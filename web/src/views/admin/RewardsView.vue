<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref('rules')
const families = ref<adminApi.AdminFamilyRow[]>([])

// ── 规则 ──
const rules = ref<adminApi.AdminRewardRuleRow[]>([])
const selectedRules = ref<adminApi.AdminRewardRuleRow[]>([])
const rulesTotal = ref(0)
const rulesLoading = ref(false)
const ruleQuery = reactive({ page: 1, size: 20, keyword: '', familyId: undefined as number | undefined })
const ruleDialog = ref(false)
const ruleEditing = ref<number | null>(null)
const ruleForm = reactive({ familyId: undefined as number | undefined, title: '', type: 'add', points: 10, description: '', status: 1 })

async function loadRules() {
  rulesLoading.value = true
  try {
    const res = await adminApi.getRewardRules({ ...ruleQuery })
    if (res.code === 200 && res.data) {
      rules.value = res.data.items || []
      rulesTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    rulesLoading.value = false
  }
}

function openRuleCreate() {
  ruleEditing.value = null
  Object.assign(ruleForm, { familyId: undefined, title: '', type: 'add', points: 10, description: '', status: 1 })
  ruleDialog.value = true
}

function openRuleEdit(row: adminApi.AdminRewardRuleRow) {
  ruleEditing.value = row.id
  Object.assign(ruleForm, { familyId: row.familyId, title: row.title, type: row.type, points: row.points, description: row.description || '', status: row.status })
  ruleDialog.value = true
}

async function saveRule() {
  if (!ruleForm.familyId || !ruleForm.title.trim()) {
    ElMessage.warning('请填写家庭与规则标题')
    return
  }
  const payload = { title: ruleForm.title, type: ruleForm.type, points: ruleForm.points, description: ruleForm.description, status: ruleForm.status }
  try {
    let res: { code: number; msg?: string }
    if (ruleEditing.value) {
      res = await adminApi.updateRewardRule(ruleEditing.value, payload)
    } else {
      res = await adminApi.createRewardRule({ familyId: ruleForm.familyId, ...payload })
    }
    if (res.code === 200) {
      ElMessage.success('已保存规则')
      ruleDialog.value = false
      loadRules()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function deleteRule(row: adminApi.AdminRewardRuleRow) {
  try {
    await ElMessageBox.confirm(`确定删除规则「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteRewardRule(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadRules()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

function onRuleReset() {
  ruleQuery.keyword = ''
  ruleQuery.familyId = undefined
  ruleQuery.page = 1
  loadRules()
}

function handleRuleSelectionChange(selection: adminApi.AdminRewardRuleRow[]) {
  selectedRules.value = selection
}

async function handleBatchDeleteRules() {
  if (!selectedRules.value.length) return
  const count = selectedRules.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 条积分规则吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedRules.value.map(r => r.id)
    const res = await adminApi.deleteRewardRule(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条规则`)
      selectedRules.value = []
      loadRules()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

// ── 流水 ──
const records = ref<adminApi.AdminRewardRecordRow[]>([])
const selectedRecords = ref<adminApi.AdminRewardRecordRow[]>([])
const recordsTotal = ref(0)
const recordsLoading = ref(false)
const recordQuery = reactive({ page: 1, size: 20, status: undefined as number | undefined, familyId: undefined as number | undefined, keyword: '' })
const statusLabels: Record<number, string> = { 0: '待审核', 1: '已通过', 2: '已驳回' }

function onRecordReset() {
  recordQuery.keyword = ''
  recordQuery.familyId = undefined
  recordQuery.status = undefined
  recordQuery.page = 1
  loadRecords()
}

function handleRecordSelectionChange(selection: adminApi.AdminRewardRecordRow[]) {
  selectedRecords.value = selection
}

async function handleBatchDeleteRecords() {
  if (!selectedRecords.value.length) return
  const count = selectedRecords.value.length
  try {
    await ElMessageBox.confirm(`确定批量删除选中的 ${count} 条积分流水吗？`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定批量删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const ids = selectedRecords.value.map(r => r.id)
    const res = await adminApi.deleteRewardRecord(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${count} 条流水记录`)
      selectedRecords.value = []
      loadRecords()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

const recordDialog = ref(false)
const recordPersons = ref<adminApi.AdminEntityRow[]>([])
const recordForm = reactive({
  familyId: undefined as number | undefined,
  entityId: undefined as number | undefined,
  ruleId: undefined as number | undefined,
  title: '',
  type: 'add',
  points: 10,
  status: 1,
  remark: '',
})

async function loadRecords() {
  recordsLoading.value = true
  try {
    const res = await adminApi.getRewardRecords({ ...recordQuery })
    if (res.code === 200 && res.data) {
      records.value = res.data.items || []
      recordsTotal.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    recordsLoading.value = false
  }
}

async function onRecordFamilyChange(famId?: number) {
  recordForm.entityId = undefined
  recordForm.ruleId = undefined
  if (!famId) {
    recordPersons.value = []
    return
  }
  try {
    const res = await adminApi.getEntities({ familyId: famId, type: 'person', size: 200 })
    if (res.code === 200) recordPersons.value = res.data?.items || []
  } catch {
    recordPersons.value = []
  }
}

function openRecordCreate() {
  Object.assign(recordForm, {
    familyId: undefined,
    entityId: undefined,
    ruleId: undefined,
    title: '',
    type: 'add',
    points: 10,
    status: 1,
    remark: '',
  })
  recordPersons.value = []
  recordDialog.value = true
}

async function saveRecord() {
  if (!recordForm.familyId || !recordForm.entityId || !recordForm.title.trim()) {
    ElMessage.warning('请选择家庭、成员，并填写事项标题')
    return
  }
  try {
    const res = await adminApi.createRewardRecord({
      familyId: recordForm.familyId,
      entityId: recordForm.entityId,
      title: recordForm.title.trim(),
      type: recordForm.type,
      points: recordForm.points,
      status: recordForm.status,
      remark: recordForm.remark,
      ruleId: recordForm.ruleId,
    })
    if (res.code === 200) {
      ElMessage.success('已发放积分流水')
      recordDialog.value = false
      loadRecords()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function approveRecord(row: adminApi.AdminRewardRecordRow, status: number) {
  try {
    const res = await adminApi.updateRewardRecord(row.id, { status })
    if (res.code === 200) {
      ElMessage.success(status === 1 ? '已通过' : '已驳回')
      loadRecords()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

async function deleteRecord(row: adminApi.AdminRewardRecordRow) {
  try {
    await ElMessageBox.confirm(`确定删除该积分记录吗？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    const res = await adminApi.deleteRewardRecord(row.id)
    if (res.code === 200) {
      ElMessage.success('已删除')
      loadRecords()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch {
    ElMessage.error('网络错误')
  }
}

onMounted(() => {
  loadRules()
  loadRecords()
  adminApi.getFamilies({ page: 1, size: 200 }).then(f => {
    if (f.code === 200) families.value = f.data?.items || []
  })
})
</script>

<template>
  <div class="space-y-4">
    <el-tabs v-model="activeTab" class="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm">
      <!-- 奖励规则 Tab -->
      <el-tab-pane label="奖励规则" name="rules">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div class="flex flex-wrap items-center gap-2.5">
            <el-select
              v-model="ruleQuery.familyId"
              placeholder="全部家庭"
              clearable
              class="w-48"
              @change="() => { ruleQuery.page = 1; loadRules() }"
            >
              <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
            </el-select>
            <el-input
              v-model="ruleQuery.keyword"
              placeholder="搜索规则标题..."
              clearable
              class="w-60"
              @keyup.enter="() => { ruleQuery.page = 1; loadRules() }"
            />
            <el-button type="primary" @click="() => { ruleQuery.page = 1; loadRules() }">查询</el-button>
            <el-button @click="onRuleReset">重置</el-button>
          </div>

          <div class="flex items-center gap-2">
            <el-button
              v-if="selectedRules.length > 0"
              type="danger"
              plain
              @click="handleBatchDeleteRules"
            >
              批量删除规则 ({{ selectedRules.length }})
            </el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openRuleCreate">
              + 新增规则
            </el-button>
          </div>
        </div>

        <el-table
          :data="rules"
          v-loading="rulesLoading"
          border
          stripe
          @selection-change="handleRuleSelectionChange"
        >
          <el-table-column type="selection" width="48" align="center" />
          <el-table-column prop="title" label="规则名称" min-width="140" />
          <el-table-column label="类型" width="90">
            <template #default="{ row }">
              <el-tag :type="row.type === 'consume' ? 'danger' : 'success'" size="small">
                {{ row.type === 'consume' ? '消耗' : '加分' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="points" label="分值" width="90">
            <template #default="{ row }">
              <span class="font-bold" :class="row.type === 'consume' ? 'text-rose-600' : 'text-emerald-600'">
                {{ row.type === 'consume' ? '-' : '+' }}{{ row.points }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="说明" min-width="180" show-overflow-tooltip />
          <el-table-column prop="familyName" label="所属家庭" width="130" />
          <el-table-column label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
                {{ row.status === 1 ? '启用' : '禁用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openRuleEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteRule(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="flex justify-end mt-4">
          <el-pagination
            layout="total, sizes, prev, pager, next, jumper"
            :total="rulesTotal"
            :page-sizes="[10, 20, 50, 100]"
            :page-size="ruleQuery.size"
            :current-page="ruleQuery.page"
            @size-change="(sz: number) => { ruleQuery.size = sz; ruleQuery.page = 1; loadRules() }"
            @current-change="(p: number) => { ruleQuery.page = p; loadRules() }"
          />
        </div>
      </el-tab-pane>

      <!-- 积分流水 Tab -->
      <el-tab-pane label="积分流水" name="records">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div class="flex flex-wrap items-center gap-2.5">
            <el-select
              v-model="recordQuery.familyId"
              placeholder="全部家庭"
              clearable
              class="w-48"
              @change="() => { recordQuery.page = 1; loadRecords() }"
            >
              <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
            </el-select>
            <el-select
              v-model="recordQuery.status"
              placeholder="审核状态"
              clearable
              class="w-36"
              @change="() => { recordQuery.page = 1; loadRecords() }"
            >
              <el-option label="待审核" :value="0" />
              <el-option label="已通过" :value="1" />
              <el-option label="已驳回" :value="2" />
            </el-select>
            <el-input
              v-model="recordQuery.keyword"
              placeholder="搜索事项/备注..."
              clearable
              class="w-60"
              @keyup.enter="() => { recordQuery.page = 1; loadRecords() }"
            />
            <el-button type="primary" @click="() => { recordQuery.page = 1; loadRecords() }">查询</el-button>
            <el-button @click="onRecordReset">重置</el-button>
          </div>

          <div class="flex items-center gap-2">
            <el-button
              v-if="selectedRecords.length > 0"
              type="danger"
              plain
              @click="handleBatchDeleteRecords"
            >
              批量删除流水 ({{ selectedRecords.length }})
            </el-button>
            <el-button type="primary" class="!bg-[#059669] hover:!bg-[#047857] !border-none" @click="openRecordCreate">
              + 新增积分流水
            </el-button>
          </div>
        </div>

        <el-table
          :data="records"
          v-loading="recordsLoading"
          border
          stripe
          @selection-change="handleRecordSelectionChange"
        >
          <el-table-column type="selection" width="48" align="center" />
          <el-table-column prop="title" label="事项名称" min-width="150" />
          <el-table-column prop="entityName" label="关联成员" width="110">
            <template #default="{ row }">
              <span class="font-medium text-slate-700">{{ row.entityName || '未指定' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="90">
            <template #default="{ row }">
              <el-tag :type="row.type === 'consume' ? 'danger' : 'success'" size="small">
                {{ row.type === 'consume' ? '消耗' : '加分' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="points" label="分值" width="90">
            <template #default="{ row }">
              <span class="font-bold" :class="row.type === 'consume' ? 'text-rose-600' : 'text-emerald-600'">
                {{ row.type === 'consume' ? '-' : '+' }}{{ row.points }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="审核状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : row.status === 2 ? 'danger' : 'warning'" size="small">
                {{ statusLabels[row.status] || '未知' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="familyName" label="家庭" width="120" />
          <el-table-column prop="createdAt" label="申请时间" min-width="150">
            <template #default="{ row }">{{ row.createdAt?.replace('T', ' ').slice(0, 19) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="170" fixed="right" align="center">
            <template #default="{ row }">
              <el-button v-if="row.status === 0" link type="success" @click="approveRecord(row, 1)">通过</el-button>
              <el-button v-if="row.status === 0" link type="warning" @click="approveRecord(row, 2)">驳回</el-button>
              <el-button link type="danger" @click="deleteRecord(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="flex justify-end mt-4">
          <el-pagination
            layout="total, sizes, prev, pager, next, jumper"
            :total="recordsTotal"
            :page-sizes="[10, 20, 50, 100]"
            :page-size="recordQuery.size"
            :current-page="recordQuery.page"
            @size-change="(sz: number) => { recordQuery.size = sz; recordQuery.page = 1; loadRecords() }"
            @current-change="(p: number) => { recordQuery.page = p; loadRecords() }"
          />
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 规则弹窗 -->
    <el-dialog v-model="ruleDialog" :title="ruleEditing ? '编辑奖励规则' : '新增奖励规则'" width="480px">
      <el-form label-width="90px">
        <el-form-item label="所属家庭" required>
          <el-select v-model="ruleForm.familyId" placeholder="选择家庭" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name} (ID: ${f.id})`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="规则标题" required>
          <el-input v-model="ruleForm.title" placeholder="如：主动整理房间、阅读打卡" />
        </el-form-item>
        <el-form-item label="积分类型">
          <el-radio-group v-model="ruleForm.type">
            <el-radio value="add">加分奖励 (+)</el-radio>
            <el-radio value="consume">积分兑换/消耗 (-)</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="分值">
          <el-input-number v-model="ruleForm.points" :min="1" :max="1000" />
        </el-form-item>
        <el-form-item label="规则说明">
          <el-input v-model="ruleForm.description" type="textarea" :rows="3" placeholder="规则达成条件或注意事项" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch :model-value="ruleForm.status === 1" active-text="启用" inactive-text="禁用" @change="(v: boolean) => ruleForm.status = v ? 1 : 0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleDialog = false">取消</el-button>
        <el-button type="primary" @click="saveRule">保存</el-button>
      </template>
    </el-dialog>

    <!-- 新增积分流水弹窗 -->
    <el-dialog v-model="recordDialog" title="新增积分流水 / 奖扣积分" width="500px">
      <el-form label-width="90px">
        <el-form-item label="目标家庭" required>
          <el-select v-model="recordForm.familyId" placeholder="选择家庭" class="w-full" @change="onRecordFamilyChange">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name} (ID: ${f.id})`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="奖扣成员" required>
          <el-select v-model="recordForm.entityId" placeholder="请选择成员实体" class="w-full" :disabled="!recordForm.familyId">
            <el-option v-for="p in recordPersons" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="事项名称" required>
          <el-input v-model="recordForm.title" placeholder="如：周测验满分奖励、兑换游乐园门票" />
        </el-form-item>
        <el-form-item label="流水类型">
          <el-radio-group v-model="recordForm.type">
            <el-radio value="add">加分 (+)</el-radio>
            <el-radio value="consume">消耗 (-)</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="分值">
          <el-input-number v-model="recordForm.points" :min="1" :max="1000" />
        </el-form-item>
        <el-form-item label="直接生效">
          <el-switch :model-value="recordForm.status === 1" active-text="已通过(生效)" inactive-text="待审核" @change="(v: boolean) => recordForm.status = v ? 1 : 0" />
        </el-form-item>
        <el-form-item label="备注说明">
          <el-input v-model="recordForm.remark" type="textarea" :rows="2" placeholder="备注详情" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="recordDialog = false">取消</el-button>
        <el-button type="primary" @click="saveRecord">确认发放</el-button>
      </template>
    </el-dialog>
  </div>
</template>
