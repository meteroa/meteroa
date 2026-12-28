<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as adminApi from '@/api/admin'

const families = ref<adminApi.AdminFamilyRow[]>([])
const familyId = ref<number | null>(null)
const loading = ref(false)

async function loadFamilies() {
  try {
    const res = await adminApi.getFamilies({ page: 1, size: 200 })
    if (res.code === 200) families.value = res.data?.items || []
  } catch {
    ElMessage.error('网络错误')
  }
}

async function handleExport() {
  if (!familyId.value) {
    ElMessage.warning('请先选择家庭')
    return
  }
  loading.value = true
  try {
    const res = await adminApi.adminExportData(familyId.value)
    if (res.code === 200 && res.data) {
      const json = JSON.stringify(res.data, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `family_${familyId.value}_export_${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
      ElMessage.success('导出完成')
    } else {
      ElMessage.error(res.msg || '导出失败')
    }
  } catch {
    ElMessage.error('网络错误')
  } finally {
    loading.value = false
  }
}

function handleImport() {
  if (!familyId.value) {
    ElMessage.warning('请先选择目标家庭')
    return
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files && input.files[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const famName = families.value.find(f => f.id === familyId.value)?.name
      await ElMessageBox.confirm(`确定将数据导入到家庭「${famName}」吗？`, '提示', { type: 'warning' })
      const res = await adminApi.adminImportData(familyId.value!, data)
      if (res.code === 200) {
        const c = res.data?.counts || {}
        ElMessage.success(`导入完成：账目${c.records || 0} 待办${c.todos || 0} 实体${c.entities || 0} 日志${c.logs || 0} 资产${c.assets || 0}`)
      } else {
        ElMessage.error(res.msg || '导入失败')
      }
    } catch (err) {
      if (err === 'cancel' || err === 'close') return
      ElMessage.error('文件解析失败或导入异常')
    }
  }
  input.click()
}

// 数据库清空重置逻辑
const resetDialogVisible = ref(false)
const resetPassword = ref('')
const resetting = ref(false)

function openResetDialog() {
  resetPassword.value = ''
  resetDialogVisible.value = true
}

async function handleConfirmReset() {
  if (!resetPassword.value.trim()) {
    ElMessage.warning('请输入管理员密码以确认重置')
    return
  }
  resetting.value = true
  try {
    const res = await adminApi.resetDatabase(resetPassword.value.trim())
    if (res.code === 200) {
      ElMessage.success('数据库业务数据已成功清空并重置初始化！')
      resetDialogVisible.value = false
      resetPassword.value = ''
      familyId.value = null
      await loadFamilies()
    } else {
      ElMessage.error(res.msg || '重置失败')
    }
  } catch (err: any) {
    const msg = err.response?.data?.msg || err.message || '网络错误'
    ElMessage.error(msg)
  } finally {
    resetting.value = false
  }
}

onMounted(loadFamilies)
</script>

<template>
  <div class="max-w-3xl space-y-6">
    <el-card>
      <div class="text-base font-semibold mb-4">数据导入导出</div>
      <el-form label-width="120px">
        <el-form-item label="目标家庭">
          <el-select v-model="familyId" placeholder="选择家庭" class="w-72">
            <el-option v-for="f in families" :key="f.id" :label="`${f.name}（ID ${f.id}）`" :value="f.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="导出">
          <el-button type="primary" :loading="loading" @click="handleExport">导出该家庭全部数据 (JSON)</el-button>
        </el-form-item>
        <el-form-item label="导入">
          <el-button @click="handleImport">从 JSON 文件导入</el-button>
        </el-form-item>
      </el-form>
      <div class="text-xs text-slate-400 mt-2">导入将恢复：记账记录、待办、实体、家庭日志、资产；分类按名称自动映射/创建</div>
    </el-card>

    <el-card class="border-red-200 bg-red-50/20">
      <div class="flex items-center justify-between mb-3">
        <div class="text-base font-semibold text-red-600 flex items-center gap-2">
          <span>⚠️</span>
          <span>高危管理：清空重置业务数据库</span>
        </div>
        <el-tag type="danger" size="small">不可逆操作</el-tag>
      </div>
      <p class="text-sm text-slate-600 mb-4 leading-relaxed">
        此操作将一键清空所有家庭、注册用户、收支记账、车辆、待办、资产、小票、灵感厨房、人情礼薄等全部业务数据，并自动重新初始化默认收支分类与向量知识库。
        <br />
        <strong class="text-slate-800">安全保障：</strong>管理员登录账号（admin_users）与系统大模型配置（ai_configs）将被严格保留，无需重新部署。
      </p>
      <el-button type="danger" @click="openResetDialog">清空重置业务数据</el-button>
    </el-card>

    <el-dialog
      v-model="resetDialogVisible"
      title="危险操作：清空重置数据库"
      width="460px"
      :close-on-click-modal="false"
    >
      <el-alert
        title="警告：此操作将永久抹除所有业务数据！"
        type="error"
        :closable="false"
        show-icon
        class="mb-4"
        description="所有家庭、用户数据将被清空且无法恢复。为防止误操作，请输入当前管理员登录密码进行二次身份验证。"
      />
      <el-form label-width="100px" @submit.prevent="handleConfirmReset">
        <el-form-item label="管理员密码" required>
          <el-input
            v-model="resetPassword"
            type="password"
            placeholder="请输入当前管理员密码"
            show-password
            autocomplete="current-password"
            @keyup.enter="handleConfirmReset"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetDialogVisible = false" :disabled="resetting">取消</el-button>
        <el-button type="danger" :loading="resetting" @click="handleConfirmReset">确认清空并重置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

