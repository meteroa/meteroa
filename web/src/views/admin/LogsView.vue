<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const logs = ref<adminApi.AdminLogItem[]>([])
const total = ref(0)
const loading = ref(false)

const query = reactive({
  page: 1,
  size: 20,
  keyword: '',
  module: '',
  action: '',
  operatorType: '',
  startDate: '',
  endDate: '',
  status: undefined as number | undefined,
})

async function load() {
  loading.value = true
  try {
    const res = await adminApi.getAdminLogs({ ...query })
    if (res.code === 200 && res.data) {
      logs.value = res.data.items || []
      total.value = res.data.total || 0
    } else {
      ElMessage.error(res.msg || '加载日志失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.page = 1
  load()
}

function onReset() {
  query.page = 1
  query.keyword = ''
  query.module = ''
  query.action = ''
  query.operatorType = ''
  query.startDate = ''
  query.endDate = ''
  query.status = undefined
  load()
}

function onPage(p: number) {
  query.page = p
  load()
}

// ── 清理历史日志 ──
const clearDialogVisible = ref(false)
const clearDays = ref(90)
const clearing = ref(false)

async function handleClearLogs() {
  try {
    await ElMessageBox.confirm(
      `确定清理 ${clearDays.value} 天前的历史审计操作日志吗？此操作不可逆。`,
      '审计安全警告',
      { type: 'warning', confirmButtonText: '确认清理', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  clearing.value = true
  try {
    const res = await adminApi.clearAdminLogs(clearDays.value)
    if (res.code === 200) {
      ElMessage.success(`成功清理 ${res.data?.deletedCount || 0} 条历史日志`)
      clearDialogVisible.value = false
      load()
    } else {
      ElMessage.error(res.msg || '清理失败')
    }
  } catch {
    ElMessage.error('操作异常')
  } finally {
    clearing.value = false
  }
}

// ── 日志详情查看 ──
const detailVisible = ref(false)
const activeLog = ref<adminApi.AdminLogItem | null>(null)

function viewDetail(row: adminApi.AdminLogItem) {
  activeLog.value = row
  detailVisible.value = true
}

function getModuleTag(m: string) {
  const map: Record<string, { label: string; type: '' | 'success' | 'warning' | 'info' | 'danger' }> = {
    auth: { label: '身份认证', type: 'danger' },
    users: { label: '用户管理', type: 'warning' },
    families: { label: '家庭管理', type: 'success' },
    receipts: { label: '智惠采买', type: 'success' },
    kitchen: { label: '灵感厨房', type: 'warning' },
    accounting: { label: '记账管理', type: '' },
    llm: { label: '大模型配置', type: 'info' },
    system: { label: '系统管理', type: 'danger' },
  }
  return map[m] || { label: m, type: 'info' }
}

onMounted(() => {
  load()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 顶栏介绍 -->
    <div class="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
      <div>
        <h2 class="text-base font-bold text-slate-800 flex items-center gap-2">
          <span>📜</span> 系统操作审计日志
        </h2>
        <p class="text-xs text-slate-500 mt-1">
          全量追踪并记录系统管理员与成员的关键操作、配置变更、登录凭据与数据变更，保障家庭数据主权与审计安全。
        </p>
      </div>

      <el-button type="danger" plain @click="clearDialogVisible = true">
        🧹 清理历史日志
      </el-button>
    </div>

    <!-- 筛选卡片 -->
    <el-card shadow="never" class="border-slate-200/80">
      <div class="flex flex-wrap gap-3 mb-4 items-center">
        <el-input
          v-model="query.keyword"
          placeholder="搜索操作描述/账号/IP"
          clearable
          class="w-56"
          @keyup.enter="onSearch"
        />
        <el-select
          v-model="query.module"
          placeholder="业务模块"
          clearable
          class="w-36"
          @change="onSearch"
        >
          <el-option label="全部模块" value="" />
          <el-option label="身份认证 (auth)" value="auth" />
          <el-option label="用户管理 (users)" value="users" />
          <el-option label="家庭管理 (families)" value="families" />
          <el-option label="智惠采买 (receipts)" value="receipts" />
          <el-option label="灵感厨房 (kitchen)" value="kitchen" />
          <el-option label="记账管理 (accounting)" value="accounting" />
          <el-option label="大模型配置 (llm)" value="llm" />
          <el-option label="系统维护 (system)" value="system" />
        </el-select>
        <el-select
          v-model="query.operatorType"
          placeholder="操作身份"
          clearable
          class="w-32"
          @change="onSearch"
        >
          <el-option label="全部身份" value="" />
          <el-option label="系统管理员" value="admin" />
          <el-option label="家庭成员" value="user" />
          <el-option label="系统自动" value="system" />
        </el-select>
        <el-select
          v-model="query.status"
          placeholder="状态"
          clearable
          class="w-28"
          @change="onSearch"
        >
          <el-option label="全部" :value="undefined" />
          <el-option label="成功" :value="1" />
          <el-option label="失败" :value="0" />
        </el-select>
        <el-date-picker
          v-model="query.startDate"
          type="date"
          placeholder="起始日期"
          value-format="YYYY-MM-DD"
          class="w-36"
        />
        <el-date-picker
          v-model="query.endDate"
          type="date"
          placeholder="截止日期"
          value-format="YYYY-MM-DD"
          class="w-36"
        />
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button @click="onReset">重置</el-button>
      </div>

      <!-- 日志表格 -->
      <el-table :data="logs" v-loading="loading" border stripe>
        <el-table-column prop="createdAt" label="操作时间" width="170">
          <template #default="{ row }">
            <span class="text-xs font-mono">{{ row.createdAt.slice(0, 19).replace('T', ' ') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作身份" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.operatorType === 'admin'" type="danger" size="small">管理员</el-tag>
            <el-tag v-else-if="row.operatorType === 'user'" type="success" size="small">成员</el-tag>
            <el-tag v-else type="info" size="small">系统</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="operatorName" label="操作账号/姓名" width="130" font-weight="bold" />
        <el-table-column label="业务模块" width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="getModuleTag(row.module).type" size="small">
              {{ getModuleTag(row.module).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="动作" width="110">
          <template #default="{ row }">
            <span class="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
              {{ row.action }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="详细描述" min-width="220" show-overflow-tooltip />
        <el-table-column prop="ip" label="来源IP" width="130">
          <template #default="{ row }">
            <span class="text-xs font-mono text-slate-500">{{ row.ip || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ row.status === 1 ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="viewDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="query.page"
          :page-size="query.size"
          :total="total"
          @current-change="onPage"
        />
      </div>
    </el-card>

    <!-- 清理历史日志弹窗 -->
    <el-dialog v-model="clearDialogVisible" title="🧹 清理历史操作审计日志" width="460px">
      <div class="space-y-3 py-2 text-sm text-slate-600">
        <p>请选择需要清理的历史日志保留策略：</p>
        <el-radio-group v-model="clearDays" class="flex flex-col gap-2">
          <el-radio :value="30">仅保留最近 30 天日志（清理 30 天前）</el-radio>
          <el-radio :value="90">仅保留最近 90 天日志（清理 90 天前）</el-radio>
          <el-radio :value="180">仅保留最近 180 天日志（清理半年以前）</el-radio>
        </el-radio-group>
        <p class="text-xs text-rose-500 font-medium">提示：清理后历史审计日志记录将物理删除，无法恢复。</p>
      </div>
      <template #footer>
        <el-button @click="clearDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="clearing" @click="handleClearLogs">确认清理</el-button>
      </template>
    </el-dialog>

    <!-- 日志详情弹窗 -->
    <el-dialog v-model="detailVisible" title="📜 操作审计日志详情" width="560px">
      <div v-if="activeLog" class="space-y-3 text-sm">
        <div class="flex justify-between pb-2 border-b">
          <span class="text-slate-500">日志 ID：</span>
          <span class="font-mono">{{ activeLog.id }}</span>
        </div>
        <div class="flex justify-between pb-2 border-b">
          <span class="text-slate-500">记录时间：</span>
          <span class="font-mono">{{ activeLog.createdAt }}</span>
        </div>
        <div class="flex justify-between pb-2 border-b">
          <span class="text-slate-500">操作人：</span>
          <span class="font-bold">{{ activeLog.operatorName }} ({{ activeLog.operatorType }})</span>
        </div>
        <div class="flex justify-between pb-2 border-b">
          <span class="text-slate-500">模块 / 动作：</span>
          <span>{{ activeLog.module }} / {{ activeLog.action }}</span>
        </div>
        <div class="flex justify-between pb-2 border-b">
          <span class="text-slate-500">来源 IP：</span>
          <span class="font-mono">{{ activeLog.ip || '未知' }}</span>
        </div>
        <div class="space-y-1 pb-2 border-b">
          <div class="text-slate-500">操作描述：</div>
          <div class="bg-slate-50 p-2 rounded text-slate-800 text-xs">{{ activeLog.description }}</div>
        </div>
        <div class="space-y-1 pb-2 border-b">
          <div class="text-slate-500">客户端 User-Agent：</div>
          <div class="bg-slate-50 p-2 rounded text-slate-600 text-xs break-all font-mono">{{ activeLog.userAgent || '无' }}</div>
        </div>
        <div v-if="activeLog.errorMsg" class="space-y-1 text-rose-600">
          <div class="font-bold">异常信息：</div>
          <div class="bg-rose-50 p-2 rounded text-xs break-all font-mono border border-rose-200">{{ activeLog.errorMsg }}</div>
        </div>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>
