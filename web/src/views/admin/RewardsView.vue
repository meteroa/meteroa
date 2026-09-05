<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const activeTab = ref('rules')
const families = ref<adminApi.AdminFamilyRow[]>([])

// ── 规则 ──
const rules = ref<adminApi.AdminRewardRuleRow[]>([])
const rulesTotal = ref(0)
const rulesLoading = ref(false)
const ruleQuery = reactive({ page: 1, size: 20, keyword: '' })
const ruleDialog = ref(false)
const ruleEditing = ref<number | null>(null)
const ruleForm = reactive({ familyId: undefined as number | undefined, title: '', type: 'add', points: 10, description: '', status: 1 })

async function loadRules() {
  rulesLoading.value = true
  try {
    const res = await adminApi.getRewardRules({ ...ruleQuery })
    if (res.code === 200 && res.data) { rules.value = res.data.items || []; rulesTotal.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { rulesLoading.value = false }
}
function openRuleCreate() { ruleEditing.value = null; Object.assign(ruleForm, { familyId: undefined, title: '', type: 'add', points: 10, description: '', status: 1 }); ruleDialog.value = true }
function openRuleEdit(row: adminApi.AdminRewardRuleRow) { ruleEditing.value = row.id; Object.assign(ruleForm, { familyId: row.familyId, title: row.title, type: row.type, points: row.points, description: row.description || '', status: row.status }); ruleDialog.value = true }
async function saveRule() {
  if (!ruleForm.familyId || !ruleForm.title) { ElMessage.warning('请填写家庭与标题'); return }
  const payload = { title: ruleForm.title, type: ruleForm.type, points: ruleForm.points, description: ruleForm.description, status: ruleForm.status }
  try {
    let res: { code: number; msg?: string }
    if (ruleEditing.value) res = await adminApi.updateRewardRule(ruleEditing.value, payload)
    else res = await adminApi.createRewardRule({ familyId: ruleForm.familyId, ...payload })
    if (res.code === 200) { ElMessage.success('已保存'); ruleDialog.value = false; loadRules() }
    else ElMessage.error(res.msg || '保存失败')
  } catch { ElMessage.error('网络错误') }
}
async function deleteRule(row: adminApi.AdminRewardRuleRow) {
  await ElMessageBox.confirm(`确定删除规则「${row.title}」吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteRewardRule(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadRules() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

// ── 流水 ──
const records = ref<adminApi.AdminRewardRecordRow[]>([])
const recordsTotal = ref(0)
const recordsLoading = ref(false)
const recordQuery = reactive({ page: 1, size: 20, status: undefined as number | undefined })
const statusLabels: Record<number, string> = { 0: '待审核', 1: '通过', 2: '驳回' }

async function loadRecords() {
  recordsLoading.value = true
  try {
    const res = await adminApi.getRewardRecords({ ...recordQuery })
    if (res.code === 200 && res.data) { records.value = res.data.items || []; recordsTotal.value = res.data.total || 0 }
    else ElMessage.error(res.msg || '加载失败')
  } catch { ElMessage.error('网络错误') } finally { recordsLoading.value = false }
}
async function approveRecord(row: adminApi.AdminRewardRecordRow, status: number) {
  try {
    const res = await adminApi.updateRewardRecord(row.id, { status })
    if (res.code === 200) { ElMessage.success(status === 1 ? '已通过' : '已驳回'); loadRecords() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}
async function deleteRecord(row: adminApi.AdminRewardRecordRow) {
  await ElMessageBox.confirm(`确定删除该积分记录吗？`, '提示', { type: 'warning' })
  try {
    const res = await adminApi.deleteRewardRecord(row.id)
    if (res.code === 200) { ElMessage.success('已删除'); loadRecords() } else ElMessage.error(res.msg || '操作失败')
  } catch { ElMessage.error('网络错误') }
}

onMounted(() => {
  loadRules(); loadRecords()
  adminApi.getFamilies({ page: 1, size: 200 }).then(f => { if (f.code === 200) families.value = f.data?.items || [] })
})
</script>

<template>
  <div>
    <el-tabs v-model="activeTab">
      <el-tab-pane label="奖励规则" name="rules">
        <el-card>
          <div class="flex flex-wrap gap-3 mb-4 items-center">
            <el-input v-model="ruleQuery.keyword" placeholder="搜索规则标题" clearable class="w-52" @keyup.enter="loadRules" />
            <el-button type="primary" @click="loadRules">查询</el-button>
            <el-button type="success" @click="openRuleCreate">新增规则</el-button>
          </div>
          <el-table :data="rules" v-loading="rulesLoading" border stripe>
            <el-table-column prop="title" label="规则" min-width="140" />
            <el-table-column label="类型" width="80">
              <template #default="{ row }"><el-tag :type="row.type === 'consume' ? 'danger' : 'success'">{{ row.type === 'consume' ? '消耗' : '加分' }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="points" label="积分" width="80" />
            <el-table-column prop="description" label="说明" min-width="160" show-overflow-tooltip />
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openRuleEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteRule(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="rulesTotal" :page-size="ruleQuery.size" :current-page="ruleQuery.page" @current-change="(p: number) => { ruleQuery.page = p; loadRules() }" />
          </div>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="积分流水" name="records">
        <el-card>
          <div class="flex flex-wrap gap-3 mb-4 items-center">
            <el-select v-model="recordQuery.status" placeholder="状态" clearable class="w-28" @change="loadRecords">
              <el-option label="待审核" :value="0" />
              <el-option label="通过" :value="1" />
              <el-option label="驳回" :value="2" />
            </el-select>
            <el-button type="primary" @click="loadRecords">刷新</el-button>
          </div>
          <el-table :data="records" v-loading="recordsLoading" border stripe>
            <el-table-column prop="title" label="事项" min-width="140" />
            <el-table-column prop="entityName" label="孩子" width="100" />
            <el-table-column label="类型" width="80">
              <template #default="{ row }"><el-tag :type="row.type === 'consume' ? 'danger' : 'success'">{{ row.type === 'consume' ? '消耗' : '加分' }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="points" label="积分" width="80" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="row.status === 1 ? 'success' : row.status === 2 ? 'danger' : 'warning'">{{ statusLabels[row.status] }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="familyName" label="家庭" width="110" />
            <el-table-column label="操作" width="180" fixed="right">
              <template #default="{ row }">
                <el-button v-if="row.status === 0" link type="success" @click="approveRecord(row, 1)">通过</el-button>
                <el-button v-if="row.status === 0" link type="warning" @click="approveRecord(row, 2)">驳回</el-button>
                <el-button link type="danger" @click="deleteRecord(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="flex justify-end mt-4">
            <el-pagination layout="total, prev, pager, next" :total="recordsTotal" :page-size="recordQuery.size" :current-page="recordQuery.page" @current-change="(p: number) => { recordQuery.page = p; loadRecords() }" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="ruleDialog" :title="ruleEditing ? '编辑规则' : '新增规则'" width="440">
      <el-form label-width="80px">
        <el-form-item label="家庭">
          <el-select v-model="ruleForm.familyId" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="规则标题"><el-input v-model="ruleForm.title" /></el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="ruleForm.type">
            <el-radio value="add">加分</el-radio>
            <el-radio value="consume">消耗</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="积分"><el-input-number v-model="ruleForm.points" :min="0" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="ruleForm.description" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleDialog = false">取消</el-button>
        <el-button type="primary" @click="saveRule">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
