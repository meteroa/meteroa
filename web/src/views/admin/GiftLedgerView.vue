<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as giftApi from '@/api/gift'
import * as adminApi from '@/api/admin'

const activeTab = ref<'records' | 'persons'>('records')

// ── 统计指标 ──
const stats = ref<giftApi.GiftStats>({
  totalGive: 0,
  totalReceive: 0,
  netBalance: 0,
  giveCount: 0,
  receiveCount: 0,
  totalRecords: 0,
})

// ── 礼薄记录表格状态 ──
const records = ref<giftApi.GiftRecordItem[]>([])
const recordsTotal = ref(0)
const recordsLoading = ref(false)
const recordQuery = reactive({
  page: 1,
  size: 20,
  familyId: undefined as number | undefined,
  direction: '' as string,
  eventType: '' as string,
  keyword: '',
})
const selectedRecords = ref<giftApi.GiftRecordItem[]>([])

// ── 亲友名录表格状态 ──
const persons = ref<giftApi.GiftPersonItem[]>([])
const personsLoading = ref(false)
const personQuery = reactive({
  familyId: undefined as number | undefined,
  keyword: '',
})
const selectedPersons = ref<giftApi.GiftPersonItem[]>([])

// ── 下拉选项数据 ──
const families = ref<adminApi.AdminFamilyRow[]>([])
const commonEvents = [
  '结婚', '满月', '周岁', '做寿', '乔迁', '升学', '开业', '白事', '探病', '过节', '其他'
]

// ── 对话框与表单 ──
const recordDialogVisible = ref(false)
const recordDialogTitle = ref('新增人情记录')
const editingRecordId = ref<number | null>(null)
const recordForm = reactive({
  familyId: undefined as number | undefined,
  personId: undefined as number | undefined,
  direction: 'give' as 'give' | 'receive',
  eventType: '结婚',
  date: new Date().toISOString().slice(0, 10),
  lunarDate: '',
  amount: 500,
  giftItem: '',
  returnAmount: 0,
  returnItem: '',
  returnDate: '',
  isReturned: false,
  notes: '',
})

const personDialogVisible = ref(false)
const personDialogTitle = ref('新增亲友档案')
const editingPersonId = ref<number | null>(null)
const personForm = reactive({
  familyId: undefined as number | undefined,
  name: '',
  relationship: '亲友',
  phone: '',
  wechat: '',
  notes: '',
})

// ── 数据加载 ──
async function loadStats() {
  try {
    const res = await giftApi.getGiftStats(recordQuery.familyId)
    if (res.code === 200 && res.data) {
      stats.value = res.data
    }
  } catch (err) {
    console.error('加载统计失败', err)
  }
}

async function loadRecords() {
  recordsLoading.value = true
  try {
    const res = await giftApi.getGiftRecords({
      page: recordQuery.page,
      size: recordQuery.size,
      familyId: recordQuery.familyId,
      direction: recordQuery.direction || undefined,
      eventType: recordQuery.eventType || undefined,
      keyword: recordQuery.keyword || undefined,
    })
    if (res.code === 200 && res.data) {
      records.value = res.data.items || []
      recordsTotal.value = res.data.total || 0
    }
  } catch {
    ElMessage.error('加载礼薄记录失败')
  } finally {
    recordsLoading.value = false
  }
}

async function loadPersons() {
  personsLoading.value = true
  try {
    const res = await giftApi.getGiftPersons({
      familyId: personQuery.familyId,
      keyword: personQuery.keyword || undefined,
    })
    if (res.code === 200 && res.data) {
      persons.value = res.data.list || []
    }
  } catch {
    ElMessage.error('加载亲友名录失败')
  } finally {
    personsLoading.value = false
  }
}

async function loadFamilies() {
  try {
    const res = await adminApi.getFamilies({ page: 1, size: 200 })
    if (res.code === 200) {
      families.value = res.data?.items || []
    }
  } catch (err) {
    console.error('加载家庭列表失败', err)
  }
}

function handleTabChange() {
  if (activeTab.value === 'records') {
    loadRecords()
    loadStats()
  } else {
    loadPersons()
  }
}

// ── 记录增删改 ──
function openCreateRecord() {
  editingRecordId.value = null
  recordDialogTitle.value = '新增人情礼簿记录'
  Object.assign(recordForm, {
    familyId: recordQuery.familyId || families.value[0]?.id || undefined,
    personId: undefined,
    direction: 'give',
    eventType: '结婚',
    date: new Date().toISOString().slice(0, 10),
    lunarDate: '',
    amount: 500,
    giftItem: '',
    returnAmount: 0,
    returnItem: '',
    returnDate: '',
    isReturned: false,
    notes: '',
  })
  recordDialogVisible.value = true
}

function openEditRecord(row: giftApi.GiftRecordItem) {
  editingRecordId.value = row.id
  recordDialogTitle.value = '编辑人情礼簿记录'
  Object.assign(recordForm, {
    familyId: row.familyId,
    personId: row.personId,
    direction: row.direction,
    eventType: row.eventType,
    date: row.date,
    lunarDate: row.lunarDate || '',
    amount: row.amount,
    giftItem: row.giftItem || '',
    returnAmount: row.returnAmount || 0,
    returnItem: row.returnItem || '',
    returnDate: row.returnDate || '',
    isReturned: row.isReturned,
    notes: row.notes || '',
  })
  recordDialogVisible.value = true
}

async function submitRecordForm() {
  if (!recordForm.familyId) {
    ElMessage.warning('请选择家庭')
    return
  }
  if (!recordForm.personId) {
    ElMessage.warning('请选择亲友对象')
    return
  }
  if (!recordForm.eventType.trim()) {
    ElMessage.warning('事由不能为空')
    return
  }
  if (!recordForm.date) {
    ElMessage.warning('日期不能为空')
    return
  }

  try {
    if (editingRecordId.value) {
      await giftApi.updateGiftRecord(editingRecordId.value, recordForm)
      ElMessage.success('更新记录成功')
    } else {
      await giftApi.createGiftRecord(recordForm)
      ElMessage.success('创建记录成功')
    }
    recordDialogVisible.value = false
    loadRecords()
    loadStats()
  } catch (err: any) {
    ElMessage.error(err.response?.data?.msg || '保存失败')
  }
}

async function handleDeleteRecord(row: giftApi.GiftRecordItem) {
  try {
    await ElMessageBox.confirm(
      `确定删除【${row.person?.name}】在【${row.date}】的这笔【${row.eventType}】人情记录吗？`,
      '删除确认',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
    await giftApi.deleteGiftRecord(row.id)
    ElMessage.success('删除成功')
    loadRecords()
    loadStats()
  } catch (err: any) {
    if (err === 'cancel' || err === 'close') return
    ElMessage.error(err?.response?.data?.msg || '删除失败')
  }
}

async function handleBatchDeleteRecords() {
  if (!selectedRecords.value.length) return
  const ids = selectedRecords.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${ids.length} 笔人情记录吗？此操作无法恢复！`,
      '批量删除危险操作',
      { type: 'error', confirmButtonText: '彻底删除', cancelButtonText: '取消' }
    )
    await giftApi.batchDeleteGiftRecords(ids)
    ElMessage.success('批量删除成功')
    selectedRecords.value = []
    loadRecords()
    loadStats()
  } catch (err: any) {
    if (err === 'cancel' || err === 'close') return
    ElMessage.error(err?.response?.data?.msg || '批量删除失败')
  }
}

// ── 亲友增删改 ──
function openCreatePerson() {
  editingPersonId.value = null
  personDialogTitle.value = '新增亲友档案'
  Object.assign(personForm, {
    familyId: personQuery.familyId || families.value[0]?.id || undefined,
    name: '',
    relationship: '亲友',
    phone: '',
    wechat: '',
    notes: '',
  })
  personDialogVisible.value = true
}

function openEditPerson(row: giftApi.GiftPersonItem) {
  editingPersonId.value = row.id
  personDialogTitle.value = '编辑亲友档案'
  Object.assign(personForm, {
    familyId: row.familyId,
    name: row.name,
    relationship: row.relationship,
    phone: row.phone || '',
    wechat: row.wechat || '',
    notes: row.notes || '',
  })
  personDialogVisible.value = true
}

async function submitPersonForm() {
  if (!personForm.familyId) {
    ElMessage.warning('请选择家庭')
    return
  }
  if (!personForm.name.trim()) {
    ElMessage.warning('亲友姓名不能为空')
    return
  }

  try {
    if (editingPersonId.value) {
      await giftApi.updateGiftPerson(editingPersonId.value, personForm)
      ElMessage.success('亲友档案更新成功')
    } else {
      await giftApi.createGiftPerson(personForm)
      ElMessage.success('亲友档案添加成功')
    }
    personDialogVisible.value = false
    loadPersons()
  } catch (err: any) {
    ElMessage.error(err.response?.data?.msg || '保存失败')
  }
}

async function handleDeletePerson(row: giftApi.GiftPersonItem) {
  try {
    await ElMessageBox.confirm(
      `确定删除亲友【${row.name}】吗？删除后该亲友名下的所有随礼与收礼记录也将一并级联删除！`,
      '级联删除确认',
      { type: 'error', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
    await giftApi.deleteGiftPerson(row.id)
    ElMessage.success('删除成功')
    loadPersons()
    loadStats()
  } catch (err: any) {
    if (err === 'cancel' || err === 'close') return
    ElMessage.error(err?.response?.data?.msg || '删除失败')
  }
}

onMounted(() => {
  loadFamilies()
  loadRecords()
  loadPersons()
  loadStats()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 顶部四项核心指标卡片 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">随礼支出（对方办事）</div>
            <div class="text-2xl font-bold text-rose-600">¥{{ stats.totalGive.toLocaleString() }}</div>
            <div class="text-xs text-slate-400 mt-1">共计送出 {{ stats.giveCount }} 笔</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center text-2xl text-rose-500">
            📤
          </div>
        </div>
      </el-card>

      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">收礼进账（我方办事）</div>
            <div class="text-2xl font-bold text-emerald-600">¥{{ stats.totalReceive.toLocaleString() }}</div>
            <div class="text-xs text-slate-400 mt-1">共计收到 {{ stats.receiveCount }} 笔</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-2xl text-emerald-500">
            📥
          </div>
        </div>
      </el-card>

      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">人情往来净结余</div>
            <div :class="['text-2xl font-bold', stats.netBalance >= 0 ? 'text-emerald-600' : 'text-rose-600']">
              {{ stats.netBalance >= 0 ? '+' : '' }}¥{{ stats.netBalance.toLocaleString() }}
            </div>
            <div class="text-xs text-slate-400 mt-1">
              {{ stats.netBalance >= 0 ? '目前收礼多于随礼' : '目前随礼多于收礼' }}
            </div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-2xl text-blue-500">
            ⚖️
          </div>
        </div>
      </el-card>

      <el-card class="rounded-xl border border-slate-200/80 shadow-sm" :body-style="{ padding: '18px 20px' }">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-slate-500 mb-1">总往来单据数</div>
            <div class="text-2xl font-bold text-slate-800">{{ stats.totalRecords }} 笔</div>
            <div class="text-xs text-slate-400 mt-1">建立长久亲友信任账簿</div>
          </div>
          <div class="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-2xl text-purple-500">
            🧧
          </div>
        </div>
      </el-card>
    </div>

    <!-- 主卡片：Tab 切换与明细数据 -->
    <el-card class="rounded-xl border border-slate-200/80 shadow-sm">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <!-- Tab 1: 礼薄往来记录 -->
        <el-tab-pane label="往来明细记账" name="records">
          <!-- 单行查询工具栏 -->
          <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
            <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
              <el-select
                v-model="recordQuery.familyId"
                placeholder="全部家庭"
                clearable
                class="w-40"
                @change="() => { recordQuery.page = 1; loadRecords(); loadStats(); }"
              >
                <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
              </el-select>

              <el-select
                v-model="recordQuery.direction"
                placeholder="全部办事方"
                clearable
                class="w-36"
                @change="() => { recordQuery.page = 1; loadRecords(); }"
              >
                <el-option label="随礼支出 (对方办)" value="give" />
                <el-option label="收礼进账 (我方办)" value="receive" />
              </el-select>

              <el-select
                v-model="recordQuery.eventType"
                placeholder="全部事由"
                clearable
                class="w-32"
                @change="() => { recordQuery.page = 1; loadRecords(); }"
              >
                <el-option v-for="e in commonEvents" :key="e" :label="e" :value="e" />
              </el-select>

              <el-input
                v-model="recordQuery.keyword"
                placeholder="搜索亲友、礼物、备注"
                clearable
                class="w-56"
                @keyup.enter="() => { recordQuery.page = 1; loadRecords(); }"
              />
              <el-button type="primary" @click="() => { recordQuery.page = 1; loadRecords(); }">查询</el-button>
              <el-button @click="() => { recordQuery.familyId = undefined; recordQuery.direction = ''; recordQuery.eventType = ''; recordQuery.keyword = ''; recordQuery.page = 1; loadRecords(); loadStats(); }">重置</el-button>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <el-button
                v-if="selectedRecords.length > 0"
                type="danger"
                plain
                @click="handleBatchDeleteRecords"
              >
                批量删除 ({{ selectedRecords.length }})
              </el-button>
              <el-button type="success" @click="openCreateRecord">+ 记一笔人情</el-button>
            </div>
          </div>

          <!-- 表格 -->
          <el-table
            :data="records"
            v-loading="recordsLoading"
            border
            stripe
            @selection-change="(val: giftApi.GiftRecordItem[]) => selectedRecords = val"
          >
            <el-table-column type="selection" width="45" align="center" />
            <el-table-column prop="date" label="发生日期" width="120" sortable />
            <el-table-column label="办事方 / 类型" width="120" align="center">
              <template #default="{ row }">
                <el-tag :type="row.direction === 'give' ? 'danger' : 'success'" size="small">
                  {{ row.direction === 'give' ? '随礼 (对方办)' : '收礼 (我方办)' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="亲友对象" width="150">
              <template #default="{ row }">
                <div class="font-medium text-slate-800">{{ row.person?.name || '未知亲友' }}</div>
                <div class="text-xs text-slate-400">{{ row.person?.relationship || '亲友' }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="eventType" label="事由" width="100" align="center">
              <template #default="{ row }">
                <span class="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                  {{ row.eventType }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="礼金金额" width="120" align="right">
              <template #default="{ row }">
                <span :class="['font-bold font-mono text-base', row.direction === 'give' ? 'text-rose-600' : 'text-emerald-600']">
                  {{ row.direction === 'give' ? '-' : '+' }}¥{{ row.amount }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="giftItem" label="实物礼品" min-width="140">
              <template #default="{ row }">
                <span v-if="row.giftItem" class="text-slate-700">{{ row.giftItem }}</span>
                <span v-else class="text-slate-300">-</span>
              </template>
            </el-table-column>
            <el-table-column label="回礼状况" width="160">
              <template #default="{ row }">
                <div v-if="row.isReturned" class="space-y-0.5">
                  <el-tag size="small" type="success">已回礼</el-tag>
                  <div class="text-xs text-slate-600" v-if="row.returnAmount > 0">¥{{ row.returnAmount }}</div>
                  <div class="text-xs text-slate-400" v-if="row.returnItem">{{ row.returnItem }}</div>
                </div>
                <div v-else>
                  <el-tag size="small" type="warning" plain>待回礼</el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="notes" label="备注" min-width="130">
              <template #default="{ row }">
                <span class="text-slate-500 text-xs">{{ row.notes || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="所属家庭" width="120">
              <template #default="{ row }">
                <span class="text-xs text-slate-500">{{ row.family?.name || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="130" align="center" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="openEditRecord(row)">编辑</el-button>
                <el-button type="danger" link size="small" @click="handleDeleteRecord(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>

          <!-- 分页器 -->
          <div class="flex justify-end mt-4">
            <el-pagination
              v-model:current-page="recordQuery.page"
              v-model:page-size="recordQuery.size"
              :total="recordsTotal"
              :page-sizes="[10, 20, 50, 100]"
              layout="total, sizes, prev, pager, next, jumper"
              @size-change="() => { recordQuery.page = 1; loadRecords(); }"
              @current-change="loadRecords"
            />
          </div>
        </el-tab-pane>

        <!-- Tab 2: 亲友名录与往来汇总 -->
        <el-tab-pane label="亲友档案与往来账" name="persons">
          <div class="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
            <div class="flex items-center gap-2.5 flex-nowrap overflow-x-auto pb-1 shrink-0">
              <el-select
                v-model="personQuery.familyId"
                placeholder="全部家庭"
                clearable
                class="w-44"
                @change="loadPersons"
              >
                <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
              </el-select>
              <el-input
                v-model="personQuery.keyword"
                placeholder="搜索亲友姓名、电话、关系"
                clearable
                class="w-64"
                @keyup.enter="loadPersons"
              />
              <el-button type="primary" @click="loadPersons">查询</el-button>
              <el-button @click="() => { personQuery.familyId = undefined; personQuery.keyword = ''; loadPersons(); }">重置</el-button>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <el-button type="success" @click="openCreatePerson">+ 新建亲友档案</el-button>
            </div>
          </div>

          <el-table
            :data="persons"
            v-loading="personsLoading"
            border
            stripe
          >
            <el-table-column prop="name" label="亲友姓名" width="130">
              <template #default="{ row }">
                <span class="font-bold text-slate-800">{{ row.name }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="relationship" label="关系称谓" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="info">{{ row.relationship }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="phone" label="联系电话" width="140">
              <template #default="{ row }">
                <span class="font-mono text-xs text-slate-700">{{ row.phone || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="wechat" label="微信" width="130">
              <template #default="{ row }">
                <span class="font-mono text-xs text-slate-700">{{ row.wechat || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="随礼支出" width="120" align="right">
              <template #default="{ row }">
                <span class="font-mono text-rose-600 font-medium">¥{{ row.giveAmount || 0 }}</span>
              </template>
            </el-table-column>
            <el-table-column label="收礼进账" width="120" align="right">
              <template #default="{ row }">
                <span class="font-mono text-emerald-600 font-medium">¥{{ row.receiveAmount || 0 }}</span>
              </template>
            </el-table-column>
            <el-table-column label="往来净值" width="130" align="right">
              <template #default="{ row }">
                <span :class="['font-mono font-bold', (row.balance || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600']">
                  {{ (row.balance || 0) >= 0 ? '+' : '' }}¥{{ row.balance || 0 }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="recordCount" label="往来次数" width="95" align="center" />
            <el-table-column prop="notes" label="备注说明" min-width="150" />
            <el-table-column label="操作" width="130" align="center" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="openEditPerson(row)">编辑</el-button>
                <el-button type="danger" link size="small" @click="handleDeletePerson(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 弹窗：礼薄记录 -->
    <el-dialog
      v-model="recordDialogVisible"
      :title="recordDialogTitle"
      width="580px"
      destroy-on-close
    >
      <el-form label-width="95px" class="pr-2">
        <el-form-item label="所属家庭" required>
          <el-select v-model="recordForm.familyId" placeholder="请选择家庭" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="亲友对象" required>
          <el-select
            v-model="recordForm.personId"
            placeholder="请选择或搜索亲友"
            filterable
            class="w-full"
          >
            <el-option
              v-for="p in persons"
              :key="p.id"
              :label="`${p.name} (${p.relationship})`"
              :value="p.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="办事方" required>
          <el-radio-group v-model="recordForm.direction">
            <el-radio-button label="give">随礼支出 (对方办事)</el-radio-button>
            <el-radio-button label="receive">收礼进账 (我方办事)</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <div class="grid grid-cols-2 gap-x-2">
          <el-form-item label="事由" required>
            <el-select v-model="recordForm.eventType" placeholder="选择或输入" filterable allow-create>
              <el-option v-for="e in commonEvents" :key="e" :label="e" :value="e" />
            </el-select>
          </el-form-item>

          <el-form-item label="发生日期" required>
            <el-date-picker
              v-model="recordForm.date"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择公历日期"
              class="w-full"
            />
          </el-form-item>
        </div>

        <div class="grid grid-cols-2 gap-x-2">
          <el-form-item label="礼金金额">
            <el-input-number v-model="recordForm.amount" :min="0" :step="100" class="w-full" />
          </el-form-item>

          <el-form-item label="农历日期">
            <el-input v-model="recordForm.lunarDate" placeholder="如 农历八月十六" />
          </el-form-item>
        </div>

        <el-form-item label="实物礼物">
          <el-input v-model="recordForm.giftItem" placeholder="如 两瓶茅台 + 高档茶叶" />
        </el-form-item>

        <div class="border-t border-slate-100 pt-3 my-2">
          <div class="text-xs font-semibold text-slate-500 mb-2">对应回礼追踪（选填）</div>
          <div class="grid grid-cols-2 gap-x-2">
            <el-form-item label="是否已回礼">
              <el-switch v-model="recordForm.isReturned" active-text="已回" inactive-text="未回" />
            </el-form-item>
            <el-form-item label="回礼礼金">
              <el-input-number v-model="recordForm.returnAmount" :min="0" :step="100" class="w-full" />
            </el-form-item>
          </div>
          <div class="grid grid-cols-2 gap-x-2">
            <el-form-item label="回礼实物">
              <el-input v-model="recordForm.returnItem" placeholder="如 回赠特产礼盒" />
            </el-form-item>
            <el-form-item label="回礼日期">
              <el-date-picker
                v-model="recordForm.returnDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="回礼日期"
                class="w-full"
              />
            </el-form-item>
          </div>
        </div>

        <el-form-item label="备注说明">
          <el-input
            v-model="recordForm.notes"
            type="textarea"
            :rows="2"
            placeholder="席位、随行人员或其他说明..."
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="recordDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRecordForm">确认保存</el-button>
      </template>
    </el-dialog>

    <!-- 弹窗：亲友档案 -->
    <el-dialog
      v-model="personDialogVisible"
      :title="personDialogTitle"
      width="480px"
      destroy-on-close
    >
      <el-form label-width="85px" class="pr-2">
        <el-form-item label="所属家庭" required>
          <el-select v-model="personForm.familyId" placeholder="请选择家庭" class="w-full">
            <el-option v-for="f in families" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
        </el-form-item>

        <div class="grid grid-cols-2 gap-x-2">
          <el-form-item label="亲友姓名" required>
            <el-input v-model="personForm.name" placeholder="姓名" />
          </el-form-item>
          <el-form-item label="关系称谓" required>
            <el-input v-model="personForm.relationship" placeholder="如 舅舅、堂妹" />
          </el-form-item>
        </div>

        <el-form-item label="联系电话">
          <el-input v-model="personForm.phone" placeholder="手机或座机号码" />
        </el-form-item>

        <el-form-item label="微信号">
          <el-input v-model="personForm.wechat" placeholder="微信号码" />
        </el-form-item>

        <el-form-item label="备注">
          <el-input
            v-model="personForm.notes"
            type="textarea"
            :rows="2"
            placeholder="工作单位、居住地或爱好等..."
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="personDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitPersonForm">保存亲友</el-button>
      </template>
    </el-dialog>
  </div>
</template>
